import fixture from '../data/order.json' with { type: 'json' }

type RawLine = (typeof fixture.items)[number]
type Requested = Pick<RawLine, 'id' | 'quantity' | 'unit' | 'clientName'>

export type Offer = Requested & {
  status: 'matched'
  supplierName: string
  supplierSku: string
  unitPriceKopecks: number
  lineTotalKopecks: number
  shippingEta: string | null
}

export type Unpriced = Requested & { status: 'pending' | 'unavailable' }
export type Line = Offer | Unpriced

// An incomplete line cannot have a price, even as a placeholder.
function readLine(raw: RawLine): Line {
  const {
    id,
    quantity,
    unit,
    clientName,
    status,
    supplierName,
    supplierSku,
    unitPriceKopecks,
    lineTotalKopecks,
    shippingEta,
  } = raw
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Проверьте номер позиции')
  if (!Number.isSafeInteger(quantity) || quantity <= 0 || !clientName || !unit) {
    throw new Error('Проверьте количество и название позиции ' + id)
  }
  if (status === 'pending') {
    if (
      [unitPriceKopecks, lineTotalKopecks, supplierName, supplierSku, shippingEta].some(
        (v) => v !== null,
      )
    ) {
      throw new Error('Проверьте статус позиции ' + id)
    }
    return { id, quantity, unit, clientName, status }
  }
  if (
    status !== 'matched' ||
    !supplierName ||
    !supplierSku ||
    unitPriceKopecks == null ||
    !Number.isSafeInteger(unitPriceKopecks) ||
    unitPriceKopecks <= 0 ||
    !Number.isSafeInteger(lineTotalKopecks) ||
    quantity * unitPriceKopecks !== lineTotalKopecks
  ) {
    throw new Error('Проверьте предложение по позиции ' + id)
  }
  return {
    id,
    quantity,
    unit,
    clientName,
    status,
    supplierName,
    supplierSku,
    unitPriceKopecks,
    lineTotalKopecks,
    shippingEta,
  }
}

export function sumOffers(offers: readonly Offer[]) {
  return offers.reduce((total, item) => total + item.lineTotalKopecks, 0)
}

export function readOrder(data: typeof fixture) {
  const items = data.items.map(readLine)
  const offers = items.filter((line) => line.status === 'matched')
  if (
    new Set(items.map((item) => item.id)).size !== items.length ||
    data.currency !== 'RUB' ||
    !Number.isSafeInteger(data.totalKopecks) ||
    items.length !== data.totalCount ||
    offers.length !== data.processedCount ||
    sumOffers(offers) !== data.totalKopecks
  ) {
    throw new Error('Состав заявки не совпадает с итогом счёта')
  }
  if (data.paymentStatus !== 'unpaid' && data.paymentStatus !== 'paid') {
    throw new Error('Проверьте статус оплаты')
  }
  return { ...data, items, paymentStatus: data.paymentStatus } as const
}

export const order = readOrder(fixture)

export const stages = ['received', 'matching', 'invoice', 'complete'] as const
export type Stage = (typeof stages)[number]
export type Payment = 'unpaid' | 'paid'
export type Scenario = { stage: Stage; payment: Payment }
export const initial: Scenario = { stage: 'invoice', payment: order.paymentStatus }

export const stageName: Record<Stage, string> = {
  received: 'Заявка принята',
  matching: 'Идёт подбор',
  invoice: 'Частичный счёт',
  complete: 'Подбор завершён',
}

export function hasInvoice(stage: Stage) {
  return stage === 'invoice' || stage === 'complete'
}

export function readScenario(query: string, defaults: Scenario = initial): Scenario {
  const params = new URLSearchParams(query)
  const stage = stages.find((step) => step === params.get('stage')) ?? defaults.stage
  if (!hasInvoice(stage)) return { stage, payment: 'unpaid' }
  const value = params.get('payment')
  const payment = value === 'paid' || value === 'unpaid' ? value : defaults.payment
  return { stage, payment }
}

export function scenarioQuery(scenario: Scenario, defaults: Scenario = initial) {
  const params = new URLSearchParams()
  if (scenario.stage !== defaults.stage) params.set('stage', scenario.stage)
  if (hasInvoice(scenario.stage) && scenario.payment !== defaults.payment)
    params.set('payment', scenario.payment)
  return params.size ? '?' + params.toString() : ''
}

// Earlier states hide future supplier data. In the final example the last
// item is unavailable. The PDF always corresponds to the same nine lines.
export function buildView({ stage, payment }: Scenario) {
  const issued = hasInvoice(stage)
  const complete = stage === 'complete'
  const items = order.items.map((line, index): Line => {
    const { id, quantity, unit, clientName } = line
    if (complete && line.status === 'pending')
      return { id, quantity, unit, clientName, status: 'unavailable' }
    if (stage === 'received' || (stage === 'matching' && index >= 3)) {
      return { id, quantity, unit, clientName, status: 'pending' }
    }
    return line
  })
  const offers = items.filter((line) => line.status === 'matched')
  const unpriced = items.filter((line) => line.status !== 'matched')
  return {
    items,
    offers,
    unpriced,
    shipments: shippingGroups(offers),
    stage,
    complete,
    payment: issued ? payment : null,
    invoice: issued ? order.invoice : null,
    total: offers.length ? sumOffers(offers) : null,
    step: stage === 'received' ? 0 : complete ? 2 : 1,
  }
}

export type OrderView = ReturnType<typeof buildView>

export function shippingGroups(offers: readonly Offer[]) {
  const groups = new Map<string | null, Offer[]>()
  for (const offer of offers) {
    const group = groups.get(offer.shippingEta) ?? []
    group.push(offer)
    groups.set(offer.shippingEta, group)
  }
  // Compare only like-for-like ranges. Unknown dates are not a delay.
  const ranges = Array.from(groups, ([eta, lines]) => ({
    eta,
    lines,
    total: sumOffers(lines),
    start: startDay(eta),
  }))
  const earliest = Math.min(...ranges.map((group) => group.start ?? Infinity))
  return ranges.map((group) => ({
    ...group,
    later: group.start !== null && group.start > earliest,
  }))
}

function startDay(eta: string | null) {
  const days = eta?.match(/^(\d+)[-–]\d+ рабочих (?:дня|дней) после оплаты$/u)
  return days ? Number(days[1]) : null
}
