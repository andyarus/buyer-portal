import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

async function selectScenario(page: Page, title: string) {
  await page.getByRole('button', { name: 'Демо-сценарии' }).click()
  const dialog = page.getByRole('dialog', { name: 'Демо-сценарии' })
  await dialog.getByRole('button', { name: title }).click()
  await expect(dialog).toBeHidden()
}

test('Исходная заявка показывает итог и отдаёт оригинальный PDF по кнопке', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Заявка № 853933' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Подобрано 9 из 10 позиций' })).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(10)
  const invoice = page.getByRole('region', { name: 'Счёт и оплата' })
  await expect(invoice).toContainText('131 786 ₽')
  await expect(invoice).toContainText('Не оплачен')

  const pending = page.waitForEvent('download')
  await invoice.getByRole('link', { name: /Скачать счёт/ }).click()
  const download = await pending
  expect(download.suggestedFilename()).toBe('invoice-demo.pdf')
  const original = await readFile(new URL('../public/materials/invoice-demo.pdf', import.meta.url))
  const received = await readFile(await download.path())
  expect(received.equals(original)).toBe(true)
})

test('Поиск различает толщину 3,2 и 32 мм', async ({ page }) => {
  await page.goto('/')
  const search = page.getByRole('searchbox')
  await search.fill('DN110×32')
  await expect(page.getByRole('heading', { name: 'Ничего не найдено' })).toBeVisible()
  await search.fill('DN110×3,2')
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('DEMO-001')
})

test('Сообщение о копировании номера не попадает в реквизиты', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Скопировать номер заявки' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Номер скопирован' })).toBeVisible()
  await page.getByRole('button', { name: 'Реквизиты покупателя' }).click()
  const dialog = page.getByRole('dialog', { name: 'Покупатель и плательщик' })
  await expect(dialog).toBeVisible()
  // Снимок сразу после открытия, без ожидания автоматического исчезновения сообщения.
  expect(await dialog.innerText()).not.toContain('Номер скопирован')
  await dialog.getByRole('button', { name: 'Скопировать реквизиты' }).click()
  await expect(dialog.getByRole('status')).toHaveText('Реквизиты скопированы')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('buyer@example.com')
})

test('Согласование не меняет оплату, при сбросе возвращается исходная заявка', async ({ page }) => {
  await page.goto('/')
  await selectScenario(page, 'На согласовании')
  await page.getByRole('button', { name: 'Согласовать 9 позиций' }).click()
  await expect(page.getByRole('heading', { name: 'Согласовали 9 позиций' })).toBeVisible()
  await expect(page.getByText('Не оплачен', { exact: true })).toBeVisible()
  await expect(page).toHaveURL('/?demo=approved')
  await selectScenario(page, 'Вернуть исходную заявку')
  await expect(page).toHaveURL('/')
  await expect(page.getByText('Ожидает подбора', { exact: true })).toBeVisible()
})

test('После отгрузки у девяти позиций показан факт отгрузки, десятая исключена', async ({ page }) => {
  await page.goto('/?demo=preparing')
  const table = page.getByRole('table')
  await expect(table.getByText('после оплаты', { exact: true })).toHaveCount(9)
  await selectScenario(page, 'Товары отгружены')
  await expect(table.getByRole('cell', { name: 'Отгружено', exact: true })).toHaveCount(9)
  await expect(table).not.toContainText('после оплаты')
  const excluded = table.getByRole('row').filter({ hasText: 'Тройник DN160/110' })
  await expect(excluded).toContainText('Не запланирована')
})

test('На экране 390 px доступен переход к товару без цены, итог сохраняется', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'тройник DN160/110 45°' }).click()
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('Цена и срок пока неизвестны')
  await expect(rows).not.toContainText('₽')
  await expect(page.getByRole('region', { name: 'Счёт и оплата' })).toContainText('131 786 ₽')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
