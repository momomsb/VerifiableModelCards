/**
 * Fait télécharger `text` par le navigateur sous le nom `fileName`.
 * Le fichier contient exactement `text` encodé en UTF-8 (sans BOM) : son SHA-256 est donc
 * celui calculé par sha256Text(text).
 */
export function downloadText(fileName: string, text: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  // Laisse au navigateur le temps de démarrer le téléchargement.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
