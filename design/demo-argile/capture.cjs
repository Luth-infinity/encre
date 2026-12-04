// Capture la démo dans une fenêtre Electron cachée (le Chromium d'Electron lit le VP9 avec transparence).
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const sortie = process.argv[process.argv.length - 1]
const log = (m) => fs.appendFileSync(sortie + '.log', m + '\n')
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
process.on('uncaughtException', (e) => { log(String(e.stack)); app.exit(1) })

app.whenReady().then(async () => {
  try {
    const w = new BrowserWindow({ width: 1100, height: 1300, show: false, webPreferences: { backgroundThrottling: false } })
    await w.loadURL('http://localhost:5199/')
    await pause(3000)
    fs.writeFileSync(sortie + '-repos.png', (await w.webContents.capturePage()).toPNG())
    await w.webContents.executeJavaScript("[...document.querySelectorAll('button')].find(b => b.textContent.includes('Bosse')).click()")
    await pause(2500)
    fs.writeFileSync(sortie + '-bosse.png', (await w.webContents.capturePage()).toPNG())
    log('ok')
  } catch (e) { log(String(e.stack)) }
  app.exit(0)
})
