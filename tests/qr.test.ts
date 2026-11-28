import { describe, expect, it } from 'vitest'
import { parsePayload, progressPayload } from '../src/components/QrJournal'

describe('QR journal', () => {
  it('progress survives the QR round trip (lz-string)', () => {
    const s = progressPayload('Айгерім')
    expect(s.startsWith('SHB1:')).toBe(true)
    expect(s.length).toBeLessThan(300)
    const st = parsePayload(s)
    expect(st?.name).toBe('Айгерім')
    expect(st?.marks.locate).toBe(2)
  })
  it('rejects foreign QR codes', () => {
    expect(parsePayload('https://example.com')).toBeNull()
    expect(parsePayload('SHB1:garbage')).toBeNull()
  })
})
