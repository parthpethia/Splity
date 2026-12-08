// Splity's Composer app root: what a deploy provisions on Prisma Compute.
import { appRoot } from '@prisma/composer'
import { postgres } from '@prisma/composer-prisma-cloud/orm'
import web, { splityData } from './src/service.mjs'

export default appRoot('splity', ({ provision }) => {
  const db = provision(
    postgres({
      name: 'db',
      contract: splityData,
      config: './prisma.config.ts',
      // Every deploy migrates the database to the contract this commit emits.
      targetRef: '@contract',
    }),
  )
  provision(web, { deps: { db } })
})
