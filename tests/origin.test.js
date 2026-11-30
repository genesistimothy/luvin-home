import assert from 'node:assert/strict'
import test from 'node:test'
import {isTrustedOrigin, trustedOrigins} from '../api/_lib/http.js'

const withEnv = (values, fn) => {
  const saved = {}
  for (const [k, v] of Object.entries(values)) {
    saved[k] = process.env[k]
    if (v === undefined) delete process.env[k]
    else process.env[k] = v
  }
  try {
    return fn()
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
  }
}

test('the three public origins are always trusted, with or without Vercel env', () => {
  for (const env of [
    {VERCEL_PROJECT_PRODUCTION_URL: undefined, VERCEL_URL: undefined},
    {VERCEL_PROJECT_PRODUCTION_URL: 'luvinhome.id', VERCEL_URL: undefined},
    {VERCEL_PROJECT_PRODUCTION_URL: 'luvin-home.vercel.app', VERCEL_URL: undefined},
  ]) {
    withEnv(env, () => {
      for (const origin of ['https://luvinhome.id', 'https://www.luvinhome.id', 'https://luvin-home.vercel.app']) {
        assert.equal(isTrustedOrigin({headers: {origin}}), true, `${origin} with ${JSON.stringify(env)}`)
      }
    })
  }
})

test('Vercel env values are added as extra entries, not replacements', () => {
  withEnv({VERCEL_PROJECT_PRODUCTION_URL: 'luvinhome.id', VERCEL_URL: 'luvin-home-git-x.vercel.app'}, () => {
    assert.deepEqual(trustedOrigins(), [
      'https://luvinhome.id',
      'https://www.luvinhome.id',
      'https://luvin-home.vercel.app',
      'https://luvin-home-git-x.vercel.app',
    ])
  })
})

test('look-alike and plain-http origins are rejected even with Vercel env set', () => {
  withEnv({VERCEL_PROJECT_PRODUCTION_URL: 'luvinhome.id', VERCEL_URL: undefined}, () => {
    for (const origin of ['http://luvinhome.id', 'https://luvinhome.id.evil.example', 'https://evil-luvinhome.id', 'https://random.example']) {
      assert.equal(isTrustedOrigin({headers: {origin, host: new URL(origin).host}}), false, origin)
    }
  })
})

test('a forged Origin plus matching Host is rejected when the deployment origin is known', () => {
  withEnv({VERCEL_PROJECT_PRODUCTION_URL: 'luvin-home.vercel.app', VERCEL_URL: undefined}, () => {
    const request = {headers: {origin: 'https://evil.example', host: 'evil.example', 'x-forwarded-host': 'evil.example'}}
    assert.equal(isTrustedOrigin(request), false)
  })
})

test('the real origin is accepted', () => {
  withEnv({VERCEL_PROJECT_PRODUCTION_URL: 'luvin-home.vercel.app', VERCEL_URL: undefined}, () => {
    assert.equal(isTrustedOrigin({headers: {origin: 'https://luvin-home.vercel.app'}}), true)
  })
})

test('a preview deployment accepts its own Vercel URL', () => {
  withEnv({VERCEL_PROJECT_PRODUCTION_URL: 'luvin-home.vercel.app', VERCEL_URL: 'luvin-home-git-fix-x.vercel.app'}, () => {
    assert.equal(isTrustedOrigin({headers: {origin: 'https://luvin-home-git-fix-x.vercel.app'}}), true)
  })
})

test('without deployment metadata the request origin is the fallback (local dev)', () => {
  withEnv({VERCEL_PROJECT_PRODUCTION_URL: undefined, VERCEL_URL: undefined}, () => {
    assert.equal(isTrustedOrigin({headers: {origin: 'http://localhost:5173', host: 'localhost:5173', 'x-forwarded-proto': 'http'}}), true)
  })
})

test('without a forwarded proto, a local socket is http', () => {
  withEnv({VERCEL_PROJECT_PRODUCTION_URL: undefined, VERCEL_URL: undefined}, () => {
    const request = {headers: {origin: 'http://localhost:5173', host: 'localhost:5173'}, socket: {}}
    assert.equal(isTrustedOrigin(request), true)
  })
})

test('a missing Origin is always rejected', () => {
  withEnv({VERCEL_PROJECT_PRODUCTION_URL: 'luvin-home.vercel.app'}, () => {
    assert.equal(isTrustedOrigin({headers: {host: 'luvin-home.vercel.app'}}), false)
  })
})
