import { expect, test } from '@playwright/test'
import { USERS } from './config.js'
import { callApi, loginAs } from './helpers.js'

test('fereastra "Sarcina noua" nu pierde textul cand selectia iese din ea', async ({ context, page }) => {
  await loginAs(context, USERS.ana)
  const project = await callApi(context, 'post', '/projects/create', { name: 'Proiect cu panou' })
  const board = await callApi(context, 'post', `/projects/${project.id}/boards/create`, { name: 'Panou' })
  await page.goto(`/projects/${project.id}/boards/${board.id}`)
  await page.getByRole('button', { name: '+ Sarcină nouă' }).click()

  const dialog = page.getByRole('dialog')
  const title = dialog.getByLabel('Titlu')
  await title.fill('Prima sarcina')

  // Selectam textul si dam drumul mouse-ului in afara ferestrei
  const box = await title.boundingBox()
  await page.mouse.move(box.x + 80, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(10, box.y + box.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect(title).toHaveValue('Prima sarcina')

  // Un click facut de la inceput in afara ei o inchide in continuare
  await page.mouse.click(10, 10)
  await expect(dialog).toBeHidden()

  await page.getByRole('button', { name: '+ Sarcină nouă' }).click()
  await title.fill('Prima sarcina')
  await dialog.getByRole('button', { name: 'Creează sarcina' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('region', { name: 'De facut' }).getByText('Prima sarcina')).toBeVisible()
})
