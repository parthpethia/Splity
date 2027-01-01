import {
  buildParticipantProfileMap,
  getGroup,
  getGroupBalanceSnapshotsBatched,
  getProfilesByUserIds,
} from '@/lib/api'
import { assertGroupAccess, toTRPCError } from '@/lib/authz'
import {
  getPublicBalances,
  getSuggestedReimbursements,
} from '@/lib/balances'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const listGroupBalancesProcedure = protectedProcedure
  .input(z.object({ groupId: z.string().min(1) }))
  .query(async ({ ctx, input: { groupId } }) => {
    try {
      await assertGroupAccess(ctx.user.id, groupId)
    } catch (err) {
      toTRPCError(err)
    }
    const [group, snapshots] = await Promise.all([
      getGroup(groupId),
      getGroupBalanceSnapshotsBatched([groupId]),
    ])
    const snapshot = snapshots.get(groupId)
    const simplifyDebts = group?.simplifyDebts ?? true
    const balances = snapshot?.balances ?? {}
    const simplifiedReimbursements = getSuggestedReimbursements(balances)
    const pairwiseReimbursements = snapshot?.pairwise ?? []
    const reimbursements = simplifyDebts
      ? simplifiedReimbursements
      : pairwiseReimbursements
    const publicBalances = getPublicBalances(simplifiedReimbursements)
    const profileMap = await getProfilesByUserIds(
      group?.participants.map((p) => p.userId) ?? [],
    )
    const participantProfiles = group
      ? buildParticipantProfileMap(group.participants, profileMap)
      : {}

    return {
      balances: publicBalances,
      reimbursements,
      simplifyDebts,
      simplifiedReimbursements,
      pairwiseReimbursements,
      participantProfiles,
    }
  })
