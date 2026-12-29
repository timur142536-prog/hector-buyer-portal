import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { materialLabels, money, productName, qty } from '../domain/format'
import { art } from '../data/artwork'
import type { Line, OrderView } from '../domain/order'
import { Dialog } from './Dialog'
import { ProductImage, Shipment } from './Products'

function Description({ text, emphasis }: { text: string; emphasis?: string }) {
  const name = productName(text)
  if (!emphasis) return <dd>{name}</dd>
  const start = name.indexOf(emphasis)
  if (start < 0) return <dd>{name}</dd>
  return (
    <dd>
      {name.slice(0, start)}
      <mark>{emphasis}</mark>
      {name.slice(start + emphasis.length)}
    </dd>
  )
}

export function Inspect({
  view,
  item,
  onInspect,
  onClose,
}: {
  view: OrderView
  item: Line
  onInspect: (id: number) => void
  onClose: () => void
}) {
  const index = view.items.findIndex((candidate) => candidate.id === item.id)
  const count = view.items.length
  const visual = art(item.id)
  const step = (delta: number) => {
    const next = view.items[(index + delta + count) % count]
    if (next) onInspect(next.id)
  }
  const offered = item.status === 'matched'
  const labels = offered ? materialLabels(item.clientName, item.supplierName) : null
  return (
    <Dialog
      title="Сверка позиции"
      onStep={step}
      onClose={onClose}
      pageId={item.id}
      footer={
        <div className="pager">
          <button className="icon-btn" aria-label="Предыдущая позиция" onClick={() => step(-1)}>
            <IconChevronLeft aria-hidden />
          </button>
          <span aria-live="polite" aria-atomic="true">
            {index + 1} из {count} в заявке
            <span className="sr-only">. {item.clientName}</span>
          </span>
          <button className="icon-btn" aria-label="Следующая позиция" onClick={() => step(1)}>
            <IconChevronRight aria-hidden />
          </button>
        </div>
      }
    >
      <div className="detail" key={item.id}>
        <figure>
          <ProductImage id={item.id} />
          <figcaption>{visual?.details && offered ? visual.details : visual?.label}</figcaption>
        </figure>
        <dl className="comparison">
          <div>
            <dt>В заявке</dt>
            <Description text={item.clientName} emphasis={labels?.requested} />
          </div>
          {offered ? (
            <>
              <div>
                <dt>Предложение поставщика</dt>
                <Description text={item.supplierName} emphasis={labels?.offered} />
                {labels && (
                  <dd className="difference">
                    Обозначения различаются. Уточните материал у поставщика до согласования.
                  </dd>
                )}
              </div>
              <div className="sku">
                <dt>Артикул</dt>
                <dd>{item.supplierSku}</dd>
              </div>
            </>
          ) : (
            <div>
              <dt>
                {item.status === 'unavailable'
                  ? 'Нет у поставщиков'
                  : view.step === 0
                    ? 'Ждёт подбора'
                    : 'Ещё подбираем'}
              </dt>
              <dd>
                {item.status === 'unavailable'
                  ? 'Товар не вошёл в счёт.'
                  : 'Цена и срок отгрузки пока неизвестны. В сумму не входит.'}
              </dd>
            </div>
          )}
        </dl>
        {offered ? (
          <>
            <div className="detail-price">
              <span>
                {qty(item)} × {money(item.unitPriceKopecks)}
              </span>
              <strong>{money(item.lineTotalKopecks)}</strong>
            </div>
            <Shipment line={item} shipments={view.shipments} />
          </>
        ) : (
          <div className="detail-price">
            <span>Количество</span>
            <strong>{qty(item)}</strong>
          </div>
        )}
        <p className="illustration-note">Изображение для примера</p>
      </div>
    </Dialog>
  )
}
