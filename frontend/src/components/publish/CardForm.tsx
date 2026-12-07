import { CircleX } from 'lucide-react'
import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react'
import { errorText, useI18n, type Localized } from '../../lib/i18n.ts'
import { ApiError } from '../../services/index.ts'
import { Alert } from '../Alert.tsx'
import { inputClass, primaryButton } from '../styles.ts'

export interface FieldDef<K extends string> {
  name: K
  label: Localized
  required?: boolean
  multiline?: boolean
  placeholder?: Localized
}

/** Champs regroupés par thème (un <fieldset> par groupe). */
export interface FieldGroup<K extends string> {
  title: Localized
  fields: FieldDef<K>[]
}

interface CardFormProps<K extends string> {
  groups: FieldGroup<K>[]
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
  const { t } = useI18n()
  const { groups, values, onChange, onSubmit, submitting, submitLabel, error, children } = props
  const formRef = useRef<HTMLFormElement>(null)
  const issues = error instanceof ApiError ? error.issues : []
  const generalError = error && issues.length === 0 ? errorText(error) : null

  // Après un refus, place le curseur dans le premier champ en erreur.
  useEffect(() => {
    if (error) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [error])

  function submit(event: FormEvent) {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-8">
      {groups.map((group) => (
        <fieldset key={group.title.fr} className="min-w-0">
          <legend className="mb-4 w-full border-b border-line pb-2 text-lg font-semibold text-brand">{t(group.title)}</legend>
          <div className="grid items-start gap-5 sm:grid-cols-2">
            {group.fields.map((field) => (
              <CardField
                key={field.name}
                field={field}
                value={values[field.name]}
                onChange={(value) => onChange(field.name, value)}
                disabled={submitting}
                message={issues.find((issue) => issue.field === field.name)?.message}
              />
            ))}
          </div>
        </fieldset>
      ))}

      {children}

      {generalError && (
        <Alert tone="bad" role="alert">
          {t(generalError)}
        </Alert>
      )}
      {issues.length > 0 && (
        <Alert tone="bad" role="alert">
          {t(
            'Le backend a refusé la card : corrigez les champs signalés.',
            'The backend refused the card: correct the highlighted fields.',
          )}
        </Alert>
      )}

      <button type="submit" disabled={submitting} className={primaryButton}>
        {submitting ? t('Génération…', 'Generating…') : submitLabel}
      </button>
    </form>
  )
}

interface CardFieldProps {
  field: FieldDef<string>
  value: string
  onChange: (value: string) => void
  disabled: boolean
  /** Message d'erreur du backend pour ce champ. */
  message: Localized | undefined
}

/** Un champ : libellé, saisie et erreur juste en dessous. */
function CardField({ field, value, onChange, disabled, message }: CardFieldProps) {
  const { t } = useI18n()
  const id = useId()
  const common = {
    id,
    name: field.name,
    value,
    placeholder: field.placeholder && t(field.placeholder),
    required: field.required,
    disabled,
    'aria-invalid': message ? true : undefined,
    'aria-describedby': message ? `${id}-error` : undefined,
    className: inputClass,
  }
  return (
    <div className={field.multiline ? 'sm:col-span-2' : undefined}>
      <label htmlFor={id} className="mb-1 block font-semibold text-ink">
        {t(field.label)}
        {field.required ? ' *' : <span className="font-normal text-muted"> {t('(facultatif)', '(optional)')}</span>}
      </label>
      {field.multiline ? (
        <textarea rows={3} {...common} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input type="text" {...common} onChange={(e) => onChange(e.target.value)} />
      )}
      {message && (
        <p id={`${id}-error`} className="mt-1 flex gap-2 font-semibold text-bad">
          <CircleX className="mt-0.5 size-5 shrink-0" />
          <span className="min-w-0">{t(message)}</span>
        </p>
      )}
    </div>
  )
}
