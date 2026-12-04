import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { AGENTS } from '../qa/agents/registry'
import { loadRequirementCatalog } from '../qa/results/requirements'
import type { Requirement } from '../qa/results/schema'

export const PLANS_DIR = 'test-plans'

/** The five test typologies (QA-058), in the order a team adopts them. */
export const TYPOLOGIES = [
  { id: 'humo', prefix: 'HUM', name: 'Humo', purpose: 'Lo crítico funciona tras un despliegue', runBy: 'QA, tras cada despliegue' },
  { id: 'regresion', prefix: 'REG', name: 'Regresión', purpose: 'Nada de lo que funcionaba se ha roto', runBy: 'QA, antes de cada versión' },
  { id: 'e2e', prefix: 'E2E', name: 'E2E', purpose: 'Procesos de negocio completos, de punta a punta', runBy: 'QA' },
  { id: 'uat', prefix: 'UAT', name: 'Aceptación', purpose: 'Hace lo que el negocio necesita', runBy: 'Usuarios de negocio' },
  { id: 'exploratoria', prefix: 'EXP', name: 'Exploratorias', purpose: 'Encontrar lo que nadie ha pensado', runBy: 'QA con experiencia' },
] as const
export type TypologyId = (typeof TYPOLOGIES)[number]['id']

export const STATES = ['generado', 'revisado', 'aprobado'] as const
export type CaseState = (typeof STATES)[number]
export const PRIORITIES = ['P1', 'P2', 'P3'] as const

/** Functional capabilities of the store: what can be discovered by browsing (QA-064). */
export const DISCOVERABLE_CAPABILITIES = ['storefront', 'catalog', 'cart', 'promotions', 'checkout', 'orders', 'account']

export interface Step {
  paso: string
  esperado: string
}

export interface DataTable {
  cabecera: string[]
  filas: string[][]
}

export interface PlanCase {
  file: string
  id: string
  titulo: string
  tipologia: TypologyId
  prioridad: string
  modulo: string
  pantalla: string
  riesgo: string
  tecnica: string
  rol?: string
  estado: CaseState
  revisado_por?: string
  fecha_revision?: string
  aprobado_por?: string
  fecha_aprobacion?: string
  precondiciones: string[]
  datos: string[]
  /** Test data given as a table (decision tables, boundary values), shown as a table in the manager. */
  datosTabla?: DataTable
  /** Lines of list sections the manager would not show (QA-059: everything written is shown). */
  sinMostrar: string[]
  pasos: Step[]
  criterios: string[]
  mision?: string
  duracion?: string
  ideas: string[]
}

export interface Screen {
  id: string
  nombre: string
  ruta: string
  modulo?: string
  descripcion?: string
  elementos?: string[]
  reglas?: string[]
  captura?: string
}

export interface AppMap {
  aplicacion: string
  url: string
  roles: { id: string; nombre: string; descripcion?: string }[]
  pantallas: Screen[]
  flujos: { id: string; nombre: string; pantallas: string[] }[]
}

export interface CoverageMapping {
  preparadoPor: string
  fecha: string
  revisadoPor?: string
  alcance?: string[]
  casos: Record<string, string[]>
  noDescubiertos: Record<string, string>
}

const REQUIRED_KEYS = ['id', 'titulo', 'tipologia', 'prioridad', 'modulo', 'pantalla', 'riesgo', 'tecnica', 'estado'] as const

/** Splits a Markdown table row on unescaped pipes. */
function cells(row: string): string[] {
  const inner = row.trim().replace(/^\|/, '').replace(/\|$/, '')
  return inner.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'))
}

const isListItem = (l: string) => /^\s*[-*]\s+/.test(l)
const isTableRow = (l: string) => l.trim().startsWith('|')
const isSeparatorRow = (c: string[]) => c.every((x) => /^:?-+:?$/.test(x))

function listItems(body: string): string[] {
  return body
    .split(/\r?\n/)
    .filter(isListItem)
    .map((l) => l.replace(/^\s*[-*]\s+/, '').trim())
}

/** The Markdown table of a section, if any: header row and body rows (separator row dropped). */
function tableOf(body: string): DataTable | undefined {
  const rows = body.split(/\r?\n/).filter(isTableRow).map(cells).filter((c) => !isSeparatorRow(c))
  return rows.length > 1 ? { cabecera: rows[0], filas: rows.slice(1) } : undefined
}

