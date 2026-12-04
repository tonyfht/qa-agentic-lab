import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, type Locator, type Page } from '@playwright/test'
import { buildSite } from '../../report/build'
import { AGENTS } from '../../qa/agents/registry'
import type { RunResult, TestResult } from '../../qa/results/schema'
import { withTriage } from '../../qa/triage/classify'
import { sampleRun } from '../support/sample-runs'
import { Given, Then, When } from './fixtures'

const root = process.cwd()

function runs(count: number): RunResult[] {
  return Array.from({ length: count }, (_, i) =>
    sampleRun({ runId: `run-${i + 1}`, origin: { kind: 'ci', runNumber: i + 1 } }),
  )
}

function failingTest(withDetail: boolean): TestResult {
  return {
    id: 'failing-1',
    title: 'La portada muestra la marca',
    file: 'tests/features/quality/smoke.feature',
    stage: 'e2e',
    status: 'failed',
    durationMs: 900,
    retries: 1,
    requirements: ['QA-001'],
    tags: ['@QA-001', '@e2e'],
    message: 'expect(locator).toHaveText(expected) failed',
    ...(withDetail ? { detail: { kind: 'playwright-report', path: 'playwright-report/index.html#?testId=failing-1' } } : {}),
  }
}

Given('un histórico con {int} ejecución/ejecuciones', async ({ world }, count: number) => {
  const outDir = mkdtempSync(path.join(os.tmpdir(), 'qal-report-'))
  world.reportIndex = buildSite({ root, history: runs(count), outDir })
})

Given(
  /^un histórico cuya última ejecución tiene un test fallido (con|sin) detalle técnico$/,
  async ({ world }, mode: string) => {
    const withDetail = mode === 'con'
    const outDir = mkdtempSync(path.join(os.tmpdir(), 'qal-report-'))
    const runDir = mkdtempSync(path.join(os.tmpdir(), 'qal-run-'))
    if (withDetail) {
      mkdirSync(path.join(runDir, 'playwright-report'))
      writeFileSync(path.join(runDir, 'playwright-report', 'index.html'), '<html><body>detalle</body></html>')
    }
    const last = sampleRun({ runId: 'run-3', status: 'failed', origin: { kind: 'ci', runNumber: 3 }, tests: [failingTest(withDetail)] })
    world.reportIndex = buildSite({ root, history: [...runs(2), last], outDir, runDir })
  },
)

When('abro el informe', async ({ page, world }) => {
  page.on('request', (req) => world.requests.push(req.url()))
  await page.goto(pathToFileURL(world.reportIndex!).href)
  await expect(page.getByRole('heading', { name: '¿Podemos salir?' })).toBeVisible()
})

/**
 * QA-069: the report is organised in tabs. Before checking something, open the tab that contains it, as a person
 * would. Navigation only: every assertion stays the same.
 */
async function reveal(page: Page, target: Locator): Promise<Locator> {
  const panel = await target.first().evaluate((el) => el.closest('[role="tabpanel"]')?.id ?? null)
  if (panel) await page.locator(`[role="tab"][aria-controls="${panel}"]`).click()
  return target
}

Then('veo la pregunta {string}', async ({ page }, question: string) => {
  await expect(await reveal(page, page.getByText(question, { exact: true }))).toBeVisible()
})

Then('cada gráfico tiene su tabla alternativa', async ({ page }) => {
  for (const id of ['chart-trend', 'chart-stages', 'chart-coverage']) {
    const section = await reveal(page, page.getByTestId(id))
    await section.getByText('Ver como tabla').click()
    await expect(section.getByRole('table')).toBeVisible()
  }
})

Then('la tendencia explica que necesita al menos {int} ejecuciones', async ({ page }, min: number) => {
  await expect(await reveal(page, page.getByTestId('trend-empty'))).toContainText(`al menos ${min} ejecuciones`)
})

Then('la página no ha hecho ninguna petición fuera del disco', async ({ world }) => {
  expect(world.requests.length).toBeGreaterThan(0)
  expect(world.requests.filter((url) => !url.startsWith('file:'))).toEqual([])
})

Then('el test fallido muestra el enlace {string}', async ({ page }, text: string) => {
  const link = await reveal(page, page.getByTestId('detail-link'))
  await expect(link).toHaveText(text)
  await link.click()
  await expect(page.getByText('detalle')).toBeVisible()
})

Then('el test fallido indica que no hay detalle técnico', async ({ page }) => {
  await expect(await reveal(page, page.getByTestId('no-detail'))).toHaveText('sin detalle técnico disponible')
  await expect(page.getByTestId('detail-link')).toHaveCount(0)
})

