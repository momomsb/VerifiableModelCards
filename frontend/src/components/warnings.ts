import { text, type Localized } from '../lib/i18n.ts'
import type { CardIntegrity, ModelRecord } from '../services/index.ts'

export interface Warning {
  title: Localized
  text: Localized
}

/**
 * Avertissements d'un fichier authentique : modèle déprécié, card modifiée, ou les deux.
 * Partagé par le verdict de /verify et par les fiches. Un dataset n'a pas de `model`.
 */
export function getWarnings(card: CardIntegrity, model?: ModelRecord): Warning[] {
  const warnings: Warning[] = []
  if (model?.deprecated) {
    warnings.push({
      title: text('Modèle déprécié par son créateur', 'Model deprecated by its creator'),
      text: text(
        `Il reste vérifiable, mais ne devrait plus être utilisé. Motif : ${model.deprecationReason || 'non indiqué.'}`,
        `It can still be verified, but should no longer be used. Reason: ${model.deprecationReason || 'not given.'}`,
      ),
    })
  }
  if (card.status === 'mismatch') {
    warnings.push({
      title: text('Card modifiée depuis son enregistrement', 'Card modified since it was registered'),
      text: text(
        "La description publiée en ligne n'est plus celle que le créateur a enregistrée : ne vous y fiez pas.",
        'The description published online is no longer the one the creator registered: do not rely on it.',
      ),
    })
  }
  return warnings
}
