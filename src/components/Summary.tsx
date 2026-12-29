import {
  IconAdjustmentsHorizontal,
  IconCheck,
  IconChevronRight,
  IconDownload,
  IconFileText,
} from '@tabler/icons-react'
import { money, positions } from '../domain/format'
import { type OrderView, order } from '../domain/order'

type Show = () => void

export function RequestHeader({ view, onProgress }: { view: OrderView; onProgress: Show }) {
  const count = view.offers.length
  const total = view.items.length
  return (
    <section className="request-head" aria-labelledby="order-number">
      <h1 id="order-number">Заявка №&nbsp;{order.number}</h1>
      <div className="status-line">
        <h2>
          {view.stage === 'received'
            ? 'Приняли ' + positions(total)
            : view.complete
              ? 'Подбор завершён'
              : 'Подобрали ' + count + ' из ' + positions(total)}
        </h2>
        <button className="progress-link" onClick={onProgress} aria-haspopup="dialog">
          Ход заявки
        </button>
      </div>
      <div
        className="progress"
        role="progressbar"
        aria-label={view.complete ? 'Проверено позиций' : 'Подобрано позиций'}
        aria-valuenow={view.complete ? total : count}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuetext={
          view.complete
            ? 'В счёте ' + count + ', недоступно ' + view.unpriced.length
            : count + ' из ' + total
        }
      >
        {view.items.map((line) => (
          <span key={line.id} data-status={line.status} />
        ))}
      </div>
    </section>
  )
}

function invoiceDescription(view: OrderView) {
  if (view.complete)
    return 'Проверили все ' + positions(view.items.length) + '. В счёте только доступные товары.'
  if (view.payment === 'paid') return 'Эти товары оплачены. Оставшуюся позицию согласуем отдельно.'
  const extra = view.unpriced[0]?.clientName
  if (!extra) return 'Все подобранные товары входят в счёт.'
  return extra + ' пока не входит в счёт. Общая сумма заявки может вырасти.'
}

export function Invoice({ view }: { view: OrderView }) {
  const { invoice, total, offers, payment, complete } = view
  if (!invoice || total === null) {
    return (
      <section className="invoice invoice-waiting">
        <IconFileText size={37} aria-hidden stroke={1.6} />
        <h2>{total === null ? 'Заявка принята' : 'Счёт готовится'}</h2>
        {total !== null && <strong className="invoice-total">{money(total)}</strong>}
        <p>
          {total === null
            ? 'Проверим список и начнём подбор у поставщиков. От вас пока ничего не требуется.'
            : 'Это сумма за ' +
              positions(offers.length) +
              '. Как только счёт будет готов, его можно будет скачать здесь.'}
        </p>
      </section>
    )
  }
  const paid = payment === 'paid'
  return (
    <section className="invoice" aria-label="Счёт и оплата">
      <h2>Счёт за {positions(offers.length)}</h2>
      <div className="payment" data-paid={paid}>
        {paid ? 'Оплачен' : 'Не оплачен'}
      </div>
      <strong className="invoice-total">{money(total)}</strong>
      <p>{invoiceDescription(view)}</p>
      <a
        className="download"
        href={import.meta.env.BASE_URL + invoice.url.replace(/^\/+/, '')}
        download={invoice.filename}
      >
        <IconDownload size={26} stroke={2} aria-hidden />
        Скачать счёт (PDF)
      </a>
      <span className="invoice-note">
        {paid || complete
          ? 'Учебный PDF со статусами на дату выставления'
          : 'Учебный документ · Не для оплаты'}
      </span>
    </section>
  )
}

export function Timeline({
  view,
  onBuyer,
  onProgress,
  onDemo,
}: {
  view: OrderView
  onBuyer: Show
  onProgress: Show
  onDemo: Show
}) {
  const steps = ['Заявка принята', 'Подбираем товары', 'Подбор завершён']
  return (
    <div className="timeline">
      <ol aria-label="Этапы заявки">
        {steps.map((text, index) => {
          const done = index < view.step || view.complete
          return (
            <li
              key={text}
              className={done ? 'done' : undefined}
              aria-current={index === view.step ? 'step' : undefined}
            >
              <button onClick={onProgress} aria-haspopup="dialog">
                <span className="marker">
                  {done && <IconCheck size={19} stroke={2.8} aria-hidden />}
                </span>
                {text}
              </button>
            </li>
          )
        })}
      </ol>
      <button className="summary-link buyer-link" onClick={onBuyer} aria-haspopup="dialog">
        Реквизиты покупателя <IconChevronRight size={21} aria-hidden />
      </button>
      <button
        className="summary-link demo-link"
        onClick={onDemo}
        aria-label="Демо-сценарии"
        aria-haspopup="dialog"
      >
        <IconAdjustmentsHorizontal size={18} aria-hidden />
        <span>
          Демо<span className="demo-label">-сценарии</span>
        </span>
      </button>
    </div>
  )
}