Given('un histórico cuya última ejecución tiene actuaciones de agentes', async ({ world }) => {
  const outDir = mkdtempSync(path.join(os.tmpdir(), 'qal-report-'))
  const action = {
    date: '2026-10-21T10:00:00.000Z',
    change: 'catalog',
    artifacts: ['qa/agents/reviews/catalog.md'],
    executedBy: 'prueba',
  }
  const last = sampleRun({
    runId: 'run-2',
    origin: { kind: 'ci', runNumber: 2 },
    agentActions: [
      { ...action, agent: 'revisor-specs', action: 'revisión de especificación', summary: '6 hallazgos' },
      { ...action, agent: 'disenador', action: 'diseño de casos (pairwise)', summary: '9 filas' },
    ],
  })
  world.reportIndex = buildSite({ root, history: [...runs(1), last], outDir })
})

Then('veo la actuación {string}', async ({ page }, text: string) => {
  await expect(await reveal(page, page.getByTestId('agents').getByText(text))).toBeVisible()
})

Then('la sección de agentes explica que todavía no hay actuaciones', async ({ page }) => {
  await expect(await reveal(page, page.getByTestId('agents-empty'))).toHaveText('Todavía no hay actuaciones de agentes registradas.')
  await expect(page.getByTestId('agents-chart-empty')).toBeVisible()
})

Given('un histórico cuya última ejecución tiene métricas de rendimiento y carga', async ({ world }) => {
  const outDir = mkdtempSync(path.join(os.tmpdir(), 'qal-report-'))
  const page = { performance: 98, accessibility: 100, bestPractices: 96, seo: 100, lcpMs: 450, cls: 0, tbtMs: 0 }
  const last = sampleRun({
    runId: 'run-2',
    origin: { kind: 'ci', runNumber: 2 },
    metrics: {
      lighthouse: [
        { page: '/', ...page },
        { page: '/catalogo', ...page },
      ],
      load: { p95Ms: 120, errorRate: 0, requests: 1800, vus: 20, durationS: 30 },
    },
  })
  world.reportIndex = buildSite({ root, history: [...runs(1), last], outDir })
})

Then('la experiencia muestra un p95 de {string}', async ({ page }, value: string) => {
  await expect(await reveal(page, page.locator('#exp-kpis').getByText(value, { exact: true }))).toBeVisible()
})

Then('la sección de experiencia explica que no hay métricas de rendimiento', async ({ page }) => {
  await expect(await reveal(page, page.getByTestId('experience-empty'))).toContainText('No hay métricas de rendimiento')
})

Given('un histórico cuya última ejecución tiene hallazgos de seguridad', async ({ world }) => {
  const outDir = mkdtempSync(path.join(os.tmpdir(), 'qal-report-'))
  const last = sampleRun({
    runId: 'run-2',
    origin: { kind: 'ci', runNumber: 2 },
    stages: [{ id: 'security', name: 'Seguridad y cumplimiento', blocking: true, status: 'passed', durationMs: 1000 }],
    findings: [
      { source: 'zap', severity: 'medium', title: 'CSP: script-src unsafe-inline [10055]', accepted: 'Next.js emite scripts en línea' },
      { source: 'npm-audit', severity: 'high', title: 'braces vulnerable', scope: 'development' },
    ],
    metrics: { sbom: { format: 'CycloneDX', components: 42, file: 'sbom.cdx.json' } },
  })
  world.reportIndex = buildSite({ root, history: [...runs(1), last], outDir })
})

Then('veo la excepción aceptada {string} con su motivo', async ({ page }, title: string) => {
  const row = await reveal(page, page.getByTestId('security').getByRole('row').filter({ hasText: title }))
  await expect(row).toContainText('Next.js emite scripts en línea')
})

// QA-053: one test needs a retry in two of three runs.
Given('un histórico en el que un test fue inestable en 2 de 3 ejecuciones', async ({ world }) => {
  const outDir = mkdtempSync(path.join(os.tmpdir(), 'qal-report-'))
  const cart = (status: TestResult['status']): TestResult => ({
    id: 'cart-1',
    title: 'Carrito › Se conserva al recargar',
    file: 'tests/features/cart/carrito.feature',
    stage: 'e2e',
    status,
    durationMs: 900,
    retries: status === 'flaky' ? 1 : 0,
    requirements: ['QA-001'],
    tags: ['@QA-001', '@e2e'],
  })
  const history = (['flaky', 'passed', 'flaky'] as const).map((status, i) =>
    sampleRun({ runId: `run-${i + 1}`, origin: { kind: 'ci', runNumber: i + 1 }, tests: [cart(status)] }),
  )
  world.reportIndex = buildSite({ root, history, outDir })
})

