/**
 * JSON qui transporte aussi des octets (audio du micro, modèle de veille) :
 * l'IPC d'Electron le fait seul, le WebSocket non.
 */

const enBase64 = (o: Uint8Array): string =>
  typeof Buffer !== 'undefined' ? Buffer.from(o).toString('base64') : btoa(Array.from(o, (c) => String.fromCharCode(c)).join(''))

export function coder(v: unknown): string {
  return JSON.stringify(v, function (this: Record<string, unknown>, cle: string, valeur: unknown) {
    // `this[cle]` : la valeur d'origine, avant le `toJSON` de Buffer.
    const brut = this[cle]
    if (brut instanceof ArrayBuffer) return { __octets: enBase64(new Uint8Array(brut)) }
    if (ArrayBuffer.isView(brut)) return { __octets: enBase64(new Uint8Array(brut.buffer, brut.byteOffset, brut.byteLength)) }
    return valeur
  })
}

export function decoder(texte: string): any {
  return JSON.parse(texte, (_cle, v) => {
    if (v && typeof v === 'object' && typeof v.__octets === 'string') {
      if (typeof Buffer !== 'undefined') return Buffer.from(v.__octets, 'base64')
      return Uint8Array.from(atob(v.__octets), (c) => c.charCodeAt(0))
    }
    return v
  })
}
