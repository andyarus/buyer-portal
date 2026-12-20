import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scenario, orderView, snapshot, filterItems, money, sameDocument, states } from '../src/order.ts'

test('Без параметра и при ошибке в ссылке открывается исходная заявка', () => {
  for (const key of [null, '', 'paid?']) assert.equal(scenario(key).key, 'matching')
  const v = orderView(snapshot, 'matching')
  assert.equal(v.matched, 9)
  assert.equal(v.remaining, 1)
  assert.equal(v.total, 13178600)
  assert.equal(money(v.total).replace(/\s/g, ' '), '131 786 ₽')
  assert.equal(v.payment, 'unpaid')
  assert.equal(v.items[9].lineTotalKopecks, null)
})

test('Этапы заявки независимы от оплаты, до подбора нет цен и счёта', () => {
  const views = states.map((s) => orderView(snapshot, s.key))
  assert.deepEqual(
    views.map((v) => v.payment),
    ['none', 'unpaid', 'unpaid', 'unpaid', 'paid', 'paid'],
  )
  assert.deepEqual(
    views.map((v) => v.step),
    [0, 1, 2, 2, 3, 4],
  )
  assert.equal(views[0].total, null)
  assert.equal(views[0].invoice, null)
  assert.ok(
    views[0].items.every(
      (i) => i.supplierName === null && i.shippingEta === null && i.lineTotalKopecks === null,
    ),
  )
  for (const v of views.slice(1)) {
    assert.equal(v.total, snapshot.totalKopecks)
    assert.equal(v.invoice?.number, 'DEMO-853933')
    assert.equal(v.items[9].supplierName, null)
    assert.equal(v.closed, v.step >= 2)
  }
  assert.deepEqual(orderView(snapshot, 'matching').items, snapshot.items)
})

test('Поиск по обеим сторонам, артикулу и ожиданию не меняет сумму', () => {
  const v = orderView(snapshot, 'matching')
  for (const q of ['нпвх для', 'sinikon', 'demo 001', '110x3.2', '110 × 3,2'])
    assert.deepEqual(
      filterItems(v.items, 'all', q).map((i) => i.id),
      [1],
    )
  assert.equal(
    filterItems(v.items, 'all', 'х').some((i) => i.id === 10),
    false,
  )
  assert.equal(filterItems(v.items, 'pending', 'троиник').length, 0)
  assert.equal(filterItems(v.items, 'pending', 'тройник')[0].id, 10)
  assert.equal(filterItems(v.items, 'matched', '160/110').length, 0)
  assert.equal(filterItems(v.items, 'matched', '').length, 9)
  assert.equal(v.total, 13178600)
})

test('Поиск различает десятичные размеры, диаметры и углы', () => {
  const find = (q: string) => filterItems(snapshot.items, 'all', q).map((item) => item.id)
  for (const q of ['DN110×3,2', 'dn 110 x 3.2', 'DN110Х3,2', '3.2']) {
    assert.deepEqual(find(q), [1], q)
  }
  for (const q of ['DN110×32', '110x32', '110 х 32', 'DN110×45', 'DN160110']) {
    assert.deepEqual(find(q), [], q)
  }
  for (const q of ['DN110 45°', 'DN110, 45°', 'DN110,45°']) assert.deepEqual(find(q), [3, 5], q)
  assert.deepEqual(find('DN160 / 110'), [10])
  assert.deepEqual(find('demo001'), [1])
})

test('При изменении цены или неполных данных нельзя выдавать исходный PDF за новый счёт', () => {
  assert.ok(sameDocument(Object.fromEntries(Object.entries(snapshot).reverse())))
  assert.ok(!sameDocument({ ...snapshot, totalKopecks: 0 }))
  assert.ok(!sameDocument({ ...snapshot, items: snapshot.items.slice(0, 9) }))
  assert.ok(!sameDocument(null))
})
