import { useId, type FormEvent, type ReactNode } from 'react'
import { ApiError, errorMessage } from '../../services/index.ts'
import { primaryButton } from '../styles.ts'

export interface FieldDef<K extends string> {
  name: K
  label: string
  required?: boolean
  multiline?: boolean
  placeholder?: string
}

interface CardFormProps<K extends string> {
  fields: FieldDef<K>[]
  values: Record<K, string>
  onChange: (name: K, value: string) => void
  onSubmit: () => void
  submitting: boolean
  submitLabel: string
  /** Erreur de la dernière génération : les erreurs 422 sont affichées sous chaque champ. */
  error: unknown
  /** Informations en lecture seule affichées avant le bouton (hash pré-remplis...). */
  children?: ReactNode
}

/** Formulaire d'une card (dataset ou modèle), envoyé au backend pour validation. */
export function CardForm<K extends string>(props: CardFormProps<K>) {
  const { fields, values, onChange, onSubmit, submitting, submitLabel, error, children } = props
  const formId = useId()
  const issues = error instanceof ApiError ? error.issues : []
  const fieldError = (name: string) => issues.find((issue) => issue.field === name)?.message
  const generalError = error && issues.length === 0 ? errorMessage(error) : null

  function submit(event: FormEvent) {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {fields.map((field) => {
        const id = `${formId}-${field.name}`
        const message = fieldError(field.name)
        const common = {
          id,
          name: field.name,
          value: values[field.name],
          placeholder: field.placeholder,
          required: field.required,
          disabled: submitting,
          'aria-invalid': message ? true : undefined,
          'aria-describedby': message ? `${id}-error` : undefined,
          className:
            'w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none aria-invalid:border-red-500',
        }
        return (
          <div key={field.name}>
            <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
              {field.label}
              {field.required ? ' *' : <span className="font-normal text-slate-500"> (facultatif)</span>}
            </label>
            {field.multiline ? (
              <textarea rows={3} {...common} onChange={(e) => onChange(field.name, e.target.value)} />
            ) : (
              <input type="text" {...common} onChange={(e) => onChange(field.name, e.target.value)} />
            )}
            {message && (
              <p id={`${id}-error`} className="mt-1 text-sm text-red-600">
                {message}
              </p>
            )}
          </div>
        )
      })}

      {children}

      {generalError && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          {generalError}
        </p>
      )}
      {issues.length > 0 && (
        <p role="alert" className="text-sm text-red-700">
          Le backend a refusé la card : corrigez les champs signalés.
        </p>
      )}

      <button type="submit" disabled={submitting} className={primaryButton}>
        {submitting ? 'Génération…' : submitLabel}
      </button>
    </form>
  )
}
