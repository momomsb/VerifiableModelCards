import { Check } from 'lucide-react'
import { STEP_LABELS, type WizardStep } from '../../hooks/usePublishWizard.ts'
import { useI18n } from '../../lib/i18n.ts'

const STEPS: WizardStep[] = [1, 2, 3, 4]

interface StepperProps {
  current: WizardStep
  /** Étapes au-delà de celle-ci : pas encore accessibles. */
  reachable: WizardStep
  onSelect: (step: WizardStep) => void
  disabled: boolean
}

/** Fil d'étapes de l'assistant ; les étapes déjà accessibles sont cliquables. */
export function Stepper({ current, reachable, onSelect, disabled }: StepperProps) {
  const { t } = useI18n()
  return (
    <nav aria-label={t('Étapes de la publication', 'Publication steps')} className="mb-8">
      <ol className="grid grid-cols-4 gap-2 sm:gap-4">
        {STEPS.map((step) => {
          const active = step === current
          const done = step < reachable && !active
          // Le trait au-dessus de chaque étape forme la ligne de progression.
          const line = active || done ? 'border-brand' : 'border-line'
          const circle = active
            ? 'border-brand bg-brand text-white'
            : done
              ? 'border-brand bg-white text-brand'
              : 'border-edge bg-white text-muted'
          return (
            <li key={step}>
              <button
                type="button"
                onClick={() => onSelect(step)}
                disabled={disabled || step > reachable || active}
                aria-current={active ? 'step' : undefined}
                className={`flex w-full items-center gap-3 border-t-4 pt-3 text-left ${line} ${
                  active ? 'font-semibold text-ink' : 'text-muted not-disabled:hover:text-brand'
                }`}
              >
                <span
                  aria-hidden
                  className={`flex size-9 shrink-0 items-center justify-center rounded-full border-2 font-semibold ${circle}`}
                >
                  {done ? <Check className="size-5" strokeWidth={3} /> : step}
                </span>
                {/* Sur téléphone, seul le titre de l'étape en cours est écrit, sous le fil. */}
                <span className="sr-only sm:not-sr-only">{t(STEP_LABELS[step])}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
