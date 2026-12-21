'use client'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createClient } from '@/lib/supabase/client'
import { type EmailOtpType } from '@supabase/supabase-js'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useRef, useState } from 'react'
import { updatePasswordAction, type ResetPasswordActionState } from './actions'

const initialState: ResetPasswordActionState = {}
const inFlightVerifications = new Map<string, Promise<string | null>>()

export function ResetPasswordForm({
  hasInitialSession,
  initialEmail,
  nextPath,
}: {
  hasInitialSession: boolean
  initialEmail: string | null
  nextPath: string
}) {
  const router = useRouter()
  const [sessionReady, setSessionReady] = useState(hasInitialSession)
  const [userEmail, setUserEmail] = useState<string | null>(initialEmail)
  const [checkingLink, setCheckingLink] = useState(!hasInitialSession)
  const [linkError, setLinkError] = useState<string | null>(null)

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const hydratedOnceRef = useRef(false)

  const [state, formAction, isPending] = useActionState(
    updatePasswordAction,
    initialState,
  )

  useEffect(() => {
    if (hasInitialSession || hydratedOnceRef.current) return
    hydratedOnceRef.current = true

    let cancelled = false

    async function hydrateRecoverySession() {
      try {
        const hashParams = new URLSearchParams(
          window.location.hash.replace(/^#/, ''),
        )
        const searchParams = new URLSearchParams(window.location.search)

        const errDesc =
          hashParams.get('error_description') ||
          hashParams.get('error') ||
          searchParams.get('error_description') ||
          searchParams.get('error')

        if (errDesc) {
          if (!cancelled) {
            setLinkError(errDesc)
            setCheckingLink(false)
          }
          return
        }

        const supabase = createClient()
        const accessToken = hashParams.get('access_token')
        const refreshToken = hashParams.get('refresh_token')
        const code = searchParams.get('code')
        const tokenHash = searchParams.get('token_hash')
        const type = searchParams.get('type') as EmailOtpType | null

        if (accessToken && refreshToken) {
          const key = `session:${accessToken.slice(0, 24)}`
          let promise = inFlightVerifications.get(key)
          if (!promise) {
            promise = supabase.auth
              .setSession({
                access_token: accessToken,
                refresh_token: refreshToken,
              })
              .then(({ data, error }) => {
                if (error || !data.user) {
                  throw error ?? new Error('Invalid or expired recovery link.')
                }
                return data.user.email ?? null
              })
            inFlightVerifications.set(key, promise)
          }
          const verifiedEmail = await promise
          window.history.replaceState(
            null,
            '',
            window.location.pathname + window.location.search,
          )
          if (!cancelled) {
            setUserEmail(verifiedEmail)
            setSessionReady(true)
            setCheckingLink(false)
            router.refresh()
          }
          return
        }

        if (code) {
          const key = `code:${code}`
          let promise = inFlightVerifications.get(key)
          if (!promise) {
            promise = supabase.auth
              .exchangeCodeForSession(code)
              .then(({ data, error }) => {
                if (error || !data.user) {
                  throw error ?? new Error('Invalid or expired recovery link.')
                }
                return data.user.email ?? null
              })
            inFlightVerifications.set(key, promise)
          }
          const verifiedEmail = await promise
          searchParams.delete('code')
          const cleanSearch = searchParams.toString()
          window.history.replaceState(
            null,
            '',
            window.location.pathname + (cleanSearch ? `?${cleanSearch}` : ''),
          )
          if (!cancelled) {
            setUserEmail(verifiedEmail)
            setSessionReady(true)
            setCheckingLink(false)
            router.refresh()
          }
          return
        }

        if (tokenHash && type) {
          const key = `otp:${type}:${tokenHash}`
          let promise = inFlightVerifications.get(key)
          if (!promise) {
            promise = supabase.auth
              .verifyOtp({
                type,
                token_hash: tokenHash,
              })
              .then(({ data, error }) => {
                if (error || !data.user) {
                  throw error ?? new Error('Invalid or expired recovery link.')
                }
                return data.user.email ?? null
              })
            inFlightVerifications.set(key, promise)
          }
          const verifiedEmail = await promise
          searchParams.delete('token_hash')
          searchParams.delete('type')
          const cleanSearch = searchParams.toString()
          window.history.replaceState(
            null,
            '',
            window.location.pathname + (cleanSearch ? `?${cleanSearch}` : ''),
          )
          if (!cancelled) {
            setUserEmail(verifiedEmail)
            setSessionReady(true)
            setCheckingLink(false)
            router.refresh()
          }
          return
        }

        const { data } = await supabase.auth.getUser()
        if (data.user) {
          if (!cancelled) {
            setUserEmail(data.user.email ?? null)
            setSessionReady(true)
            setCheckingLink(false)
          }
          return
        }

        if (!cancelled) {
          setLinkError(
            'This password reset link is missing, expired, or has already been used.',
          )
          setCheckingLink(false)
        }
      } catch (err) {
        if (!cancelled) {
          setLinkError(
            err instanceof Error
              ? err.message
              : 'Could not verify your password reset link.',
          )
          setCheckingLink(false)
        }
      }
    }

    hydrateRecoverySession()
    return () => {
      cancelled = true
    }
  }, [hasInitialSession, router])

  useEffect(() => {
    if (state.success) {
      router.refresh()
    }
  }, [state.success, router])

  const forgotHref =
    nextPath && nextPath !== '/groups'
      ? `/forgot-password?next=${encodeURIComponent(nextPath)}`
      : '/forgot-password'

  if (checkingLink) {
    return (
      <Card className="w-full max-w-md splity-glass splity-glow rounded-3xl overflow-hidden border-violet-500/20 animate-pop-in">
        <div className="h-1.5 w-full splitsy-spectrum-bar" />
        <CardContent className="py-12 flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="font-semibold">Verifying your reset link…</p>
          <p className="text-sm text-muted-foreground">
            Just a moment while we confirm your recovery session.
          </p>
        </CardContent>
      </Card>
    )
  }

  if (state.success) {
    const targetPath = state.nextPath || nextPath || '/groups'
    return (
      <Card className="w-full max-w-md splity-glass splity-glow rounded-3xl overflow-hidden border-violet-500/20 animate-pop-in">
        <div className="h-1.5 w-full splitsy-spectrum-bar" />
        <CardHeader className="space-y-2 text-center items-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-300">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <CardTitle className="text-2xl font-bold">
            Password updated!
          </CardTitle>
          <CardDescription>
            Your new Splitsy password is saved and you&apos;re signed in.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            asChild
            className="w-full rounded-full splitsy-btn-gradient border-0 text-white"
          >
            <Link href={targetPath}>
              Continue to Splitsy
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (!sessionReady) {
    return (
      <Card className="w-full max-w-md splity-glass splity-glow rounded-3xl overflow-hidden border-violet-500/20 animate-pop-in">
        <div className="h-1.5 w-full splitsy-spectrum-bar" />
        <CardHeader className="space-y-2 text-center items-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/12 text-destructive">
            <AlertTriangle className="h-6 w-6" />
          </span>
          <CardTitle className="text-2xl font-bold">
            Reset link unavailable
          </CardTitle>
          <CardDescription>
            {linkError ??
              'This password reset link is invalid, expired, or was opened on another browser.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            asChild
            className="w-full rounded-full splitsy-btn-gradient border-0 text-white"
          >
            <Link href={forgotHref}>Request a new reset link</Link>
          </Button>
          <Button asChild variant="outline" className="w-full rounded-full">
            <Link href="/login">Back to Sign in</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword
  const canSubmit =
    !isPending && password.length >= 6 && password === confirmPassword

  return (
    <Card className="w-full max-w-md splity-glass splity-glow rounded-3xl overflow-hidden border-violet-500/20 animate-pop-in">
      <div className="h-1.5 w-full splitsy-spectrum-bar" />
      <CardHeader className="space-y-2 text-center items-center">
        <Image
          src="/splitsy-logo.png"
          alt="Splitsy"
          width={52}
          height={52}
          className="h-12 w-12 object-contain"
        />
        <CardTitle className="text-2xl font-bold">Set a new password</CardTitle>
        <CardDescription>
          {userEmail
            ? `Choose a new password for ${userEmail}.`
            : 'Choose a strong password for your Splitsy account.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {state.error && (
          <Alert variant="destructive">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="next" value={nextPath} />
          <div className="space-y-2">
            <Label htmlFor="new-password">New Password</Label>
            <div className="relative">
              <Input
                id="new-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                autoComplete="new-password"
                minLength={6}
                maxLength={128}
                className="pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm-password">Confirm New Password</Label>
            <div className="relative">
              <Input
                id="confirm-password"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
                minLength={6}
                maxLength={128}
                className="pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword ? 'Hide password' : 'Show password'
                }
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {passwordsMismatch && (
              <p className="text-xs text-destructive">
                Passwords do not match.
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full rounded-full splitsy-btn-gradient border-0 text-white"
            disabled={!canSubmit}
          >
            {isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Lock className="mr-2 h-4 w-4" />
            )}
            Save New Password
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex flex-col gap-2 text-center text-sm text-muted-foreground">
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Back to Sign in
        </Link>
      </CardFooter>
    </Card>
  )
}