/** Lines of a section that the manager would not show: neither list items nor (where allowed) table rows. */
function unshownLines(body: string | undefined, allowTable: boolean): string[] {
  return (body ?? '')
    .split(/\r?\n/)
    .filter((l) => l.trim() && !isListItem(l) && !(allowTable && isTableRow(l)))
}

/** Reads one case file: a `key: value` header between `---` and `##` sections (test-plans/README.md). */
export function parseCase(markdown: string, file: string): PlanCase {
  const front = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(markdown)
  const header: Record<string, string> = {}
  for (const line of (front?.[1] ?? '').split(/\r?\n/)) {
    const m = /^([a-z_]+):\s*(.*)$/.exec(line.trim())
    if (m) header[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
  }
  const body = front ? markdown.slice(front[0].length) : markdown
  const sections: Record<string, string> = {}
  for (const part of body.split(/^## /m).slice(1)) {
    const [title, ...rest] = part.split(/\r?\n/)
    sections[title.trim().toLowerCase()] = rest.join('\n').trim()
  }
  const pasos = (sections['pasos'] ?? '')
    .split(/\r?\n/)
    .filter(isTableRow)
    .map(cells)
    .filter((c) => !isSeparatorRow(c) && !/^#$/.test(c[0]))
    .map((c) => ({ paso: c[1] ?? '', esperado: c[2] ?? '' }))
  const sinMostrar = [
    ...unshownLines(sections['precondiciones'], false).map((l) => `Precondiciones: ${l.trim()}`),
    ...unshownLines(sections['datos de prueba'], true).map((l) => `Datos de prueba: ${l.trim()}`),
    ...unshownLines(sections['criterios de aceptación'], false).map((l) => `Criterios de aceptación: ${l.trim()}`),
    ...unshownLines(sections['ideas'], false).map((l) => `Ideas: ${l.trim()}`),
  ]
  const text = (s?: string) => s?.replace(/\s+/g, ' ').trim() || undefined
  return {
    file,
    ...(header as unknown as Pick<PlanCase, (typeof REQUIRED_KEYS)[number]>),
    rol: header.rol || undefined,
    revisado_por: header.revisado_por || undefined,
    fecha_revision: header.fecha_revision || undefined,
    aprobado_por: header.aprobado_por || undefined,
    fecha_aprobacion: header.fecha_aprobacion || undefined,
    precondiciones: listItems(sections['precondiciones'] ?? ''),
    datos: listItems(sections['datos de prueba'] ?? ''),
    datosTabla: tableOf(sections['datos de prueba'] ?? ''),
    sinMostrar,
    pasos,
    criterios: listItems(sections['criterios de aceptación'] ?? ''),
    mision: text(sections['misión']),
    duracion: text(sections['duración']),
    ideas: listItems(sections['ideas'] ?? ''),
  }
}

const AGENT_SIGNATURES = AGENTS.flatMap((a) => [a.id, a.name.toLowerCase()])

/** True when a signature belongs to an agent rather than a person (QA-060). */
export function isAgentSignature(who: string): boolean {
  const w = who.toLowerCase()
  return AGENT_SIGNATURES.some((s) => w.includes(s)) || /\b(claude|agente|ia|bot)\b/.test(w)
}

/** QA-060: generated → reviewed → approved, signed and dated by people. */
export function checkGovernance(c: Pick<PlanCase, 'id' | 'estado' | 'revisado_por' | 'fecha_revision' | 'aprobado_por' | 'fecha_aprobacion'>): string[] {
  const errors: string[] = []
  const date = /^\d{4}-\d{2}-\d{2}$/
  if (c.estado === 'revisado' || c.estado === 'aprobado') {
    if (!c.revisado_por) errors.push(`${c.id}: estado ${c.estado} sin revisado_por`)
    if (!c.fecha_revision || !date.test(c.fecha_revision)) errors.push(`${c.id}: estado ${c.estado} sin fecha_revision válida`)
  }
  if (c.estado === 'aprobado') {
    if (!c.aprobado_por) errors.push(`${c.id}: estado aprobado sin aprobado_por`)
    if (!c.fecha_aprobacion || !date.test(c.fecha_aprobacion)) errors.push(`${c.id}: estado aprobado sin fecha_aprobacion válida`)
  }
  for (const [field, who] of [['revisado_por', c.revisado_por], ['aprobado_por', c.aprobado_por]] as const) {
    if (who && isAgentSignature(who)) errors.push(`${c.id}: ${field} es un agente («${who}»): un agente no revisa ni aprueba`)
  }
  return errors
}

/** QA-059: the template of test-plans/README.md, plus unique IDs and screens that exist in the map. */
export function checkCase(c: PlanCase, folder: string, screens: Set<string>): string[] {
  const errors: string[] = []
  const where = c.file
  for (const key of REQUIRED_KEYS) if (!c[key]) errors.push(`${where}: falta «${key}» en la cabecera`)
  const typology = TYPOLOGIES.find((t) => t.id === c.tipologia)
  if (!typology) errors.push(`${where}: tipología desconocida «${c.tipologia}»`)
  else {
    if (c.tipologia !== folder) errors.push(`${where}: la tipología ${c.tipologia} no coincide con su carpeta ${folder}`)
    if (c.id && !new RegExp(`^${typology.prefix}-\\d{3}$`).test(c.id)) errors.push(`${where}: el ID ${c.id} no sigue ${typology.prefix}-NNN`)
  }
  if (c.id && path.basename(c.file, '.md') !== c.id) errors.push(`${where}: el ID ${c.id} no coincide con el nombre del fichero`)
  if (c.prioridad && !PRIORITIES.includes(c.prioridad as (typeof PRIORITIES)[number])) errors.push(`${where}: prioridad desconocida «${c.prioridad}»`)
  if (c.estado && !STATES.includes(c.estado)) errors.push(`${where}: estado desconocido «${c.estado}»`)
  if (c.pantalla && !screens.has(c.pantalla)) errors.push(`${where}: la pantalla «${c.pantalla}» no está en el mapa`)
  if (c.precondiciones.length === 0) errors.push(`${where}: sin precondiciones`)
  for (const line of c.sinMostrar ?? []) errors.push(`${where}: el gestor no mostraría «${line}» (usa una lista o, en datos, una tabla)`)
  if (c.tipologia === 'exploratoria') {
    if (!c.mision) errors.push(`${where}: exploratoria sin misión`)
    if (!c.duracion) errors.push(`${where}: exploratoria sin duración`)
    if (c.ideas.length === 0) errors.push(`${where}: exploratoria sin ideas`)
  } else {
    if (c.pasos.length === 0) errors.push(`${where}: sin pasos`)
    c.pasos.forEach((s, i) => {
      if (!s.paso) errors.push(`${where}: el paso ${i + 1} está vacío`)
      if (!s.esperado) errors.push(`${where}: el paso ${i + 1} no tiene resultado esperado`)
    })
  }
  if (c.tipologia === 'uat') {
    if (!c.rol) errors.push(`${where}: aceptación sin rol`)
    if (c.criterios.length === 0) errors.push(`${where}: aceptación sin criterios de aceptación`)
  }
  return [...errors, ...checkGovernance(c)]
}

export interface CoverageResult {
  scope: string[]
  total: number
  discovered: { id: string; title: string; capability: string; cases: string[] }[]
  missed: { id: string; title: string; capability: string; reason: string }[]
  errors: string[]
}

/** QA-064: which specified requirements the black-box cases cover, deterministic from the human mapping. */
export function planCoverage(catalog: Requirement[], mapping: CoverageMapping, caseIds: Set<string>): CoverageResult {
  const scope = mapping.alcance ?? DISCOVERABLE_CAPABILITIES
  const byId = new Map(catalog.map((r) => [r.id, r]))
  const errors: string[] = []
  const casesByReq = new Map<string, string[]>()
  for (const [caseId, reqs] of Object.entries(mapping.casos)) {
    if (!caseIds.has(caseId)) errors.push(`cobertura.json: el caso ${caseId} no existe`)
    for (const req of reqs) {
      if (!byId.has(req)) errors.push(`cobertura.json: el requisito ${req} (caso ${caseId}) no existe`)
      casesByReq.set(req, [...(casesByReq.get(req) ?? []), caseId])
    }
  }
  for (const req of Object.keys(mapping.noDescubiertos)) {
    if (!byId.has(req)) errors.push(`cobertura.json: el requisito ${req} (no descubierto) no existe`)
    if (casesByReq.has(req)) errors.push(`cobertura.json: ${req} figura como descubierto y como no descubierto`)
  }
  const inScope = catalog.filter((r) => scope.includes(r.capability))
  const discovered: CoverageResult['discovered'] = []
  const missed: CoverageResult['missed'] = []
  for (const r of inScope) {
    const cases = casesByReq.get(r.id)
    if (cases) discovered.push({ id: r.id, title: r.title, capability: r.capability, cases: cases.sort() })
    else if (mapping.noDescubiertos[r.id]) missed.push({ id: r.id, title: r.title, capability: r.capability, reason: mapping.noDescubiertos[r.id] })
    else errors.push(`cobertura.json: ${r.id} no figura como descubierto ni tiene motivo de no descubierto`)
  }
  return { scope, total: inScope.length, discovered, missed, errors }
}

export interface Exploration {
  inicio: string
  fin: string
  minutos: number
  minutosExploracion?: number
  herramienta: string
  pantallas: number
  casos: Record<string, number>
}

export interface PlansData {
  map: AppMap
  strategy: string
  exploration: Exploration
  cases: PlanCase[]
  mapping?: CoverageMapping
  coverage?: CoverageResult
}

function readJson<T>(file: string, errors: string[], label: string): T | undefined {
  if (!existsSync(file)) {
    errors.push(`${label}: no existe`)
    return undefined
  }
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T
  } catch {
    errors.push(`${label}: no es JSON válido`)
    return undefined
  }
}

const STRATEGY_SECTIONS = ['Alcance', 'Riesgos', 'Tipolog', 'Criterios de entrada', 'Criterios de salida', 'Entornos', 'Roles', 'no he podido deducir']

/** Reads and validates the whole test-plans folder (QA-058, QA-059, QA-060, QA-064). */
export function loadPlans(root: string, catalog: Requirement[] = loadRequirementCatalog(root)): { data?: PlansData; errors: string[] } {
  const dir = path.join(root, PLANS_DIR)
  const errors: string[] = []
  const map = readJson<AppMap>(path.join(dir, 'mapa.json'), errors, `${PLANS_DIR}/mapa.json`)
  const exploration = readJson<Exploration>(path.join(dir, 'exploracion.json'), errors, `${PLANS_DIR}/exploracion.json`)
  const strategyFile = path.join(dir, 'estrategia.md')
  const strategy = existsSync(strategyFile) ? readFileSync(strategyFile, 'utf8') : ''
  if (!strategy) errors.push(`${PLANS_DIR}/estrategia.md: no existe`)
  for (const s of STRATEGY_SECTIONS) {
    if (strategy && !new RegExp(`^##+ .*${s}`, 'mi').test(strategy)) errors.push(`${PLANS_DIR}/estrategia.md: falta la sección «${s}»`)
  }
  if (!map || !exploration) return { errors }
  for (const key of ['roles', 'pantallas', 'flujos'] as const) if (!Array.isArray(map[key]) || map[key].length === 0) errors.push(`${PLANS_DIR}/mapa.json: sin ${key}`)
  for (const s of map.pantallas ?? []) {
    if (s.captura && !existsSync(path.join(dir, s.captura))) errors.push(`${PLANS_DIR}/mapa.json: la captura ${s.captura} no existe`)
  }

  const screens = new Set((map.pantallas ?? []).map((s) => s.id))
  const cases: PlanCase[] = []
  const casesDir = path.join(dir, 'casos')
  for (const t of TYPOLOGIES) {
    const folder = path.join(casesDir, t.id)
    const files = existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith('.md')).sort() : []
    if (files.length === 0) errors.push(`${PLANS_DIR}/casos/${t.id}: no hay casos`)
    for (const f of files) {
      const rel = `${PLANS_DIR}/casos/${t.id}/${f}`
      const c = parseCase(readFileSync(path.join(folder, f), 'utf8'), rel)
      errors.push(...checkCase(c, t.id, screens))
      cases.push(c)
    }
  }
  const seen = new Set<string>()
  for (const c of cases) {
    if (seen.has(c.id)) errors.push(`${c.file}: ID repetido ${c.id}`)
    seen.add(c.id)
  }

  const mappingFile = path.join(dir, 'cobertura.json')
  let mapping: CoverageMapping | undefined
  let coverage: CoverageResult | undefined
  if (existsSync(mappingFile)) {
    mapping = readJson<CoverageMapping>(mappingFile, errors, `${PLANS_DIR}/cobertura.json`)
    if (mapping) {
      // Whoever measured the Strategist cannot be the Strategist itself; a person's review is shown when present.
      if (!mapping.preparadoPor || /estratega/i.test(mapping.preparadoPor)) errors.push(`${PLANS_DIR}/cobertura.json: la correspondencia no la puede preparar el Estratega`)
      coverage = planCoverage(catalog, mapping, seen)
      errors.push(...coverage.errors)
    }
  }
  return { data: { map, strategy, exploration, cases, mapping, coverage }, errors }
}
