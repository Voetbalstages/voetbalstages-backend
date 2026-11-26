/**
 * Adds realistic shop data on top of `bun run seed`: the three real locations and stages with the
 * production period keys (`krokus`, `pasen_1`, `zomer_3`, ...), which the website's season pages
 * rely on. Additive and repeatable; the generic dev locations are taken off the shop's lists.
 *
 *   bun --env-file=<env> scripts/seed-shop.ts
 */
import { Types } from 'mongoose'
import { Camps, Locations, Organizations } from '../src/db/models/index.js'
import { connectDb, disconnectDb } from '../src/db/connection.js'
import { env } from '../src/env.js'

const host = /^mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/:?,]+)/.exec(env.MONGO_URI)?.[1] ?? ''
if (!['localhost', '127.0.0.1', '::1', 'mongo', 'host.docker.internal'].includes(host)) {
  console.error(`Refusing to seed "${host}": only local databases are allowed.`)
  process.exit(1)
}

await connectDb(env.MONGO_URI)

const org = await Organizations.findOne({ path: 'v' }).lean()
if (!org) {
  console.error('Run `bun scripts/seed.ts` first: organization "v" is missing.')
  process.exit(1)
}

const locations = [
  { path: 'ksc-olve', name: 'KSC Olve', logo: 'olve', street: 'Kattenbroek 4', postcode: '2650', city: 'Edegem', lat: 51.1531, lng: 4.4452 },
  { path: 'koningshof', name: 'KFC Koningshof', logo: 'koningshof', street: 'Zilverstraat 43', postcode: '2900', city: 'Schoten', lat: 51.2526, lng: 4.5027 },
  { path: 'kfc-heist', name: 'KFC Heist', logo: 'heist', street: 'Pannenstraat 282', postcode: '8301', city: 'Knokke-Heist', lat: 51.3361, lng: 3.2437 }
]

const year = new Date().getFullYear() + 1
const at = (month: number, day: number) => {
  // The first Monday on or after the given day, at 11:00 UTC like production camps.
  const d = new Date(Date.UTC(year, month - 1, day, 11))
  d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7))
  return d
}
const plus = (d: Date, days: number) => new Date(d.getTime() + days * 86_400_000)
// A stage week close enough that only paying at once is offered: the first Monday from five days on.
const soon = (() => {
  const d = new Date(Date.now() + 5 * 86_400_000)
  d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7))
  d.setUTCHours(11, 0, 0, 0)
  return d
})()

type Plan = { period: string; from: Date; extra?: Record<string, unknown> }
const plans: Record<string, Plan[]> = {
  'ksc-olve': [
    { period: 'week', from: soon },
    { period: 'krokus', from: at(2, 15) },
    { period: 'pasen_1', from: at(4, 5), extra: { deposit: 50 } },
    { period: 'pasen_2', from: at(4, 12) },
    { period: 'zomer_1', from: at(7, 5), extra: { deposit: 50 } },
    { period: 'zomer_2', from: at(7, 12), extra: { deposit: 50 } },
    { period: 'zomer_7', from: at(8, 16), extra: { status: 'CANCELED' } }
  ],
  koningshof: [
    { period: 'krokus', from: at(2, 15) },
    { period: 'zomer_2', from: at(7, 12) },
    { period: 'zomer_3', from: at(7, 19), extra: { options: ['TSHIRTSIZE', 'GADGETS'] } },
    { period: 'herfst', from: at(11, 1) }
  ],
  'kfc-heist': [
    { period: 'pasen_1', from: at(4, 5) },
    { period: 'zomer_1', from: at(7, 5) },
    { period: 'zomer_8', from: at(8, 23), extra: { cost: 199 } }
  ]
}

for (const l of locations) {
  const address = {
    streetAddress: l.street,
    postcode: l.postcode,
    city: l.city,
    district: '',
    province: '',
    formatted: `${l.street}, ${l.postcode} ${l.city}`,
    lat: l.lat,
    lng: l.lng
  }
  const doc = {
    name: l.name,
    path: l.path,
    organizationId: org._id,
    visibility: 'VISIBLE',
    address,
    logo: { uri: `${env.SHOP_URL}/img/clubs/${l.logo}.png`, name: `${l.logo}.png` },
    extInfo: '',
    message: l.path === 'kfc-heist' ? '<p>Opvang start hier om <strong>8:30</strong>.</p>' : ''
  }
  const existing = await Locations.findOne({ path: l.path }).lean()
  const locationId = existing?._id ?? new Types.ObjectId()
  if (existing) await Locations.collection.updateOne({ _id: locationId }, { $set: doc })
  else await Locations.collection.insertOne({ _id: locationId, ...doc })

  for (const p of plans[l.path]!) {
    // Keyed on location + period, so running the script again only moves the dates.
    await Camps.collection.updateOne(
      { locationId, period: p.period },
      {
        $set: {
          locationId,
          organizationId: org._id,
          name: '',
          period: p.period,
          from: p.from,
          to: plus(p.from, 4),
          cost: 190,
          deposit: 0,
          status: 'OPEN',
          options: ['TSHIRTSIZE'],
          ...p.extra
        }
      },
      { upsert: true }
    )
  }
}

await Locations.collection.updateMany({ path: { $in: ['antwerpen', 'gent', 'leuven'] } }, { $set: { visibility: 'HIDDEN' } })
// The second organisation's location keeps its page (for trying mixed orders) but leaves the lists.
await Locations.collection.updateOne({ path: 'brugge' }, { $set: { visibility: 'AUTO' } })

await disconnectDb()
console.log(`Shop data ready: ${locations.length} locations, stages in ${year} plus one starting soon.`)
