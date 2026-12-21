import { DeleteGroupButton } from '@/components/delete-group-button'
import { GROUP_TYPE_OPTIONS } from '@/components/group-type-badge'
import { SubmitButton } from '@/components/submit-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/components/ui/use-toast'
import { Locale } from '@/i18n/request'
import { useAnalytics } from '@/lib/analytics/context'
import { getGroup } from '@/lib/api'
import { defaultCurrencyList, getCurrency } from '@/lib/currency'
import { getGroupAdminUserId } from '@/lib/group-admin'
import {
  GROUP_INFORMATION_MAX,
  GroupFormInput,
  groupFormSchema,
  GroupFormValues,
  GroupType,
} from '@/lib/schemas'
import { zodResolver } from '@hookform/resolvers/zod'
import { trpc } from '@/trpc/client'
import { Mail, Plus, Save, ShieldCheck, Trash2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { CurrencySelector } from './currency-selector'
import { Textarea } from './ui/textarea'

export type Props = {
  group?: NonNullable<Awaited<ReturnType<typeof getGroup>>>
  onSubmit: (
    groupFormValues: GroupFormValues,
    participantId?: string,
  ) => Promise<void>
  protectedParticipantIds?: string[]
  /** Resolved on the server, since the runtime variable is not public. */
  defaultCurrencyCode?: string
  /** Whether to offer deleting the group (ENABLE_GROUP_DELETION). */
  enableGroupDeletion?: boolean
}

export function GroupForm({
  group,
  onSubmit,
  protectedParticipantIds = [],
  defaultCurrencyCode = 'INR',
  enableGroupDeletion = false,
}: Props) {
  const locale = useLocale()
  const t = useTranslations('GroupForm')
  const form = useForm<GroupFormInput, any, GroupFormValues>({
    resolver: zodResolver(groupFormSchema),
    defaultValues: group
      ? {
          name: group.name,
          information: group.information ?? '',
          currency: group.currency ?? '',
          currencyCode: group.currencyCode ?? '',
          groupType: (group.groupType as GroupType) ?? 'other',
          simplifyDebts: group.simplifyDebts ?? true,
          participants: group.participants,
        }
      : {
          name: '',
          information: '',
          currency: '₹',
          currencyCode: defaultCurrencyCode, // TODO: derive from the locale when not configured
          groupType: 'other',
          simplifyDebts: true,
          participants: [
            { name: t('Participants.John') },
            { name: t('Participants.Jane') },
            { name: t('Participants.Jack') },
          ],
        },
  })
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'participants',
    keyName: 'key',
  })
  const sendEvent = useAnalytics()
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const { data: meData } = trpc.me.useQuery()
  const { data: friendsData } = trpc.friends.list.useQuery()
  const inviteParticipant = trpc.groups.inviteParticipant.useMutation()
  const [invitingId, setInvitingId] = useState<string | null>(null)
  const [didPrefillMe, setDidPrefillMe] = useState(false)
  const adminUserId = group ? getGroupAdminUserId(group) : meData?.user?.id ?? null

  const [activeUser, setActiveUser] = useState<string | null>(null)
  useEffect(() => {
    if (!group && !didPrefillMe && meData?.user) {
      const myName =
        meData.user.fullName ||
        meData.user.email?.split('@')[0] ||
        'You'
      const currentParticipants = form.getValues('participants')
      if (
        currentParticipants.length >= 1 &&
        currentParticipants[0].name === t('Participants.John')
      ) {
        form.setValue('participants.0', {
          name: myName,
          email: meData.user.email ?? '',
          userId: meData.user.id,
        })
        setActiveUser(myName)
      }
      setDidPrefillMe(true)
    }
  }, [group, didPrefillMe, meData, form, t])

  useEffect(() => {
    if (activeUser === null) {
      const currentActiveUser =
        fields.find(
          (f) => f.id === localStorage.getItem(`${group?.id}-activeUser`),
        )?.name || t('Settings.ActiveUserField.none')
      setActiveUser(currentActiveUser)
    }
  }, [t, activeUser, fields, group?.id])

  const updateActiveUser = () => {
    if (!activeUser) return
    if (group?.id) {
      const participant = group.participants.find((p) => p.name === activeUser)
      if (participant?.id) {
        localStorage.setItem(`${group.id}-activeUser`, participant.id)
      } else {
        localStorage.setItem(`${group.id}-activeUser`, activeUser)
      }
    } else {
      localStorage.setItem('newGroup-activeUser', activeUser)
    }
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(async (values) => {
          if (group) {
            sendEvent(
              { event: 'group: update', props: {} },
              `/groups/${group.id}/edit`,
            )
          } else {
            sendEvent({ event: 'group: create', props: {} }, `/groups`)
          }
          await onSubmit(
            values,
            group?.participants.find((p) => p.name === activeUser)?.id ??
              undefined,
          )
        })}
      >
        <Card className="mb-4">
          <CardHeader>
            <CardTitle>{t('title')}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('NameField.label')}</FormLabel>
                  <FormControl>
                    <Input
                      className="text-base"
                      placeholder={t('NameField.placeholder')}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    {t('NameField.description')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="currencyCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('CurrencyCodeField.label')}</FormLabel>
                  <CurrencySelector
                    currencies={defaultCurrencyList(
                      locale as Locale,
                      t('CurrencyCodeField.customOption'),
                    )}
                    defaultValue={form.watch(field.name) ?? ''}
                    onValueChange={(newCurrency) => {
                      field.onChange(newCurrency)
                      const currency = getCurrency(newCurrency)
                      if (
                        currency.code.length ||
                        form.getFieldState('currency').isTouched
                      )
                        form.setValue('currency', currency.symbol, {
                          shouldValidate: true,
                          shouldTouch: true,
                          shouldDirty: true,
                        })
                    }}
                    isLoading={false}
                  />
                  <FormDescription>
                    {t(
                      group
                        ? 'CurrencyCodeField.editDescription'
                        : 'CurrencyCodeField.createDescription',
                    )}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="currency"
              render={({ field }) => (
                <FormItem hidden={!!form.watch('currencyCode')?.length}>
                  <FormLabel>{t('CurrencyField.label')}</FormLabel>
                  <FormControl>
                    <Input
                      className="text-base"
                      placeholder={t('CurrencyField.placeholder')}
                      max={5}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    {t('CurrencyField.description')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="groupType"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Group type</FormLabel>
                  <div className="flex flex-wrap gap-2">
                    {GROUP_TYPE_OPTIONS.map(({ value, label, Icon }) => {
                      const active = (field.value ?? 'other') === value
                      return (
                        <Button
                          key={value}
                          type="button"
                          size="sm"
                          variant={active ? 'default' : 'outline'}
                          className="gap-1.5"
                          onClick={() => field.onChange(value)}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {label}
                        </Button>
                      )
                    })}
                  </div>
                </FormItem>
              )}
            />

            <div className="sm:col-span-2">
              <FormField
                control={form.control}
                name="information"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('InformationField.label')}</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={2}
                        className="text-base"
                        maxLength={GROUP_INFORMATION_MAX}
                        {...field}
                        placeholder={t('InformationField.placeholder')}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="mb-4">
          <CardHeader>
            <CardTitle>{t('Participants.title')}</CardTitle>
            <CardDescription>{t('Participants.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {fields.map((item, index) => {
                const existingParticipant = group?.participants.find(
                  (p) => p.id === item.id,
                )
                const isAdminMember = Boolean(
                  adminUserId && existingParticipant?.userId === adminUserId,
                )
                const isLinkedMember = Boolean(existingParticipant?.userId)
                const currentEmail = form.watch(`participants.${index}.email`)

                return (
                  <li
                    key={item.key}
                    className="rounded-lg border bg-muted/20 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-medium text-muted-foreground">
                          Member #{index + 1}
                        </span>
                        {isAdminMember && (
                          <Badge
                            variant="secondary"
                            className="gap-1 text-[11px] bg-violet-500/15 text-violet-700 dark:text-violet-300"
                          >
                            <ShieldCheck className="h-3 w-3" />
                            Admin
                          </Badge>
                        )}
                        {existingParticipant && !isAdminMember && (
                          <Badge variant="outline" className="text-[11px]">
                            {isLinkedMember
                              ? 'On Splitsy'
                              : existingParticipant.email
                                ? 'Invite pending'
                                : 'Unlinked'}
                          </Badge>
                        )}
                      </div>
                      {existingParticipant &&
                        !isLinkedMember &&
                        existingParticipant.email && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs gap-1"
                            disabled={
                              inviteParticipant.isPending &&
                              invitingId === existingParticipant.id
                            }
                            onClick={async () => {
                              if (!group) return
                              setInvitingId(existingParticipant.id)
                              try {
                                const res =
                                  await inviteParticipant.mutateAsync({
                                    groupId: group.id,
                                    participantId: existingParticipant.id,
                                  })
                                const r = res.inviteResult
                                if ('alreadyJoined' in r && r.alreadyJoined) {
                                  toast({
                                    title: 'Member linked!',
                                    description: r.reason,
                                  })
                                  await utils.groups.invalidate()
                                } else if (r.sent) {
                                  toast({
                                    title: 'Invite sent',
                                    description: `Emailed ${existingParticipant.email} a link to join "${group.name}".`,
                                  })
                                } else {
                                  toast({
                                    title: 'Invite link ready',
                                    description:
                                      r.reason ??
                                      'Share the group invite link with them directly.',
                                  })
                                }
                              } catch (err) {
                                toast({
                                  title: 'Could not invite member',
                                  description:
                                    err instanceof Error
                                      ? err.message
                                      : 'Please try again.',
                                  variant: 'destructive',
                                })
                              } finally {
                                setInvitingId(null)
                              }
                            }}
                          >
                            <Mail className="h-3 w-3" />
                            Invite
                          </Button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <FormField
                        control={form.control}
                        name={`participants.${index}.name`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="sr-only">
                              Participant #{index + 1} name
                            </FormLabel>
                            <FormControl>
                              <Input
                                className="text-base"
                                {...field}
                                placeholder={t('Participants.new')}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="flex gap-2">
                        <FormField
                          control={form.control}
                          name={`participants.${index}.email`}
                          render={({ field }) => (
                            <FormItem className="flex-1">
                              <FormLabel className="sr-only">
                                Participant #{index + 1} email
                              </FormLabel>
                              <FormControl>
                                <Input
                                  type="email"
                                  className="text-base"
                                  disabled={isLinkedMember}
                                  placeholder="Email (optional, for invite)"
                                  value={field.value ?? ''}
                                  onChange={field.onChange}
                                  onBlur={field.onBlur}
                                  name={field.name}
                                  ref={field.ref}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        {item.id &&
                        (protectedParticipantIds.includes(item.id) ||
                          isAdminMember) ? (
                          <HoverCard>
                            <HoverCardTrigger>
                              <Button
                                variant="ghost"
                                className="text-destructive-"
                                type="button"
                                size="icon"
                                disabled
                              >
                                <Trash2 className="w-4 h-4 text-destructive opacity-50" />
                              </Button>
                            </HoverCardTrigger>
                            <HoverCardContent align="end" className="text-sm">
                              {isAdminMember
                                ? 'The group admin cannot be removed.'
                                : t('Participants.protectedParticipant')}
                            </HoverCardContent>
                          </HoverCard>
                        ) : (
                          <Button
                            variant="ghost"
                            className="text-destructive shrink-0"
                            onClick={() => remove(index)}
                            type="button"
                            size="icon"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                    {!isLinkedMember && currentEmail && !existingParticipant && (
                      <p className="text-[11px] text-muted-foreground">
                        Will auto-link if registered, or receive an email invite on save.
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          </CardContent>
          <CardFooter className="flex flex-col items-start gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                append({ name: '' })
              }}
              type="button"
            >
              {t('Participants.add')}
            </Button>
            {friendsData && friendsData.friends.length > 0 && (
              <div className="space-y-1.5 w-full">
                <p className="text-xs text-muted-foreground">
                  Quick add from your Friends:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {friendsData.friends.map((friend) => {
                    const alreadyAdded = form
                      .watch('participants')
                      .some(
                        (p) =>
                          p.name.toLowerCase() === friend.name.toLowerCase(),
                      )
                    return (
                      <Button
                        key={friend.id}
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={alreadyAdded}
                        className="h-7 text-xs gap-1"
                        onClick={() =>
                          append({
                            name: friend.name,
                            email: friend.email ?? '',
                            userId: friend.friendUserId ?? undefined,
                          })
                        }
                      >
                        <Plus className="h-3 w-3" />
                        {friend.name}
                      </Button>
                    )
                  })}
                </div>
              </div>
            )}
          </CardFooter>
        </Card>

        <Card className="mb-4">
          <CardHeader>
            <CardTitle>{t('Settings.title')}</CardTitle>
            <CardDescription>{t('Settings.description')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormField
              control={form.control}
              name="simplifyDebts"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-lg border p-3">
                  <FormControl>
                    <Checkbox
                      checked={field.value ?? true}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Simplify group debts</FormLabel>
                    <FormDescription>
                      Automatically combines debts to minimize the number of
                      payments between group members.
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />
            <div className="grid sm:grid-cols-2 gap-4">
              {activeUser !== null && (
                <FormItem>
                  <FormLabel>{t('Settings.ActiveUserField.label')}</FormLabel>
                  <FormControl>
                    <Select
                      onValueChange={(value) => {
                        setActiveUser(value)
                      }}
                      value={activeUser}
                    >
                      <SelectTrigger>
                        <SelectValue
                          placeholder={t(
                            'Settings.ActiveUserField.placeholder',
                          )}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {[
                          { name: t('Settings.ActiveUserField.none') },
                          ...form.watch('participants'),
                        ]
                          .filter((item) => item.name.length > 0)
                          .map(({ name }) => (
                            <SelectItem key={name} value={name}>
                              {name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormDescription>
                    {t('Settings.ActiveUserField.description')}
                  </FormDescription>
                </FormItem>
              )}
            </div>
          </CardContent>
        </Card>
        <div className="flex mt-4 gap-2">
          <SubmitButton
            loadingContent={t(group ? 'Settings.saving' : 'Settings.creating')}
            onClick={updateActiveUser}
          >
            <Save className="w-4 h-4 mr-2" />{' '}
            {t(group ? 'Settings.save' : 'Settings.create')}
          </SubmitButton>
          {!group && (
            <Button variant="ghost" asChild>
              <Link href="/groups">{t('Settings.cancel')}</Link>
            </Button>
          )}
        </div>
      </form>

      {group && !group.deleteAt && !group.isDirect && (
        <Card className="mt-8 border-destructive/40">
          <CardHeader>
            <CardTitle className="text-destructive">
              {t('Delete.title')}
            </CardTitle>
            <CardDescription>
              {enableGroupDeletion
                ? t('Delete.description')
                : 'Permanently delete this group, including all its expenses, balances, and comments for every member. This cannot be undone.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DeleteGroupButton
              group={group}
              enableScheduledDeletion={enableGroupDeletion}
            />
          </CardContent>
        </Card>
      )}
    </Form>
  )
}
