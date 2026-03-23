import { describe, expect, test } from 'vitest'
import { buildYahooSymbolCandidates, resolvePriceLookupInput } from '../src/lib/price-service'

describe('price-service', () => {
  test('builds fallback candidates for common broker symbol formats', () => {
    expect(buildYahooSymbolCandidates('AAPL.US')).toEqual(['AAPL.US', 'AAPL'])
    expect(buildYahooSymbolCandidates('NASDAQ:AAPL')).toEqual(['NASDAQ:AAPL', 'AAPL'])
    expect(buildYahooSymbolCandidates('BRK/B')).toEqual(['BRK/B', 'BRK-B'])
  })

  test('skips ISIN values that Yahoo cannot resolve directly', () => {
    expect(buildYahooSymbolCandidates('US0378331005')).toEqual([])
  })

  test('prefers manual overrides when provided', () => {
    expect(resolvePriceLookupInput('AAPL.US', { 'AAPL.US': 'AAPL' })).toBe('AAPL')
    expect(resolvePriceLookupInput('MSFT', { 'AAPL.US': 'AAPL' })).toBe('MSFT')
  })
})
