import { useState } from 'react'
import { Alert } from '../components/Alert.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { DatasetStep } from '../components/publish/DatasetStep.tsx'
import { ModelStep } from '../components/publish/ModelStep.tsx'
import { PublicationStep, type CardToPublish } from '../components/publish/PublicationStep.tsx'
import { RegistrationStep } from '../components/publish/RegistrationStep.tsx'
import { Stepper } from '../components/publish/Stepper.tsx'
import { primaryButton, secondaryButton } from '../components/styles.ts'
import {
  isLocked,
  isStepComplete,
  STEP_LABELS,
  maxReachableStep,
  usePublishWizard,
  type WizardState,
  type WizardStep,
} from '../hooks/usePublishWizard.ts'
import { errorText, useI18n, type Localized } from '../lib/i18n.ts'
import {
  cardFileName,
  getApi,
  getDemoCardHost,
  getRegistry,
  type ApiService,
  type CardHost,
  type RegistryService,
} from '../services/index.ts'

type Services = { ok: true; registry: RegistryService; api: ApiService; cardHost: CardHost | null } | { ok: false; message: Localized }

function loadServices(): Services {
  try {
    return { ok: true, registry: getRegistry(), api: getApi(), cardHost: getDemoCardHost() }
  } catch (error) {
    return { ok: false, message: errorText(error) }
  }
}

export function Publish() {
  const { t } = useI18n()
  const [services] = useState(loadServices)

  return (
    <>
      <PageHeader title={t('Publier un modèle', 'Publish a model')}>
        <p>
          {t(
            "Enregistrez l'empreinte d'un modèle, de sa model card et de son dataset sur Sepolia. Vos fichiers restent sur votre ordinateur : seules leurs empreintes SHA-256 sont envoyées.",
            'Register the fingerprint of a model, its model card and its dataset on Sepolia. Your files stay on your computer: only their SHA-256 fingerprints are sent.',
          )}
        </p>
      </PageHeader>
      {services.ok ? (
        <PublishWizard {...services} />
      ) : (
        <Alert tone="bad" role="alert">
          {t(services.message)}
        </Alert>
      )}
    </>
  )
}

function PublishWizard({ registry, api, cardHost }: { registry: RegistryService; api: ApiService; cardHost: CardHost | null }) {
  const { t } = useI18n()
  const [state, dispatch] = usePublishWizard()
  const { step } = state
  const locked = isLocked(state)
  const goTo = (target: WizardStep) => dispatch({ type: 'goTo', step: target })

  return (
    <div>
      <Stepper current={step} reachable={maxReachableStep(state)} onSelect={goTo} disabled={locked} />
      <h2 className="mb-4 font-display text-2xl font-bold text-ink">
        {t(`Étape ${step} : ${STEP_LABELS[step].fr}`, `Step ${step}: ${STEP_LABELS[step].en}`)}
      </h2>

      {step === 1 && (
        <DatasetStep
          registry={registry}
          api={api}
          dataset={state.dataset}
          onChange={(dataset) => dispatch({ type: 'setDataset', dataset })}
        />
      )}
      {step === 2 && state.dataset && (
        <ModelStep
          registry={registry}
          api={api}
          dataset={state.dataset}
          model={state.model}
          onChange={(model) => dispatch({ type: 'setModel', model })}
        />
      )}
      {step === 3 && (
        <PublicationStep
          api={api}
          cards={cardsToPublish(state)}
          published={state.published}
          onPublished={(card, value) => dispatch({ type: 'setPublished', card, value })}
          cardHost={cardHost}
        />
      )}
      {step === 4 && (
        <RegistrationStep
          registry={registry}
          state={state}
          onTxUpdate={(tx, txState) => dispatch({ type: 'txUpdate', tx, state: txState })}
          onReset={() => dispatch({ type: 'reset' })}
        />
      )}

      {step < 4 && (
        <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-line pt-6">
          <button
            type="button"
            onClick={() => goTo((step - 1) as WizardStep)}
            disabled={step === 1 || locked}
            className={secondaryButton}
          >
            {t('Précédent', 'Back')}
          </button>
          <button
            type="button"
            onClick={() => goTo((step + 1) as WizardStep)}
            disabled={!isStepComplete(state, step) || locked}
            className={primaryButton}
          >
            {t('Suivant : ', 'Next: ')}
            {t(STEP_LABELS[(step + 1) as WizardStep])}
          </button>
        </div>
      )}
      {step === 4 && !locked && (
        <div className="mt-8 border-t border-line pt-6">
          <button type="button" onClick={() => goTo(3)} className={secondaryButton}>
            {t('Précédent', 'Back')}
          </button>
        </div>
      )}
    </div>
  )
}

/** Cards à publier : la model card, plus la dataset card si le dataset est nouveau. */
function cardsToPublish({ dataset, model }: WizardState): CardToPublish[] {
  const cards: CardToPublish[] = []
  if (dataset?.kind === 'new') {
    cards.push({
      kind: 'dataset',
      label: 'Dataset card',
      fileName: cardFileName('dataset', dataset.draft.card.name),
      draft: dataset.draft,
    })
  }
  if (model) {
    const { card } = model.draft
    cards.push({ kind: 'model', label: 'Model card', fileName: cardFileName('model', card.name, card.version), draft: model.draft })
  }
  return cards
}
