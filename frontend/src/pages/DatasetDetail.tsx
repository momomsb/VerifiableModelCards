import { useParams } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader.tsx'
import { parseId } from '../lib/format.ts'
import { InvalidId } from './InvalidId.tsx'

export function DatasetDetail() {
  const id = parseId(useParams().id)
  if (id === null) return <InvalidId kind="dataset" />

  return <PageHeader title={`Dataset n° ${id}`} />
}
