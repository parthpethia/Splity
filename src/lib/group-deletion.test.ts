import { deleteGroupImmediately } from './group-deletion'
import { prisma } from './prisma'

jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn(),
  DeleteObjectCommand: jest.fn(),
}))

jest.mock('./prisma', () => ({
  prisma: {
    $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    expenseDocument: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    group: {
      findMany: jest.fn(),
      delete: jest.fn(),
    },
  },
}))

jest.mock('./env', () => ({
  env: {
    S3_UPLOAD_BUCKET: undefined,
    S3_UPLOAD_KEY: undefined,
    S3_UPLOAD_SECRET: undefined,
    S3_UPLOAD_REGION: undefined,
    S3_UPLOAD_ENDPOINT: undefined,
  },
}))

describe('deleteGroupImmediately', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('deletes expense documents and the group even when S3 is not configured', async () => {
    jest.mocked(prisma.expenseDocument.findMany).mockResolvedValueOnce([
      { id: 'doc-1', url: 'https://bucket.s3.amazonaws.com/uploads/receipt.png' },
    ] as never)
    jest.mocked(prisma.expenseDocument.deleteMany).mockResolvedValueOnce({ count: 1 } as never)
    jest.mocked(prisma.group.delete).mockResolvedValueOnce({ id: 'grp-1' } as never)

    await deleteGroupImmediately('grp-1')

    expect(prisma.expenseDocument.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['doc-1'] } },
    })
    expect(prisma.group.delete).toHaveBeenCalledWith({
      where: { id: 'grp-1' },
    })
  })
})
