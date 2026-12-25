import { useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { api } from '../api'
import { siteInfo } from '../api/source'
import { TOPICS, type LetterTopic, type Site } from '../api/types'
import { faqHead, staticHead } from '../seo'
import { useApp, useLoad } from '../state'
import { Field } from '../ui/bits'
import { useHead } from '../ui/head'
import { Icon } from '../ui/icons'
import { Answers, PageHead, TipCard, ToolCard } from '../ui/page'
import { tipBySlug } from '../data/saveti'
import { QA } from '../data/faq'
import { Babi, Doors, How, SampleFlyer } from './Home'

const G = (g: string) => ({ '--g': g }) as CSSProperties
const Tips = ({ list, title }: { list: string[]; title: string }) => <section className="wrap band tight stack" style={G('22px')}><h2>{title}</h2><div className="tipgrid four">{list.map((s) => tipBySlug(s)).filter((t) => !!t).map((t) => <TipCard key={t.slug} t={t} />)}</div></section>

export function HowPage() {
  useHead(staticHead('/kak-raboti'))
  return (
    <>
      <PageHead patch="kaisia" art="klyuch" title="Как работи Вход Б" lead="Като домофон. Наемателят звъни и казва кой е, собственикът решава на кого да отвори. Чак тогава си виждате телефоните." />
      <How />
      <section className="band tight"><div className="wrap two-ways">
        <div className="stack" style={G('16px')}><h2 className="h3">Ако търсиш</h2><ol className="howlist plain">
          <li><h3>Пишеш с думи</h3><p>„Двустаен в Чайка до 550, с куче“. Разбираме и шльокавица, и град, и цена, и дата.</p></li>
          <li><h3>Попълваш визитка</h3><p>Веднъж. С какво се занимаваш, колко сте, имаш ли животно. Вижда я само този, на когото звъннеш.</p></li>
          <li><h3>Звъниш и чакаш</h3><p>На един звънец чакат най-много десет души. Виждаш колко са пред теб.</p></li>
          <li><h3>Уговаряте оглед</h3><p>Избираш от свободните часове на собственика. Пишете си тук, без да даваш номера си на непознати.</p></li></ol></div>
        <div className="stack" style={G('16px')}><h2 className="h3">Ако даваш</h2><ol className="howlist plain">
          <li><h3>Пускаш обява</h3><p>Шест кратки стъпки, поне три снимки. Подсказваме обичайната цена за твоя град.</p></li>
          <li><h3>Идват визитки, не обаждания</h3><p>Телефонът ти не се вижда никъде. Четеш кой е човекът и отваряш, ако искаш.</p></li>
          <li><h3>Правиш огледи</h3><p>Слагаш часовете, хората сами се записват.</p></li>
          <li><h3>Подписвате</h3><p><Link to="/dogovor">Договорът</Link> и протоколът се попълват от обявата. Печатате и готово.</p></li></ol></div>
      </div></section>
      <Doors /><Babi />
      <section className="wrap band tight row"><Link to="/tarsi" className="btn lg">Търси квартира</Link><Link to="/pusni" className="btn lg line">Пусни обява</Link></section>
    </>
  )
}

export function OwnersPage() {
  useHead(staticHead('/za-hazyai'))
  return (
    <>
      <PageHead patch="shamfastak" art="afish" title="Дай квартира под наем без агенция" lead="Обявата е безплатна, комисион няма, а телефонът ти не се вижда. Идват визитки и ти избираш на кого да отвориш."><div className="row"><Link to="/pusni" className="btn lg">Пусни обява</Link><Link to="/kalkulatori/naem" className="btn lg line">Колко да поискам</Link></div></PageHead>
      <section className="band tight"><div className="wrap owners-in">
        <div className="stack" style={G('18px')}><h2>Какво получаваш</h2><dl className="wins">
          <div><dt>Спокоен телефон</dt><dd>Другаде първи звънят агенциите. Тук номер няма къде да се види и никой не те буди в събота.</dd></div>
          <div><dt>Хора с имена</dt><dd>Всеки, който звъни, е казал с какво се занимава, колко са и за колко време търси.</dd></div>
          <div><dt>Подредени огледи</dt><dd>Слагаш три часа в сряда и хората се записват сами. Без двайсет съобщения „а в шест може ли“.</dd></div>
          <div><dt>Готови документи</dt><dd><Link to="/dogovor">Договор</Link>, <Link to="/dokumenti/priemo-predavatelen-protokol">протокол</Link>, <Link to="/dokumenti/predizvestie">предизвестие</Link> и <Link to="/kalkulatori/danak-naem">сметката за данъка</Link>.</dd></div>
          <div><dt>Афиш за блока</dt><dd>С лентички и код, който отваря обявата. Печаташ го и го лепиш на входа.</dd></div></dl></div>
        <figure className="sampleflyer"><SampleFlyer /><figcaption className="small soft">Примерен афиш. Твоят се прави сам от обявата.</figcaption></figure>
      </div></section>
      <section className="band tight docs-more"><div className="wrap faq-in"><h2>Питат ни хазяите</h2><Answers list={QA.hazyai} /></div></section>
      <Tips title="За хазяи от наръчника" list={['naemodatel-bez-agencia', 'danak-naem', 'naematel-ne-plashta', 'dogovor-za-naem-kakvo-da-ima']} />
    </>
  )
}

export function FaqPage() {
  useHead(faqHead())
  return (
    <>
      <PageHead patch="limon" art="chaynik" title="Въпроси и отговори" lead="Каквото ни питат на стълбите, събрано на едно място." />
      <section className="wrap band tight faqpage">{([['Как работи', QA.kak], ['Пари', QA.pari], ['Ако търсиш', QA.naemateli], ['Ако даваш', QA.hazyai], ['Сигурност и данни', QA.danni]] as const).map(([t, list]) => <div key={t} className="faq-in"><h2 className="h3">{t}</h2><Answers list={list} /></div>)}
        <p>Не намери отговора? <Link className="link" to="/kontakti">Пиши ни</Link>.</p></section>
    </>
  )
}

/** Кой стои зад сайта. Данните идват от „Домоуправител“. */
export function Operator({ s }: { s?: Site }) {
  if (!s) return null
  return s.operator ? <dl className="dl"><div><dt>Собственик на сайта</dt><dd>{s.operator}</dd></div>{s.operator_id && <div><dt>ЕИК</dt><dd>{s.operator_id}</dd></div>}{s.operator_vat && <div><dt>Номер по ДДС</dt><dd>{s.operator_vat}</dd></div>}{s.operator_address && <div><dt>Адрес</dt><dd>{s.operator_address}</dd></div>}{s.operator_phone && <div><dt>Телефон</dt><dd><a href={`tel:${s.operator_phone.replace(/[^+\d]/g, '')}`}>{s.operator_phone}</a></dd></div>}{s.operator_email && <div><dt>Имейл</dt><dd><a href={`mailto:${s.operator_email}`}>{s.operator_email}</a></dd></div>}</dl>
    : <p className="note">Името и адресът на собственика на сайта ще стоят тук. Дотогава ни пиши през <Link to="/kontakti">формата за контакт</Link>.</p>
}

export function AboutPage() {
  useHead(staticHead('/za-nas'))
  const { data } = useLoad(() => siteInfo(), [])
  return (
    <>
      <PageHead patch="roza" art="blok" title="Кои сме" lead="Вход Б е място, на което собственик и наемател се намират без никой по средата." />
      <section className="wrap band tight prose">
        <h2 className="h3">Защо го правим</h2>
        <p>В България човек, който си търси квартира, често плаща един наем само за да му покажат вратата. А човек, който дава квартира, пуска обява и до вечерта говори с шест агенции. Двамата искат едно и също и се разминават.</p>
        <p>Затова направихме домофон. Наемателят се представя, собственикът отваря. Телефоните се виждат накрая, не в началото.</p>
        <h2 className="h3">В какво вярваме</h2>
        <ul><li><b>Комисион няма.</b> Нито от наемателя, нито от собственика. Ако някога решим да печелим от нещо, ще е ясно от какво и няма да е от наема ти.</li><li><b>Не лъжем, дори малко.</b> Няма измислени обяви, няма „хиляди доволни“. Ако в твоя град още няма квартири, ще го кажем.</li><li><b>Данните са твои.</b> Можеш да ги видиш, свалиш и изтриеш с едно копче.</li><li><b>Наръчникът е за всички.</b> Договорът, протоколът и калкулаторите са безплатни и за хора, които са намерили квартира другаде.</li></ul>
        <h2 className="h3">Как избираме какво да напишем</h2>
        <p>Всяка статия в <Link to="/saveti">наръчника</Link> стъпва на закон или на посочен източник и носи дата на проверка. Пишем ги с помощта на изкуствен интелект и го казваме на всяка. Когато нещо се промени, променяме и нея. Ако намериш грешка, <Link to="/kontakti">кажи ни</Link>, ще я поправим и ще ти благодарим.</p>
        <h2 className="h3">Кой стои зад сайта</h2><Operator s={data} />
        <h2 className="h3">За медии</h2><p>Можеш да ни цитираш и да ползваш <a href="/og/vhod-b.png">картинката на сайта</a> с връзка към нас. За логото и за въпроси избери „Медии и партньори“ в <Link to="/kontakti">контактите</Link>.</p>
      </section>
    </>
  )
}

export function ContactPage() {
  useHead(staticHead('/kontakti'))
  const { me, oops } = useApp()
  const { search } = useLocation()
  const { data } = useLoad(() => siteInfo(), [])
  const [f, setF] = useState<{ topic: LetterTopic; name: string; email: string; body: string }>(() => { const t = new URLSearchParams(search).get('za') as LetterTopic | null; return { topic: t && t in TOPICS ? t : 'question', name: '', email: '', body: '' } })
  const [state, setState] = useState<'' | 'going' | 'sent'>('')
  const name = f.name || me?.name || ''
  const email = f.email || me?.email || ''
  const [page, setPage] = useState(() => new URLSearchParams(search).get('ot') ?? '')
  // сигналът за незаконно съдържание иска точно място, а името може да липсва само ако става дума за насилие над дете
  const signal = f.topic === 'illegal'
  const send = (e: React.FormEvent) => { e.preventDefault(); setState('going'); api.write({ ...f, name: name || null, email: email || null, page: page.trim() || undefined }).then(() => setState('sent'), (x) => { setState(''); oops(x) }) }
  return (
    <>
      <PageHead patch="nebe" art="kutiya" title="Пиши ни" lead="Въпрос, грешка, подозрителна обява или идея. Чете го човек." />
      <section className="wrap band tight contact">
        {state === 'sent' ? <div className="stack" style={G('14px')} role="status"><h2>{signal ? 'Сигналът е при нас' : 'Писмото е в кутията'}</h2><p className="lead">{!email ? 'Ще го прочете човек.' : signal ? `Пращаме потвърждение на ${email}. Ще го прочете човек и ще ти пишем какво сме решили.` : `Ще ти отговорим на ${email}.`}</p><div className="row"><button type="button" className="btn quiet" onClick={() => { setF({ ...f, body: '' }); setState('') }}>Напиши още едно</button><Link to="/" className="btn">Към началото</Link></div></div> : (
          <form className="stack" style={G('18px')} onSubmit={send}>
            <Field id="w-t" label="За какво"><select id="w-t" className="in" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value as LetterTopic })}>{Object.entries(TOPICS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
            {signal && <Field id="w-p" label="Линк или код на обявата" hint="Точното място, за да го намерим."><input id="w-p" className="in" required maxLength={200} value={page} onChange={(e) => setPage(e.target.value)} placeholder="/o/B7XF5T" /></Field>}
            <Field id="w-b" label={signal ? 'Кое е незаконно и защо' : 'Какво искаш да ни кажеш'} hint={signal ? 'Колкото по-точно, толкова по-бързо. Не пращай ЕГН, номер на карта или пароли.' : 'Ако е за обява, сложи и кода ѝ. Не пращай ЕГН, номер на карта или пароли.'}><textarea id="w-b" className="in" required minLength={10} maxLength={3000} rows={7} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
            <div className="cols2"><Field id="w-n" label="Как се казваш"><input id="w-n" className="in" required={!signal} minLength={2} maxLength={60} autoComplete="given-name" value={name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field id="w-e" label="Имейл за отговор"><input id="w-e" type="email" className="in" required={!signal} maxLength={120} autoComplete="email" value={email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field></div>
            {signal && <p className="small">Имейлът трябва, за да ти кажем какво сме решили. Остави полетата празни само ако сигналът е за насилие над дете. С изпращането потвърждаваш, че го пишеш добросъвестно и че е вярно.</p>}
            <p className="small soft">Ползваме името и имейла само за да ти отговорим. Повече има в <Link to="/politika-za-poveritelnost">поверителността</Link>.</p>
            <button className="btn lg" style={{ justifySelf: 'start' }} disabled={state === 'going'}><Icon name="send" />{state === 'going' ? 'Пращаме…' : 'Прати'}</button>
          </form>)}
        <aside className="stack" style={G('20px')}>
          <div><h2 className="h3">Спешно е</h2><p>Ако някой ти е взел пари с измама, първо се обади на банката си, после на 112 или в районното. После ни прати обявата, за да я спрем. <Link to="/saveti/izmami-s-kvartiri">Какво още да направиш</Link></p></div>
          <div><h2 className="h3">За обява</h2><p>На всяка обява има „Кажи на бабите“, и без профил. Три сигнала от хора с профил я скриват веднага, докато я види човек.</p></div>
          <div><h2 className="h3">Кой отговаря</h2><Operator s={data} /></div>
          <ToolCard tool={{ to: '/faq', title: 'Въпроси и отговори', text: 'Може да е там.' }} />
        </aside>
      </section>
    </>
  )
}

/* ───── правилата ───── */
const Legal = ({ path, title, children }: { path: string; title: string; children: ReactNode }) => { useHead(staticHead(path)); return <><PageHead patch="beton" title={title} crumbs={path === '/pravna-informaciya' ? [] : [['Правна информация', '/pravna-informaciya']]} /><article className="wrap band tight prose">{children}<p className="small soft">Последна промяна: 26 декември 2026 г.</p></article></> }

export function LegalIndex() {
  const { data } = useLoad(() => siteInfo(), [])
  return (
    <Legal path="/pravna-informaciya" title="Правна информация">
      <h2 className="h3">Кой предоставя услугата</h2><Operator s={data} />
      <h2 className="h3">Какво предоставяме</h2><p>Сайт, на който хора пускат и намират обяви за квартири под наем, пишат си и си уговарят огледи. Не сме агенция за имоти, не посредничим при сключването на договора и не сме страна по него.</p>
      <h2 className="h3">Точка за контакт</h2><p>За хора, държавни органи, Европейската комисия и Европейския съвет за цифровите услуги: имейлът и телефонът по-горе и <Link to="/kontakti">формата за контакт</Link>. На български или на английски. Отговаря човек.</p>
      <h2 className="h3">Сигнал за незаконно съдържание</h2><p>Може да го подаде всеки, и без профил: от самата обява, с „Кажи на бабите“, или през <Link to="/kontakti?za=illegal">формата за сигнали</Link>. Потвърждаваме го по имейл, гледа го човек и ти пишем какво сме решили.</p>
      <h2 className="h3">Ако не сме се разбрали</h2><p>Пиши ни първо на нас. Ако отговорът не те устройва, можеш да се обърнеш към Комисията за защита на потребителите (<a href="https://kzp.bg" target="_blank" rel="noopener">kzp.bg</a>), за лични данни към Комисията за защита на личните данни (<a href="https://cpdp.bg" target="_blank" rel="noopener">cpdp.bg</a>), а за сигнали и спрени обяви към координатора за цифровите услуги, Комисията за регулиране на съобщенията (<a href="https://crc.bg" target="_blank" rel="noopener">crc.bg</a>).</p>
      <h2 className="h3">Документите</h2><ul><li><Link to="/obshi-usloviya">Общи условия</Link></li><li><Link to="/politika-za-poveritelnost">Поверителност</Link></li><li><Link to="/pravila-za-sadarzhanie">Правила за обявите</Link></li><li><Link to="/biskvitki">Бисквитки</Link></li><li><Link to="/dostapnost">Достъпност</Link></li></ul>
    </Legal>
  )
}

export function RulesPage() {
  return (
    <Legal path="/pravila-za-sadarzhanie" title="Правила за обявите">
      <h2 className="h3">Какво пускаме</h2><ul><li>Истинско и свободно жилище или стая, под наем, за живеене.</li><li>От собственика или от човек, когото той е упълномощил писмено. Стая може и от наемател с право да преотдава.</li><li>Собствени снимки, поне три, и крайна месечна цена.</li><li>С числото от енергийния сертификат, ако сградата има такъв.</li><li>До три обяви на човек. За повече се показва документ за собственост.</li></ul>
      <h2 className="h3">Какво не пускаме</h2><ul><li>Обяви от брокери и агенции, дори „без комисион“.</li><li>Телефони, линкове и такси за оглед в текста.</li><li>Чужди снимки, измислени цени и вече отдадени жилища.</li><li>Отказ заради произход, вяра, пол, възраст, увреждане или сексуална ориентация.</li><li>Нощувки, продажби и каквото законът забранява.</li></ul>
      <h2 className="h3">Как проверяваме</h2><p>Програма гледа четири неща: дали снимката вече я има в обява на друг човек, дали в текста има думи на посредник, дали има отказ заради произход или вяра и дали цената е под 40% от обичайната за града. Ако нещо не е наред, обявата чака човек и собственикът вижда причината.</p><p>На всеки 21 дни собственикът потвърждава, че жилището е свободно. Иначе обявата слиза сама.</p>
      <h2 className="h3">Как се подава сигнал</h2><p>От самата обява, с копчето „Кажи на бабите“, или през <Link to="/kontakti?za=illegal">формата за сигнали</Link>. Профил не трябва. Напиши коя е обявата и какво не е наред. Потвърждаваме по имейл, че сме го получили. Ако трима различни души с профил сигнализират за една обява, тя се скрива веднага, докато я види човек.</p>
      <h2 className="h3">Какво следва</h2><p>Оставяме обявата, искаме промяна, спираме я или спираме профила, според това колко е сериозно и дали се повтаря. Собственикът получава причината по имейл и в профила си, а който е подал сигнала, научава какво сме решили. Решението за спиране го взима човек, не програма. Ако видим опасност за живота или здравето на човек, съобщаваме на полицията.</p>
      <h2 className="h3">Ако не приемаш решението</h2><p>Пиши ни в срок шест месеца. Безплатно е и ще погледне човек. Можеш да се обърнеш и към съд или към орган за решаване на спорове извън съда.</p>
    </Legal>
  )
}

export function CookiesPage() {
  return (
    <Legal path="/biskvitki" title="Бисквитки">
      <p className="lead">Нямаме рекламни и следящи бисквитки. Затова не те питаме за съгласие, а само ти казваме какво пазим.</p>
      <h2 className="h3">Какво пази браузърът ти</h2>
      <div className="tablewrap"><table><thead><tr><th scope="col">Какво</th><th scope="col">Защо</th><th scope="col">Докога</th></tr></thead><tbody>
        <tr><th scope="row">Входът в профила</th><td data-h="Защо">За да не пишеш паролата на всяка страница</td><td data-h="Докога">Докато излезеш</td></tr>
        <tr><th scope="row">Ден или нощ</th><td data-h="Защо">Помни копчето на стълбищното осветление</td><td data-h="Докога">Докато изчистиш браузъра</td></tr>
        <tr><th scope="row">Звукът на звънеца</th><td data-h="Защо">Помни дали си го спрял</td><td data-h="Докога">Докато изчистиш браузъра</td></tr>
        <tr><th scope="row">Черновата на обявата</th><td data-h="Защо">За да не започваш отначало, ако затвориш страницата</td><td data-h="Докога">Докато я пуснеш</td></tr>
        <tr><th scope="row">Бележката за бисквитките</th><td data-h="Защо">За да не я виждаш всеки път</td><td data-h="Докога">Докато изчистиш браузъра</td></tr>
        <tr><th scope="row">Презареждане</th><td data-h="Защо">Помни, че току-що е излязла нова версия, за да не се върти страницата</td><td data-h="Докога">Докато затвориш прозореца</td></tr>
        <tr><th scope="row">Началната страница</th><td data-h="Защо">За да се отваря сайтът и без интернет</td><td data-h="Докога">До следващата версия</td></tr></tbody></table></div>
      <h2 className="h3">Как да ги махнеш</h2><p>Излез от профила си или изчисти данните за този сайт от настройките на браузъра. Всичко ще работи пак, само че ще влезеш наново.</p>
      <h2 className="h3">Ако нещо се промени</h2><p>Ако някога решим да мерим посещения с инструмент, който пази данни за теб, първо ще те питаме и ще го пишем тук.</p>
    </Legal>
  )
}

export function AccessPage() {
  return (
    <Legal path="/dostapnost" title="Достъпност">
      <p className="lead">Квартира търси всеки. Затова сайтът трябва да става и за хора, които не виждат добре, не чуват или не ползват мишка.</p>
      <h2 className="h3">Какво сме направили</h2><ul><li>Всичко се отваря и попълва само с клавиатура, а изборът се вижда.</li><li>Текстът е с достатъчен контраст през деня и през нощта и се увеличава, без да се чупи.</li><li>Копчетата и полетата имат имена, които екранните четци прочитат.</li><li>Звукът на домофона винаги има и текст.</li><li>Ако си спрял анимациите в телефона си, и ние ги спираме.</li><li>За всяка обява може да се отбележи „Достъпно с количка“ и да се търси по това.</li></ul>
      <h2 className="h3">Какво още не е наред</h2><ul><li>Снимките в обявите ги качват хората и често нямат описание.</li><li>Схемата с кварталите не казва всичко на екранен четец. Същите квартали ги има като списък под нея.</li></ul>
      <h2 className="h3">Ако нещо не става</h2><p>Кажи ни на коя страница и с какво работиш, през <Link to="/kontakti?za=mistake">контактите</Link>.</p>
      <p>Стремим се към WCAG 2.2, ниво AA. Последната ни проверка е собствена, от 25 декември 2026 г.</p>
    </Legal>
  )
}

export function TermsPage() {
  return (
    <Legal path="/obshi-usloviya" title="Общи условия">
      <h2 className="h3">Какво е Вход Б</h2><p>Място, на което собственик и наемател се намират без посредник. Ние не сме агенция, не сме страна по договора за наем и не взимаме комисион. Договорът е между двамата. Кой поддържа сайта пише в <Link to="/pravna-informaciya">правната информация</Link>.</p>
      <h2 className="h3">Профилът</h2><p>За търсене и четене профил не трябва. За звънене и за обява трябва профил с истинско име и имейл. Трябва да имаш навършени 18 години или да ползваш сайта заедно с родител. Пази паролата си, за действията от твоя профил отговаряш ти.</p>
      <h2 className="h3">Кой може да пуска обяви</h2><p>Собственикът на жилището или човек, когото той е упълномощил писмено, например роднина. Стая може да пусне и наемател, ако има право да я преотдава. Брокери и агенции не могат, дори без комисион. Повечето собственици тук са частни лица: тогава между вас важи законът за наема, а не законът за защита на потребителите. Ако отдаваш като търговец, напиши го в обявата. Подробно е в <Link to="/pravila-za-sadarzhanie">правилата за обявите</Link>.</p>
      <h2 className="h3">Какво не се прави</h2><p>Не се искат пари преди оглед и договор. Не се отказва на човек заради произход, вяра, пол, възраст, увреждане или сексуална ориентация. Не се събират чужди данни, не се пращат реклами и не се сваля съдържанието на сайта с програма.</p>
      <h2 className="h3">Какво правим ние</h2><p>Проверяваме автоматично снимките, думите и цената. При съмнение човек преглежда обявата, преди да се покаже. Можем да спрем обява или профил, който нарушава правилата, и казваме защо. Ако не приемаш решението, пиши ни до шест месеца и ще погледнем пак.</p>
      <h2 className="h3">Твоите текстове и снимки</h2><p>Остават твои. Даваш ни право да ги показваме в сайта, в търсачките и в афиша на обявата, докато тя е пусната.</p>
      <h2 className="h3">За какво не отговаряме</h2><p>Табелката „Проверен собственик“ значи, че този човек ни е показал документ за имота в деня на проверката. Тя не замества твоята проверка при подписване. Наръчникът, образците и калкулаторите са за улеснение и не са правен или данъчен съвет. Числата за наемите са обичайни, не са оценка. Нищо тук не ограничава правата ти на потребител по закон.</p>
      <h2 className="h3">Промени и край</h2><p>Ако променим условията съществено, ще ти кажем поне 14 дни по-рано. Можеш да изтриеш профила си по всяко време от „Моят профил“. Приложимо е българското право.</p>
    </Legal>
  )
}

export function PrivacyPage() {
  const { data } = useLoad(() => siteInfo(), [])
  return (
    <Legal path="/politika-za-poveritelnost" title="Как пазим данните ти">
      <h2 className="h3">Кой отговаря за тях</h2><Operator s={data} /><p>За всичко, свързано с данните ти, пиши през <Link to="/kontakti?za=data">формата за контакт</Link>.</p>
      <h2 className="h3">Какво събираме и защо</h2>
      <dl className="dl"><div><dt>Име и имейл</dt><dd>За да имаш профил и да влизаш в него. Другите виждат само малкото ти име.</dd></div>
        <div><dt>Визитката „Кой е?“</dt><dd>За да знае собственикът на кого отваря. Вижда я само този, на когото звъннеш.</dd></div>
        <div><dt>Телефон и точен адрес</dt><dd>Показват се само на другата страна и само след като ѝ е отворено.</dd></div>
        <div><dt>Обяви и снимки</dt><dd>За да ги видят хората. Снимките се преработват в твоя браузър и скритите данни в тях, като GPS, отпадат, преди да ги качиш.</dd></div>
        <div><dt>Съобщения</dt><dd>За да си пишете. Виждате ги само двамата.</dd></div>
        <div><dt>Документ за собственост</dt><dd>Само ако решиш да се провериш. Закрий ЕГН-то. Файлът се трие веднага след решението.</dd></div>
        <div><dt>Сигнали и писма до нас</dt><dd>Името, имейла и текста пазим, за да ти отговорим. Собственикът не научава кой е подал сигнала. Срещу спам държим отпечатък от адреса на връзката ти, от който той не може да се прочете.</dd></div>
        <div><dt>Документи и калкулатори</dt><dd>Каквото попълваш в договора, протокола и калкулаторите, остава в твоя браузър. При нас не идва.</dd></div></dl>
      <h2 className="h3">На какво основание</h2><ul><li>За да изпълним договора с теб, тоест общите условия: профилът, визитката, обявите, звъненето, съобщенията и вестите по имейл.</li><li>Защото имаме законен интерес сайтът да е честен: проверките на обявите, документът за собственост и защитата от спам.</li><li>Защото законът ни задължава: сигналите за незаконно съдържание и отговорите до държавни органи.</li></ul>
      <p>Без име и имейл няма профил, а без визитка не се звъни. Всичко останало е по твой избор. ЕГН и номер на лична карта не искаме и не пазим: в договора за наем ги пишеш на ръка.</p>
      <h2 className="h3">Какво решава програма</h2><p>Програма сравнява снимките, думите и цената и може да скрие обява, докато я види човек. Окончателното решение е на човек. Профили за реклама не правим.</p>
      <h2 className="h3">Кой ги обработва вместо нас</h2>
      <div className="tablewrap"><table><thead><tr><th scope="col">Кой</th><th scope="col">Какво прави</th><th scope="col">Къде</th></tr></thead><tbody>
        <tr><th scope="row">Supabase</th><td data-h="Какво прави">Базата, входът и снимките</td><td data-h="Къде">Франкфурт, Германия</td></tr>
        <tr><th scope="row">Resend</th><td data-h="Какво прави">Изпраща писмата до теб и ги пази до 30 дни. Телефон и точен адрес в тях не слагаме.</td><td data-h="Къде">САЩ</td></tr>
        <tr><th scope="row">Readdy (Innovate Link Inc.)</th><td data-h="Какво прави">Изпраща страниците до браузъра ти и като всеки хостинг вижда IP адреса ти</td><td data-h="Къде">Сингапур и САЩ</td></tr></tbody></table></div>
      <p>И трите фирми са извън Европейския съюз. Със Supabase и Resend важат стандартните договорни клаузи на ЕС, а за Resend и рамката между ЕС и САЩ за защита на данните. През Readdy не минават профилът, обявите и съобщенията ти. Не продаваме данни и не ги даваме за реклама. На държавни органи ги даваме само когато законът ни задължава. Следящи <Link to="/biskvitki">бисквитки</Link> нямаме.</p>
      <h2 className="h3">Колко време</h2><ul><li>Профилът, визитката и обявите: докато ги изтриеш.</li><li>Приключил разговор, с визитката и съобщенията в него: една година.</li><li>Известия и решени сигнали: една година. Писма до нас: една година след отговора.</li><li>Документ за собственост: до решението, обикновено ден-два.</li><li>Отпечатъкът срещу спам: две денонощия.</li></ul><p>Изтриеш ли профила си, с него веднага изчезват визитката, обявите, снимките, звъненията и съобщенията.</p>
      <h2 className="h3">Твоите права</h2><p>От „Моят профил“ можеш да видиш, свалиш, поправиш и изтриеш всичко и да спреш писмата. Имаш право да възразиш, да поискаш ограничаване и да получиш данните си в удобен за пренасяне вид. Пиши ни през <Link to="/kontakti?za=data">контактите</Link> и ще отговорим до един месец. Имаш право и на жалба до Комисията за защита на личните данни (<a href="https://cpdp.bg" target="_blank" rel="noopener">cpdp.bg</a>).</p>
      <h2 className="h3">Ако нещо се обърка</h2><p>Ако до данните ти стигне чужд човек, казваме на Комисията за защита на личните данни до 72 часа, а на теб веднага, щом има сериозен риск за теб.</p>
    </Legal>
  )
}
