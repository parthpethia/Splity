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
import { Loader2, LogOut, Save } from 'lucide-react'
import { useActionState } from 'react'
import { updateProfileAction, type AccountActionState } from './actions'

const initialState: AccountActionState = {}

export function AccountForm({
  email,
  initialFullName,
}: {
  email: string
  initialFullName: string
}) {
  const [state, formAction, isPending] = useActionState(
    updateProfileAction,
    initialState,
  )

  return (
    <Card className="w-full max-w-lg">
      <CardHeader>
        <CardTitle className="text-2xl font-bold">Account Settings</CardTitle>
        <CardDescription>
          Manage your Split Parth profile and session.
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
          <div className="space-y-2">
            <Label htmlFor="account-email">Email</Label>
            <Input id="account-email" type="email" value={email} disabled />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fullName">Full Name</Label>
            <Input
              id="fullName"
              name="fullName"
              type="text"
              defaultValue={initialFullName}
              placeholder="Your name"
              minLength={2}
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save Profile
          </Button>
        </form>
      </CardContent>
      <CardFooter className="border-t pt-4">
        <form action="/auth/signout" method="post" className="w-full">
          <Button type="submit" variant="outline" className="w-full">
            <LogOut className="mr-2 h-4 w-4" />
            Sign out
          </Button>
        </form>
      </CardFooter>
    </Card>
  )
}
