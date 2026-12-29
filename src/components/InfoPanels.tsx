import { useState } from 'react'
import { IconCheck, IconCopy, IconTruckDelivery } from '@tabler/icons-react'
import { hasInvoice, initial, order, stageName, stages } from '../domain/order'
import type { OrderView, Scenario, Stage } from '../domain/order'
import { money, positions, productName, qty, shipping } from '../domain/format'
import { Dialog } from './Dialog'

type Close = { onClose: () => void }

export function Buyer({ onClose }: Close) {
  const payer = order.payer
  const rows = [
    ['Плательщик', payer.name],
    ['ИНН', payer.inn],
    ['КПП', payer.kpp],
    ['Адрес', payer.address],
    ['Электронная почта', payer.email],
  ]
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle')
  async function copyRequisites() {
    try {
      await navigator.clipboard.writeText(rows.map((row) => row.join(' — ')).join('\n'))
      setCopy('done')
    } catch {
      setCopy('failed')
    }
  }
  return (
    <Dialog
      title="Реквизиты покупателя"
      onClose={onClose}
      footer={
        <button className="action" onClick={copyRequisites} aria-live="polite">
          {copy === 'done' ? (
            <>
              <IconCheck aria-hidden size={21} />
              Реквизиты скопированы
            </>
          ) : (
            <>
              <IconCopy aria-hidden size={21} />
              Скопировать реквизиты
            </>
          )}
        </button>
      }
    >
      <dl className="buyer-details">
        {rows.map(([title, value]) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="fine-print" role="status">
        {copy === 'failed'
          ? 'Нет доступа к буферу обмена. Выделите текст и скопируйте вручную.'
          : payer.note}
      </p>
    </Dialog>
  )
}

const advice: Record<Stage, string> = {
  received:
    'Заявку получили. Начнём проверку наличия и цен у поставщиков. От вас пока ничего не требуется.',
  matching:
    'Подбираем товары и уточняем сроки. Уже можно сверить первые предложения. Когда подготовим счёт, он появится в кабинете.',
  invoice:
    'Сверьте материал, размеры и количество. Счёт можно скачать сейчас или дождаться ответа по последней позиции.',
  complete:
    'Проверили все позиции. На одну из них нет предложения. Проверьте остальные товары и скачайте счёт.',
}

export function Progress({
  view,
  onClose,
  onInspect,
}: Close & { view: OrderView; onInspect: (id: number) => void }) {
  const first = view.items[0]
  const paid = view.payment === 'paid'
  return (
    <Dialog
      title="Ход заявки"
      onClose={onClose}
      footer={
        first && (
          <button className="action" onClick={() => onInspect(first.id)} aria-haspopup="dialog">
            Сверить всю заявку
          </button>
        )
      }
    >
      <div className="guidance">
        <h3>{view.stage === 'invoice' ? 'Подбираем товары' : stageName[view.stage]}</h3>
        <p>
          {paid
            ? view.complete
              ? 'Счёт оплачен. Сроки отгрузки указаны ниже. От вас больше ничего не требуется.'
              : 'Счёт оплачен. Уточняем оставшуюся позицию, её согласуем отдельно. Повторно платить не нужно.'
            : advice[view.stage]}
        </p>
      </div>
      <dl className="progress-details">
        <div>
          <dt>Принято позиций</dt>
          <dd>{view.items.length}</dd>
        </div>
        <div>
          <dt>Подобрано</dt>
          <dd>{view.offers.length}</dd>
        </div>
        <div>
          <dt>
            {view.complete ? 'Недоступно' : view.stage === 'received' ? 'Ожидают подбора' : 'В подборе'}
          </dt>
          <dd>{view.unpriced.length}</dd>
        </div>
        <div>
          <dt>Счёт{view.invoice && ' № ' + view.invoice.number}</dt>
          <dd>{!view.invoice ? 'Не выставлен' : paid ? 'Оплачен' : 'Не оплачен'}</dd>
        </div>
      </dl>
      {view.offers.length > 0 && (
        <section className="shipments">
          <h3>
            <IconTruckDelivery aria-hidden size={24} stroke={1.8} /> Сроки отгрузки
          </h3>
          {view.shipments.map((group) => (
            <div className="shipment-group" data-later={group.later} key={group.eta ?? 'awaiting'}>
              <span>
                {shipping(group.eta)}
                <small>{positions(group.lines.length, 'subject')}</small>
                {group.lines.length <= 2 &&
                  group.lines.map((line) => (
                    <small className="shipping-names" key={line.id}>
                      {productName(line.clientName)} · {qty(line)}
                    </small>
                  ))}
              </span>
              <strong>{money(group.total)}</strong>
            </div>
          ))}
        </section>
      )}
    </Dialog>
  )
}

const sample: Record<Stage, string> = {
  received: 'Пока виден только исходный список',
  matching: 'Подобраны первые 3 позиции',
  invoice: '9 из 10 позиций · исходная заявка',
  complete: '9 в счёте, одна недоступна',
}

export function Scenarios({
  scenario,
  onClose,
  onApply,
}: Close & {
  scenario: Scenario
  onApply: (next: Scenario) => void
}) {
  const [selected, setSelected] = useState(scenario.stage)
  const [paid, setPaid] = useState(scenario.payment === 'paid')
  const canPay = hasInvoice(selected)
  return (
    <Dialog
      title="Демо-сценарии"
      onClose={onClose}
      footer={
        <button
          className="action"
          onClick={() => onApply({ stage: selected, payment: canPay && paid ? 'paid' : 'unpaid' })}
        >
          Показать заявку
        </button>
      }
    >
      <p className="fine-print demo-hint">
        Демонстрация на учебных данных. Меняется только вид страницы.
      </p>
      <fieldset className="state-options">
        <legend>Обработка заявки</legend>
        {stages.map((stage) => (
          <label key={stage}>
            <input
              type="radio"
              name="stage"
              value={stage}
              checked={selected === stage}
              onChange={() => setSelected(stage)}
            />
            <span>
              {stageName[stage]}
              <small>{sample[stage]}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset className="payment-options" disabled={!canPay}>
        <legend>Оплата счёта</legend>
        {canPay ? (
          <div className="segmented">
            <label>
              <input type="radio" name="payment" checked={!paid} onChange={() => setPaid(false)} />
              <span>Не оплачен</span>
            </label>
            <label>
              <input type="radio" name="payment" checked={paid} onChange={() => setPaid(true)} />
              <span>Оплачен</span>
            </label>
          </div>
        ) : (
          <p className="fine-print">На этом этапе счёт ещё не выставлен.</p>
        )}
      </fieldset>
      <button className="text-button" onClick={() => onApply(initial)}>
        Вернуть исходную заявку
      </button>
    </Dialog>
  )
}
