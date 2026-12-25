import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router'
import { one } from '../api/source'
import { api } from '../api'
import { CityOptions } from '../ui/CityOptions'
import { KINDS, KIND_KEYS } from '../data/dict'
import { contract, contractText, dealFrom, type Deal } from '../lib/contract'
import { useApp, useLoad } from '../state'
import { Field, Stepper, Switch } from '../ui/bits'
import { Icon } from '../ui/icons'
import { Answers, Art, Crumbs, ToolCard } from '../ui/page'

const ITEMS = ['Ключове от входа, бр.', 'Ключове от апартамента, бр.', 'Ключ от пощенска кутия', 'Чип или дистанционно', 'Показание на електромера, дневна', 'Показание на електромера, нощна', 'Показание на водомера, топла', 'Показание на водомера, студена', 'Показание на топломера', 'Климатик и дистанционно', 'Хладилник', 'Пералня', 'Печка', 'Бойлер', 'Легло и матрак', 'Гардероб', 'Маса и столове', 'Диван']

export function ContractPage() {
  const [p] = useSearchParams()
  const code = p.get('obyava')
  const { me, toast } = useApp()
  const l = useLoad(() => (code ? one(code) : Promise.resolve(null)), [code])
  const [d, setD] = useState<Deal>(() => dealFrom(null))
  useEffect(() => {
    const x = l.data
    if (!x) return
    setD(dealFrom(x, me && me.id !== x.owner_id ? me.name : ''))
    if (me) api.rings().then(async (rs) => { const r = rs.find((q) => q.listing_id === x.id && q.status === 'open'); if (!r) return; const c = await api.contact(r.id); setD((y) => ({ ...y, tenant: r.tenant.name, address: c?.address ?? y.address })) }, () => {})
  }, [l.data, me])
  const set = (x: Partial<Deal>) => setD((y) => ({ ...y, ...x }))
  const c = useMemo(() => contract(d), [d])
  const framed = typeof window !== 'undefined' && window.self !== window.top
  const print = () => (framed ? toast('В прегледа печатът е изключен. Копирай текста или отвори истинския сайт.') : window.print())
  const n = (v: string) => Number(v.replace(/\D/g, '')) || 0
  return (
    <>
    <section className="contract"><div className="wrap contract-in">
      <div className="stack no-print" style={{ '--g': '22px' } as CSSProperties}>
        <Crumbs list={[['Документи', '/dokumenti']]} />
        <h1 className="h2">Договор за наем на апартамент</h1>
        <p className="lead">Попълваш полетата и договорът се пише сам. С него излиза и протоколът за ключовете и електромера.</p>
        <div className="row"><button type="button" className="btn" onClick={print}><Icon name="print" />Отпечатай или запази PDF</button><button type="button" className="btn quiet" onClick={() => navigator.clipboard.writeText(contractText(d)).then(() => toast('Текстът е копиран.'), () => toast('Браузърът не позволи копиране.', { bad: true }))}><Icon name="copy" />Копирай</button></div>
        <div className="cols2"><Field id="k-l" label="Наемодател"><input id="k-l" className="in" value={d.landlord} onChange={(e) => set({ landlord: e.target.value })} placeholder="Трите имена" /></Field><Field id="k-t" label="Наемател"><input id="k-t" className="in" value={d.tenant} onChange={(e) => set({ tenant: e.target.value })} placeholder="Трите имена" /></Field></div>
        <p className="hint">ЕГН и номер на лична карта не питаме. Пишете ги на ръка върху листа.</p>
        <div className="cols2"><Field id="k-k" label="Жилище"><select id="k-k" className="in" value={d.kind} onChange={(e) => set({ kind: e.target.value })}>{KIND_KEYS.map((k) => <option key={k}>{KINDS[k].art}</option>)}</select></Field><Field id="k-a" label="Площ"><div className="unit"><input id="k-a" className="in" inputMode="numeric" value={d.area || ''} onChange={(e) => set({ area: n(e.target.value) })} /><span>м²</span></div></Field></div>
        <div className="cols2"><Field id="k-c" label="Град"><select id="k-c" className="in" value={d.city} onChange={(e) => set({ city: e.target.value })}><CityOptions /></select></Field><Field id="k-ad" label="Адрес"><input id="k-ad" className="in" value={d.address} onChange={(e) => set({ address: e.target.value })} placeholder="ул. Шипка 12, вх. Б, ап. 17" /></Field></div>
        <div className="cols3"><Field id="k-r" label="Наем"><div className="unit"><input id="k-r" className="in" inputMode="numeric" value={d.rent || ''} onChange={(e) => set({ rent: n(e.target.value) })} /><span>€</span></div></Field><Field id="k-d" label="Депозит"><div className="unit"><input id="k-d" className="in" inputMode="numeric" value={d.deposit || ''} onChange={(e) => set({ deposit: n(e.target.value) })} placeholder="0" /><span>€</span></div></Field><Field id="k-p" label="Плаща се до"><div className="unit"><input id="k-p" className="in" inputMode="numeric" value={d.payDay || ''} onChange={(e) => set({ payDay: Math.min(28, n(e.target.value)) })} /><span>число</span></div></Field></div>
        <div className="cols2"><Field id="k-f" label="Начало"><input id="k-f" type="date" className="in" value={d.from} onChange={(e) => set({ from: e.target.value })} /></Field><div className="field"><span className="label">Срок в месеци</span><Stepper label="Срок в месеци" min={1} max={60} value={d.months} onChange={(months) => set({ months })} /></div></div>
        <div className="row between"><span className="label">Предизвестие в месеци</span><Stepper label="Предизвестие" min={1} max={3} value={d.notice} onChange={(notice) => set({ notice })} /></div>
        <div className="switches"><Switch checked={d.registration} onChange={(registration) => set({ registration })}>Съгласие за адресна регистрация</Switch><Switch checked={d.pets === 'yes'} onChange={(v) => set({ pets: v ? 'yes' : 'no' })}>Може домашен любимец</Switch><Switch checked={d.smoking} onChange={(smoking) => set({ smoking })}>Може да се пуши</Switch><Switch checked={d.freeze} onChange={(freeze) => set({ freeze })}>Наемът не се вдига през срока</Switch><Switch checked={d.iban} onChange={(iban) => set({ iban })}>Плаща се по банков път</Switch></div>
        <Field id="k-x" label="Още нещо, за което сте се разбрали"><textarea id="k-x" className="in" value={d.extra} onChange={(e) => set({ extra: e.target.value })} placeholder="Наемодателят сменя матрака до 1 март." /></Field>
        <p className="note">Това е образец по българския закон, не е правен съвет. При по-особен случай го покажи на юрист.</p>
      </div>
      <div className="papers">
        <article className="paper"><h2>Договор за наем на жилище</h2>{c.intro.map((x, i) => <p key={i}>{x}</p>)}{c.clauses.map((x, i) => <section key={x.t}><h3>{i + 1}. {x.t}</h3>{x.p.map((t, k) => <p key={k}><b>{i + 1}.{k + 1}.</b> {t}</p>)}</section>)}<div className="last">{c.end.map((x) => <p key={x}>{x}</p>)}<div className="signs"><span>Наемодател:</span><span>Наемател:</span></div></div></article>
        <article className="paper protocol"><h2>Приемо-предавателен протокол</h2><p>Към договора за наем на {d.kind} в гр. {d.city}{d.address ? `, ${d.address}` : ''}. Днес, .................... г., Наемодателят предаде, а Наемателят прие Жилището в следното състояние:</p>
          <table><thead><tr><th>Какво</th><th>Предадено</th><th>Върнато</th></tr></thead><tbody>{ITEMS.map((x) => <tr key={x}><td>{x}</td><td /><td /></tr>)}</tbody></table><p>Забележки по стени, под, дограма и уреди: ................................................................................................................................................................................................</p><p>Снимки са направени на .................... г. и са изпратени на двете страни.</p><div className="signs"><span>Наемодател:</span><span>Наемател:</span></div></article>
      </div>
    </div></section>
    <section className="band tight no-print docs-more"><div className="wrap faq-in">
      <div className="stack" style={{ '--g': '18px' } as CSSProperties}><h2>Преди да подпишете</h2><ol className="howlist plain">
        <li><h3>Вижте документи</h3><p>Собственикът показва документ за жилището, двамата показвате лични карти. Имената в договора са тези от картите.</p></li>
        <li><h3>Прочетете го на глас</h3><p>Осем минути. Ако някоя точка не е ясна, препишете я с прости думи в „Още нещо, за което сте се разбрали“.</p></li>
        <li><h3>Попълнете и протокола</h3><p>Излиза заедно с договора. Показания, ключове, мебели и всичко, което вече е надраскано. Той пази депозита.</p></li>
        <li><h3>Два екземпляра, два подписа</h3><p>На всяка страница. ЕГН и номер на карта се пишат на ръка. Нотариална заверка не е задължителна.</p></li></ol></div>
      <div className="stack" style={{ '--g': '18px' } as CSSProperties}><h2 className="h3">Питат ни за договора</h2><Answers list={ASK} />
        <ToolCard tool={{ to: '/saveti/dogovor-za-naem-kakvo-da-ima', title: 'Какво трябва да има в договора', text: 'Дванайсет точки и пет клаузи, които да не подписваш.' }} /></div>
    </div></section>
    <section className="wrap band tight no-print stack" style={{ '--g': '22px' } as CSSProperties}><h2>Други документи</h2><div className="docgrid">{MORE.map((c) => <Link key={c.to} to={c.to} className="doccard" style={{ '--wall': `var(--p-${c.patch})` } as CSSProperties}><span className="doccard-pic"><Art name={c.art} /></span><b>{c.t}</b><span>{c.d}</span></Link>)}</div></section>
    </>
  )
}

