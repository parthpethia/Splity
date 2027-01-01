'use server'

import { linkUserInvitesByEmail } from '@/lib/api'
import { normalizePhoneNumber } from '@/lib/phone'
import { prisma } from '@/lib/prisma'
import { resolveRequestBaseUrl } from '@/lib/request-base-url'
import { sanitizeNextPath } from '@/lib/supabase/redirect'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

export type SignupActionState = {
  error?: string
  message?: string
}

const signupSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your name.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  phoneNumber: z
    .string()
    .trim()
    .min(1, 'Phone number is required.')
    .transform((val) => normalizePhoneNumber(val))
    .refine((val): val is string => val !== null, {
      message:
        'Enter a valid 10-digit mobile number or include country code (e.g. +91 98765 43210).',
    }),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
})

export async function signupAction(
  _prevState: SignupActionState,
  formData: FormData,
): Promise<SignupActionState> {
  const parsed = signupSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    phoneNumber: formData.get('phoneNumber') ?? '',
    password: formData.get('password'),
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Invalid signup details.',
    }
  }

  try {
    const existingPhoneRows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id::text
      FROM public.profiles
      WHERE phone_number = ${parsed.data.phoneNumber}
      LIMIT 1
    `
    if (existingPhoneRows.length > 0) {
      return {
        error:
          'An account with this phone number already exists. Please sign in instead.',
      }
    }
  } catch {
    // Ignore if profiles table is not reachable before signup; DB unique constraint still protects.
  }

  const nextPath = sanitizeNextPath(formData.get('next')?.toString())
  const supabase = await createClient()
  const baseUrl = await resolveRequestBaseUrl()

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        phone_number: parsed.data.phoneNumber,
      },
      emailRedirectTo: `${baseUrl}/auth/callback?next=${encodeURIComponent(nextPath)}`,
    },
  })

  if (error) {
    return { error: error.message }
  }

  const isNewlyCreatedUser =
    Boolean(data.user?.id) && (data.user?.identities?.length ?? 1) > 0

  if (isNewlyCreatedUser && data.user?.id) {
    try {
      await prisma.$executeRaw`
        INSERT INTO public.profiles (id, email, full_name, phone_number, updated_at)
        VALUES (${data.user.id}::uuid, ${parsed.data.email.toLowerCase()}, ${parsed.data.fullName}, ${parsed.data.phoneNumber}, now())
        ON CONFLICT (id) DO UPDATE
        SET
          phone_number = COALESCE(public.profiles.phone_number, EXCLUDED.phone_number),
          full_name = COALESCE(public.profiles.full_name, EXCLUDED.full_name),
          email = COALESCE(public.profiles.email, EXCLUDED.email),
          updated_at = now()
      `
    } catch (err) {
      console.error('Failed to persist phone number on signup:', err)
    }
  }

  if (data.session && data.user?.email_confirmed_at) {
    if (data.user?.id && data.user?.email) {
      try {
        await linkUserInvitesByEmail(data.user.id, data.user.email)
      } catch (err) {
        console.error('Failed to link invites on signup:', err)
      }
    }
  }
  if (data.session) {
    revalidatePath('/', 'layout')
    redirect(nextPath)
  }

  return {
    message:
      'Account created! Please check your email inbox to confirm your account before signing in.',
  }
}
