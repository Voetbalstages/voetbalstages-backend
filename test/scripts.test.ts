import { describe, expect, it } from 'bun:test'
import { grantAdmin } from '../scripts/grant-admin.js'
import { isLocal, isTestData } from '../scripts/guard.js'
import { seed } from '../scripts/seed.js'
import { Organizations, SettingsModel, Users } from '../src/db/models/index.js'
import { seedOrg } from './helpers.js'

describe('seed guard', () => {
  it('knows a local database from a remote one', () => {
    expect(isLocal('mongodb://user:pass@mongo:27017/administration?authSource=admin')).toBe(true)
    expect(isLocal('mongodb+srv://user:pass@cluster0.abc.mongodb.net/administration')).toBe(false)
  })

  it('accepts an empty or seeded database and refuses real data', async () => {
    expect(await isTestData()).toBe(true)
    await seedOrg()
    expect(await isTestData()).toBe(false)
    await seed({ reset: true, emailFrom: 'info@voetbalstages.be' })
    expect(await isTestData()).toBe(true)
    expect((await SettingsModel.findOne().lean())?.emailFrom).toBe('info@voetbalstages.be')
    await Organizations.collection.updateOne({ path: 'v' }, { $set: { mollieProfileId: 'pfl_real' } })
    expect(await isTestData()).toBe(false)
  })
})

describe('grant-admin', () => {
  it('creates a missing account and promotes an existing one', async () => {
    expect(await grantAdmin('New.Admin@Example.com ')).toBe('created')
    expect((await Users.findOne({ email: 'new.admin@example.com' }).lean())?.role).toBe('ADMIN')
    await Users.collection.insertOne({ email: 'Parent@Example.com', credit: 5 })
    expect(await grantAdmin('parent@example.com')).toBe('promoted')
    const parent = await Users.findOne({ email: 'Parent@Example.com' }).lean()
    expect(parent).toMatchObject({ role: 'ADMIN', credit: 5 })
    expect(await Users.countDocuments()).toBe(2)
    expect(grantAdmin('not-an-email')).rejects.toThrow()
  })
})
