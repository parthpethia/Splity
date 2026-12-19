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
import { Loader2, LogIn, Mail } from 'lucide-react'
import Link from 'next/link'
import { useActionState, useState } from 'react'
import {
  loginAction,
  magicLinkAction,
  type LoginActionState,
} from './actions'

const initialState: LoginActionState = {}

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [mode, setMode] = useState<'password' | 'magic'>('password')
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

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl font-bold">
          Sign in to Splitsy
        </CardTitle>
        <CardDescription>
          Free expense sharing with friends and family across web and Android.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-1">
          <Button
            type="button"
            variant={mode === 'password' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setMode('password')}
          >
            Password
          </Button>
          <Button
            type="button"
            variant={mode === 'magic' ? 'default' : 'ghost'}
            size="sm"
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
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                placeholder="••••••••"
                autoComplete="current-password"
                minLength={6}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={isPending}>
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
              <Label htmlFor="magic-email">Email</Label>
              <Input
                id="magic-email"
                name="email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={isPending}>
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
