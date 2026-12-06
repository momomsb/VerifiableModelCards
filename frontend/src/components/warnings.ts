import type { CardIntegrity, ModelRecord } from '../services/index.ts'

export interface Warning {
  title: string
  text: string
}

/**
 * Avertissements d'un fichier authentique : modèle déprécié, card modifiée, ou les deux.
 * Partagé par le verdict de /verify et par les fiches. Un dataset n'a pas de `model`.
 */
export function getWarnings(card: CardIntegrity, model?: ModelRecord): Warning[] {
  const warnings: Warning[] = []
  if (model?.deprecated) {
    warnings.push({
      title: 'Modèle déprécié par son créateur',
      text: `Il reste vérifiable, mais ne devrait plus être utilisé. Motif : ${model.deprecationReason || 'non indiqué.'}`,
    })
  }
  if (card.status === 'mismatch') {
    warnings.push({
      title: 'Card modifiée depuis son enregistrement',
      text: "La description publiée en ligne n'est plus celle que le créateur a enregistrée : ne vous y fiez pas.",
    })
  }
  return warnings
}
