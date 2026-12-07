import { describe, expect, it } from 'vitest'
import { backendText } from './backendText.ts'
import { CARD_MESSAGES } from './cardFields.ts'

describe('backendText', () => {
  it.each(Object.values(CARD_MESSAGES))('traduit « %s »', (message) => {
    const { fr, en } = backendText(message)
    expect(fr).toBe(message)
    expect(en).not.toBe(message)
  })

  it('garde les valeurs contenues dans le message', () => {
    expect(backendText('Au moins 1 élément(s) attendu(s).').en).toBe('At least 1 item(s) expected.')
    expect(backendText('Lecture blockchain impossible : timeout').en).toBe('Could not read the blockchain: timeout')
  })

  it('laisse un message inconnu tel quel', () => {
    expect(backendText('Field required')).toEqual({ fr: 'Field required', en: 'Field required' })
  })
})
