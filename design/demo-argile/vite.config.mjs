import { resolve } from 'path'
import { defineConfig } from 'vite'
// Démo des trois avatars en argile : le vrai poulpe2d.ts de l'app, servi seul dans le navigateur.
export default defineConfig({
  root: __dirname,
  resolve: { alias: { '@shared': resolve(__dirname, '../../src/shared') } },
  server: { port: 5199, open: false, fs: { allow: [resolve(__dirname, '../..')] } }
})
