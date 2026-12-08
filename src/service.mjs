// The Composer service declaration for Splity's Next.js app. The app's server
// code imports this file (see src/lib/prisma.ts) and reads its database
// binding through `service.load()`, which works identically on Prisma Compute
// and under `prisma dev`.
import { compute } from '@prisma/composer-prisma-cloud'
import { dataContract, postgres } from '@prisma/composer-prisma-cloud/orm'
import nextjsBuild from '@prisma/composer/nextjs'
import contractJson from './prisma/contract.json' with { type: 'json' }

// The emitted data contract (src/prisma/contract.json) is shared by this
// dependency end and the resource end in module.mjs.
export const splityData = dataContract(contractJson)

export default compute({
  name: 'web',
  deps: { db: postgres(splityData) },
  // appDir is the Next.js app root (next.config.mjs), relative to this file.
  build: nextjsBuild({ module: import.meta.url, appDir: '..' }),
})
