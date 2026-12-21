'use server'

import { linkUserInvitesByEmail } from '@/lib/api'
import { looksLikePhoneInput, normalizePhoneNumber } from '@/lib/phone'
import { prisma } from '@/lib/prisma'
import { resolveRequestBaseUrl } from '@/lib/request-base-url'
import { sanitizeNextPath } from '@/lib/supabase/redirect'
import { createClient, createImplicitAuthClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

export type LoginActionState = {
  error?: string
  message?: string
}

const emailSchema = z.string().trim().email()

const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Please enter your email or phone number.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
})

async function resolveEmailFromIdentifier(
  rawIdentifier: string,
): Promise<
  | { ok: true; email: string; viaPhone: boolean }
  | { ok: false; kind: 'invalid' | 'not_found'; message: string }
> {
  const trimmed = rawIdentifier.trim()
  if (emailSchema.safeParse(trimmed).success) {
    return { ok: true, email: trimmed.toLowerCase(), viaPhone: false }
  }

  if (looksLikePhoneInput(trimmed)) {
    const normalizedPhone = normalizePhoneNumber(trimmed)
    if (!normalizedPhone) {
      return {
        ok: false,
        kind: 'invalid',
        message:
          'Enter a valid email address or 10-digit mobile number (e.g. +91 98765 43210).',
      }
    }

    try {
      const rows = await prisma.$queryRaw<{ email: string | null }[]>`
        SELECT email
        FROM public.profiles
        WHERE phone_number = ${normalizedPhone}
        LIMIT 1
      `
      const matchedEmail = rows[0]?.email?.trim().toLowerCase()
      if (!matchedEmail) {
        return {
          ok: false,
          kind: 'not_found',
          message: 'Invalid phone number or password.',
        }
      }
      return { ok: true, email: matchedEmail, viaPhone: true }
    } catch {
      return {
        ok: false,
        kind: 'not_found',
        message: 'Could not look up phone number right now. Try email instead.',
      }
    }
  }

  return {
    ok: false,
    kind: 'invalid',
    message: 'Please enter a valid email address or phone number.',
  }
}

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const rawIdentifier =
    formData.get('identifier') ?? formData.get('email') ?? ''
  const parsed = loginSchema.safeParse({
    identifier: rawIdentifier,
    password: formData.get('password'),
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Invalid credentials.',
    }
  }

  const resolved = await resolveEmailFromIdentifier(parsed.data.identifier)
  if (!resolved.ok) {
    return { error: resolved.message }
  }

  const nextPath = sanitizeNextPath(formData.get('next')?.toString())
  const supabase = await createClient()

  const { data, error } = await supabase.auth.signInWithPassword({
    email: resolved.email,
    password: parsed.data.password,
  })

  if (error) {
    return {
      error: resolved.viaPhone
        ? 'Invalid phone number or password.'
        : error.message,
    }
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
  identifier: z
    .string()
    .trim()
    .min(3, 'Please enter your email or phone number.'),
})

export async function magicLinkAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const rawIdentifier =
    formData.get('identifier') ?? formData.get('email') ?? ''
  const parsed = magicLinkSchema.safeParse({
    identifier: rawIdentifier,
  })

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        'Please enter a valid email or phone number.',
    }
  }

  const resolved = await resolveEmailFromIdentifier(parsed.data.identifier)
  if (!resolved.ok) {
    if (resolved.kind === 'not_found') {
      return {
        message:
          'If an account is linked to this phone number, a magic sign-in link has been sent to its registered email.',
      }
    }
    return { error: resolved.message }
  }

  const nextPath = sanitizeNextPath(formData.get('next')?.toString())
  const baseUrl = await resolveRequestBaseUrl()
  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithOtp({
    email: resolved.email,
    options: {
      emailRedirectTo: `${baseUrl}/auth/callback?next=${encodeURIComponent(nextPath)}`,
    },
  })

  if (error) {
    return { error: error.message }
  }

  return {
    message: resolved.viaPhone
      ? 'Magic sign-in link sent! Check the email inbox linked to your phone number.'
      : 'Magic sign-in link sent! Check your email inbox.',
  }
}

const forgotPasswordSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Please enter your email or phone number.'),
})

const GENERIC_RESET_MESSAGE =
  'If an account matches that email or phone number, we sent a password reset link to its registered email inbox.'

export async function forgotPasswordAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const rawIdentifier =
    formData.get('identifier') ?? formData.get('email') ?? ''
  const parsed = forgotPasswordSchema.safeParse({
    identifier: rawIdentifier,
  })

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        'Please enter a valid email or phone number.',
    }
  }

  const resolved = await resolveEmailFromIdentifier(parsed.data.identifier)
  if (!resolved.ok) {
    if (resolved.kind === 'not_found') {
      return { message: GENERIC_RESET_MESSAGE }
    }
    return { error: resolved.message }
  }

  const nextPath = sanitizeNextPath(formData.get('next')?.toString())
  const resetTarget =
    nextPath && nextPath !== '/groups'
      ? `/reset-password?next=${encodeURIComponent(nextPath)}`
      : '/reset-password'
  const baseUrl = await resolveRequestBaseUrl()
  const supabase = createImplicitAuthClient()

  const { error } = await supabase.auth.resetPasswordForEmail(resolved.email, {
    redirectTo: `${baseUrl}/auth/callback?next=${encodeURIComponent(resetTarget)}`,
  })

  if (error) {
    if (error.status === 429) {
      return {
        error:
          'Too many reset requests right now. Please wait a minute and try again.',
      }
    }
    return { error: error.message }
  }

  return {
    message: resolved.viaPhone
      ? 'Password reset link sent! Check the email inbox linked to your phone number (active for ~10 minutes).'
      : `${GENERIC_RESET_MESSAGE} The link stays active for ~10 minutes.`,
  }
}
