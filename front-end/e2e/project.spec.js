import { expect, test } from '@playwright/test'
import { USERS } from './config.js'
import { callApi, loginAs } from './helpers.js'

test('U1: managerul creeaza un proiect, adauga un membru si un panou', async ({ context, page }) => {
  await loginAs(context, USERS.ana)
  await page.goto('/projects')
  await page.getByRole('button', { name: 'Proiect nou' }).click()
  await page.getByLabel('Numele proiectului').fill('Proiect U1')
  await page.getByRole('button', { name: 'Creeaza proiectul' }).click()
  await expect(page.getByRole('heading', { name: 'Proiect U1' })).toBeVisible()
  await expect(page.getByText('Rolul tau: Manager')).toBeVisible()

  await page.getByLabel('Emailul persoanei').fill('nimeni@test.ro')
  await page.getByRole('button', { name: 'Adauga' }).click()
  await expect(page.getByRole('alert')).toContainText('Persoana trebuie sa se autentifice o data')

  await page.getByLabel('Emailul persoanei').fill(USERS.dan.email)
  await page.getByRole('button', { name: 'Adauga' }).click()
  await expect(page.getByRole('heading', { name: 'Membri (2)' })).toBeVisible()

  await page.getByRole('button', { name: 'Panou nou' }).click()
  await page.getByLabel('Numele panoului').fill('Dezvoltare')
  await page.getByRole('button', { name: 'Creeaza panoul' }).click()
  await expect(page.getByRole('link', { name: 'Dezvoltare' })).toBeVisible()

  // Acelasi nume a doua oara: motivul apare langa formular
  await page.getByRole('button', { name: 'Panou nou' }).click()
  await page.getByLabel('Numele panoului').fill('Dezvoltare')
  await page.getByRole('button', { name: 'Creeaza panoul' }).click()
  await expect(page.getByRole('alert')).toContainText('Exista deja un panou cu acest nume')

  await page.getByRole('link', { name: 'Dezvoltare' }).click()
  await expect(page).toHaveURL(/\/projects\/\d+\/boards\/\d+$/)
})

test('un MEMBER vede proiectul, dar nu si butoanele de manager', async ({ browser }) => {
  const anaContext = await browser.newContext()
  const danContext = await browser.newContext()
  await loginAs(anaContext, USERS.ana)
  await loginAs(danContext, USERS.dan)
  const project = await callApi(anaContext, 'post', '/projects/create', { name: 'Proiect comun' })
  await callApi(anaContext, 'post', `/projects/${project.id}/boards/create`, { name: 'Panou' })
  const page = await danContext.newPage()

  // Inainte sa fie adaugat, proiectul nu exista pentru Dan
  await page.goto(`/projects/${project.id}`)
  await expect(page.getByRole('alert')).toContainText('Proiectul nu exista!')

  await callApi(anaContext, 'post', `/projects/${project.id}/members/add`, { email: USERS.dan.email })
  await page.goto('/projects')
  await page.locator(`a[href="/projects/${project.id}"]`).click()
  await expect(page.getByRole('heading', { name: 'Proiect comun' })).toBeVisible()
  await expect(page.getByText('Rolul tau: Membru')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Panou' })).toBeVisible()
  // Singurul buton ramas pe pagina este deconectarea
  await expect(page.getByRole('button')).toHaveText(['Deconectare'])
  await expect(page.getByRole('combobox')).toHaveCount(0)

  await anaContext.close()
  await danContext.close()
})

test('ultimul manager nu poate parasi proiectul', async ({ context, page }) => {
  await loginAs(context, USERS.ana)
  const project = await callApi(context, 'post', '/projects/create', { name: 'Proiect singur' })
  await page.goto(`/projects/${project.id}`)
  await page.getByRole('button', { name: 'Scoate' }).click()
  await page.getByRole('button', { name: 'Parasesc proiectul' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('cel putin un manager')
})
