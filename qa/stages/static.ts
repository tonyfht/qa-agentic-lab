import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { AGENTS, checkAgentDefinitions, checkAgentFlow, checkAgentPresentations, readAgentActions } from '../agents/registry'
import { lintFeatures } from '../checks/gherkin'
import { findBrokenLinks, markdownFiles, mermaidBlocks } from '../checks/markdown'
import { lintAllSpecs, openspecValidate } from '../checks/specs'
import { loadPlans } from '../../plans/model'
import { checkQuarantine, QUARANTINE_FILE } from '../quarantine'
import { loadRequirementCatalog } from '../results/requirements'
import { validateMermaid } from '../checks/mermaid'
import { scanSecrets } from '../checks/secrets'
import type { TestResult } from '../results/schema'
import { runCommand, tail } from '../lib/exec'
import { fromVitestJson } from '../lib/vitest-results'
import type { StageContext, StageDefinition } from './types'

export interface CheckOutcome {
  status: TestResult['status']
  message?: string
}

export interface StaticCheck {
  id: string
  title: string
  requirements: string[]
  run: (ctx: StageContext) => Promise<CheckOutcome>
}

const commandCheck =
  (command: string) =>
  async (ctx: StageContext): Promise<CheckOutcome> => {
    const { code, output } = await runCommand(command, { cwd: ctx.root })
    return code === 0 ? { status: 'passed' } : { status: 'failed', message: tail(output) }
  }

export const staticChecks: StaticCheck[] = [
  { id: 'lint', title: 'Lint (ESLint)', requirements: ['QA-008'], run: commandCheck('npx eslint .') },
  { id: 'types', title: 'Comprobación de tipos (tsc)', requirements: ['QA-008'], run: commandCheck('npx tsc --noEmit') },
  {
    id: 'eol',
    title: 'Saltos de línea normalizados (LF en el repositorio)',
    requirements: ['QA-025'],
    async run(ctx) {
      const { output } = await runCommand('git ls-files --eol', { cwd: ctx.root, quiet: true })
      const crlf = output.split(/\r?\n/).filter((l) => l.startsWith('i/crlf'))
      return crlf.length === 0
        ? { status: 'passed' }
        : { status: 'failed', message: `Ficheros con CRLF en el índice:\n${crlf.join('\n')}` }
    },
  },
  {
    id: 'links',
    title: 'Enlaces internos de la documentación',
    requirements: ['QA-031'],
    async run(ctx) {
      const broken = findBrokenLinks(ctx.root, markdownFiles(ctx.root))
      return broken.length === 0
        ? { status: 'passed' }
        : { status: 'failed', message: broken.map((b) => `${b.file}: ${b.target} (${b.reason})`).join('\n') }
    },
  },
  {
    id: 'mermaid',
    title: 'Sintaxis de los diagramas Mermaid',
    requirements: ['QA-032'],
    async run(ctx) {
      const errors = await validateMermaid(mermaidBlocks(ctx.root, markdownFiles(ctx.root)))
      return errors.length === 0
        ? { status: 'passed' }
        : {
            status: 'failed',
            message: errors.map((e) => `${e.block.file}, diagrama ${e.block.index}: ${e.message.split('\n')[0]}`).join('\n'),
          }
    },
  },
  {
    id: 'specs',
    title: 'Calidad de las especificaciones',
    requirements: ['QA-009'],
    async run(ctx) {
      const errors = [...lintAllSpecs(ctx.root), ...(await openspecValidate(ctx.root))]
      return errors.length === 0 ? { status: 'passed' } : { status: 'failed', message: errors.join('\n') }
    },
  },
  {
    id: 'gherkin',
    title: 'Etiquetado de los escenarios Gherkin',
    requirements: ['QA-009', 'QA-042', 'QA-043'],
    async run(ctx) {
      const known = new Set(loadRequirementCatalog(ctx.root).map((r) => r.id))
      const errors = lintFeatures(ctx.root, known)
      return errors.length === 0 ? { status: 'passed' } : { status: 'failed', message: errors.join('\n') }
    },
  },
  {
    id: 'agents',
    title: 'Definición y registro de los agentes de QA',
    requirements: ['QA-040', 'QA-045', 'QA-056', 'QA-057'],
    async run(ctx) {
      const readme = readFileSync(path.join(ctx.root, 'README.md'), 'utf8')
      const errors = [
        ...checkAgentDefinitions(ctx.root),
        ...checkAgentFlow(ctx.root, AGENTS),
        ...checkAgentPresentations(readme),
        ...readAgentActions(ctx.root).errors,
      ]
      return errors.length === 0 ? { status: 'passed' } : { status: 'failed', message: errors.join('\n') }
    },
  },
  {
    id: 'test-plans',
    title: 'Planes de prueba: plantilla, gobierno y cobertura',
    requirements: ['QA-058', 'QA-059', 'QA-060', 'QA-064'],
    async run(ctx) {
      const { errors } = loadPlans(ctx.root)
      return errors.length === 0 ? { status: 'passed' } : { status: 'failed', message: errors.join('\n') }
    },
  },
  {
    id: 'quarantine',
    title: 'Cuarentena vigente y con motivo',
    requirements: ['QA-028'],
    async run(ctx) {
      const file = path.join(ctx.root, QUARANTINE_FILE)
      if (!existsSync(file)) return { status: 'passed' }
      const errors = checkQuarantine(JSON.parse(readFileSync(file, 'utf8')), new Date().toISOString().slice(0, 10))
      return errors.length === 0 ? { status: 'passed' } : { status: 'failed', message: errors.join('\n') }
    },
  },
  {
    id: 'secrets',
    title: 'Búsqueda de secretos (Gitleaks)',
    requirements: ['QA-023'],
    run: (ctx) => scanSecrets(ctx.root),
  },
]

/** Static analysis: each check is recorded as a test traced to its requirement; unit tests are added one by one. */
export const staticStage: StageDefinition = {
  id: 'static',
  name: 'Análisis estático',
  blocking: true,
  dependsOn: [],
  async run(ctx) {
    const tests: TestResult[] = []
    for (const check of staticChecks) {
      ctx.log(`  · ${check.title}`)
      const started = Date.now()
      const outcome = await check.run(ctx)
      tests.push({
        id: `static-${check.id}`,
        title: check.title,
        file: '',
        stage: 'static',
        status: outcome.status,
        durationMs: Date.now() - started,
        retries: 0,
        requirements: check.requirements,
        tags: ['@static'],
        ...(outcome.message ? { message: outcome.message } : {}),
      })
    }

    ctx.log('  · Pruebas unitarias (Vitest)')
    const vitestJson = path.join(ctx.runDir, 'vitest.json')
    const { code, output } = await runCommand(
      `npx vitest run --reporter=default --reporter=json --outputFile.json="${vitestJson}"`,
      { cwd: ctx.root },
    )
    if (existsSync(vitestJson)) {
      tests.push(...fromVitestJson(JSON.parse(readFileSync(vitestJson, 'utf8')), ctx.root, 'static'))
    } else if (code !== 0) {
      return { status: 'failed', reason: `Vitest no generó resultados:\n${tail(output)}`, tests }
    }

    const failed = tests.filter((t) => t.status === 'failed')
    return failed.length === 0
      ? { status: 'passed', tests }
      : { status: 'failed', reason: `Fallan: ${failed.map((t) => t.title).join(', ')}`, tests }
  },
}
