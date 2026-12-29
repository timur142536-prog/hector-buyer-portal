import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import source from '../src/data/order.json' with { type: 'json' }
import {
  buildView,
  hasInvoice,
  initial,
  order,
  readOrder,
  readScenario,
  scenarioQuery,
  shippingGroups,
  stages,
  sumOffers,
} from '../src/domain/order.ts'
import { materialLabels, money, positions, productName, qty, shipping } from '../src/domain/format.ts'
import { art } from '../src/data/artwork.ts'

test('Сразу видна учебная заявка, одна строка вне счёта', () => {
  const view = buildView(readScenario(''))
  assert.equal(order.number, '853933')
  assert.equal(view.items.length, 10)
  assert.equal(view.offers.length, 9)
  assert.equal(view.payment, 'unpaid')
  assert.equal(view.invoice?.number, 'DEMO-853933')
  assert.deepEqual(view.unpriced, [
    { id: 10, clientName: 'Тройник DN160/110 45°', quantity: 4, unit: 'шт.', status: 'pending' },
  ])
  assert.equal(view.total, 13_178_600)
  assert.equal(view.total, source.totalKopecks)
  assert.deepEqual(
    view.offers.map((offer) => offer.quantity * offer.unitPriceKopecks),
    [1630400, 2896000, 492000, 455000, 588000, 371000, 152000, 4870000, 1724200],
  )
})

test('Суммы и количества внутри каждого срока отгрузки согласованы', () => {
  const { offers, total } = buildView(initial)
  const groups = shippingGroups(offers)
  assert.deepEqual(
    groups.map((g) => [g.eta, g.lines.length, g.total]),
    [
      ['2-3 рабочих дня после оплаты', 7, 6_584_400],
      ['5-7 рабочих дней после оплаты', 2, 6_594_200],
    ],
  )
  assert.equal(sumOffers(groups.flatMap((g) => g.lines)), total)
  assert.equal(shipping(null), 'Срок уточняем')
  assert.equal(shipping(offers[0]!.shippingEta), '2–3 рабочих дня после оплаты')
})

test('До выставления счёта нет ссылки, суммы 0 ₽ или скрытых цен', () => {
  const fromStart = buildView({ stage: 'received', payment: 'paid' })
  const picking = buildView({ stage: 'matching', payment: 'paid' })
  assert.equal(fromStart.offers.length, 0)
  assert.equal(fromStart.total, null)
  assert.equal(picking.offers.length, 3)
  assert.equal(picking.total, 5_018_400)
  for (const stage of [fromStart, picking]) {
    assert.equal(stage.payment, null)
    assert.equal(stage.invoice, null)
    assert.ok(stage.unpriced.every((line) => !('supplierSku' in line) && !('lineTotalKopecks' in line)))
  }
})

test('Финальный пример не сочиняет десятую цену и не меняет исходный заказ', () => {
  const before = buildView(initial)
  const after = buildView({ stage: 'complete', payment: 'unpaid' })
  assert.equal(after.complete, true)
  assert.equal(after.unpriced[0]?.status, 'unavailable')
  assert.equal(after.total, before.total)
  assert.deepEqual(after.offers, before.offers)
  assert.deepEqual(buildView(initial), before)
})

test('Состояние оплаты независимо от этапа обработки и доступно только со счётом', () => {
  for (const stage of stages) {
    const unpaid = buildView({ stage, payment: 'unpaid' })
    const paid = buildView({ stage, payment: 'paid' })
    assert.deepEqual(paid.items, unpaid.items)
    assert.equal(paid.step, unpaid.step)
    assert.equal(paid.payment, hasInvoice(stage) ? 'paid' : null)
    for (const payment of ['paid', 'unpaid'] as const) {
      assert.deepEqual(readScenario(scenarioQuery({ stage, payment })), {
        stage,
        payment: hasInvoice(stage) ? payment : 'unpaid',
      })
    }
  }
  assert.deepEqual(readScenario('?stage=unknown&payment=broken'), initial)
  assert.deepEqual(readScenario('?stage=matching&payment=paid'), {
    stage: 'matching',
    payment: 'unpaid',
  })
  assert.equal(scenarioQuery(initial), '')
})

