'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

export type AccountActionState = {
  error?: string
  message?: string
}

const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(100, 'Full name is too long.'),
})

export async function updateProfileAction(
  _prevState: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const parsed = profileSchema.safeParse({
    fullName: formData.get('fullName'),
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

  const { error: authUpdateError } = await supabase.auth.updateUser({
    data: { full_name: parsed.data.fullName },
  })

  if (authUpdateError) {
    return { error: authUpdateError.message }
  }

  // Sync with public.profiles when the profiles table exists.
  const { error: profileError } = await supabase.from('profiles').upsert({
    id: user.id,
    email: user.email,
    full_name: parsed.data.fullName,
    updated_at: new Date().toISOString(),
  })

  if (profileError && profileError.code !== 'PGRST205') {
    return { error: profileError.message }
  }

  revalidatePath('/', 'layout')
  return { message: 'Profile updated successfully.' }
}
