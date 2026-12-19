import { getGroupAdminUserId, isGroupAdmin } from './group-admin'

describe('group admin helpers', () => {
  it('uses createdByUserId when present', () => {
    const group = {
      createdByUserId: 'admin-1',
      participants: [{ userId: 'member-2' }, { userId: 'admin-1' }],
    }
    expect(getGroupAdminUserId(group)).toBe('admin-1')
    expect(isGroupAdmin(group, 'admin-1')).toBe(true)
    expect(isGroupAdmin(group, 'member-2')).toBe(false)
    expect(isGroupAdmin(group, null)).toBe(false)
  })

  it('falls back to the first linked participant when createdByUserId is null', () => {
    const legacyGroup = {
      createdByUserId: null,
      participants: [
        { userId: null },
        { userId: 'user-first' },
        { userId: 'user-second' },
      ],
    }
    expect(getGroupAdminUserId(legacyGroup)).toBe('user-first')
    expect(isGroupAdmin(legacyGroup, 'user-first')).toBe(true)
    expect(isGroupAdmin(legacyGroup, 'user-second')).toBe(false)
  })

  it('treats participants in direct 1-on-1 groups as authorized', () => {
    const directGroup = {
      isDirect: true,
      createdByUserId: 'user-1',
      participants: [{ userId: 'user-1' }, { userId: 'user-2' }],
    }
    expect(isGroupAdmin(directGroup, 'user-1')).toBe(true)
    expect(isGroupAdmin(directGroup, 'user-2')).toBe(true)
    expect(isGroupAdmin(directGroup, 'stranger')).toBe(false)
  })
})
