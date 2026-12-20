import {
  buildParticipantProfileMap,
  getGroup,
  getGroupExpenses,
  getProfilesByUserIds,
} from '@/lib/api'
import {
  getBalances,
  getPairwiseReimbursements,
  getPublicBalances,
  getSuggestedReimbursements,
} from '@/lib/balances'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const listGroupBalancesProcedure = protectedProcedure
  .input(z.object({ groupId: z.string().min(1) }))
  .query(async ({ input: { groupId } }) => {
    const [group, expenses] = await Promise.all([
      getGroup(groupId),
      getGroupExpenses(groupId),
    ])
    const simplifyDebts = group?.simplifyDebts ?? true
    const balances = getBalances(expenses)
    const simplifiedReimbursements = getSuggestedReimbursements(balances)
    const pairwiseReimbursements = getPairwiseReimbursements(expenses)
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
