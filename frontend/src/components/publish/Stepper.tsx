import { STEP_LABELS, type WizardStep } from '../../hooks/usePublishWizard.ts'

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
  return (
    <nav aria-label="Étapes de la publication" className="mb-8">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STEPS.map((step) => {
          const active = step === current
          const done = step < reachable && !active
          const style = active
            ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
            : done
              ? 'border-emerald-300 bg-white text-slate-700 hover:bg-slate-50'
              : 'border-slate-200 bg-white text-slate-400'
          return (
            <li key={step}>
              <button
                type="button"
                onClick={() => onSelect(step)}
                disabled={disabled || step > reachable || active}
                aria-current={active ? 'step' : undefined}
                className={`flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm font-medium disabled:cursor-default ${style}`}
              >
                <span
                  aria-hidden
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs ${
                    done ? 'bg-emerald-100 text-emerald-700' : active ? 'bg-indigo-600 text-white' : 'bg-slate-100'
                  }`}
                >
                  {done ? '✓' : step}
                </span>
                {STEP_LABELS[step]}
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
