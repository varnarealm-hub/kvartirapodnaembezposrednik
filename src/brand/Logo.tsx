import { MARK_DOOR, MARK_LETTER } from '../art/ground'
import { WORD, WORD_W } from './word'

/** Знакът: „Б“ с козирка и светнала врата */
export function Mark({ size = 40, letter = 'var(--ink)', door = 'var(--lamp)', knob = true, title }: { size?: number; letter?: string; door?: string; knob?: boolean; title?: string }) {
  return (
    <svg viewBox="0 0 99 120" width={(size * 99) / 120} height={size} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d={MARK_LETTER} fill={letter} /><path d={MARK_DOOR} fill={door} />
      {knob && <circle cx="55.5" cy="97" r="2.6" fill={letter} />}
    </svg>
  )
}

/** Логото: „вход“ с българска кирилица, последната буква е самият вход */
export function Logo({ height = 40, color = 'var(--ink)', door = 'var(--lamp)' }: { height?: number; color?: string; door?: string }) {
  const W = WORD_W + 16 + 99 * 1.22
  return (
    <svg className="logo" viewBox={`0 -27 ${W.toFixed(1)} 181`} height={height} width={(height * W) / 181} role="img" aria-label="Вход Б">
      <path d={WORD} transform="translate(0 120)" fill={color} />
      <g transform={`translate(${(WORD_W + 16).toFixed(1)} -26.4) scale(1.22)`} className="logo-b">
        <path d={MARK_LETTER} fill={color} /><path d={MARK_DOOR} fill={door} className="logo-door" /><circle cx="55.5" cy="97" r="2.6" fill={color} />
      </g>
    </svg>
  )
}
