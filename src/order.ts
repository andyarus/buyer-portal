import sample from './order.json' with { type: 'json' }

export type Order = typeof sample
export type Item = Order['items'][number]
export type Filter = 'all' | 'matched' | 'pending'

export const states = [
  {
    key: 'received',
    caption: 'Нет счёта',
    title: 'Заявка принята',
    step: 0,
    payment: 'none',
    badge: 'Принята',
  },
  {
    key: 'matching',
    caption: 'Исходная заявка · Не оплачено',
    title: 'Подбор товаров',
    step: 1,
    payment: 'unpaid',
    badge: 'В работе',
  },
  {
    key: 'review',
    caption: 'Нужно решение · Не оплачено',
    title: 'На согласовании',
    step: 2,
    payment: 'unpaid',
    badge: 'Нужно решение',
  },
  {
    key: 'approved',
    caption: 'Ожидает оплаты',
    title: 'Предложение согласовано',
    step: 2,
    payment: 'unpaid',
    badge: 'Согласована',
  },
  {
    key: 'preparing',
    caption: 'Оплачено',
    title: 'Подготовка к отгрузке',
    step: 3,
    payment: 'paid',
    badge: 'Сборка',
  },
  {
    key: 'shipped',
    caption: 'Оплачено',
    title: 'Товары отгружены',
    step: 4,
    payment: 'paid',
    badge: 'Отгружена',
  },
] as const
export type Scenario = (typeof states)[number]['key']
export const scenario = (key: string | null) => states.find((s) => s.key === key) ?? states[1]

export function orderView(order: Order, key: Scenario) {
  const state = scenario(key)
  const early = key === 'received'
  const closed = !early && key !== 'matching'
  const items = order.items.map((item) =>
    early
      ? {
          ...item,
          status: 'pending',
          supplierName: null,
          supplierSku: null,
          shippingEta: null,
          unitPriceKopecks: null,
          lineTotalKopecks: null,
        }
      : item,
  )
  const priced = items.filter((item) => item.status === 'matched')
  const amount = priced.reduce((sum, item) => sum + item.quantity * item.unitPriceKopecks!, 0)
  return {
    ...state,
    items,
    closed,
    matched: priced.length,
    remaining: items.length - priced.length,
    total: priced.length ? amount : null,
    pendingLabel: closed ? 'Без предложения' : 'Ожидают подбора',
    invoice: early ? null : order.invoice,
  }
}
const priceFormat = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})
export const money = (kopecks: number) => priceFormat.format(kopecks / 100)

// Parse decimal separators before removing whitespace: “110, 45°” and “110,45” differ.
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/(dn\s*\d+),(?=\d+\s*°)/gu, '$1 ')
    .replace(/(\d),(?=\d)/gu, '$1.')
    .replace(/(\d)\s*[×хx]\s*(?=\d)/gu, '$1×')
    .replace(/[,\s°-]+/gu, '')

export function filterItems(items: Item[], filter: Filter, search: string) {
  const term = normalize(search)
  return items.filter(
    (item) =>
      (filter === 'all' || item.status === filter) &&
      (!term ||
        [item.clientName, item.supplierName, item.supplierSku].some(
          (val) => val && normalize(val).includes(term),
        )),
  )
}

// The downloadable invoice is fixed. Never pair it with a different response from the API.
// PostgreSQL jsonb can return the same fields in a different order.
export function sameDocument(value: unknown, reference: unknown = sample): boolean {
  if (value === reference) return true
  if (!value || !reference || typeof value !== 'object' || typeof reference !== 'object') return false
  if (
    Array.isArray(value) !== Array.isArray(reference) ||
    Object.keys(value).length !== Object.keys(reference).length
  )
    return false
  return Object.entries(reference).every(
    ([key, v]) => Object.hasOwn(value, key) && sameDocument((value as Record<string, unknown>)[key], v),
  )
}
export const snapshot = sample
