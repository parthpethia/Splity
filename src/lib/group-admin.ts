export type GroupAdminSubject = {
  createdByUserId?: string | null
  isDirect?: boolean
  participants?: { userId?: string | null }[]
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
