import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect } from '@playwright/test'
import { buildPlansSite } from '../../plans/build'
import { loadPlans, TYPOLOGIES } from '../../plans/model'
import { Given, Then, When } from './fixtures'

const root = process.cwd()
let index: string | undefined

Given('el gestor de planes generado desde test-plans', async () => {
  index = buildPlansSite(root, mkdtempSync(path.join(os.tmpdir(), 'qal-plans-')))
})

When('abro el gestor de planes', async ({ page, world }) => {
  page.on('request', (req) => world.requests.push(req.url()))
  await page.goto(pathToFileURL(index!).href)
  await expect(page.getByRole('heading', { name: 'De no tener nada a un plan de pruebas' })).toBeVisible()
})

When('abro la sección {string} del gestor', async ({ page }, section: string) => {
  await page.goto(pathToFileURL(index!).href)
  await page.getByRole('navigation', { name: 'Secciones del gestor' }).getByRole('link', { name: section }).click()
})

When('elijo la tipología {string}', async ({ page }, name: string) => {
  await page.getByRole('link', { name: 'Planes y casos' }).click()
  await page.getByRole('group', { name: 'Filtrar por tipología' }).getByRole('button', { name, exact: true }).click()
})

Then('solo veo casos de humo, tantos como ficheros hay en {string}', async ({ page }, folder: string) => {
  const files = readdirSync(path.join(root, 'test-plans', 'casos', folder)).filter((f) => f.endsWith('.md'))
  const rows = page.getByTestId('case-list').getByRole('button')
  await expect(rows).toHaveCount(files.length)
  await expect(page.getByTestId('case-count')).toHaveText(`${files.length} caso(s) de Humo`)
  for (const id of await rows.locator('.id').allTextContents()) expect(id).toMatch(/^HUM-\d{3}$/)
})

When('abro el primer caso de la lista', async ({ page }) => {
  await page.getByTestId('case-list').getByRole('button').first().click()
})

Then('el caso muestra precondiciones, técnica, pantalla de origen y cada paso con su resultado esperado', async ({ page }) => {
  const detail = page.getByTestId('case-detail')
  const id = (await page.getByTestId('case-list').getByRole('button').first().locator('.id').textContent())!
  const c = loadPlans(root).data!.cases.find((x) => x.id === id)!
  await expect(detail.getByRole('heading', { name: new RegExp(id) })).toBeVisible()
  await expect(detail.getByRole('heading', { name: 'Precondiciones' })).toBeVisible()
  await expect(detail.getByText(c.tecnica, { exact: true })).toBeVisible()
  await expect(detail.getByText('Descubierto en')).toBeVisible()
  const rows = detail.locator('table.steps tbody tr')
  await expect(rows).toHaveCount(c.pasos.length)
  await expect(rows.first().locator('td').nth(2)).toHaveText(c.pasos[0].esperado)
})

When('abro el caso {string}', async ({ page }, id: string) => {
  await page.getByTestId('case-list').getByRole('button', { name: new RegExp(`^${id}`) }).click()
})

Then('el caso muestra su tabla de datos de prueba con todas sus filas', async ({ page }) => {
  const detail = page.getByTestId('case-detail')
  const id = (await detail.getByRole('heading', { level: 2 }).textContent())!.split(' ')[0]
  const table = loadPlans(root).data!.cases.find((x) => x.id === id)!.datosTabla!
  const shown = detail.getByTestId('case-data-table')
  await expect(shown.locator('thead th')).toHaveText(table.cabecera)
  await expect(shown.locator('tbody tr')).toHaveCount(table.filas.length)
  await expect(shown.locator('tbody tr').first().locator('td')).toHaveText(table.filas[0])
})

