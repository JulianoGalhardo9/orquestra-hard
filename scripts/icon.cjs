// Renders resources/icon.svg to icon.png, which electron-builder turns into .ico and .icns.
// Run with: npx electron scripts/icon.cjs [preview.png]
const fs = require('node:fs')
const path = require('node:path')
const { app, BrowserWindow } = require('electron')

const dir = path.join(__dirname, '..', 'resources')

app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false })
  await window.loadURL('data:text/html,<p>')
  const svg = fs.readFileSync(path.join(dir, 'icon.svg')).toString('base64')
  const draw = (sizes, background) =>
    window.webContents.executeJavaScript(`(async () => {
      const image = new Image()
      image.src = 'data:image/svg+xml;base64,${svg}'
      await image.decode()
      const sizes = ${JSON.stringify(sizes)}
      const canvas = document.createElement('canvas')
      canvas.width = sizes.reduce((a, b) => a + b, 0)
      canvas.height = Math.max(...sizes)
      const context = canvas.getContext('2d')
      context.imageSmoothingQuality = 'high'
      if (${JSON.stringify(background ?? '')}) { context.fillStyle = ${JSON.stringify(background ?? '')}; context.fillRect(0, 0, canvas.width, canvas.height) }
      let x = 0
      for (const size of sizes) { context.drawImage(image, x, 0, size, size); x += size }
      return canvas.toDataURL('image/png').split(',')[1]
    })()`)
  const save = (file, data) => fs.writeFileSync(file, Buffer.from(data, 'base64'))
  save(path.join(dir, 'icon.png'), await draw([1024]))
  if (process.argv[2]) save(process.argv[2], await draw([512, 128, 64, 48, 32, 24, 16], '#8a8f98'))
  app.quit()
})
