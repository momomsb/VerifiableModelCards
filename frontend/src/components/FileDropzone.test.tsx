import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FileDropzone } from './FileDropzone.tsx'

const TITLE = 'Déposez un fichier'

function setup(disabled = false) {
  const onFile = vi.fn()
  render(<FileDropzone onFile={onFile} title={TITLE} hint="ou cliquez" disabled={disabled} />)
  const input = screen.getByLabelText(new RegExp(TITLE)) as HTMLInputElement
  const zone = input.closest('label')!
  return { onFile, input, zone }
}

describe('FileDropzone', () => {
  it('transmet un fichier déposé', () => {
    const { onFile, zone } = setup()
    const file = new File(['abc'], 'modele.bin')
    fireEvent.drop(zone, { dataTransfer: { files: [file] } })
    expect(onFile).toHaveBeenCalledExactlyOnceWith(file)
  })

  it('transmet un fichier choisi avec le sélecteur', () => {
    const { onFile, input } = setup()
    const file = new File(['abc'], 'modele.bin')
    fireEvent.change(input, { target: { files: [file] } })
    expect(onFile).toHaveBeenCalledExactlyOnceWith(file)
  })

  it('ignore un dépôt sans fichier', () => {
    const { onFile, zone } = setup()
    fireEvent.drop(zone, { dataTransfer: { files: [] } })
    expect(onFile).not.toHaveBeenCalled()
  })

  it('ignore les fichiers quand elle est désactivée', () => {
    const { onFile, zone, input } = setup(true)
    expect(input).toBeDisabled()
    fireEvent.drop(zone, { dataTransfer: { files: [new File(['abc'], 'a.bin')] } })
    expect(onFile).not.toHaveBeenCalled()
  })
})
