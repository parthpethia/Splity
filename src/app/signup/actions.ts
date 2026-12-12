'use server'

import { linkUserInvitesByEmail } from '@/lib/api'
import { effectiveBaseUrl, env } from '@/lib/env'
import {
  resolveOriginFromHeaders,
  sanitizeNextPath,
} from '@/lib/supabase/redirect'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'

export type SignupActionState = {
  error?: string
  message?: string
}

const signupSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your name.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
})

export async function signupAction(
  _prevState: SignupActionState,
  formData: FormData,
): Promise<SignupActionState> {
  const parsed = signupSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    password: formData.get('password'),
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Invalid signup details.',
    }
  }

  const nextPath = sanitizeNextPath(formData.get('next')?.toString())
  const supabase = await createClient()

  const requestOrigin = resolveOriginFromHeaders(await headers())
  const baseUrl = (
    env.BASE_URL ??
    requestOrigin ??
    effectiveBaseUrl
  ).replace(/\/+$/, '')

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
      },
      emailRedirectTo: `${baseUrl}/auth/callback?next=${encodeURIComponent(nextPath)}`,
    },
  })

  if (error) {
    return { error: error.message }
  }

  if (data.session) {
    if (data.user?.id && data.user?.email) {
      try {
        await linkUserInvitesByEmail(data.user.id, data.user.email)
      } catch (err) {
        console.error('Failed to link invites on signup:', err)
      }
    }
    revalidatePath('/', 'layout')
    redirect(nextPath)
  }

  return {
    message:
      'Account created! Please check your email inbox to confirm your account before signing in.',
  }
}
