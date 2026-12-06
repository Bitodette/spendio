import { describe, expect, it } from 'vitest'
import { toCsv } from './csv.js'

describe('toCsv', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(toCsv([['a,b', 'say "hi"', 'line\nbreak']])).toBe(
      '"a,b","say ""hi""","line\nbreak"\r\n',
    )
  })

  it('keeps negative numbers but neutralises formulas', () => {
    expect(toCsv([['-15000.00', '=SUM(A1)', '-cmd', '@x']])).toBe(
      "-15000.00,'=SUM(A1),'-cmd,'@x\r\n",
    )
  })
})
