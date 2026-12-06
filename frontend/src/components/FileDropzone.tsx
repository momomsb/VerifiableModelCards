import { FileUp } from 'lucide-react'
import { useId, useState, type DragEvent } from 'react'

interface FileDropzoneProps {
  onFile: (file: File) => void
  title: string
  hint?: string
  disabled?: boolean
}

/** Zone de dépôt d'un fichier : glisser-déposer ou clic (sélecteur de fichiers, accessible au clavier). */
export function FileDropzone({ onFile, title, hint, disabled = false }: FileDropzoneProps) {
  const inputId = useId()
  const [dragging, setDragging] = useState(false)

  function accept(files: FileList | null | undefined) {
    const file = files?.[0]
    if (file && !disabled) onFile(file)
  }

  function onDragOver(event: DragEvent) {
    event.preventDefault() // nécessaire pour autoriser le dépôt
    if (!disabled) setDragging(true)
  }

  function onDrop(event: DragEvent) {
    event.preventDefault() // sinon le navigateur ouvre le fichier
    setDragging(false)
    accept(event.dataTransfer.files)
  }

  const state = disabled
    ? 'cursor-not-allowed border-line text-muted'
    : dragging
      ? 'border-brand bg-brand-soft text-brand'
      : 'cursor-pointer border-edge bg-white text-ink hover:border-brand hover:bg-brand-soft'

  return (
    <label
      htmlFor={inputId}
      aria-disabled={disabled}
      onDragOver={onDragOver}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={`relative flex flex-col items-center gap-3 rounded-box border-2 border-dashed px-6 py-10 text-center transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${state}`}
    >
      <input
        id={inputId}
        type="file"
        className="sr-only"
        disabled={disabled}
        onChange={(event) => {
          accept(event.target.files)
          event.target.value = '' // permet de redéposer le même fichier
        }}
      />
      <FileUp className="pointer-events-none size-12" strokeWidth={1.5} />
      <span className="pointer-events-none text-xl font-semibold">{title}</span>
      {hint && <span className="pointer-events-none max-w-xl text-muted">{hint}</span>}
    </label>
  )
}
