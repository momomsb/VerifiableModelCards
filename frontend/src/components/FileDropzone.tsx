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
    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
    : dragging
      ? 'border-indigo-500 bg-indigo-50 text-indigo-800'
      : 'cursor-pointer border-slate-300 bg-white text-slate-700 hover:border-indigo-400 hover:bg-slate-50'

  return (
    <label
      htmlFor={inputId}
      aria-disabled={disabled}
      onDragOver={onDragOver}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={`flex flex-col items-center gap-2 rounded-lg border-2 border-dashed px-6 py-12 text-center transition focus-within:ring-2 focus-within:ring-indigo-500 ${state}`}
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
      <span className="pointer-events-none font-medium">{title}</span>
      {hint && <span className="pointer-events-none max-w-md text-sm text-slate-500">{hint}</span>}
    </label>
  )
}
