import { sameText, text, type Localized } from '../lib/i18n.ts'

/*
 * Version anglaise des messages du backend, qui répond en français
 * (backend/app/validation.py et main.py). Un message inconnu est affiché tel quel.
 */
const TRANSLATIONS: [RegExp, string][] = [
  [/^Champ obligatoire\.$/, 'Required field.'],
  [/^Ne doit pas être vide\.$/, 'Must not be empty.'],
  [/^Hash SHA-256 attendu : .*$/, 'Expected a SHA-256 hash: "0x" + 64 lowercase hexadecimal characters.'],
  [/^Lettres, chiffres, .*$/, 'Letters, digits, ".", "_" and "-" only, no spaces (e.g. iris-classifier).'],
  [/^Version au format X\.Y\.Z .*$/, 'Version must look like X.Y.Z (e.g. 1.0.0).'],
  [/^Au moins (\d+) élément\(s\) attendu\(s\)\.$/, 'At least $1 item(s) expected.'],
  [/^Doit être supérieur ou égal à (.+)\.$/, 'Must be greater than or equal to $1.'],
  [/^Trop long \((\d+) caractères maximum\)\.$/, 'Too long ($1 characters maximum).'],
  [/^Format invalide \(attendu : (.+)\)\.$/, 'Invalid format (expected: $1).'],
  [/^Type attendu : (.+)\.$/, 'Expected type: $1.'],
  [/^Champ\(s\) inconnu\(s\) : (.+)\.$/, 'Unknown field(s): $1.'],
  [/^La card ne respecte pas le schéma attendu\.$/, 'The card does not match the expected schema.'],
  [/^Requête invalide\.$/, 'Invalid request.'],
  [/^Identifiant inconnu dans le registre\.$/, 'This ID does not exist in the registry.'],
  [/^Lecture blockchain impossible : ([\s\S]*)$/, 'Could not read the blockchain: $1'],
]

export function backendText(message: string): Localized {
  for (const [pattern, english] of TRANSLATIONS) {
    if (pattern.test(message)) return text(message, message.replace(pattern, english))
  }
  return sameText(message)
}
