/**
 * Keeps the seed scripts away from real data. A local database is always fine. Any other one needs
 * SEED_FORCE=true and must be empty or hold seeded test data: a copy of production is refused, so a
 * wrong MONGO_URI can't wipe or change it.
 */
import { Organizations, Users } from '../src/db/models/index.js'

const LOCAL = ['localhost', '127.0.0.1', '::1', 'mongo', 'host.docker.internal']

export const mongoHost = (uri: string) =>
  /^mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/:?,]+)/.exec(uri)?.[1] ?? ''

export const isLocal = (uri: string) => LOCAL.includes(mongoHost(uri))

/**
 * True for an empty database, or one with the admin account of `seed.ts`: no real address ends in
 * `.test`. The organizations don't count, their Mollie profiles are real ones on a test deployment.
 */
export const isTestData = async () =>
  !!(await Users.exists({ email: 'admin@voetbalstages.test', role: 'ADMIN' })) ||
  (!(await Organizations.exists({})) && !(await Users.exists({})))

/** Call before connecting: ends the process when a remote database was not asked for explicitly. */
export const requireForce = (uri: string) => {
  if (isLocal(uri) || process.env.SEED_FORCE === 'true') return
  console.error(
    `Refusing to seed "${mongoHost(uri)}": only local databases are allowed (set SEED_FORCE=true for a test database).`
  )
  process.exit(1)
}

/** Call after connecting. */
export const requireTestData = async (uri: string) => {
  if (isLocal(uri) || (await isTestData())) return
  console.error(
    `Refusing to seed "${mongoHost(uri)}": it holds data that did not come from this seed.`
  )
  process.exit(1)
}
