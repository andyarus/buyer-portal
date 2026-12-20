import { expect, test } from '@playwright/test'
import { ORDER_REQUEST_TIMEOUT_MS } from '../src/timeouts.ts'

const orderPath = '/api/orders/853933'

test('Ответ через 11 секунд принимается без переключения на копию', async ({ page }) => {
  await page.clock.install()
  let delayed = false
  await page.route(orderPath, async (route) => {
    await page.clock.fastForward(11_000)
    delayed = true
    await route.continue()
  })
  await page.goto('/')
  const footer = page.locator('footer')
  await expect(footer).toHaveAttribute('aria-busy', 'false')
  expect(delayed).toBe(true)
  await expect(footer).toContainText('Учебные данные')
})

test('После таймаута можно повторить запрос и вернуться к данным API', async ({ page }) => {
  await page.clock.install()
  await page.route(
    orderPath,
    async (route) => {
      await page.clock.fastForward(ORDER_REQUEST_TIMEOUT_MS + 500)
      await route.continue()
    },
    { times: 1 },
  )
  await page.goto('/')
  const footer = page.locator('footer')
  await expect(footer).toContainText('Показана копия заявки')
  await expect(page.locator('tbody tr')).toHaveCount(10)
  await footer.getByRole('button', { name: 'Обновить' }).click()
  await expect(footer).toHaveAttribute('aria-busy', 'false')
  await expect(footer).toContainText('Учебные данные')
})
