import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import order from '../src/order.json' with { type: 'json' }

test('Все позиции заявки совпадают с исходным CSV', () => {
  // Сериализуем JSON в формат учебного CSV, чтобы не разбирать запятые внутри названий.
  const columns = [
    'id',
    'clientName',
    'supplierName',
    'supplierSku',
    'quantity',
    'unit',
    'unitPriceKopecks',
    'lineTotalKopecks',
    'shippingEta',
    'status',
  ] as const
  const cell = (value: string | number | null) => {
    const text = String(value ?? '')
    return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text
  }
  const rows = order.items.map((item) => columns.map((key) => cell(item[key])).join(','))
  const csv = readFileSync(new URL('./positions.csv', import.meta.url), 'utf8')
  assert.deepEqual(
    csv
      .replace(/^\uFEFF/, '')
      .trimEnd()
      .split(/\r?\n/),
    [columns.join(','), ...rows],
  )
})

test('Девять позиций на 131 786 ₽, десятая без предложения и цены', () => {
  assert.equal(order.number, '853933')
  assert.equal(order.paymentStatus, 'unpaid')
  assert.equal(order.currency, 'RUB')
  assert.equal(order.totalCount, 10)
  assert.equal(order.items.length, order.totalCount)
  const matched = order.items.filter((item) => item.status === 'matched')
  assert.equal(order.processedCount, 9)
  assert.equal(matched.length, order.processedCount)
  for (const item of order.items) {
    assert.equal(item.unit, 'шт.')
    assert.ok(Number.isInteger(item.quantity) && item.quantity > 0)
  }
  let sum = 0
  for (const item of matched) {
    assert.ok(item.unitPriceKopecks && Number.isSafeInteger(item.unitPriceKopecks))
    const line = item.quantity * item.unitPriceKopecks
    assert.equal(item.lineTotalKopecks, line, 'Позиция №' + item.id)
    sum += line
  }
  assert.equal(sum, 13_178_600)
  assert.equal(order.totalKopecks, sum)
  const pending = order.items.find((item) => item.status === 'pending')
  assert.ok(pending && pending.id === 10)
  for (const field of [
    'supplierName',
    'supplierSku',
    'unitPriceKopecks',
    'lineTotalKopecks',
    'shippingEta',
  ] as const) {
    assert.equal(pending[field], null, field)
  }
})

test('Учебный счёт побайтно совпадает с PDF из задания', () => {
  assert.equal(order.invoice.number, 'DEMO-853933')
  assert.equal(order.invoice.isTraining, true)
  assert.equal(order.invoice.filename, 'invoice-demo.pdf')
  assert.equal(order.invoice.url, '/materials/invoice-demo.pdf')
  const pdf = readFileSync(new URL('../public' + order.invoice.url, import.meta.url))
  assert.equal(
    createHash('sha256').update(pdf).digest('hex'),
    '2ef1a0789df8505bd1e3615409a79b0af3f1978f07ba7931021730a383d8c7fd',
  )
})
