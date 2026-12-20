import {
  getAllUserActivities,
  getCategories,
  getProfilesByUserIds,
  getUserDashboardGroups,
  linkUserInvitesByEmail,
  listFriends,
} from '@/lib/api'
import { mobileErrorResponse, requireMobileUser } from '@/lib/mobile-api'
import { NextResponse } from 'next/server'

export async function GET() {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { user } = auth
    if (user.email) {
      await linkUserInvitesByEmail(user.id, user.email).catch((err) => {
        console.error('[Mobile Bootstrap] Invite link error:', err)
      })
    }

    const [groups, friends, categories, activities, profileMap] = await Promise.all([
      getUserDashboardGroups(user.id),
      listFriends(user.id),
      getCategories(),
      getAllUserActivities(user.id, { offset: 0, length: 40 }),
      getProfilesByUserIds([user.id]),
    ])
    const myProfile = profileMap.get(user.id)

    return NextResponse.json({
      user: {
        ...user,
        fullName: myProfile?.fullName ?? user.fullName,
        avatarUrl: myProfile?.avatarUrl ?? null,
        upiId: myProfile?.upiId ?? null,
        phoneNumber: myProfile?.phoneNumber ?? null,
      },
      groups,
      friends,
      categories,
      activities,
    })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Bootstrap')
  }
}
