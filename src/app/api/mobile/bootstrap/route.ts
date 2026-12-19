import {
  getAllUserActivities,
  getCategories,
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

    const [groups, friends, categories, activities] = await Promise.all([
      getUserDashboardGroups(user.id),
      listFriends(user.id),
      getCategories(),
      getAllUserActivities(user.id, { offset: 0, length: 40 }),
    ])

    return NextResponse.json({
      user,
      groups,
      friends,
      categories,
      activities,
    })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Bootstrap')
  }
}
