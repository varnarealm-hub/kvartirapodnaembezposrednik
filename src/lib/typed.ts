/**
 * Страницата се вижда и се попълва още преди приложението да е пристигнало.
 * Каквото човекът е написал или избрал дотогава, се предава на приложението, за да не се губи.
 */
type Box = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
type Tracked = Box & { _valueTracker?: { setValue(v: string): void } }
const isTick = (el: Box): el is HTMLInputElement => el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')
const isList = (el: Box): el is HTMLSelectElement => el instanceof HTMLSelectElement
const touched = (el: Box) =>
  isTick(el) ? (el.type === 'radio' ? el.checked && !el.defaultChecked : el.checked !== el.defaultChecked)
    : isList(el) ? el.selectedIndex > 0 && !el.selectedOptions[0]!.defaultSelected
      : el.value !== el.defaultValue
const taken = (el: Box) => Object.keys(el).some((k) => k.startsWith('__react'))

/** Копче, натиснато, преди да има кой да го чуе. Връзките и формите работят и без нас, копчетата не. */
export function listen(root: HTMLElement) {
  let last: HTMLButtonElement | null = null
  const hear = (e: Event) => { const b = (e.target as Element | null)?.closest?.('button'); if (b && b.type === 'button') last = b }
  root.addEventListener('click', hear, true)
  return () => { root.removeEventListener('click', hear, true); return last }
}

export function remember(root: HTMLElement, pressed: HTMLButtonElement | null = null) {
  const got = [...root.querySelectorAll<Box>('input, textarea, select')].filter(touched).map((el) => ({ el, value: el.value, on: isTick(el) && el.checked }))
  const wait = (frame: number): void => {
    // след като React поеме полетата, оставяме още един миг, за да минат и началните им ефекти
    if ((got.some((x) => x.el.isConnected && !taken(x.el)) || (pressed?.isConnected && !Object.keys(pressed).some((k) => k.startsWith('__react')))) && frame < 240) requestAnimationFrame(() => wait(frame + 1))
    else setTimeout(() => { give(); if (pressed?.isConnected) setTimeout(() => pressed.click(), 60) }, 60)
  }
  const give = () => {
    const live = got.filter((x) => x.el.isConnected)
    for (const { el, value, on } of live) {
      // React помни последната стойност; подменяме я, за да приеме нашата като нова
      const tracker = (el as Tracked)._valueTracker
      if (isTick(el)) { tracker?.setValue(String(!on)); el.checked = !on; el.click(); continue }
      tracker?.setValue('\u0000')
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, isList(el) ? value : el.value || value)
      el.dispatchEvent(new Event(isList(el) ? 'change' : 'input', { bubbles: true }))
    }
  }
  return () => { if (got.length || pressed) requestAnimationFrame(() => wait(0)) }
}
