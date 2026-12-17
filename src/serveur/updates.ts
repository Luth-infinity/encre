/** Sans écran, pas d'`electron-updater` : la mise à jour passe par `git pull` (ou la future app Android). */
export function surveiller(_surPrete: (version: string) => void): void {}
export async function installer(): Promise<void> {}
