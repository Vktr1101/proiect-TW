import { expect, test } from '@playwright/test'
import { API_URL, USERS } from './config.js'
import { callApi, loginAs } from './helpers.js'

test('pagina de login are butonul Google', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Spațiu colaborativ' })).toBeVisible()
  // Verificam doar adresa: testele nu contacteaza Google
  await expect(page.getByRole('link', { name: 'Continuă cu Google' })).toHaveAttribute('href', `${API_URL}/auth/google`)
})

test('fara login, o pagina protejata trimite la login', async ({ page }) => {
  await page.goto('/projects')
  await expect(page).toHaveURL('/login')
})

test('doua browsere, doua conturi: fiecare isi vede doar datele lui', async ({ browser }) => {
  const anaContext = await browser.newContext()
  const danContext = await browser.newContext()
  await loginAs(anaContext, USERS.ana)
  await loginAs(danContext, USERS.dan)

  const anaPage = await anaContext.newPage()
  const danPage = await danContext.newPage()
  await anaPage.goto('/')
  await danPage.goto('/')
  await expect(anaPage.getByRole('heading', { name: 'Salut, Ana!' })).toBeVisible()
  await expect(danPage.getByRole('heading', { name: 'Salut, Dan!' })).toBeVisible()

  const project = await callApi(anaContext, 'post', '/projects/create', { name: 'Proiectul Anei' })
  const ids = async (context) => (await callApi(context, 'get', '/projects/all')).map(({ id }) => id)
  expect(await ids(anaContext)).toContain(project.id)
  expect(await ids(danContext)).not.toContain(project.id)

  await anaContext.close()
  await danContext.close()
})

test('deconectarea duce la login', async ({ context, page }) => {
  await loginAs(context, USERS.ana)
  await page.goto('/projects')
  await page.getByRole('button', { name: 'Deconectare' }).click()
  await expect(page).toHaveURL('/login')
  await page.goto('/projects')
  await expect(page).toHaveURL('/login')
})
