/**
 * Gives an email address the admin role, creating the account when it does not exist yet. For a new
 * database, where nobody can log in to the admin panel to do it there.
 *
 *   bun scripts/grant-admin.ts name@example.com
 */
import { findUserByEmail, normalizeEmail } from '../src/auth/magicLink.js'
import { Users } from '../src/db/models/index.js'

export const grantAdmin = async (input: string) => {
  const email = normalizeEmail(input)
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error(`Not an email address: ${input}`)
  const existing = await findUserByEmail(email)
  if (existing) {
    await Users.updateOne({ _id: existing._id }, { $set: { role: 'ADMIN' } })
    return 'promoted' as const
  }
  await Users.create({ email, role: 'ADMIN', agreeToTerms: ['agrees'] })
  return 'created' as const
}

if (import.meta.main) {
  const { env } = await import('../src/env.js')
  const { connectDb, disconnectDb } = await import('../src/db/connection.js')
  const email = process.argv[2]
  if (!email) {
    console.error('Usage: bun scripts/grant-admin.ts name@example.com')
    process.exit(1)
  }
  await connectDb(env.MONGO_URI)
  try {
    const result = await grantAdmin(email)
    console.log(`${normalizeEmail(email)} is now an admin (account ${result}).`)
  } finally {
    await disconnectDb()
  }
}
