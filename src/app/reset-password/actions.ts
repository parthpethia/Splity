'use server'

import { sanitizeNextPath } from '@/lib/supabase/redirect'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

export type ResetPasswordActionState = {
  error?: string
  success?: boolean
  nextPath?: string
}

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters.')
      .max(128, 'Password must be 128 characters or fewer.'),
    confirmPassword: z.string(),
    next: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

export async function updatePasswordAction(
  _prevState: ResetPasswordActionState,
  formData: FormData,
): Promise<ResetPasswordActionState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get('password') ?? '',
    confirmPassword: formData.get('confirmPassword') ?? '',
    next: formData.get('next')?.toString(),
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Please check your password.',
    }
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return {
      error:
        'Your password reset session has expired. Please request a new reset link.',
    }
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: parsed.data.password,
  })

  if (updateError) {
    return { error: updateError.message }
  }

  const nextPath = sanitizeNextPath(parsed.data.next)
  revalidatePath('/', 'layout')

  return {
    success: true,
    nextPath,
  }
}