const ASK = [
  ['Валиден ли е договорът без нотариус?', 'Да. Писмен договор с двата подписа важи. Заверката на подписите дава сигурна дата и помага, ако се стигне до събиране на неплатен наем или до продажба на жилището.'],
  ['За какъв срок се сключва?', 'Обикновено за една година. Законът позволява най-много десет (чл. 229 от ЗЗД). Ако не пишете срок, договорът е безсрочен и се прекратява с едномесечно предизвестие.'],
  ['Може ли да се прекрати по-рано?', 'Ако в него има предизвестие, да. В нашия образец избираш от един до три месеца и важи и за двамата.'],
  ['Кой плаща сметките и ремонтите?', 'Наемателят плаща ползването и дребните поправки, собственикът големите. В образеца това е написано, за да няма спор.'],
  ['Трябва ли да се декларира наемът?', 'Да, собственикът плаща данък, който излиза 9% от получения наем. Сметката и сроковете са в калкулатора за данък.'],
  ['Пазите ли това, което попълвам?', 'Не. Договорът се прави в твоя браузър и при нас не идва нищо от него.'],
] as const
const MORE = [
  { to: '/dokumenti/priemo-predavatelen-protokol', art: 'pero', patch: 'nebe', t: 'Приемо-предавателен протокол', d: 'Самостоятелен, и за изнасяне.' },
  { to: '/dokumenti/razpiska', art: 'razpiska', patch: 'limon', t: 'Разписка', d: 'За капаро, депозит или наем.' },
  { to: '/dokumenti/saglasie-adresna-registratsia', art: 'kutiya', patch: 'shamfastak', t: 'Съгласие за адресна регистрация', d: 'От собственика за общината.' },
]
