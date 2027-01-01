import { isGroupAdmin } from '@/lib/group-admin'
import { prisma } from '@/lib/prisma'
import { TRPCError } from '@trpc/server'
import { randomBytes } from 'node:crypto'

export type GroupAccessErrorCode = 'NOT_FOUND' | 'FORBIDDEN' | 'BAD_REQUEST'

export class GroupAccessError extends Error {
  constructor(
    public readonly code: GroupAccessErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'GroupAccessError'
  }
}

export function toTRPCError(err: unknown): never {
  if (err instanceof TRPCError) throw err
  if (err instanceof GroupAccessError) {
    throw new TRPCError({ code: err.code, message: err.message })
  }
  const msg = err instanceof Error ? err.message : 'Request failed.'
  const lower = msg.toLowerCase()
  if (
    lower.includes('only the group admin') ||
    lower.includes('only the involved member') ||
    lower.includes('not authorized') ||
    lower.includes('forbidden')
  ) {
    throw new TRPCError({ code: 'FORBIDDEN', message: msg })
  }
  if (lower.includes('not found')) {
    throw new TRPCError({ code: 'NOT_FOUND', message: msg })
  }
  throw new TRPCError({ code: 'BAD_REQUEST', message: msg })
}

/**
 * Strips sensitive secret columns (`inviteToken`, `inviteTokenRotatedAt`) from
 * any Group record before returning it to callers or logging.
 */
export function stripGroupSecrets<T extends Record<string, unknown>>(
  group: T,
): Omit<T, 'inviteToken' | 'inviteTokenRotatedAt'> {
  if (!group || typeof group !== 'object') return group
  const copy = { ...group }
  delete copy['inviteToken']
  delete copy['inviteTokenRotatedAt']
  return copy
}

export function generateOpaqueInviteToken(): string {
  // 24 bytes = 192 bits of entropy -> 32 URL-safe base64url chars
  return randomBytes(24).toString('base64url')
}

export type GroupAccessContext = {
  groupId: string
  isDirect: boolean
  isAdmin: boolean
  myParticipantIds: string[]
  createdByUserId: string | null
  participants: {
    id: string
    name: string
    userId: string | null
    email: string | null
  }[]
}

/**
 * Strictly checks whether `userId` may access `groupId`.
 * - Direct groups (`isDirect: true`): caller MUST be linked on a `Participant` row.
 * - Shared groups (`isDirect: false`): caller must be `createdByUserId`, a linked
 *   `Participant`, or hold a `UserGroup` row (created only via create, verified
 *   email invite link, or valid `inviteToken` redemption).
 */
export async function checkGroupAccess(
  userId: string,
  groupId: string,
): Promise<
  | { allowed: true; exists: true; access: GroupAccessContext }
  | { allowed: false; exists: boolean; access?: never }
> {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: {
      id: true,
      isDirect: true,
      createdByUserId: true,
      participants: {
        select: { id: true, name: true, userId: true, email: true },
      },
    },
  })

  if (!group) {
    return { allowed: false, exists: false }
  }

  const myParticipantIds = group.participants
    .filter((p) => p.userId === userId)
    .map((p) => p.id)
  const isParticipant = myParticipantIds.length > 0

  if (group.isDirect) {
    if (!isParticipant) {
      return { allowed: false, exists: true }
    }
    return {
      allowed: true,
      exists: true,
      access: {
        groupId: group.id,
        isDirect: true,
        isAdmin: true,
        myParticipantIds,
        createdByUserId: group.createdByUserId,
        participants: group.participants,
      },
    }
  }

  let hasAccess = group.createdByUserId === userId || isParticipant
  if (!hasAccess) {
    const membership = await prisma.userGroup.findUnique({
      where: { userId_groupId: { userId, groupId } },
      select: { id: true },
    })
    hasAccess = Boolean(membership)
  }

  if (!hasAccess) {
    return { allowed: false, exists: true }
  }

  return {
    allowed: true,
    exists: true,
    access: {
      groupId: group.id,
      isDirect: false,
      isAdmin: isGroupAdmin(group, userId),
      myParticipantIds,
      createdByUserId: group.createdByUserId,
      participants: group.participants,
    },
  }
}

export async function assertGroupAccess(
  userId: string,
  groupId: string,
  options?: { requireAdmin?: boolean; forbidDirect?: boolean },
): Promise<GroupAccessContext> {
  const res = await checkGroupAccess(userId, groupId)
  if (!res.exists) {
    throw new GroupAccessError('NOT_FOUND', 'Group not found.')
  }
  if (!res.allowed) {
    throw new GroupAccessError(
      'FORBIDDEN',
      'Not authorized to access this group.',
    )
  }
  if (options?.forbidDirect && res.access.isDirect) {
    throw new GroupAccessError(
      'FORBIDDEN',
      'This action is not allowed on direct 1-on-1 groups.',
    )
  }
  if (options?.requireAdmin && !res.access.isAdmin) {
    throw new GroupAccessError(
      'FORBIDDEN',
      'Only the group admin can perform this action.',
    )
  }
  return res.access
}

/**
 * Validates that an optional actor `participantId` passed for activity logging
 * or comment attribution belongs to `groupId` and (unless caller is admin)
 * matches the acting user. Returns undefined if none was supplied.
 */
export function resolveVerifiedActorParticipantId(
  access: GroupAccessContext,
  requestedParticipantId?: string | null,
): string | undefined {
  if (!requestedParticipantId) {
    return access.myParticipantIds[0]
  }
  const target = access.participants.find(
    (p) => p.id === requestedParticipantId,
  )
  if (!target) {
    throw new GroupAccessError(
      'BAD_REQUEST',
      'Invalid participant ID for this group.',
    )
  }
  if (target.userId === null) {
    // Allow attributing to an unlinked slot only if caller is admin or has no linked slot yet
    if (access.isAdmin || access.myParticipantIds.length === 0) {
      return target.id
    }
    throw new GroupAccessError(
      'FORBIDDEN',
      'You cannot act on behalf of another participant.',
    )
  }
  if (!access.myParticipantIds.includes(target.id) && !access.isAdmin) {
    throw new GroupAccessError(
      'FORBIDDEN',
      'You cannot act on behalf of another participant.',
    )
  }
  return target.id
}

/**
 * Returns the subset of `groupIds` the user is authorized to access.
 * Never leaks existence of unauthorized IDs.
 */
export async function filterAccessibleGroupIds(
  userId: string,
  groupIds: string[],
): Promise<Set<string>> {
  const uniqueIds = Array.from(new Set(groupIds.filter(Boolean)))
  if (uniqueIds.length === 0) return new Set()

  const rows = await prisma.group.findMany({
    where: {
      id: { in: uniqueIds },
      OR: [
        {
          isDirect: true,
          participants: { some: { userId } },
        },
        {
          isDirect: false,
          OR: [
            { createdByUserId: userId },
            { participants: { some: { userId } } },
            { userGroups: { some: { userId } } },
          ],
        },
      ],
    },
    select: { id: true },
  })
  return new Set(rows.map((r) => r.id))
}
