export type GroupAdminSubject = {
  createdByUserId?: string | null
  isDirect?: boolean
  participants?: { id?: string; userId?: string | null }[]
}

/**
 * Resolves the admin userId for a group: the creator if recorded, or the first
 * linked participant for legacy groups created before `createdByUserId`.
 */
export function getGroupAdminUserId(group: GroupAdminSubject): string | null {
  if (group.createdByUserId) return group.createdByUserId
  return group.participants?.find((p) => Boolean(p.userId))?.userId ?? null
}

/**
 * Returns true when `userId` is the group's admin (or a participant in a
 * 1-on-1 direct friend group, which has no single admin).
 */
export function isGroupAdmin(
  group: GroupAdminSubject | null | undefined,
  userId?: string | null,
): boolean {
  if (!group || !userId) return false
  if (group.isDirect) {
    return Boolean(group.participants?.some((p) => p.userId === userId))
  }
  const adminId = getGroupAdminUserId(group)
  return Boolean(adminId && adminId === userId)
}

/**
 * Returns true when `actingUserId` is allowed to create, edit, or clear a
 * settlement between `involvedParticipantIds` — only the group admin or a
 * participant directly involved in that settlement.
 */
export function canManageSettlement(
  group: GroupAdminSubject | null | undefined,
  actingUserId: string | null | undefined,
  involvedParticipantIds: string[],
): boolean {
  if (!group || !actingUserId) return false
  if (isGroupAdmin(group, actingUserId)) return true
  const actingParticipantIds =
    group.participants
      ?.filter((p) => p.userId === actingUserId)
      .map((p) => p.id)
      .filter((id): id is string => Boolean(id)) ?? []
  if (actingParticipantIds.length === 0) return false
  return involvedParticipantIds.some((id) => actingParticipantIds.includes(id))
}
