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
import { Eye, EyeOff, Loader2, LogIn, Mail } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useActionState, useState } from 'react'
import { loginAction, magicLinkAction, type LoginActionState } from './actions'

const initialState: LoginActionState = {}

export function LoginForm({
  nextPath,
  defaultIdentifier = '',
}: {
  nextPath: string
  defaultIdentifier?: string
}) {
  const [mode, setMode] = useState<'password' | 'magic'>('password')
  const [identifier, setIdentifier] = useState(defaultIdentifier)
  const [showPassword, setShowPassword] = useState(false)
  const [passwordState, passwordFormAction, isPasswordPending] = useActionState(
    loginAction,
    initialState,
  )
  const [magicState, magicFormAction, isMagicPending] = useActionState(
    magicLinkAction,
    initialState,
  )

  const state = mode === 'password' ? passwordState : magicState
  const isPending = mode === 'password' ? isPasswordPending : isMagicPending

  const forgotParams = new URLSearchParams()
  if (nextPath && nextPath !== '/groups') {
    forgotParams.set('next', nextPath)
  }
  if (identifier.trim()) {
    forgotParams.set('identifier', identifier.trim())
  }
  const forgotHref = forgotParams.toString()
    ? `/forgot-password?${forgotParams.toString()}`
    : '/forgot-password'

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
        <CardTitle className="text-2xl font-bold">Sign in to Splitsy</CardTitle>
        <CardDescription>
          Sign in with your phone number or email across web and Android.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
          <Button
            type="button"
            variant={mode === 'password' ? 'default' : 'ghost'}
            size="sm"
            className="rounded-lg"
            onClick={() => setMode('password')}
          >
            Password
          </Button>
          <Button
            type="button"
            variant={mode === 'magic' ? 'default' : 'ghost'}
            size="sm"
            className="rounded-lg"
            onClick={() => setMode('magic')}
          >
            Magic Link
          </Button>
        </div>

        {state.error && (
          <Alert variant="destructive">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}

        {state.message && (
          <Alert>
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        )}

        {mode === 'password' ? (
          <form action={passwordFormAction} className="space-y-4">
            <input type="hidden" name="next" value={nextPath} />
            <div className="space-y-2">
              <Label htmlFor="identifier">Email or Phone Number</Label>
              <Input
                id="identifier"
                name="identifier"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or +91 98765 43210"
                autoComplete="username"
                required
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="password">Password</Label>
                <Link
                  href={forgotHref}
                  className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  minLength={6}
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
            <Button
              type="submit"
              className="w-full rounded-full splitsy-btn-gradient border-0 text-white"
              disabled={isPending}
            >
              {isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="mr-2 h-4 w-4" />
              )}
              Sign in
            </Button>
          </form>
        ) : (
          <form action={magicFormAction} className="space-y-4">
            <input type="hidden" name="next" value={nextPath} />
            <div className="space-y-2">
              <Label htmlFor="magic-identifier">Email or Phone Number</Label>
              <Input
                id="magic-identifier"
                name="identifier"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or +91 98765 43210"
                autoComplete="username"
                required
              />
              <p className="text-xs text-muted-foreground">
                We&apos;ll send the magic sign-in link to your registered email
                inbox.
              </p>
            </div>
            <Button
              type="submit"
              className="w-full rounded-full splitsy-btn-gradient border-0 text-white"
              disabled={isPending}
            >
              {isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Mail className="mr-2 h-4 w-4" />
              )}
              Send Magic Link
            </Button>
          </form>
        )}
      </CardContent>
      <CardFooter className="flex flex-col gap-2 text-center text-sm text-muted-foreground">
        <p>
          Don&apos;t have an account?{' '}
          <Link
            href={`/signup?next=${encodeURIComponent(nextPath)}`}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </CardFooter>
    </Card>
  )
}
