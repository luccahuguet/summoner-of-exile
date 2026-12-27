import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import test from 'node:test'
import { testTempDir } from './temp-dir.mjs'

test('Chrome profiles are removed after failed startup and test timeout', t => {
  // Run intentionally failing tests in a child with its own directory.
  const root = testTempDir(t, 'profile-cleanup-')
  const env = { ...process.env, POE2_TEST_TMPDIR: root }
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
      createChromeProfile(t, 'poe2-timeout-')
      await new Promise(resolve => setTimeout(resolve, 100))
    })
  `], { cwd: import.meta.dirname, env, encoding: 'utf8', timeout: 10000 })
  assert.ifError(result.error)
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stdout, /Chrome exited before DevTools opened/)
  assert.match(result.stdout, /test timed out/)
  assert.deepEqual(readdirSync(root), [])
})
