import { useParams } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader.tsx'
import { parseId } from '../lib/format.ts'
import { InvalidId } from './InvalidId.tsx'

export function ModelDetail() {
  const id = parseId(useParams().id)
  if (id === null) return <InvalidId kind="modèle" />

  return <PageHeader title={`Modèle n° ${id}`} />
}
