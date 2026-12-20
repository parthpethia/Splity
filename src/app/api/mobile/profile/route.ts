import { getProfilesByUserIds } from '@/lib/api'
import { mobileErrorResponse, requireMobileUser } from '@/lib/mobile-api'
import { normalizePhoneNumber } from '@/lib/phone'
import { prisma } from '@/lib/prisma'
import { getSupabaseConfig } from '@/lib/supabase/config'
import { isValidUpiId, normalizeUpiId } from '@/lib/upi'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const updateProfileSchema = z.object({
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
    .nullable()
    .transform((val) => normalizeUpiId(val))
    .refine((val) => val === null || isValidUpiId(val), {
      message:
        'Enter a valid UPI ID (e.g. yourname@okicici or 9876543210@ybl).',
    }),
  phoneNumber: z.string().trim().optional().nullable(),
})

export async function GET() {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const profileMap = await getProfilesByUserIds([auth.user.id])
    const profile = profileMap.get(auth.user.id)

    return NextResponse.json({
      user: {
        ...auth.user,
        fullName: profile?.fullName ?? auth.user.fullName,
        avatarUrl: profile?.avatarUrl ?? null,
        upiId: profile?.upiId ?? null,
        phoneNumber: profile?.phoneNumber ?? null,
      },
    })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Profile GET')
  }
}

export async function PATCH(request: Request) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const body = await request.json()
    const parsed = updateProfileSchema.parse(body)
    const { user } = auth

    const existingRows = await prisma.$queryRaw<
      { phone_number: string | null }[]
    >`
      SELECT phone_number
      FROM public.profiles
      WHERE id = ${user.id}::uuid
      LIMIT 1
    `.catch(() => [] as { phone_number: string | null }[])

    const existingPhone = existingRows[0]?.phone_number ?? null
    const submittedPhoneRaw = parsed.phoneNumber?.trim() ?? ''
    let nextPhone: string | null = existingPhone

    if (existingPhone) {
      if (submittedPhoneRaw.length > 0) {
        const normalizedSubmitted = normalizePhoneNumber(submittedPhoneRaw)
        if (normalizedSubmitted !== existingPhone) {
          return NextResponse.json(
            {
              error:
                'Your phone number has already been set (one-time setup) and cannot be changed.',
            },
            { status: 400 },
          )
        }
      }
    } else if (submittedPhoneRaw.length > 0) {
      const normalizedPhone = normalizePhoneNumber(submittedPhoneRaw)
      if (!normalizedPhone) {
        return NextResponse.json(
          {
            error:
              'Enter a valid 10-digit mobile number or include country code (e.g. +91 98765 43210).',
          },
          { status: 400 },
        )
      }

      const conflictRows = await prisma.$queryRaw<{ id: string }[]>`
        SELECT id::text
        FROM public.profiles
        WHERE phone_number = ${normalizedPhone} AND id <> ${user.id}::uuid
        LIMIT 1
      `
      if (conflictRows.length > 0) {
        return NextResponse.json(
          {
            error:
              'This phone number is already linked to another Splitsy account.',
          },
          { status: 409 },
        )
      }
      nextPhone = normalizedPhone
    }

    // Best-effort sync to Supabase user_metadata using the caller's Bearer JWT
    try {
      const headerStore = await headers()
      const authHeader = headerStore.get('authorization')
      const { url, publishableKey, isConfigured } = getSupabaseConfig()
      if (
        isConfigured &&
        url &&
        publishableKey &&
        authHeader &&
        authHeader.toLowerCase().startsWith('bearer ')
      ) {
        await fetch(`${url.replace(/\/+$/, '')}/auth/v1/user`, {
          method: 'PUT',
          headers: {
            apikey: publishableKey,
            Authorization: authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            data: {
              full_name: parsed.fullName,
              ...(nextPhone ? { phone_number: nextPhone } : {}),
            },
          }),
        })
      }
    } catch (err) {
      console.error('[Mobile Profile PATCH] Supabase metadata sync:', err)
    }

    await prisma.$executeRaw`
      INSERT INTO public.profiles (id, email, full_name, upi_id, phone_number, updated_at)
      VALUES (${user.id}::uuid, ${user.email}, ${parsed.fullName}, ${parsed.upiId}, ${nextPhone}, now())
      ON CONFLICT (id) DO UPDATE
      SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        upi_id = EXCLUDED.upi_id,
        phone_number = COALESCE(public.profiles.phone_number, EXCLUDED.phone_number),
        updated_at = now()
    `

    const profileMap = await getProfilesByUserIds([user.id])
    const updatedProfile = profileMap.get(user.id)

    revalidatePath('/', 'layout')
    return NextResponse.json({
      message: 'Profile settings updated successfully.',
      user: {
        ...user,
        fullName: updatedProfile?.fullName ?? parsed.fullName,
        avatarUrl: updatedProfile?.avatarUrl ?? null,
        upiId: updatedProfile?.upiId ?? parsed.upiId,
        phoneNumber: updatedProfile?.phoneNumber ?? nextPhone,
      },
    })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Profile PATCH')
  }
}
