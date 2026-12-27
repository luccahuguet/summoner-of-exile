import { mkdtempSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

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
  t.after(remove)
  return directory
}
