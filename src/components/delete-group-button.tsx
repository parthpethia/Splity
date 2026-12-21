'use client'

import { deleteRecentGroup } from '@/app/groups/recent-groups-helpers'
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
import { useActiveUser } from '@/lib/hooks'
import { trpc } from '@/trpc/client'
import { Loader2, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

type Props = {
  group: { id: string; name: string }
  enableScheduledDeletion?: boolean
  variant?: 'button' | 'icon'
}

export function DeleteGroupButton({
  group,
  enableScheduledDeletion = false,
  variant = 'button',
}: Props) {
  const { mutateAsync } = trpc.groups.delete.useMutation()
  const utils = trpc.useUtils()
  const t = useTranslations('DeleteGroupButton')
  const { toast } = useToast()
  const activeUserId = useActiveUser(group.id)
  const [open, setOpen] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const router = useRouter()

  const nameMatches = inputValue.trim() === group.name.trim()

  const handleDelete = async () => {
    if (isSubmitting || !nameMatches) return
    setIsSubmitting(true)
    try {
      const result = await mutateAsync({
        groupId: group.id,
        groupName: group.name,
        participantId: activeUserId ?? undefined,
      })
      await utils.groups.invalidate()
      setOpen(false)
      if (result?.scheduled) {
        toast({
          title: 'Group scheduled for deletion',
          description: `"${group.name}" is scheduled for deletion.`,
        })
        router.push(`/groups/${group.id}`)
        router.refresh()
      } else {
        deleteRecentGroup({ id: group.id, name: group.name })
        toast({
          title: 'Group deleted',
          description: `"${group.name}" and all its expenses were deleted.`,
        })
        router.push('/groups')
        router.refresh()
      }
    } catch (err) {
      toast({
        title: t('ErrorToast.title'),
        description:
          err instanceof Error && err.message
            ? err.message
            : t('ErrorToast.description'),
        variant: 'destructive',
      })
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSubmitting) {
          setOpen(nextOpen)
          if (!nextOpen) setInputValue('')
        }
      }}
    >
      <DialogTrigger asChild>
        {variant === 'icon' ? (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            title={t('title')}
            aria-label={t('title')}
            className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        ) : (
          <Button type="button" title={t('title')} variant="destructive">
            <Trash2 className="w-4 h-4 mr-2" /> {t('title')}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete &ldquo;{group.name}&rdquo;?</DialogTitle>
          <DialogDescription>
            {enableScheduledDeletion
              ? t('description')
              : 'This permanently deletes the group, all its expenses, balances, and comments for every member. This cannot be undone.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-1">
          <Label htmlFor={`delete-group-confirm-${group.id}`}>
            Type <span className="font-semibold">{group.name}</span> to confirm
          </Label>
          <Input
            id={`delete-group-confirm-${group.id}`}
            value={inputValue}
            placeholder={group.name}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && nameMatches && !isSubmitting) {
                e.preventDefault()
                void handleDelete()
              }
            }}
            disabled={isSubmitting}
          />
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setOpen(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isSubmitting || !nameMatches}
            onClick={() => void handleDelete()}
          >
            {isSubmitting && (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            )}
            {t('title')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
