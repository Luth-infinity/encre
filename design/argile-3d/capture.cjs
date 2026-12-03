// Rend la scène image par image dans une fenêtre cachée : electron capture.cjs <espece> <sortie> [images] [taille]
const { app, BrowserWindow } = require('electron')
const fs = require('fs'), path = require('path')
const [espece = 'tako', sortie = '/tmp/argile', n = '1', taille = '800'] = process.argv.slice(2).filter((a) => !a.startsWith('-') && !a.endsWith('.cjs') && a !== '.')
app.commandLine.appendSwitch('ignore-gpu-blocklist')
app.whenReady().then(async () => {
  fs.mkdirSync(sortie, { recursive: true })
  const w = new BrowserWindow({ show: false, width: +taille, height: +taille, webPreferences: { offscreen: false, backgroundThrottling: false } })
  w.webContents.on('console-message', (_e, _l, m) => console.log('page:', m))
  await w.loadFile(path.join(__dirname, process.env.SCENE || 'scene.html'), { query: { espece, w: taille, h: taille } })
  for (let k = 0; k < 100 && !(await w.webContents.executeJavaScript('!!window.pret')); k++) await new Promise((r) => setTimeout(r, 100))
  const N = +n
  for (let i = 0; i < N; i++) {
    const t = N === 1 ? 0 : (i / N) * 4
    const url = await w.webContents.executeJavaScript(`rendre(${t})`)
    fs.writeFileSync(path.join(sortie, `${String(i).padStart(3, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'))
  }
  app.quit()
})