test('Проверка данных находит рассогласование цены, количества, номера и статуса', () => {
  for (const mutate of [
    (s: typeof source) => {
      s.items[0]!.quantity++
    },
    (s: typeof source) => {
      s.items[1]!.unitPriceKopecks = 90_501
    },
    (s: typeof source) => {
      s.items[1]!.unitPriceKopecks = 0.01
    },
    (s: typeof source) => {
      s.items[0]!.id = 0
    },
    (s: typeof source) => {
      s.items[2]!.id = s.items[0]!.id
    },
    (s: typeof source) => {
      s.items[9]!.lineTotalKopecks = 0
    },
    (s: typeof source) => {
      s.processedCount = 10
    },
    (s: typeof source) => {
      s.totalKopecks += 1
    },
    (s: typeof source) => {
      s.paymentStatus = 'unknown'
    },
  ]) {
    const copy = structuredClone(source)
    mutate(copy)
    assert.throws(() => readOrder(copy))
  }
})

test('Денежный формат сохраняет копейки, а обозначения не отрываются от числа', () => {
  assert.equal(money(13_178_600), '131\u00a0786\u00a0₽')
  assert.equal(money(90_501), '905,01\u00a0₽')
  assert.equal(money(90_510), '905,10\u00a0₽')
  assert.equal(positions(3), '3\u00a0позиции')
  assert.equal(positions(11), '11\u00a0позиций')
  assert.equal(qty(order.items[1]!), '32\u00a0шт.')
  assert.equal(productName('SN4, 3000 мм'), 'SN4, 3000\u00a0мм')
  assert.equal(productName('Труба 3 м'), 'Труба 3\u00a0м')
})

test('Сверка выделяет разные обозначения материала только когда они указаны с обеих сторон', () => {
  const labels = buildView(initial).offers.map((item) =>
    materialLabels(item.clientName, item.supplierName),
  )
  assert.deepEqual(labels[0], { requested: 'НПВХ', offered: 'ПВХ' })
  assert.deepEqual(labels[1], labels[0])
  assert.ok(labels.slice(2).every((value) => value === null))
  assert.equal(materialLabels('Труба ПВХ', 'Труба ПВХ'), null)
})

test('Каждой позиции соответствует своё локальное изображение', () => {
  const images = order.items.map((item) => art(item.id)?.image)
  assert.equal(new Set(images).size, order.items.length)
  for (const image of images) {
    assert.ok(image)
    const file = readFileSync(new URL('../public/images/' + image + '.webp', import.meta.url))
    assert.equal(file.subarray(8, 12).toString(), 'WEBP')
  }
})

test('Статическая ссылка ведёт на оригинальный учебный PDF', () => {
  const invoice = order.invoice
  assert.equal(invoice.url, '/materials/' + invoice.filename)
  const data = readFileSync(new URL('../public' + invoice.url, import.meta.url))
  assert.equal(data.subarray(0, 5).toString(), '%PDF-')
  assert.equal(
    createHash('sha256').update(data).digest('hex'),
    '2ef1a0789df8505bd1e3615409a79b0af3f1978f07ba7931021730a383d8c7fd',
  )
})

test('Явный выбор оплаты сохраняется в ссылке при любом исходном статусе', () => {
  for (const payment of ['paid', 'unpaid'] as const) {
    const defaults = { ...initial, payment }
    for (const stage of stages) {
      for (const next of ['unpaid', 'paid'] as const) {
        const requested = { stage, payment: next }
        const expected = hasInvoice(stage) ? requested : { stage, payment: 'unpaid' }
        assert.deepEqual(readScenario(scenarioQuery(requested, defaults), defaults), expected)
        assert.deepEqual(readScenario('?stage=' + stage + '&payment=' + next, defaults), expected)
      }
    }
    assert.deepEqual(readScenario('?payment=error', defaults), defaults)
  }
})

test('Сроки сопоставляются в рабочих днях, неизвестные сроки не отмечаются как поздние', () => {
  const { offers, shipments } = buildView(initial)
  assert.deepEqual(
    shipments.map((group) => group.later),
    [false, true],
  )
  const first = offers[0]!
  const groups = shippingGroups([
    { ...first, shippingEta: '10–12 рабочих дней после оплаты' },
    { ...first, shippingEta: null },
    { ...first, shippingEta: 'По согласованию' },
    first,
  ])
  assert.deepEqual(
    groups.map((g) => g.later),
    [true, false, false, false],
  )
  assert.equal(positions(1, 'subject'), '1\u00a0позиция')
  assert.equal(positions(1), '1\u00a0позицию')
})