Then('el test {string} aparece como inestable {string}', async ({ page }, title: string, times: string) => {
  const row = await reveal(page, page.getByTestId('stability').getByRole('row').filter({ hasText: title }))
  await expect(row).toContainText(times)
})

Then('la sección de estabilidad dice que ningún test ha sido inestable', async ({ page }) => {
  await expect(await reveal(page, page.getByTestId('stability-empty'))).toContainText('Ningún test ha sido inestable en las últimas 2 ejecuciones')
})

// QA-054: a demo run with the `cupon` defect, triaged by the real rules.
Given('una ejecución con el defecto {string} inyectado, un fallo de producto y uno de test', async ({ world }, defect: string) => {
  const outDir = mkdtempSync(path.join(os.tmpdir(), 'qal-report-'))
  const failed = (id: string, title: string, message: string): TestResult => ({
    id,
    title,
    file: 'tests/features/x.feature',
    stage: 'e2e',
    status: 'failed',
    durationMs: 500,
    retries: 1,
    requirements: ['QA-001'],
    tags: ['@QA-001'],
    message,
  })
  const last = sampleRun({
    runId: 'run-2',
    status: 'failed',
    origin: { kind: 'ci', runNumber: 2 },
    injectedDefect: defect,
    tests: withTriage([
      failed('p', 'Cupones › Un cupón válido descuenta', 'expect(received).toBe(expected)\n\nExpected: 200\nReceived: 400'),
      failed('t', 'Filtros › Filtrar por categoría', "Locator: getByTestId('results-total')\nError: element(s) not found"),
    ]),
  })
  world.reportIndex = buildSite({ root, history: [...runs(1), last], outDir })
})

Then('el aviso de demostración nombra el defecto {string}', async ({ page }, defect: string) => {
  await expect(page.getByTestId('demo-banner')).toBeVisible()
  await expect(page.getByTestId('demo-banner')).toContainText(`con el defecto ${defect} inyectado`)
})

Then('el fallo {string} aparece como {string}', async ({ page }, title: string, category: string) => {
  const row = await reveal(page, page.getByTestId('operations').getByRole('row').filter({ hasText: title }))
  await expect(row).toContainText(category)
})

Then('la sección de seguridad explica que no hay resultados', async ({ page }) => {
  await expect(await reveal(page, page.getByTestId('security-empty'))).toContainText('No hay resultados de seguridad')
})

// QA-039: the agents page, opened from the report or directly.
Given('un histórico cuya última ejecución tiene la etapa E2E fallida', async ({ world }) => {
  const outDir = mkdtempSync(path.join(os.tmpdir(), 'qal-report-'))
  const last = sampleRun({
    runId: 'run-2',
    status: 'failed',
    origin: { kind: 'ci', runNumber: 2 },
    stages: [
      { id: 'static', name: 'Análisis estático', blocking: true, status: 'passed', durationMs: 1000 },
      { id: 'e2e', name: 'Smoke y E2E', blocking: true, status: 'failed', durationMs: 1000 },
    ],
  })
  world.reportIndex = buildSite({ root, history: [...runs(1), last], outDir })
})

When('elijo el área {string} en la barra superior', async ({ page, world }, name: string) => {
  await page.getByRole('navigation', { name: 'Áreas del portal' }).getByRole('link', { name, exact: true }).click()
  await page.waitForLoadState()
  world.popup = page
})

When('abro la página de agentes del informe', async ({ page, world }) => {
  await page.goto(pathToFileURL(path.join(path.dirname(world.reportIndex!), 'agentes.html')).href)
  world.popup = page
})

Then('veo la línea del flujo con {int} paradas y {int} agentes', async ({ world }, stops: number, agents: number) => {
  const p = world.popup!
  await expect(p.getByRole('heading', { level: 1, name: 'Agentes de QA en este flujo' })).toBeVisible()
  await expect(p.locator('#flow .stop')).toHaveCount(stops)
  await expect(p.locator('#flow .lane')).toHaveCount(agents)
})

When('elijo al agente {string}', async ({ world }, name: string) => {
  await world.popup!.getByRole('group', { name: 'Elegir un agente' }).getByRole('button', { name }).click()
})

