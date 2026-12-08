import { FriendDetailClient } from './friend-detail-client'

export const metadata = {
  title: 'Friend Expenses',
}

export default async function FriendDetailPage({
  params,
}: {
  params: Promise<{ friendId: string }>
}) {
  const { friendId } = await params
  return <FriendDetailClient friendId={friendId} />
}
