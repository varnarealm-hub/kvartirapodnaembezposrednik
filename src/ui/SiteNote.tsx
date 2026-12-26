import { useEffect, useState } from 'react'
import { siteInfo } from '../api/source'

const KEY = 'vhodb-saobshtenie'

/** Съобщение от домоуправителя до всички. Пита за него след страницата, а затворено веднъж, не излиза пак, докато текстът е същият. */
export function SiteNote() {
  const [text, setText] = useState('')
  useEffect(() => {
    const t = setTimeout(() => void siteInfo().then((s) => { const x = s.notice?.trim() ?? ''; let old = ''; try { old = localStorage.getItem(KEY) ?? '' } catch { /* без памет */ } if (x && x !== old) setText(x) }), 1200)
    return () => clearTimeout(t)
  }, [])
  if (!text) return null
  return (
    <section className="sitenote no-print" role="status" aria-label="Съобщение">
      <p>{text}</p>
      <button type="button" className="btn sm" onClick={() => { setText(''); try { localStorage.setItem(KEY, text) } catch { /* без памет */ } }}>Добре</button>
    </section>
  )
}
