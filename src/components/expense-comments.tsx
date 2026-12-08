'use client'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/components/ui/use-toast'
import { useActiveUser } from '@/lib/hooks'
import { EXPENSE_COMMENT_MAX } from '@/lib/schemas'
import { formatDate } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { Loader2, MessageSquare, Send, Trash2 } from 'lucide-react'
import { useLocale } from 'next-intl'
import { useState } from 'react'

export function ExpenseComments({
  groupId,
  expenseId,
}: {
  groupId: string
  expenseId: string
}) {
  const [content, setContent] = useState('')
  const locale = useLocale()
  const { toast } = useToast()
  const activeUserId = useActiveUser(groupId)
  const utils = trpc.useUtils()

  const { data: meData } = trpc.me.useQuery()
  const { data, isLoading } = trpc.groups.expenses.comments.list.useQuery({
    expenseId,
  })
  const createComment = trpc.groups.expenses.comments.create.useMutation()
  const deleteComment = trpc.groups.expenses.comments.delete.useMutation()

  const comments = data?.comments ?? []

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = content.trim()
    if (!trimmed) return
    try {
      await createComment.mutateAsync({
        groupId,
        expenseId,
        participantId: activeUserId ?? undefined,
        content: trimmed,
      })
      setContent('')
      await Promise.all([
        utils.groups.expenses.comments.list.invalidate({ expenseId }),
        utils.groups.expenses.invalidate(),
        utils.groups.activities.invalidate(),
      ])
    } catch (err) {
      toast({
        title: 'Could not post comment',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    }
  }

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <MessageSquare className="h-4 w-4" />
          Comments ({comments.length})
        </CardTitle>
        <CardDescription>
          Discuss this expense, add payment references, or leave a note for the
          group.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading comments…</p>
        ) : comments.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No comments yet. Start the conversation below.
          </p>
        ) : (
          <ul className="space-y-3">
            {comments.map((comment) => (
              <li
                key={comment.id}
                className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{comment.authorName}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(comment.createdAt, locale, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                  {(!comment.userId || comment.userId === meData?.user?.id) && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      disabled={deleteComment.isPending}
                      onClick={async () => {
                        await deleteComment.mutateAsync({
                          commentId: comment.id,
                        })
                        await utils.groups.expenses.comments.list.invalidate({
                          expenseId,
                        })
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
                <p className="whitespace-pre-wrap text-foreground">
                  {comment.content}
                </p>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={handleSubmit} className="space-y-2 pt-2">
          <Textarea
            placeholder="Write a comment…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={EXPENSE_COMMENT_MAX}
            rows={2}
            className="text-base"
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={createComment.isPending || !content.trim()}
            >
              {createComment.isPending ? (
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-1.5" />
              )}
              Post comment
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
