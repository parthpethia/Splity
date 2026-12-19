/**
 * `env` is parsed once, when the module loads, so each case loads a fresh copy
 * with its own `process.env`.
 */
function loadEnvModule(vars: Record<string, string | undefined>) {
  const original = process.env
  process.env = {
    ...original,
    POSTGRES_URL_NON_POOLING: 'postgresql://localhost/split_parth',
    POSTGRES_PRISMA_URL: 'postgresql://localhost/split_parth',
    ANALYTICS_PROVIDER: '',
    ...vars,
  }
  try {
    let mod: typeof import('./env') | undefined
    jest.isolateModules(() => {
      mod = require('./env')
    })
    return mod!
  } finally {
    process.env = original
  }
}

function loadEnv(vars: Record<string, string>) {
  return loadEnvModule(vars).env
}

describe('ANALYTICS_PROVIDER', () => {
  it('is disabled when unset or blank', () => {
    expect(loadEnv({}).ANALYTICS_PROVIDER).toEqual([])
    expect(loadEnv({ ANALYTICS_PROVIDER: '  ' }).ANALYTICS_PROVIDER).toEqual([])
  })

  it('accepts a single provider', () => {
    expect(
      loadEnv({ ANALYTICS_PROVIDER: 'console' }).ANALYTICS_PROVIDER,
    ).toEqual(['console'])
  })

  it('accepts several, comma-separated, in order and without repeats', () => {
    expect(
      loadEnv({
        ANALYTICS_PROVIDER: ' plausible, console ,plausible, ',
        PLAUSIBLE_DOMAIN: 'example.com',
      }).ANALYTICS_PROVIDER,
    ).toEqual(['plausible', 'console'])
  })

  it('rejects an unknown provider', () => {
    expect(() => loadEnv({ ANALYTICS_PROVIDER: 'console,nope' })).toThrow()
  })

  it('requires each listed provider’s own variables', () => {
    expect(() => loadEnv({ ANALYTICS_PROVIDER: 'plausible' })).toThrow(
      /PLAUSIBLE_DOMAIN/,
    )
    expect(() =>
      loadEnv({ ANALYTICS_PROVIDER: 'umami', PLAUSIBLE_DOMAIN: 'example.com' }),
    ).toThrow(/UMAMI_WEBSITE_ID/)
    expect(() =>
      loadEnv({
        ANALYTICS_PROVIDER: 'plausible,umami',
        PLAUSIBLE_DOMAIN: 'example.com',
        UMAMI_WEBSITE_ID: 'website-id',
      }),
    ).not.toThrow()
  })
})

describe('ENABLE_GROUP_DELETION', () => {
  it('is disabled by default', () => {
    expect(
      loadEnv({ ENABLE_GROUP_DELETION: '', CRON_SECRET: '' })
        .ENABLE_GROUP_DELETION,
    ).toBe(false)
  })

  it('requires CRON_SECRET, as groups are only purged by the cron job', () => {
    expect(() =>
      loadEnv({ ENABLE_GROUP_DELETION: 'true', CRON_SECRET: '' }),
    ).toThrow(/CRON_SECRET/)
    expect(
      loadEnv({ ENABLE_GROUP_DELETION: 'true', CRON_SECRET: 's3cret' })
        .ENABLE_GROUP_DELETION,
    ).toBe(true)
  })
})

describe('effectiveBaseUrl', () => {
  it('ignores blank NEXT_PUBLIC_BASE_URL and prefers VERCEL_PROJECT_PRODUCTION_URL in production', () => {
    const mod = loadEnvModule({
      BASE_URL: '',
      NEXT_PUBLIC_BASE_URL: '',
      VERCEL_ENV: 'production',
      VERCEL_PROJECT_PRODUCTION_URL: 'splitsy.pethiya.com',
      VERCEL_URL: 'splitsy-preview.vercel.app',
    })
    expect(mod.effectiveBaseUrl).toBe('https://splitsy.pethiya.com')
  })

  it('prefers explicit BASE_URL and strips trailing slash', () => {
    const mod = loadEnvModule({
      BASE_URL: 'https://splitsy.pethiya.com/',
      VERCEL_ENV: 'production',
      VERCEL_PROJECT_PRODUCTION_URL: 'other.vercel.app',
    })
    expect(mod.effectiveBaseUrl).toBe('https://splitsy.pethiya.com')
  })
})
