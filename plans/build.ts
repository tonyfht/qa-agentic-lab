import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { markdownToHtml } from './markdown'
import { loadPlans, PLANS_DIR, TYPOLOGIES } from './model'

export const PLANS_PORT = 3430

/** Shared bar of a manager built on its own (`npm run plans`): the other areas link to the published portal. */
const STANDALONE_PORTAL = 'window.QAL_PORTAL = { standalone: true };\n'

/**
 * Builds the test plan manager (QA-061): index.html + data.js + local assets, generated from test-plans/.
 * Like the report, it opens from disk with no network. Throws if the plans do not follow the template.
 * `portal` is the shared bar's data when the manager is built inside the portal (QA-068).
 */
export function buildPlansSite(root: string, outDir: string, portal: string = STANDALONE_PORTAL): string {
  const { data, errors } = loadPlans(root)
  if (!data || errors.length > 0) throw new Error(`Los planes de prueba no cumplen la plantilla:\n${errors.join('\n')}`)

  const assets = path.join(outDir, 'assets')
  mkdirSync(assets, { recursive: true })
  const template = path.join(root, 'plans', 'template')
  cpSync(path.join(template, 'index.html'), path.join(outDir, 'index.html'))
  for (const f of ['plans.css', 'plans.js', 'csv.js']) cpSync(path.join(template, f), path.join(assets, f))
  cpSync(path.join(root, 'docs', 'assets', 'logo.svg'), path.join(assets, 'logo.svg'))
  for (const f of ['portal.js', 'portal.css']) cpSync(path.join(root, 'report', 'template', f), path.join(assets, f))
  writeFileSync(path.join(assets, 'portal-data.js'), portal)
  const captures = path.join(root, PLANS_DIR, 'capturas')
  if (existsSync(captures)) cpSync(captures, path.join(outDir, 'capturas'), { recursive: true })

  // The strategy starts with its own H1, which the page already shows as the section title.
  const strategy = markdownToHtml(data.strategy.replace(/^# .*\r?\n/, ''))
  const screens = new Map(data.map.pantallas.map((s) => [s.id, s]))
  const model = {
    app: data.map.aplicacion,
    url: data.map.url,
    exploration: data.exploration,
    typologies: TYPOLOGIES.map((t) => ({ ...t, count: data.cases.filter((c) => c.tipologia === t.id).length })),
    strategy,
    map: data.map,
    cases: data.cases.map((c) => ({ ...c, pantallaNombre: screens.get(c.pantalla)?.nombre ?? c.pantalla })),
    coverage: data.coverage && {
      ...data.coverage,
      preparadoPor: data.mapping?.preparadoPor,
      revisadoPor: data.mapping?.revisadoPor,
      fecha: data.mapping?.fecha,
    },
  }
  // A script (not JSON fetched at runtime) so file:// works without CORS issues.
  writeFileSync(path.join(outDir, 'data.js'), `window.QAL_PLANS = ${JSON.stringify(model)};\n`)
  return path.join(outDir, 'index.html')
}
