import { mkdtempSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// node:test skips later after hooks on rejection, which can leave a server listening.
const cleanups = new WeakMap()
export function onTestCleanup(t, cleanup) {
  if (!cleanups.has(t)) {
    const steps = []
    cleanups.set(t, steps)
    t.after(async () => {
      const errors = []
      for (const step of steps) {
        try { await step() } catch (error) { errors.push(error) }
      }
      if (errors.length) throw errors[0]
    })
  }
  cleanups.get(t).push(cleanup)
}

export function createTempDir(prefix) {
  const directory = mkdtempSync(join(process.env.POE2_TEST_TMPDIR ?? tmpdir(), prefix))
  return {
    directory,
    // rmSync can leave a partial tree when Chrome changes files during removal.
    remove: () => rm(directory, { recursive: true, force: true, maxRetries: 5 }),
  }
}

export function testTempDir(t, prefix) {
  const { directory, remove } = createTempDir(prefix)
  onTestCleanup(t, remove)
  return directory
}
