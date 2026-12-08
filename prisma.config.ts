import { defineConfig as composer } from '@prisma/composer/config'
import { nextjsBuild } from '@prisma/composer/nextjs/control'
import { prismaCloud, prismaState } from '@prisma/composer-prisma-cloud/control'
import { defineConfig as orm, postgresDriver, postgres18, prisma7Schema } from '@prisma/orm-postgres/config'
import { definePrismaConfig } from 'prisma/config'

// The ORM section keeps the Prisma 7 schema (prisma/schema.prisma) as the
// contract and emits `src/prisma/contract.json`. Database commands (`prisma db
// sign`, `prisma db migrate`, ...) take the connection with `--db`; on Compute
// the deploy passes the database it provisions.
//
// The Composer section declares the deploy entry (`module.mjs`) for Prisma
// Compute.
export default definePrismaConfig({
  orm: orm({
    contract: prisma7Schema('prisma/schema.prisma', {
      requiredCapabilities: [...postgres18, ...postgresDriver],
    }),
    output: 'src/prisma',
  }),
  composer: composer({
    entry: './module.mjs',
    extensions: [prismaCloud(), nextjsBuild()],
    state: prismaState(),
  }),
})