When('recorro todas sus secciones', async ({ page }) => {
  for (const name of ['Estrategia', 'Mapa de la aplicación', 'Planes y casos', 'Ciclos de ejecución', 'Cobertura', 'Resumen']) {
    await page.getByRole('navigation', { name: 'Secciones del gestor' }).getByRole('link', { name }).click()
    await expect(page.locator('.view:not([hidden]) h1')).toBeVisible()
  }
  // Lazy screenshots of the map load only when scrolled into view.
  await page.getByRole('link', { name: 'Mapa de la aplicación' }).click()
  await page.mouse.wheel(0, 20000)
})

Then('el gestor no ha hecho peticiones fuera del propio fichero', async ({ world }) => {
  expect(world.requests.length).toBeGreaterThan(0)
  expect(world.requests.filter((url) => !url.startsWith('file:') && !url.startsWith('blob:'))).toEqual([])
})

Then('el informe enlaza a {string}', async ({ page }, name: string) => {
  // QA-068: the manager is an area of the portal, in the shared bar, opened in the same tab.
  const link = page.getByRole('navigation', { name: 'Áreas del portal' }).getByRole('link', { name, exact: true })
  await expect(link).toHaveAttribute('href', 'planes/index.html')
  await link.click()
  await expect(page.getByRole('heading', { name: 'De no tener nada a un plan de pruebas' })).toBeVisible()
})

When('creo el ciclo {string} del plan {string}', async ({ page }, name: string, plan: string) => {
  await page.getByRole('link', { name: 'Ciclos de ejecución' }).click()
  await page.getByLabel('Nombre del ciclo').fill(name)
  await page.getByRole('combobox', { name: /^Plan/ }).selectOption(TYPOLOGIES.find((t) => t.name === plan)!.id)
  await page.getByRole('button', { name: 'Crear ciclo' }).click()
  await expect(page.getByRole('region', { name: `Ciclo ${name}` })).toBeVisible()
})

const runRow = (page: import('@playwright/test').Page, n: number) => page.getByTestId('cycles').locator('.run-row').nth(n)

When('marco el primer caso como {string}', async ({ page }, result: string) => {
  await runRow(page, 0).getByRole('button', { name: result }).click()
})

When('marco el segundo caso como {string} con el comentario {string}', async ({ page }, result: string, comment: string) => {
  await runRow(page, 1).getByRole('button', { name: result }).click()
  await runRow(page, 1).getByRole('textbox').fill(comment)
  await runRow(page, 1).getByRole('textbox').blur()
})

Then('el avance del ciclo dice {string}', async ({ page }, text: string) => {
  await expect(page.getByTestId('cycle-summary').first()).toContainText(text)
})

When('exporto los casos', async ({ page, world }) => {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-cases').click()])
  world.otherPageText = readFileSync((await download.path())!, 'utf8')
})

Then('descargo un CSV con la marca UTF-8 y una fila por paso de humo', async ({ world }) => {
  const text = world.otherPageText!
  expect(text.charCodeAt(0)).toBe(0xfeff)
  const steps = loadPlans(root).data!.cases.filter((c) => c.tipologia === 'humo').reduce((n, c) => n + c.pasos.length, 0)
  expect(text.trim().split('\r\n')).toHaveLength(steps + 1)
  expect(text.split('\r\n')[0]).toBe('﻿ID;Título;Tipología;Prioridad;Módulo;Precondiciones;Paso;Acción;Resultado esperado;Estado')
})

Then('veo cuántos requisitos funcionales descubrió de los especificados', async ({ page }) => {
  const cov = loadPlans(root).data!.coverage!
  await expect(page.getByTestId('coverage')).toContainText(`${cov.discovered.length} de ${cov.total}`)
})

Then('cada requisito no descubierto lleva su motivo', async ({ page }) => {
  const cov = loadPlans(root).data!.coverage!
  const missed = page.getByTestId('missed').locator('.req')
  await expect(missed).toHaveCount(cov.missed.length)
  for (const [i, r] of cov.missed.entries()) await expect(missed.nth(i).locator('.why')).toHaveText(r.reason)
})
