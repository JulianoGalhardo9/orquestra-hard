import { chmod, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { orqShims } from '../platform'

/** Writes the `orq` launchers and returns the folder to put on the PATH. */
export async function installShims(home: string): Promise<string> {
  const bin = join(home, 'bin')
  await mkdir(bin, { recursive: true })
  for (const shim of orqShims()) {
    await writeFile(join(bin, shim.name), shim.content, 'utf8')
    await chmod(join(bin, shim.name), 0o755)
  }
  return bin
}
