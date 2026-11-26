import { afterEach, describe, expect, it } from 'bun:test'
import { env } from '../src/env.js'
import { mollieHttp } from '../src/services/mollie.js'

const realFetch = globalThis.fetch
const calls: { url: string; auth: string; body?: Record<string, unknown> }[] = []

const stub = () => {
  calls.length = 0
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const headers = (init.headers ?? {}) as Record<string, string>
    const isToken = String(url).endsWith('/oauth2/tokens')
    calls.push({
      url: String(url),
      auth: headers.Authorization ?? '',
      body: !isToken && typeof init.body === 'string' ? JSON.parse(init.body) : undefined
    })
    return Response.json(
      isToken ? { access_token: 'access_x', expires_in: 3600 } : { id: 'tr_abc', status: 'open' }
    )
  }) as typeof fetch
}

const input = {
  amount: 190,
  description: 'Voetbalstages reservatie: 1',
  redirectUrl: 'https://shop.test/bestellingen/1',
  webhookUrl: 'https://api.test/api/v1/payments/webhook',
  metadata: { orderId: '1', userId: 'u' },
  profileId: 'pfl_org',
  applicationFee: { amount: 2, description: 'fee' }
}

describe('Mollie requests', () => {
  afterEach(() => {
    globalThis.fetch = realFetch
    env.MOLLIE_API_KEY = ''
  })

  it('with a test API key: no profile, test mode or platform fee', async () => {
    stub()
    env.MOLLIE_API_KEY = 'test_abcdefghij1234567890'
    await mollieHttp.createPayment(input)
    await mollieHttp.getPayment('tr_abc')
    expect(calls.map(c => c.url)).toEqual([
      'https://api.mollie.com/v2/payments',
      'https://api.mollie.com/v2/payments/tr_abc'
    ])
    expect(calls.every(c => c.auth === 'Bearer test_abcdefghij1234567890')).toBe(true)
    expect(Object.keys(calls[0]!.body!).sort()).toEqual(['amount', 'description', 'metadata', 'redirectUrl', 'webhookUrl'])
  })

  it('with the OAuth app: the organization profile, test mode and fee', async () => {
    stub()
    await mollieHttp.createPayment(input)
    await mollieHttp.getPayment('tr_abc')
    const [create, get] = calls.filter(c => !c.url.endsWith('/oauth2/tokens'))
    expect(create!.auth).toBe('Bearer access_x')
    expect(create!.body).toMatchObject({ profileId: 'pfl_org', testmode: true, applicationFee: { amount: { value: '2.00' } } })
    expect(get!.url).toBe('https://api.mollie.com/v2/payments/tr_abc?testmode=true')
  })
})
