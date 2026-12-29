const rubles = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
const rublesWithChange = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const plural = new Intl.PluralRules('ru')

export function money(kopecks: number) {
  const formatter = kopecks % 100 ? rublesWithChange : rubles
  return formatter.format(kopecks / 100) + '\u00a0₽'
}

export function positions(n: number, form: 'object' | 'subject' = 'object') {
  const rule = plural.select(n)
  const singular = form === 'subject' ? 'позиция' : 'позицию'
  return n + '\u00a0' + (rule === 'one' ? singular : rule === 'few' ? 'позиции' : 'позиций')
}

export function shipping(eta: string | null) {
  return eta?.replace(/(\d)-(\d)/, '$1–$2') ?? 'Срок уточняем'
}

export function qty(line: { quantity: number; unit: string }) {
  return line.quantity + '\u00a0' + line.unit
}

// Keep a number with its unit in narrow columns. The source remains unchanged.
export function productName(value: string) {
  return value.replace(/(\d) (мм|м)(?=[.,\s]|$)/gu, '$1\u00a0$2')
}

export function materialLabels(request: string, proposal: string) {
  const material = /(?:^|\s)(Н?ПВХ)(?=$|[\s,.])/u
  const requested = material.exec(request)?.[1]
  const offered = material.exec(proposal)?.[1]
  return requested && offered && requested !== offered ? { requested, offered } : null
}
