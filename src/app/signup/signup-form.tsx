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
import { Loader2, UserPlus } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useActionState } from 'react'
import { signupAction, type SignupActionState } from './actions'

const initialState: SignupActionState = {}

export function SignupForm({
  nextPath,
  defaultEmail = '',
}: {
  nextPath: string
  defaultEmail?: string
}) {
  const [state, formAction, isPending] = useActionState(
    signupAction,
    initialState,
  )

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
          Create your free Splitsy account
        </CardTitle>
        <CardDescription>
          Join Splitsy to split bills equally with friends and family — free forever.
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
            <Label htmlFor="fullName">Full Name</Label>
            <Input
              id="fullName"
              name="fullName"
              type="text"
              placeholder="Aarav Mehta"
              autoComplete="name"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={defaultEmail}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phoneNumber">Phone Number *</Label>
            <Input
              id="phoneNumber"
              name="phoneNumber"
              type="tel"
              placeholder="+91 98765 43210"
              autoComplete="tel"
              required
            />
            <p className="text-xs text-muted-foreground">
              Required · You can sign in with either your phone number or email.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              placeholder="At least 6 characters"
              autoComplete="new-password"
              minLength={6}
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
              <UserPlus className="mr-2 h-4 w-4" />
            )}
            Create account
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex flex-col gap-2 text-center text-sm text-muted-foreground">
        <p>
          Already have an account?{' '}
          <Link
            href={`/login?next=${encodeURIComponent(nextPath)}`}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </CardFooter>
    </Card>
  )
}
