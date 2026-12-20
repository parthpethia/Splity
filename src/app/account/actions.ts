'use server'

import { normalizePhoneNumber } from '@/lib/phone'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase/server'
import { isValidUpiId, normalizeUpiId } from '@/lib/upi'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

export type AccountActionState = {
  error?: string
  message?: string
  upiId?: string | null
  phoneNumber?: string | null
}

const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(100, 'Full name is too long.'),
  upiId: z
    .string()
    .trim()
    .max(100, 'UPI ID is too long.')
    .optional()
    .transform((val) => normalizeUpiId(val))
    .refine((val) => val === null || isValidUpiId(val), {
      message:
        'Enter a valid UPI ID (e.g. yourname@okicici or 9876543210@ybl).',
    }),
  phoneInput: z.string().trim().optional(),
})

export async function updateProfileAction(
  _prevState: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const rawUpi = formData.get('upiId')
  const rawPhone = formData.get('phoneNumber')
  const parsed = profileSchema.safeParse({
    fullName: formData.get('fullName'),
    upiId: typeof rawUpi === 'string' ? rawUpi : undefined,
    phoneInput: typeof rawPhone === 'string' ? rawPhone : undefined,
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Invalid profile details.',
    }
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return { error: 'You must be signed in to update your profile.' }
  }

  // Enforce one-time setup for phone_number on existing accounts
  let existingPhone: string | null = null
  try {
    const existingRows = await prisma.$queryRaw<
      { phone_number: string | null }[]
    >`
      SELECT phone_number
      FROM public.profiles
      WHERE id = ${user.id}::uuid
      LIMIT 1
    `
    existingPhone = existingRows[0]?.phone_number ?? null
  } catch {
    existingPhone = null
  }

  let nextPhone: string | null = existingPhone
  const submittedPhoneRaw = parsed.data.phoneInput ?? ''

  if (existingPhone) {
    if (submittedPhoneRaw.length > 0) {
      const normalizedSubmitted = normalizePhoneNumber(submittedPhoneRaw)
      if (normalizedSubmitted !== existingPhone) {
        return {
          error:
            'Your phone number has already been set (one-time setup) and cannot be changed.',
          phoneNumber: existingPhone,
        }
      }
    }
  } else if (submittedPhoneRaw.length > 0) {
    const normalizedPhone = normalizePhoneNumber(submittedPhoneRaw)
    if (!normalizedPhone) {
      return {
        error:
          'Enter a valid 10-digit mobile number or include country code (e.g. +91 98765 43210).',
      }
    }

    const conflictRows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id::text
      FROM public.profiles
      WHERE phone_number = ${normalizedPhone} AND id <> ${user.id}::uuid
      LIMIT 1
    `
    if (conflictRows.length > 0) {
      return {
        error: 'This phone number is already linked to another Splitsy account.',
      }
    }
    nextPhone = normalizedPhone
  }

  const { error: authUpdateError } = await supabase.auth.updateUser({
    data: {
      full_name: parsed.data.fullName,
      ...(nextPhone ? { phone_number: nextPhone } : {}),
    },
  })

  if (authUpdateError) {
    return { error: authUpdateError.message }
  }

  try {
    await prisma.$executeRaw`
      INSERT INTO public.profiles (id, email, full_name, upi_id, phone_number, updated_at)
      VALUES (${user.id}::uuid, ${user.email}, ${parsed.data.fullName}, ${parsed.data.upiId}, ${nextPhone}, now())
      ON CONFLICT (id) DO UPDATE
      SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        upi_id = EXCLUDED.upi_id,
        phone_number = COALESCE(public.profiles.phone_number, EXCLUDED.phone_number),
        updated_at = now()
    `
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Failed to save profile.',
    }
  }

  revalidatePath('/', 'layout')
  return {
    message: 'Profile settings updated successfully.',
    upiId: parsed.data.upiId,
    phoneNumber: nextPhone,
  }
}
