import { creerPoulpe2D, type Poulpe2D } from '../../src/renderer/src/poulpe2d'
import type { Espece, Humeur } from '@shared/types'

const COULEURS: Record<Humeur, string> = {
  repos: '#B7A6F5', ecoute: '#3CC8F2', reflechit: '#FF6FB5', bosse: '#FF9A3C', accord: '#FFC933', fini: '#3DDC84', note: '#7E8BFF'
}
const NOMS: Record<Humeur, string> = {
  repos: 'Au repos', ecoute: 'Écoute', reflechit: 'Réfléchit', bosse: 'Bosse', accord: 'Attend ton accord', note: 'Écrit ses notes', fini: 'Fini'
}
const ORDRE: Humeur[] = ['repos', 'ecoute', 'reflechit', 'bosse', 'accord', 'note', 'fini']
const AVATARS: [Espece, string][] = [['poulpe', 'Tako'], ['meduse', 'Nori'], ['axolotl', 'Momo']]

const vues: Poulpe2D[] = []
const anneaux: HTMLElement[] = []
const etats: HTMLElement[] = []
const el = (t: string, cls = '', txt = ''): HTMLElement => { const e = document.createElement(t); e.className = cls; e.textContent = txt; return e }

for (const [esp, nom] of AVATARS) {
  const carte = el('div', 'carte'), b = el('div', 'bulle'), cv = document.createElement('canvas'), a = el('div', 'anneau')
  b.append(cv, a); carte.append(b, el('div', 'nom', nom)); const et = el('div', 'etat'); carte.append(et)
  document.getElementById('bulles')!.append(carte)
  vues.push(creerPoulpe2D(cv, 'debord', 'repos', esp)); anneaux.push(a); etats.push(et)

  const pb = el('div', 'bulle petit'), pcv = document.createElement('canvas'), pa = el('div', 'anneau')
  pa.style.cssText = 'width:103px;height:103px;border-width:3px'
  pb.append(pcv, pa); document.getElementById('petits')!.append(pb)
  vues.push(creerPoulpe2D(pcv, 'debord', 'repos', esp)); anneaux.push(pa)

  const cc = el('div', 'carte'), ccv = document.createElement('canvas'); ccv.className = 'coin'
  cc.append(ccv); document.getElementById('coins')!.append(cc)
  creerPoulpe2D(ccv, 'coin', 'repos', esp)
}

const barre = document.getElementById('humeurs')!
const boutons = new Map<Humeur, HTMLButtonElement>()
let auto = 0
const choisir = (h: Humeur): void => {
  vues.forEach((v) => v.humeur(h))
  anneaux.forEach((a) => a.style.setProperty('--h', COULEURS[h]))
  etats.forEach((e) => (e.textContent = NOMS[h]))
  boutons.forEach((b, k) => b.classList.toggle('on', k === h))
}
for (const h of ORDRE) {
  const b = document.createElement('button')
  b.innerHTML = `<span class="pt" style="background:${COULEURS[h]}"></span>${NOMS[h]}`
  b.onclick = () => { arreter(); choisir(h) }
  boutons.set(h, b); barre.append(b)
}
barre.append(el('span', 'sep'))
const enchainer = document.createElement('button'); barre.append(enchainer)
const theme = document.createElement('button'); theme.textContent = 'Thème clair'; barre.append(theme)
theme.onclick = () => { const c = document.body.classList.toggle('clair'); theme.textContent = c ? 'Thème sombre' : 'Thème clair' }

// Enchaîne comme une vraie journée : chaque geste, puis un retour au repos pour voir le recul.
const scenario: [Humeur, number][] = ORDRE.slice(1).flatMap((h) => [[h, 4500], ['repos', 2500]] as [Humeur, number][])
let i = 0
const pas = (): void => { const [h, d] = scenario[i++ % scenario.length]; choisir(h); auto = window.setTimeout(pas, d) }
const arreter = (): void => { clearTimeout(auto); auto = 0; enchainer.textContent = '▶ Enchaîner tout seul' }
enchainer.onclick = () => { if (auto) arreter(); else { enchainer.textContent = '■ Arrêter'; i = 0; pas() } }
choisir('repos'); arreter()
