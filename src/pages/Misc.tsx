import { Link } from 'react-router'
import { siteInfo } from '../api/source'
import type { Site } from '../api/types'
import { MARK_LETTER, grannies } from '../art/ground'
import { useLoad } from '../state'

export const Loading = ({ text = 'Асансьорът идва…' }: { text?: string }) => (
  <div className="loading" role="status"><svg viewBox="-4 -4 107 128" width="58" aria-hidden="true"><path d={MARK_LETTER} fill="var(--ink)" /><rect x="34" y="70" width="28" height="50" fill="var(--lamp)" className="loading-door" /></svg><p>{text}</p></div>
)

export function Missing() {
  return (
    <section className="band"><div className="wrap missing">
      <svg viewBox="0 0 120 130" width="150" aria-hidden="true"><path d="M8 122V24L40 2h40l32 22v98H80V88H40v34Z" fill="var(--p-beton)" /><rect x="40" y="44" width="40" height="22" fill="var(--bg)" /><path d="M40 122V88h40v34Z" fill="var(--ink2)" /></svg>
      <h1 className="h2">Сбъркал си входа</h1><p className="lead">Тук няма такава страница. Ако си търсил квартира, може вече да е отдадена.</p>
      <div className="row"><Link className="btn lg" to="/tarsi">Виж свободните</Link><Link className="btn lg line" to="/">Начало</Link></div>
    </div></section>
  )
}
export const Trouble = ({ onRetry }: { onRetry: () => void }) => (
  <div className="empty"><h2 className="h3">Токът спря</h2><p>Не успяхме да заредим страницата. Провери връзката и опитай пак.</p><button type="button" className="btn" onClick={onRetry}>Опитай пак</button></div>
)
export const SmallBabi = () => <svg viewBox="-150 -160 300 166" width="230" aria-hidden="true" dangerouslySetInnerHTML={{ __html: grannies() }} />

function Operator({ s }: { s?: Site }) {
  return s?.operator ? <p>Сайтът се поддържа от <b>{s.operator}</b>{s.operator_id ? `, ЕИК ${s.operator_id}` : ''}{s.operator_address ? `, ${s.operator_address}` : ''}. Пиши ни на {s.operator_email ? <a href={`mailto:${s.operator_email}`}>{s.operator_email}</a> : 'имейла от домофона'}.</p>
    : <p className="note">Собственикът на сайта още не е попълнил името и адреса си. Дотогава сайтът е в изпитание.</p>
}

export function Terms() {
  const { data } = useLoad(() => siteInfo(true), [])
  return (
    <article className="band"><div className="wrap prose">
      <h1 className="h2">Общи условия</h1><Operator s={data} />
      <h2 className="h3">Какво е Вход Б</h2>
      <p>Място, на което собственик и наемател се намират без посредник. Ние не сме агенция, не сме страна по договора за наем и не взимаме комисион. Договорът е между двамата.</p>
      <h2 className="h3">Кой може да пуска обяви</h2>
      <p>Собственикът на жилището или човек, когото той е упълномощил писмено, например роднина. Стая може да пусне и наемател, ако има право да я преотдава. Брокери и агенции не могат, дори без комисион.</p>
      <ul><li>Обявата е за истинско, свободно жилище, със собствени снимки и крайна цена.</li><li>В текста не се пишат телефони, линкове и такси за оглед.</li><li>Активни са до три обяви на човек. За повече се показва документ за собственост.</li><li>На всеки 21 дни собственикът потвърждава, че жилището е свободно. Иначе обявата слиза.</li></ul>
      <h2 className="h3">Какво не се прави</h2>
      <p>Не се искат пари преди оглед и договор. Не се отказва на човек заради произход, вяра, пол, възраст, увреждане или сексуална ориентация. Не се събират чужди данни и не се пращат реклами.</p>
      <h2 className="h3">Какво правим ние</h2>
      <p>Проверяваме автоматично снимките, думите и цената. При съмнение човек преглежда обявата, преди да се покаже. Можем да спрем обява или профил, който нарушава правилата, и казваме защо. Ако не си съгласен, пиши ни и ще погледнем пак.</p>
      <h2 className="h3">За какво не отговаряме</h2>
      <p>Табелката „Проверен собственик“ значи, че този човек ни е показал документ за имота в деня на проверката. Тя не замества твоята проверка при подписване. Образецът на договор е за улеснение и не е правен съвет.</p>
      <h2 className="h3">Излизане</h2>
      <p>Можеш да изтриеш профила си по всяко време от „Моят профил“. Приложимо е българското право.</p>
    </div></article>
  )
}

export function Privacy() {
  const { data } = useLoad(() => siteInfo(true), [])
  return (
    <article className="band"><div className="wrap prose">
      <h1 className="h2">Как пазим данните ти</h1><Operator s={data} />
      <h2 className="h3">Какво събираме и защо</h2>
      <dl className="dl"><div><dt>Име и имейл</dt><dd>За да имаш профил и да влизаш в него. Другите виждат само малкото ти име.</dd></div>
        <div><dt>Визитката „Кой е?“</dt><dd>За да знае собственикът на кого отваря. Вижда я само този, на когото звъннеш.</dd></div>
        <div><dt>Телефон и точен адрес</dt><dd>Показват се само на другата страна и само след като ѝ е отворено.</dd></div>
        <div><dt>Обяви и снимки</dt><dd>За да ги видят хората. Снимките се преработват в твоя браузър и скритите данни в тях, като GPS, отпадат, преди да ги качиш.</dd></div>
        <div><dt>Съобщения</dt><dd>За да си пишете. Виждате ги само двамата.</dd></div>
        <div><dt>Документ за собственост</dt><dd>Само ако решиш да се провериш. Закрий ЕГН-то. Файлът се трие веднага след решението.</dd></div></dl>
      <h2 className="h3">Основание</h2><p>Обработваме данните, за да изпълним договора с теб (общите условия), и заради законния си интерес да спираме измами. ЕГН и номер на лична карта не искаме и не пазим: в договора за наем ги пишеш на ръка.</p>
      <h2 className="h3">Къде стоят</h2><p>На сървъри в Европейския съюз (Франкфурт), при доставчика Supabase. Не продаваме данни, не показваме реклами и не ползваме следящи бисквитки. В браузъра ти пазим само входа, темата и звука.</p>
      <h2 className="h3">Колко време</h2><p>Докато имаш профил. Изтриеш ли го, с него изчезват визитката, обявите, снимките и съобщенията.</p>
      <h2 className="h3">Твоите права</h2><p>От „Моят профил“ можеш сам да видиш, свалиш, поправиш и изтриеш всичко. Имаш право и на жалба до Комисията за защита на личните данни (cpdp.bg).</p>
    </div></article>
  )
}
