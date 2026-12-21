import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { AlertTriangle } from 'lucide-react'
import Link from 'next/link'

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>
}) {
  const { reason } = await searchParams
  const isRecovery = reason === 'recovery'

  return (
    <main className="flex-1 flex items-center justify-center p-4">
      <Card className="w-full max-w-md splity-glass splity-glow rounded-3xl overflow-hidden border-violet-500/20 animate-pop-in">
        <div className="h-1.5 w-full splitsy-spectrum-bar" />
        <CardHeader className="space-y-2 text-center items-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/12 text-destructive">
            <AlertTriangle className="h-6 w-6" />
          </span>
          <CardTitle className="text-2xl font-bold">
            {isRecovery
              ? 'Password Reset Link Expired'
              : 'Authentication Error'}
          </CardTitle>
          <CardDescription>
            {isRecovery
              ? 'We could not verify your password reset link. It may have expired, already been used, or been opened in a different browser.'
              : "We couldn't complete your sign-in request. The verification link may have expired or already been used."}
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-center text-muted-foreground">
          {isRecovery
            ? 'Request a fresh reset link below and open it in the same browser.'
            : 'Please try signing in again or request a fresh confirmation email.'}
        </CardContent>
        <CardFooter className="flex flex-col gap-2">
          {isRecovery && (
            <Button
              asChild
              className="w-full rounded-full splitsy-btn-gradient border-0 text-white"
            >
              <Link href="/forgot-password">Request New Reset Link</Link>
            </Button>
          )}
          <Button
            asChild
            variant={isRecovery ? 'outline' : 'default'}
            className={
              isRecovery
                ? 'w-full rounded-full'
                : 'w-full rounded-full splitsy-btn-gradient border-0 text-white'
            }
          >
            <Link href="/login">Back to Sign In</Link>
          </Button>
        </CardFooter>
      </Card>
    </main>
  )
}
