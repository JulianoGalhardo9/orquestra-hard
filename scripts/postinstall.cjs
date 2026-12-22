// node-pty ships its macOS spawn-helper without the executable bit, which makes
// every spawn fail with "posix_spawnp failed". Restore it after each install.
const fs = require('node:fs')
const path = require('node:path')

const prebuilds = path.join(__dirname, '..', 'node_modules', 'node-pty', 'prebuilds')
if (fs.existsSync(prebuilds)) {
  for (const dir of fs.readdirSync(prebuilds)) {
    const helper = path.join(prebuilds, dir, 'spawn-helper')
    if (fs.existsSync(helper)) fs.chmodSync(helper, 0o755)
  }
}

// Electron downloads its binary lazily, on the first require. electron-vite reads the
// binary path straight from disk, so trigger the download here instead of at `npm run dev`.
require('electron')
