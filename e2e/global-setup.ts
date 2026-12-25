import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * One folder holds every sandbox of a run and is deleted at the end, so runs do not pile up in the
 * temp folder. Sandboxes under ORQ_E2E_ROOT are the user's choice and stay.
 */
export default async function globalSetup() {
  const run = await mkdtemp(join(tmpdir(), 'orq-e2e-run-'))
  // Workers start after this and inherit it.
  process.env.ORQ_E2E_RUN = run
  return async () => {
    // An app may still be closing, holding a file for a moment.
    await rm(run, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {})
  }
}
