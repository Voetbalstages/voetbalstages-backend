import { describe, expect, it } from 'bun:test'
import { applicationFee } from '../src/lib/cost.js'

describe('application fee', () => {
  it('is the fee per registration', () => {
    expect(applicationFee(190, 1, 4.6)).toBe(4.6)
    expect(applicationFee(570, 3, 4.6)).toBe(13.8)
  })

  it("never exceeds what Mollie allows: the amount minus 0.35 and 6% (their example: 9.05 of 10)", () => {
    expect(applicationFee(10, 5, 4.6)).toBe(9.05)
    expect(applicationFee(4.6, 1, 4.6)).toBe(3.97)
    expect(applicationFee(0.3, 1, 4.6)).toBe(0)
  })

  it('can be switched off', () => {
    expect(applicationFee(190, 2, 0)).toBe(0)
  })
})