Then('sus paradas resaltadas son {string}', async ({ world }, names: string) => {
  const p = world.popup!
  const mine = await p.locator('#flow .stop.mine .stop-name').allTextContents()
  expect(mine.map((t) => t.replace(/\s*[✔✖○]$/, ''))).toEqual(names.split(', '))
})

Then('las calles de los demás agentes quedan atenuadas', async ({ world }) => {
  const p = world.popup!
  await expect(p.locator('#flow')).toHaveClass(/has-selection/)
  await expect(p.locator('#flow .lane.on')).toHaveCount(1)
  await expect(p.locator('#flow .lane[aria-pressed="false"]')).toHaveCount(AGENTS.length - 1)
})

Then('su ficha dice {string}', async ({ world }, text: string) => {
  await expect(world.popup!.getByTestId('agent-card')).toContainText(text)
})

Then('la parada {string} se muestra como fallida', async ({ world }, name: string) => {
  const stop = world.popup!.locator('#flow .stop').filter({ hasText: name })
  await expect(stop).toHaveClass(/st-failed/)
  await expect(stop).toContainText('✖')
})

Then('la tabla alternativa lista a los {int} agentes', async ({ world }, count: number) => {
  const p = world.popup!
  await p.getByText('Ver como tabla').click()
  await expect(p.getByTestId('flow-table').locator('tbody tr')).toHaveCount(count)
})

// QA-036, QA-037, QA-038: the executive summary at the top and the gaps by capability.
Then('lo primero es la pregunta {string} con la recomendación {string}', async ({ page }, question: string, verdict: string) => {
  const first = page.locator('section').first()
  await expect(first.getByRole('heading', { level: 2 })).toHaveText(question)
  await expect(page.locator('#verdict')).toContainText(verdict)
})

Then('la recomendación es {string}', async ({ page }, verdict: string) => {
  await expect(page.locator('#verdict')).toContainText(verdict)
})

Then('un motivo dice {string}', async ({ page }, text: string) => {
  await expect(page.locator('#verdict-reasons').getByText(text, { exact: true })).toBeVisible()
})

Then('la comparación con la ejecución anterior muestra {string}', async ({ page }, label: string) => {
  await expect(page.locator('#exec-compare').getByRole('row').filter({ hasText: label })).toBeVisible()
})

Then('la sección dice que el Reportero todavía no ha escrito ninguna lectura', async ({ page }) => {
  await expect(page.getByTestId('reporter-none')).toHaveText('El Reportero todavía no ha escrito ninguna lectura.')
})

Then('la tabla de huecos muestra {string} con {int} sin pruebas', async ({ page }, capability: string, untested: number) => {
  await (await reveal(page, page.getByTestId('gaps'))).getByText('Ver como tabla').click()
  const row = page.getByTestId('capability-table').getByRole('row').filter({ hasText: capability })
  await expect(row.getByRole('cell').last()).toHaveText(String(untested))
})

// QAL-013: the portal. Runs with real dates and durations, so indicators and timings can be checked exactly.
const DAY = 86_400_000
function datedRun(n: number, status: RunResult['status'], day: number, seconds: number, extra: Partial<RunResult> = {}): RunResult {
  const start = Date.parse('2026-11-01T10:00:00.000Z') + day * DAY
  return sampleRun({
    runId: `run-${n}`,
    status,
    origin: { kind: 'ci', runNumber: n },
    startedAt: new Date(start).toISOString(),
    finishedAt: new Date(start + seconds * 1000).toISOString(),
    ...extra,
  })
}
function buildWith(world: { reportIndex?: string }, history: RunResult[]) {
  world.reportIndex = buildSite({ root, history, outDir: mkdtempSync(path.join(os.tmpdir(), 'qal-report-')) })
}

Given('un histórico cuya última ejecución en verde fue hace {int} días y las posteriores fallaron', async ({ world }, days: number) => {
  buildWith(world, [datedRun(1, 'passed', 0, 120), datedRun(2, 'failed', days - 1, 120), datedRun(3, 'failed', days, 120)])
})

Given('un histórico con ejecuciones de push y nocturnas', async ({ world }) => {
  const ev = (n: number, event: 'push' | 'nocturna', status: RunResult['status'] = 'passed') =>
    datedRun(n, status, n, 120, { origin: { kind: 'ci', runNumber: n, event } })
  buildWith(world, [datedRun(1, 'passed', 1, 120), ev(2, 'push'), ev(3, 'nocturna'), ev(4, 'push'), ev(5, 'nocturna', 'failed')])
})

