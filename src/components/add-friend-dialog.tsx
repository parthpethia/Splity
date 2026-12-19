'use client'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import { trpc } from '@/trpc/client'
import { Loader2, UserPlus } from 'lucide-react'
import { useState } from 'react'

export function AddFriendDialog({
  onAdded,
  triggerVariant = 'outline',
}: {
  onAdded?: () => void
  triggerVariant?: 'default' | 'outline' | 'secondary'
}) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const addFriend = trpc.friends.add.useMutation()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (name.trim().length < 2) {
      toast({
        title: 'Enter a valid name',
        description: 'Friend name must be at least 2 characters.',
        variant: 'destructive',
      })
      return
    }
    try {
      const result = await addFriend.mutateAsync({
        name: name.trim(),
        email: email.trim() || undefined,
      })
      await utils.friends.list.invalidate()
      const cleanEmail = email.trim()
      if (result.friend.friendUserId) {
        toast({
          title: 'Friend added & linked',
          description: `${name.trim()} is already on Splitsy and has been linked.`,
        })
      } else if (result.inviteResult?.sent) {
        toast({
          title: 'Friend added & invited',
          description: `An invite email was sent to ${cleanEmail}.`,
        })
      } else if (cleanEmail && result.inviteResult && !result.inviteResult.sent) {
        toast({
          title: 'Friend added (invite not sent)',
          description:
            result.inviteResult.reason ??
            `${name.trim()} was added, but the invite email could not be sent.`,
        })
      } else {
        toast({
          title: 'Friend added',
          description: `${name.trim()} is now in your Friends list.`,
        })
      }
      setName('')
      setEmail('')
      setOpen(false)
      onAdded?.()
    } catch (err) {
      toast({
        title: 'Could not add friend',
        description:
          err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant={triggerVariant}
          size="sm"
          className="gap-1.5 rounded-full"
        >
          <UserPlus className="h-4 w-4" />
          Add friend
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a friend or family member</DialogTitle>
          <DialogDescription>
            Track 1-on-1 shared expenses and quickly include them in new groups.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="friend-name">Name</Label>
            <Input
              id="friend-name"
              placeholder="e.g. Priya Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              minLength={2}
              maxLength={50}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="friend-email">Email (optional)</Label>
            <Input
              id="friend-email"
              type="email"
              placeholder="friend@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              If they already use Splitsy, balances link automatically. Otherwise,
              we&apos;ll email them an invite link to create an account.
            </p>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={addFriend.isPending}>
              {addFriend.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Add friend
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
