'use client'

import {
  forgotPasswordAction,
  type LoginActionState,
} from '@/app/login/actions'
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
import { ArrowLeft, KeyRound, Loader2 } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useActionState } from 'react'

const initialState: LoginActionState = {}

export function ForgotPasswordForm({
  nextPath,
  defaultIdentifier = '',
}: {
  nextPath: string
  defaultIdentifier?: string
}) {
  const [state, formAction, isPending] = useActionState(
    forgotPasswordAction,
    initialState,
  )

  const loginHref =
    nextPath && nextPath !== '/groups'
      ? `/login?next=${encodeURIComponent(nextPath)}`
      : '/login'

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
        <CardTitle className="text-2xl font-bold">
          Reset your password
        </CardTitle>
        <CardDescription>
          Enter your email or phone number and we&apos;ll send a reset link to
          your registered email inbox. The link stays active for about 10
          minutes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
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

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="next" value={nextPath} />
          <div className="space-y-2">
            <Label htmlFor="reset-identifier">Email or Phone Number</Label>
            <Input
              id="reset-identifier"
              name="identifier"
              type="text"
              defaultValue={defaultIdentifier}
              placeholder="you@example.com or +91 98765 43210"
              autoComplete="username"
              required
            />
          </div>
          <Button
            type="submit"
            className="w-full rounded-full splitsy-btn-gradient border-0 text-white"
            disabled={isPending}
          >
            {isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="mr-2 h-4 w-4" />
            )}
            Send Reset Link
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex flex-col gap-2 text-center text-sm text-muted-foreground">
        <Link
          href={loginHref}
          className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Sign in
        </Link>
      </CardFooter>
    </Card>
  )
}
