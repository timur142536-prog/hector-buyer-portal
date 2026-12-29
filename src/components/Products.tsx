import {
  IconChevronRight,
  IconClockHour4,
  IconCornerDownRight,
  IconPackageOff,
  IconTruckDelivery,
} from '@tabler/icons-react'
import { art } from '../data/artwork'
import type { Line, Offer, OrderView, Unpriced } from '../domain/order'
import { money, productName, qty, shipping } from '../domain/format'

type OnInspect = (id: number) => void

export function ProductImage({ id }: { id: number }) {
  const visual = art(id)
  if (!visual) return null
  return (
    <img
      className="part-image"
      data-product={id}
      src={import.meta.env.BASE_URL + 'images/' + visual.image + '.webp'}
      alt=""
    />
  )
}

export function Shipment({ line }: { line: Offer }) {
  return (
    <span className="shipment">
      <IconTruckDelivery size={21} stroke={1.7} aria-hidden />
      <span>
        <span className="sr-only">Отгрузка </span>
        {shipping(line.shippingEta)}
      </span>
    </span>
  )
}

export function PendingBanner({ line, onInspect }: { line: Unpriced; onInspect: OnInspect }) {
  const unavailable = line.status === 'unavailable'
  const Icon = unavailable ? IconPackageOff : IconClockHour4
  return (
    <button className="pending-banner" onClick={() => onInspect(line.id)} aria-haspopup="dialog">
      <span className="pending-art">
        <ProductImage id={line.id} />
      </span>
      <span className="pending-text">
        <span className="pending-kicker">
          <Icon aria-hidden stroke={1.8} size={21} />
          {unavailable ? 'Нет у поставщиков' : 'Ещё подбираем'}
        </span>
        <strong>
          {line.clientName} <span>·&nbsp; {qty(line)}</span>
        </strong>
        <span className="pending-note">
          {unavailable
            ? 'Подобрать не удалось. В счёт не входит.'
            : 'Уточняем цену и срок. В счёт пока не входит.'}
        </span>
      </span>
      <IconChevronRight className="banner-arrow" stroke={2} size={21} aria-hidden />
    </button>
  )
}

function Product({ line, onInspect }: { line: Line; onInspect: OnInspect }) {
  const offered = line.status === 'matched'
  const visual = art(line.id)
  return (
    <li>
      <button
        className={'product' + (offered ? '' : ' not-priced')}
        aria-haspopup="dialog"
        onClick={() => onInspect(line.id)}
      >
        <span className="product-art">
          <ProductImage id={line.id} />
          <span>{visual?.label}</span>
        </span>
        <span className="names">
          <strong>{productName(offered ? line.supplierName : line.clientName)}</strong>
          {offered && (
            <span className="request">
              <IconCornerDownRight size={17} stroke={1.9} aria-hidden />
              <span>
                В заявке <span className="dot">·</span> {productName(line.clientName)}
              </span>
            </span>
          )}
        </span>
        {offered ? (
          <>
            <span className="terms">
              <span className="price-equation">
                {qty(line)} × {money(line.unitPriceKopecks)}
              </span>
              <Shipment line={line} />
            </span>
            <strong className="subtotal">{money(line.lineTotalKopecks)}</strong>
          </>
        ) : (
          <strong className="requested-qty">{qty(line)}</strong>
        )}
        <IconChevronRight className="product-arrow" size={20} aria-hidden />
      </button>
    </li>
  )
}

function ProductGroup({
  title,
  lines,
  onInspect,
}: {
  title: string
  lines: Line[]
  onInspect: OnInspect
}) {
  const first = lines[0]
  if (!first) return null
  return (
    <section className="products" aria-label={title}>
      <div className="list-heading">
        <h2>
          {title} <span className="count">{lines.length}</span>
        </h2>
        {first.status === 'matched' && (
          <button className="progress-link" onClick={() => onInspect(first.id)} aria-haspopup="dialog">
            Сверить позиции
          </button>
        )}
      </div>
      <ul>
        {lines.map((line) => (
          <Product line={line} onInspect={onInspect} key={line.id} />
        ))}
      </ul>
    </section>
  )
}

export function Products({ view, onInspect }: { view: OrderView; onInspect: OnInspect }) {
  return (
    <div className="product-groups">
      <ProductGroup
        title={view.invoice ? 'В счёте' : 'Уже подобрали'}
        lines={view.offers}
        onInspect={onInspect}
      />
      {view.unpriced.length > 1 && (
        <ProductGroup
          title={view.stage === 'received' ? 'В заявке' : 'Ещё подбираем'}
          lines={view.unpriced}
          onInspect={onInspect}
        />
      )}
    </div>
  )
}
