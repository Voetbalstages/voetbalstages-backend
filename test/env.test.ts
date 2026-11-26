import { describe, expect, it } from 'bun:test'

const base = {
  PATH: process.env.PATH ?? '',
  MONGO_URI: 'mongodb://localhost/x',
  API_URL: 'https://api.test',
  SHOP_URL: 'https://shop.test',
  CORS_ORIGINS: 'https://shop.test',
  APPLICATION_FEE: '4.6'
}

const load = (extra: Record<string, string>) =>
  Bun.spawnSync(['bun', '-e', "await import('./src/env.ts')"], { env: { ...base, ...extra }, stderr: 'pipe' })

describe('environment guard', () => {
  it('refuses DEV_TOOLS in production, and when APP_ENV is left unset', () => {
    const explicit = load({ DEV_TOOLS: 'true', APP_ENV: 'production' })
    expect(explicit.exitCode).toBe(1)
    expect(explicit.stderr.toString()).toContain('DEV_TOOLS')
    expect(load({ DEV_TOOLS: 'true' }).exitCode).toBe(1)
  })

  it('wants the platform fee said out loud on a production server', () => {
    const server = { NODE_ENV: 'production', APP_ENV: 'production' }
    const forgotten = load({ ...server, APPLICATION_FEE: '' })
    expect(forgotten.exitCode).toBe(1)
    expect(forgotten.stderr.toString()).toContain('APPLICATION_FEE')
    expect(load({ ...server, APPLICATION_FEE: '4,6' }).exitCode).toBe(1)
    expect(load({ ...server, APPLICATION_FEE: '0' }).exitCode).toBe(0)
    expect(load(server).exitCode).toBe(0)
    expect(load({ NODE_ENV: 'production', APP_ENV: 'staging', APPLICATION_FEE: '' }).exitCode).toBe(0)
  })

  it('allows DEV_TOOLS on local and staging, and production without it', () => {
    expect(load({ DEV_TOOLS: 'true', APP_ENV: 'local' }).exitCode).toBe(0)
    expect(load({ DEV_TOOLS: 'true', APP_ENV: 'staging' }).exitCode).toBe(0)
    expect(load({ APP_ENV: 'production' }).exitCode).toBe(0)
    expect(load({}).exitCode).toBe(0)
  })
})
