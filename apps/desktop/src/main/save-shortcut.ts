import { randomUUID } from 'node:crypto'
import { openSync, closeSync, writeFileSync, renameSync, unlinkSync } from 'node:fs'

// Keep the last working file intact until the replacement is fully written.
export function saveShortcut(file: string, key: string) {
  const pending = file + '.' + randomUUID() + '.tmp'
  const descriptor = openSync(pending, 'wx')
  try {
    try {
      writeFileSync(descriptor, key)
    } finally {
      closeSync(descriptor)
    }
    renameSync(pending, file)
  } catch (error) {
    try { unlinkSync(pending) } catch { /* Preserve the original failure. */ }
    throw error
  }
}