Given('un histórico con duraciones de {string} segundos', async ({ world }, list: string) => {
  buildWith(world, list.split(', ').map((s, i) => datedRun(i + 1, 'passed', i, Number(s))))
})

Given('un histórico cuya lectura del Reportero es anterior a la última ejecución', async ({ world }) => {
  const reading = {
    date: '2026-11-02T12:00:00.000Z',
    agent: 'reportero' as const,
    change: 'QAL-009',
    action: 'resumen ejecutivo',
    summary: 'Sí, se puede salir',
    artifacts: [],
    executedBy: 'prueba',
  }
  buildWith(world, [datedRun(1, 'passed', 1, 120), datedRun(2, 'failed', 5, 120, { agentActions: [reading] })])
})

When('abro el informe en la pestaña {string}', async ({ page, world }, tab: string) => {
  await page.goto(`${pathToFileURL(world.reportIndex!).href}#${tab}`)
})

Then('se muestra la pestaña {string} y las demás están ocultas', async ({ page }, name: string) => {
  await expect(page.getByRole('tab', { name, exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tabpanel')).toHaveCount(1)
  await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', await page.getByRole('tab', { name, exact: true }).getAttribute('id') as string)
})

Then('cada pestaña muestra su contenido con su pregunta', async ({ page }) => {
  for (const tab of await page.getByRole('tab').all()) {
    await tab.click()
    const panel = page.getByRole('tabpanel')
    await expect(panel.locator('h2').first()).toBeVisible()
    await expect(panel.locator('.q b').first()).toBeVisible()
  }
})

Then('veo los ocho indicadores principales', async ({ page }) => {
  await expect(page.getByTestId('insights').locator('.tile.ins')).toHaveCount(8)
})

Then('el indicador {string} dice {string}', async ({ page }, label: string, value: string) => {
  const tile = page.getByTestId('insights').locator('.tile.ins').filter({ has: page.getByText(label, { exact: true }) })
  await expect(tile.locator('.value')).toHaveText(value)
})

When('en Ejecuciones elijo el tipo {string}', async ({ page }, type: string) => {
  await page.getByRole('tab', { name: 'Ejecuciones' }).click()
  await page.getByRole('group', { name: 'Filtrar por tipo de ejecución' }).getByRole('button', { name: type }).click()
})

Then('solo veo {int} ejecuciones de tipo {string}', async ({ page }, count: number, event: string) => {
  const rows = page.getByTestId('runs-table').locator('tbody tr')
  await expect(rows).toHaveCount(count)
  for (const row of await rows.all()) await expect(row).toHaveAttribute('data-event', event)
})

When('elijo la ejecución {string}', async ({ page }, label: string) => {
  await page.getByTestId('runs-table').getByRole('button', { name: label, exact: true }).click()
})

Then('su detalle muestra sus etapas y su resultado {string}', async ({ page }, result: string) => {
  const detail = page.getByTestId('run-detail')
  await expect(detail.getByRole('heading')).toContainText(result)
  await expect(detail.locator('.stage').first()).toBeVisible()
})

Then('Tiempos muestra la mediana {string} y el percentil 95 {string}', async ({ page }, p50: string, p95: string) => {
  const tiles = page.locator('#times-kpis .tile')
  await expect(tiles.filter({ hasText: 'Mediana (p50)' }).locator('.value')).toHaveText(p50)
  await expect(tiles.filter({ hasText: 'Percentil 95' }).locator('.value')).toHaveText(p95)
})

Then('la lectura del Reportero dice que se escribió sobre la ejecución {string}', async ({ page }, label: string) => {
  await expect(page.getByTestId('reporter-stale')).toContainText(`sobre la ejecución ${label}, no sobre la actual`)
})

Then('estoy en el área {string} con la barra común', async ({ page }, name: string) => {
  const areas = page.getByRole('navigation', { name: 'Áreas del portal' })
  await expect(areas.getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(areas.getByRole('link')).toHaveCount(3)
})

Then('ninguna de las tres áreas se sale por la derecha a {int} px', async ({ page, world }, width: number) => {
  await page.setViewportSize({ width, height: 800 })
  const dir = path.dirname(world.reportIndex!)
  for (const file of ['index.html', 'planes/index.html', 'agentes.html']) {
    await page.goto(pathToFileURL(path.join(dir, file)).href)
    await expect(page.getByRole('navigation', { name: 'Áreas del portal' })).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, `${file} se sale ${overflow} px por la derecha`).toBeLessThanOrEqual(0)
  }
})
