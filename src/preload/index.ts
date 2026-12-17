import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { creerApi } from '../shared/api'

const api = {
  ...creerApi({
    invoke: (canal, ...args) => ipcRenderer.invoke(canal, ...args),
    send: (canal, ...args) => ipcRenderer.send(canal, ...args),
    recevoir: (canal, cb) => {
      const h = (_e: unknown, ...v: unknown[]): void => (cb as (...v: unknown[]) => void)(...v)
      ipcRenderer.on(canal, h)
      return () => ipcRenderer.removeListener(canal, h)
    }
  }),
  /** Le chemin d'un fichier glissé dans le panneau (Electron a retiré `File.path`). */
  cheminFichier: (f: File): string => webUtils.getPathForFile(f),
  /** Le cœur tourne sans écran, servi au navigateur (téléphone) : pas de bulle ni de plein écran. */
  web: false as boolean
}

export type Api = typeof api
contextBridge.exposeInMainWorld('api', api)
