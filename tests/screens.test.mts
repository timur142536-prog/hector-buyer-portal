import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { buildView, initial, stages, hasInvoice } from '../src/domain/order.ts'
import { money, qty, shipping } from '../src/domain/format.ts'

// Reuse the project JSX transform. Middleware mode does not listen on a port.
const vite = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null, warmup: { clientFiles: [] } },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: 'custom',
  logLevel: 'error',
})
after(() => vite.close())
const { Invoice, RequestHeader, Timeline } = (await vite.ssrLoadModule(
  '/src/components/Summary.tsx',
)) as typeof import('../src/components/Summary.tsx')
const { PendingBanner, Products } = (await vite.ssrLoadModule(
  '/src/components/Products.tsx',
)) as typeof import('../src/components/Products.tsx')
const { Inspect } = (await vite.ssrLoadModule(
  '/src/components/Inspect.tsx',
)) as typeof import('../src/components/Inspect.tsx')
const { Buyer, Progress, Scenarios } = (await vite.ssrLoadModule(
  '/src/components/InfoPanels.tsx',
)) as typeof import('../src/components/InfoPanels.tsx')
const noop = () => {}
function text(html: string) {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
const view = buildView(initial)

test('Один PDF на экране со счётом, ни одной ссылки до его выставления', () => {
  for (const stage of stages) {
    const screen = renderToStaticMarkup(h(Invoice, { view: buildView({ ...initial, stage }) }))
    const links = screen.match(/<a\b[^>]*\bdownload=/g) ?? []
    assert.equal(links.length, hasInvoice(stage) ? 1 : 0)
    if (hasInvoice(stage)) {
      assert.match(screen, /href="[^"]*materials\/invoice-demo\.pdf"/)
      assert.ok(text(screen).includes(text(money(view.total!))))
    } else assert.doesNotMatch(screen, /invoice-demo|Скачать/)
  }
})

test('В списке остаются оба наименования, количество, цены и сроки всех предложений', () => {
  const html = renderToStaticMarkup(h(Products, { view, onInspect: noop }))
  const lines = html.match(/<li>.*?<\/li>/gs) ?? []
  assert.equal(lines.length, 9)
  view.offers.forEach((line, i) => {
    const row = text(lines[i]!)
    const values = [
      line.clientName,
      line.supplierName,
      qty(line),
      money(line.unitPriceKopecks),
      money(line.lineTotalKopecks),
      shipping(line.shippingEta),
    ]
    for (const value of values) assert.ok(row.includes(text(value)), value)
  })
})

test('Позиция в подборе показывает количество без цены и артикула', () => {
  const item = view.unpriced[0]!
  const banner = renderToStaticMarkup(h(PendingBanner, { line: item, onInspect: noop }))
  const detail = renderToStaticMarkup(h(Inspect, { view, item, onInspect: noop, onClose: noop }))
  for (const html of [banner, detail]) {
    assert.ok(text(html).includes(item.clientName))
    assert.ok(text(html).includes(text(qty(item))))
    assert.doesNotMatch(html, /₽|Артикул|download=/)
  }
})

test('При сверке доступны все артикулы, подсветка ограничена двумя разными обозначениями', () => {
  for (const item of view.offers) {
    const html = renderToStaticMarkup(h(Inspect, { view, item, onInspect: noop, onClose: noop }))
    assert.ok(text(html).includes(item.supplierSku))
    assert.equal(html.includes('<mark>НПВХ</mark>'), [1, 2].includes(item.id))
    assert.equal(html.includes('<mark>ПВХ</mark>'), [1, 2].includes(item.id))
  }
})

test('Реквизиты сохраняют ведущие нули', () => {
  const html = renderToStaticMarkup(h(Buyer, { onClose: noop }))
  assert.match(text(html), /ИНН 0000000000 КПП 000000000/)
  assert.match(html, /buyer@example.com/)
})

test('Статус, доступность счёта и пояснение к PDF согласованы во всех шести сценариях', () => {
  for (const stage of stages) {
    for (const payment of ['paid', 'unpaid'] as const) {
      if (!hasInvoice(stage) && payment === 'paid') continue
      const state = buildView({ stage, payment })
      const head = renderToStaticMarkup(h(RequestHeader, { view: state, onProgress: noop }))
      const bill = renderToStaticMarkup(h(Invoice, { view: state }))
      const flow = renderToStaticMarkup(h(Progress, { view: state, onClose: noop, onInspect: noop }))
      const steps = renderToStaticMarkup(
        h(Timeline, { view: state, onDemo: noop, onBuyer: noop, onProgress: noop }),
      )
      assert.equal((steps.match(/aria-current="step"/g) ?? []).length, 1)
      assert.match(steps, /aria-label="Демо-сценарии"/)
      assert.match(text(flow), /Сверить всю заявку/)
      assert.equal(bill.includes('на дату выставления'), payment === 'paid' || state.complete)
      if (!state.invoice) assert.doesNotMatch(bill, /Скачать|0 ₽|Оплачен/)
      if (stage === 'received') {
        assert.match(text(flow), /Ожидают подбора 10/)
        assert.doesNotMatch(text(flow), /В подборе|Сроки отгрузки/)
      }
      if (stage === 'invoice' && payment === 'unpaid') {
        assert.match(text(bill), /Тройник DN160\/110 45° пока не входит в счёт/)
        assert.match(text(bill), /сумма заявки может вырасти/)
      }
      if (state.complete) {
        assert.match(text(head), /Подбор завершён/)
        assert.match(head, /aria-valuenow="10"/)
        assert.match(text(flow), /Недоступно 1/)
        assert.doesNotMatch(text(flow), /готовят товары/)
      }
      const chooser = renderToStaticMarkup(
        h(Scenarios, { scenario: { stage, payment }, onClose: noop, onApply: noop }),
      )
      assert.equal(/<fieldset class="payment-options" disabled/.test(chooser), !hasInvoice(stage))
    }
  }
})

test('Подсказки о материале и более позднем сроке доступны до открытия товара', () => {
  const listing = renderToStaticMarkup(h(Products, { view, onInspect: noop }))
  assert.equal((text(listing).match(/Уточните материал \(НПВХ \/ ПВХ\)/g) ?? []).length, 2)
  assert.equal((listing.match(/data-later="true"/g) ?? []).length, 2)
  assert.match(text(listing), /Сверить всю заявку/)
  const progress = text(renderToStaticMarkup(h(Progress, { view, onClose: noop, onInspect: noop })))
  for (const group of view.shipments) {
    assert.ok(progress.includes(text(money(group.total))))
    if (group.later) for (const line of group.lines) assert.ok(progress.includes(text(line.clientName)))
  }
})
