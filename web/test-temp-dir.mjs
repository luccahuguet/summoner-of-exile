import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { createChromeProfile } from './cdp-helper.mjs'
import { testTempDir } from './temp-dir.mjs'

// These Linux fixtures assume /bin/sh and executable temporary storage.
function fakeBrowser(t, script) {
  const bin = join(testTempDir(t, 'fake-browser-'), 'browser')
  writeFileSync(bin, `#!/bin/sh\n${script}\n`, { mode: 0o755 })
  return bin
}

test('profile cleanup releases stderr held by a browser descendant', { timeout: 5000 }, async t => {
  const bin = fakeBrowser(t, 'sleep 8 & echo $! >&2')
  const profile = createChromeProfile(t, 'poe2-inherited-stderr-')
  const browser = profile.launch([], { bin })
  const directory = browser.spawnargs.find(arg => arg.startsWith('--user-data-dir=')).slice('--user-data-dir='.length)
  const [[pid]] = await Promise.all([once(browser.stderr, 'data'), once(browser, 'exit')])
  assert.ok(Number(pid) > 1)
  try {
    assert.equal(browser.stderr.destroyed, false)
    assert.ok(existsSync(directory))
    await profile.close()
    assert.equal(browser.stderr.destroyed, true)
    assert.equal(existsSync(directory), false)
  } finally {
    process.kill(Number(pid))
  }
})

test('Chrome profiles are removed after failed startup and test timeout', t => {
  // Run intentionally failing tests in a child with its own directory.
  const root = testTempDir(t, 'profile-cleanup-')
  const env = { ...process.env, POE2_TEST_TMPDIR: root, FAKE_BROWSER: fakeBrowser(t, 'exec sleep 8') }
  delete env.NODE_TEST_CONTEXT
  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', `
    import test from 'node:test'
    import { createChromeProfile } from './cdp-helper.mjs'
    test('failed startup', async t => {
      const profile = createChromeProfile(t, 'poe2-startup-')
      profile.launch([], { bin: process.execPath })
      await profile.connect()
    })
    test('timeout', { timeout: 25 }, async t => {
      const profile = createChromeProfile(t, 'poe2-timeout-')
      const browser = profile.launch([], { bin: process.env.FAKE_BROWSER })
      browser.once('exit', (_, signal) => console.log('timeout browser exited:', signal))
      await new Promise(resolve => setTimeout(resolve, 100))
    })
  `], { cwd: import.meta.dirname, env, encoding: 'utf8', timeout: 10000 })
  assert.ifError(result.error)
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stdout, /Chrome exited before DevTools opened/)
  assert.match(result.stdout, /test timed out/)
  assert.match(result.stdout, /timeout browser exited: SIGTERM/)
  assert.deepEqual(readdirSync(root), [])
})

test('the HTTP server closes even when profile removal exhausts its retries', t => {
  const root = testTempDir(t, 'profile-removal-')
  const env = { ...process.env, POE2_TEST_TMPDIR: root, CHROME_BIN: process.execPath }
  delete env.NODE_TEST_CONTEXT
  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', `
    import assert from 'node:assert/strict'
    import fs from 'node:fs/promises'
    import http from 'node:http'
    import { syncBuiltinESMExports } from 'node:module'
    import test from 'node:test'
    import { openTestBrowser } from './cdp-helper.mjs'

    const createServer = http.createServer
    http.createServer = (...args) => {
      const server = createServer(...args)
      server.once('close', () => console.log('server closed'))
      return server.unref()
    }
    fs.rm = async () => { throw Object.assign(new Error('profile removal failed'), { code: 'ENOTEMPTY' }) }
    syncBuiltinESMExports()
    test('failed removal', async t => {
      await assert.rejects(openTestBrowser(t, 'poe2-removal-', { dir: '.' }), /Chrome exited before DevTools opened/)
    })
  `], { cwd: import.meta.dirname, env, encoding: 'utf8', timeout: 10000 })
  assert.ifError(result.error)
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stdout, /profile removal failed/)
  assert.match(result.stdout, /ENOTEMPTY/)
  assert.match(result.stdout, /server closed/)
})
