import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { cityBySlug } from '../data/cities'
import { TIPS, tipBody, tipBySlug } from '../data/saveti'
import { CATEGORIES, type Category } from '../lib/front'
import { fullDay } from '../lib/format'
import { Md, blocks } from '../lib/md'
import { useReady } from '../lib/ready'
import { cityPath } from '../lib/slug'
import { useHead } from '../ui/head'
import { guideHead, tipHead } from '../seo'
import { Icon } from '../ui/icons'
import { PageHead, Sources, TipCard, ToolCard } from '../ui/page'
import { Loading, Missing, Trouble } from './Misc'

const CATS = Object.keys(CATEGORIES) as Category[]

export function GuideIndex() {
  useHead(guideHead())
  const [cat, setCat] = useState<Category | null>(null)
  const list = TIPS.filter((t) => !cat || t.category === cat)
  return (
    <>
      <PageHead patch="roza" art="tablo" title="Наръчникът на входа" lead="Пари, договори, данъци и квартали. Написано на човешки език, проверено по закон, с източник под всяка статия." />
      <section className="wrap band tight stack" style={{ '--g': '28px' } as React.CSSProperties}>
        <div className="pick" role="radiogroup" aria-label="Тема">
          <label><input type="radio" name="tema" checked={!cat} onChange={() => setCat(null)} /><span>Всичко</span></label>
          {CATS.map((c) => <label key={c}><input type="radio" name="tema" checked={cat === c} onChange={() => setCat(c)} /><span>{CATEGORIES[c].name}</span></label>)}
        </div>
        <h2 className="vh">{cat ? CATEGORIES[cat].name : 'Всички статии'}</h2>
        <div className="tipgrid">{list.map((t, i) => <TipCard key={t.slug} t={t} big={!cat && i === 0} />)}<Link to="/kontakti" className="askcard"><b className="x">Липсва ти нещо?</b><span>Питай ни. Ако не го знаем, ще го проверим и ще го напишем тук.</span></Link></div>
      </section>
    </>
  )
}

export function TipPage() {
  const { slug } = useParams()
  const t = tipBySlug(slug)
  return t ? <Tip key={t.slug} slug={t.slug} /> : <Missing />
}

function Tip({ slug }: { slug: string }) {
  const t = tipBySlug(slug)!
  useHead(tipHead(t))
  const { data, error } = useReady('tip:' + slug, () => tipBody(slug))
  const list = useMemo(() => (data ? blocks(data) : []), [data])
  const toc = list.filter((b) => b.t === 'h2')
  const cat = CATEGORIES[t.category]
  const city = cityBySlug(t.city)
  const more = [...t.related, ...TIPS.filter((x) => x.category === t.category).map((x) => x.slug), ...TIPS.map((x) => x.slug)].filter((x) => x !== t.slug).filter((x, i, a) => a.indexOf(x) === i).slice(0, 4).map((x) => tipBySlug(x)).filter((x) => !!x)
  return (
    <article>
      <PageHead patch={cat.patch} art={t.art} title={t.title} crumbs={[['Наръчник', '/saveti']]}>
        <p className="phead-meta">{cat.name}, {t.minutes} {t.minutes === 1 ? 'минута' : 'минути'} четене. Проверено на {fullDay(t.checked)} Писано с изкуствен интелект по посочените източници.</p>
      </PageHead>
      <div className="wrap tip-in">
        {toc.length > 2 && <nav className="tip-toc" aria-label="В тази статия"><p className="label">В статията</p><ol>{toc.map((b) => 'id' in b && <li key={b.id}><a href={'#' + b.id}>{b.x}</a></li>)}</ol></nav>}
        <div className="tip-main">
          {t.brief.length > 0 && <aside className="brief"><p className="hand">Накратко</p><ul>{t.brief.map((b) => <li key={b}>{b}</li>)}</ul></aside>}
          <div className="tip-body">{error ? <Trouble onRetry={() => window.location.reload()} /> : data ? <Md list={list} /> : <Loading text="Обръщаме листа…" />}</div>
          {t.tool && <ToolCard tool={t.tool} />}
          <Sources list={t.sources} />
          <p className="small soft">Пишем просто, но не сме твоят адвокат или счетоводител. Законите се менят, затова пазим датата на проверката най-горе. Видиш ли грешка, <Link className="link" to="/kontakti">кажи ни</Link>.</p>
        </div>
      </div>
      <section className="wrap band tight stack" style={{ '--g': '22px' } as React.CSSProperties}>
        {city && <Link to={cityPath(city.slug)} className="btn lg" style={{ justifySelf: 'start' }}><Icon name="search" />Квартири {city.prep} {city.name}</Link>}
        <h2>Още от наръчника</h2><div className="tipgrid four">{more.map((x) => <TipCard key={x.slug} t={x} />)}</div>
      </section>
    </article>
  )
}
