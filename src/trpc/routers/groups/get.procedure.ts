import {
  buildParticipantProfileMap,
  getGroup,
  getProfilesByUserIds,
} from '@/lib/api'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const getGroupProcedure = protectedProcedure
  .input(z.object({ groupId: z.string().min(1) }))
  .query(async ({ input: { groupId } }) => {
    const group = await getGroup(groupId)
    if (!group) return { group: null, participantProfiles: {} }
    const profileMap = await getProfilesByUserIds(
      group.participants.map((p) => p.userId),
    )
    const participantProfiles = buildParticipantProfileMap(
      group.participants,
      profileMap,
    )
    return { group, participantProfiles }
  })
