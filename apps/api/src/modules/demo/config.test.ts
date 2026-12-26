import { describe, expect, it } from 'vitest'
import {
  isAllowedOrigin,
  isDemoEmail,
  readDemoConfig,
  readDemoEmail,
  readWebOrigins,
} from './config.js'

describe('readDemoConfig', () => {
  const credentials = { DEMO_EMAIL: 'demo@example.com', DEMO_PASSWORD: 'secret' }

  it('is enabled only for DEMO_ENABLED=true with both credentials', () => {
    expect(readDemoConfig({ DEMO_ENABLED: 'true', ...credentials })).toEqual({
      enabled: true,
      email: 'demo@example.com',
      password: 'secret',
    })
  })

  it.each([undefined, '', 'false', '1', 'TRUE', 'yes', ' true'])(
    'is disabled for DEMO_ENABLED=%j',
    value => {
      expect(readDemoConfig({ DEMO_ENABLED: value, ...credentials })).toEqual({
        enabled: false,
        reason: 'disabled',
      })
    },
  )

  it.each([
    { DEMO_EMAIL: 'demo@example.com' },
    { DEMO_PASSWORD: 'secret' },
    { DEMO_EMAIL: '   ', DEMO_PASSWORD: 'secret' },
    { DEMO_EMAIL: 'demo@example.com', DEMO_PASSWORD: '' },
  ])('is disabled when a credential is missing: %j', env => {
    expect(readDemoConfig({ DEMO_ENABLED: 'true', ...env })).toEqual({
      enabled: false,
      reason: 'missing-credentials',
    })
  })

  it('normalizes the email but keeps the password exactly', () => {
    const config = readDemoConfig({
      DEMO_ENABLED: 'true',
      DEMO_EMAIL: '  Demo@Example.COM ',
      DEMO_PASSWORD: ' pass word ',
    })
    expect(config).toEqual({ enabled: true, email: 'demo@example.com', password: ' pass word ' })
  })
})

describe('readDemoEmail and isDemoEmail', () => {
  it('protects DEMO_EMAIL even while the demo is switched off', () => {
    expect(readDemoEmail({ DEMO_ENABLED: 'false', DEMO_EMAIL: 'Demo@Example.com' })).toBe(
      'demo@example.com',
    )
  })

  it('has no demo account when DEMO_EMAIL is unset or blank', () => {
    expect(readDemoEmail({})).toBeNull()
    expect(readDemoEmail({ DEMO_EMAIL: ' ' })).toBeNull()
  })

  it('matches emails case- and whitespace-insensitively', () => {
    expect(isDemoEmail(' DEMO@example.com', 'demo@example.com')).toBe(true)
    expect(isDemoEmail('someone@example.com', 'demo@example.com')).toBe(false)
  })

  it('never matches without a demo account or a string email', () => {
    expect(isDemoEmail('demo@example.com', null)).toBe(false)
    expect(isDemoEmail(undefined, 'demo@example.com')).toBe(false)
    expect(isDemoEmail(['demo@example.com'], 'demo@example.com')).toBe(false)
  })
})

describe('origins', () => {
  it('reads WEB_ORIGIN like CORS does, with the local default', () => {
    expect(readWebOrigins({})).toEqual(['http://localhost:3000'])
    expect(readWebOrigins({ WEB_ORIGIN: 'https://a.example, https://b.example ,' })).toEqual([
      'https://a.example',
      'https://b.example',
    ])
  })

  it('allows the web origins and requests without an Origin header', () => {
    const allowed = ['https://spendio.example']
    expect(isAllowedOrigin('https://spendio.example', allowed)).toBe(true)
    expect(isAllowedOrigin('https://spendio.example/', allowed)).toBe(true)
    expect(isAllowedOrigin(undefined, allowed)).toBe(true)
  })

  it('rejects other origins, including null', () => {
    const allowed = ['https://spendio.example']
    expect(isAllowedOrigin('https://evil.example', allowed)).toBe(false)
    expect(isAllowedOrigin('null', allowed)).toBe(false)
    expect(isAllowedOrigin('', allowed)).toBe(false)
  })
})
