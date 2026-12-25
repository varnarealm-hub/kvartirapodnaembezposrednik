import { useMemo } from 'react'
import type { Listing } from '../api/types'
import { buildExamples } from '../data/examples'
import { MiniFlyer } from './Flyer'

/** Афишът за показ: от истинска обява, ако има, иначе от примерна */
export function SampleFlyer({ l }: { l?: Listing }) {
  const x = useMemo(() => l ?? buildExamples().find((e) => e.city === 'Варна')!, [l])
  return <MiniFlyer l={x} />
}
