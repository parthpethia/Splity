import { getProfilesByUserIds, linkUserInvitesByEmail } from '@/lib/api'
import { mobileErrorResponse } from '@/lib/mobile-api'
import { looksLikePhoneInput, normalizePhoneNumber } from '@/lib/phone'
import { prisma } from '@/lib/prisma'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { resolveRequestBaseUrl } from '@/lib/request-base-url'
import { createImplicitAuthClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const emailSchema = z.string().trim().email()

const requestSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('sign_in'),
    identifier: z
      .string()
      .trim()
      .min(3, 'Please enter your email or phone number.'),
    password: z.string().min(6, 'Password must be at least 6 characters.'),
  }),
  z.object({
    action: z.literal('sign_up'),
    fullName: z.string().trim().min(2, 'Please enter your name.').max(100),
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
  }),
  z.object({
    action: z.literal('magic_link'),
    identifier: z
      .string()
      .trim()
      .min(3, 'Please enter your email or phone number.'),
  }),
  z.object({
    action: z.literal('forgot_password'),
    identifier: z
      .string()
      .trim()
      .min(3, 'Please enter your email or phone number.'),
  }),
])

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

function createAnonSupabaseClient() {
  return createImplicitAuthClient()
}

export async function POST(request: Request) {
  const ip = getClientIp(request)
  const rate = await checkRateLimit({
    key: `mobile_auth:${ip}`,
    limit: 20,
    windowSec: 60,
  })
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many authentication attempts. Please try again shortly.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSec) },
      },
    )
  }

  try {
    const body = await request.json()
    const parsed = requestSchema.parse(body)
    const supabase = createAnonSupabaseClient()

    if (parsed.action === 'sign_in') {
      const resolved = await resolveEmailFromIdentifier(parsed.identifier)
      if (!resolved.ok) {
        return NextResponse.json({ error: resolved.message }, { status: 401 })
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: resolved.email,
        password: parsed.password,
      })

      if (error || !data.session || !data.user) {
        return NextResponse.json(
          {
            error: resolved.viaPhone
              ? 'Invalid phone number or password.'
              : error?.message || 'Sign in failed.',
          },
          { status: 401 },
        )
      }

      if (data.user.email) {
        await linkUserInvitesByEmail(data.user.id, data.user.email).catch((err) => {
          console.error('[Mobile Auth] Invite link error:', err)
        })
      }

      const profiles: Awaited<ReturnType<typeof getProfilesByUserIds>> =
        await getProfilesByUserIds([data.user.id]).catch(() => new Map())
      const profile = profiles.get(data.user.id)
      const metaFullName =
        (data.user.user_metadata?.full_name as string | undefined) ??
        (data.user.user_metadata?.name as string | undefined) ??
        null

      return NextResponse.json({
        session: {
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
          expiresAt: data.session.expires_at ?? 0,
          user: {
            id: data.user.id,
            email: data.user.email ?? resolved.email,
            fullName: profile?.fullName ?? metaFullName,
            avatarUrl: profile?.avatarUrl ?? null,
            upiId: profile?.upiId ?? null,
            phoneNumber: profile?.phoneNumber ?? null,
          },
        },
      })
    }

    if (parsed.action === 'sign_up') {
      const existingPhoneRows = await prisma.$queryRaw<{ id: string }[]>`
        SELECT id::text
        FROM public.profiles
        WHERE phone_number = ${parsed.phoneNumber}
        LIMIT 1
      `.catch(() => [] as { id: string }[])

      if (existingPhoneRows.length > 0) {
        return NextResponse.json(
          {
            error:
              'An account with this phone number already exists. Please sign in instead.',
          },
          { status: 409 },
        )
      }

      const baseUrl = await resolveRequestBaseUrl()
      const { data, error } = await supabase.auth.signUp({
        email: parsed.email.toLowerCase(),
        password: parsed.password,
        options: {
          data: {
            full_name: parsed.fullName,
            phone_number: parsed.phoneNumber,
          },
          emailRedirectTo: `${baseUrl}/auth/callback?next=%2Fgroups`,
        },
      })

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 })
      }

      const isNewlyCreatedUser =
        Boolean(data.user?.id) && (data.user?.identities?.length ?? 1) > 0

      if (isNewlyCreatedUser && data.user?.id) {
        await prisma.$executeRaw`
          INSERT INTO public.profiles (id, email, full_name, phone_number, updated_at)
          VALUES (${data.user.id}::uuid, ${parsed.email.toLowerCase()}, ${parsed.fullName}, ${parsed.phoneNumber}, now())
          ON CONFLICT (id) DO UPDATE
          SET
            phone_number = COALESCE(public.profiles.phone_number, EXCLUDED.phone_number),
            full_name = COALESCE(public.profiles.full_name, EXCLUDED.full_name),
            email = COALESCE(public.profiles.email, EXCLUDED.email),
            updated_at = now()
        `.catch((err) => {
          console.error('[Mobile Auth] Profile sync error on signup:', err)
        })

        // Only auto-link once email is actually confirmed.
        if (data.user.email && data.user.email_confirmed_at) {
          await linkUserInvitesByEmail(data.user.id, data.user.email).catch(
            (err) => {
              console.error('[Mobile Auth] Invite link error on signup:', err)
            },
          )
        }
      }

      if (data.session && data.user) {
        return NextResponse.json({
          session: {
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
            expiresAt: data.session.expires_at ?? 0,
            user: {
              id: data.user.id,
              email: data.user.email ?? parsed.email.toLowerCase(),
              fullName: parsed.fullName,
              avatarUrl: null,
              upiId: null,
              phoneNumber: parsed.phoneNumber,
            },
          },
        })
      }

      return NextResponse.json({
        message: isNewlyCreatedUser
          ? 'Account created! Check your email to confirm your account before signing in.'
          : 'Check your email inbox or sign in if you already have an account.',
      })
    }

    if (parsed.action === 'forgot_password') {
      const resolved = await resolveEmailFromIdentifier(parsed.identifier)
      if (!resolved.ok) {
        if (resolved.kind === 'not_found') {
          return NextResponse.json({
            message:
              'If an account matches that email or phone number, a password reset link has been sent to its registered email.',
          })
        }
        return NextResponse.json({ error: resolved.message }, { status: 400 })
      }

      const baseUrl = await resolveRequestBaseUrl()
      const { error } = await supabase.auth.resetPasswordForEmail(
        resolved.email,
        {
          redirectTo: `${baseUrl}/auth/callback?next=${encodeURIComponent('/reset-password')}`,
        },
      )

      if (error) {
        if (error.status === 429) {
          return NextResponse.json(
            {
              error:
                'Too many reset requests right now. Please wait a minute and try again.',
            },
            { status: 429 },
          )
        }
        return NextResponse.json({ error: error.message }, { status: 400 })
      }

      return NextResponse.json({
        message: resolved.viaPhone
          ? 'Password reset link sent! Check the email inbox linked to your phone number (active for ~10 minutes).'
          : 'Password reset link sent! Check your email inbox (active for ~10 minutes).',
      })
    }

    // magic_link
    const resolved = await resolveEmailFromIdentifier(parsed.identifier)
    if (!resolved.ok) {
      if (resolved.kind === 'not_found') {
        return NextResponse.json({
          message:
            'If an account is linked to this phone number, a magic sign-in link has been sent to its registered email.',
        })
      }
      return NextResponse.json({ error: resolved.message }, { status: 400 })
    }

    const baseUrl = await resolveRequestBaseUrl()
    const { error } = await supabase.auth.signInWithOtp({
      email: resolved.email,
      options: {
        emailRedirectTo: `${baseUrl}/auth/callback?next=%2Fgroups`,
      },
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({
      message: resolved.viaPhone
        ? 'Magic sign-in link sent! Check the email inbox linked to your phone number.'
        : 'Magic sign-in link sent! Check your email inbox.',
    })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Auth')
  }
}
