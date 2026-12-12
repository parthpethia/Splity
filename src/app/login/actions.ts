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

export type LoginActionState = {
  error?: string
  message?: string
}

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
})

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Invalid credentials.',
    }
  }

  const nextPath = sanitizeNextPath(formData.get('next')?.toString())
  const supabase = await createClient()

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  })

  if (error) {
    return { error: error.message }
  }

  if (data.user?.id && data.user?.email) {
    try {
      await linkUserInvitesByEmail(data.user.id, data.user.email)
    } catch (err) {
      console.error('Failed to link invites on login:', err)
    }
  }

  revalidatePath('/', 'layout')
  redirect(nextPath)
}

const magicLinkSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
})

export async function magicLinkAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const parsed = magicLinkSchema.safeParse({
    email: formData.get('email'),
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Please enter a valid email.',
    }
  }

  const nextPath = sanitizeNextPath(formData.get('next')?.toString())
  const requestOrigin = resolveOriginFromHeaders(await headers())
  const baseUrl = (
    env.BASE_URL ??
    requestOrigin ??
    effectiveBaseUrl
  ).replace(/\/+$/, '')
  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      emailRedirectTo: `${baseUrl}/auth/callback?next=${encodeURIComponent(nextPath)}`,
    },
  })

  if (error) {
    return { error: error.message }
  }

  return {
    message: 'Magic sign-in link sent! Check your email inbox.',
  }
}
