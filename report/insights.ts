import type { RunEvent, RunResult, TestResult } from '../qa/results/schema'
import { blockingFindings } from '../qa/security/findings'
import { countByStatus, coveredCount, displayTitle, formatDuration, runDurationMs, runLabel, testKind } from './model'

// Indicators of the portal (QAL-013): pure, deterministic functions over the history. The template only draws them.

/** Runs drawn in sparklines and in the "success rate" window. */
export const INSIGHT_WINDOW = 30
const DAY_MS = 86_400_000

export const EVENT_LABEL: Record<RunEvent | 'sin-dato', string> = {
  push: 'push',
  nocturna: 'nocturna',
  manual: 'manual',
  pull_request: 'pull request',
  local: 'local',
  'sin-dato': 'sin dato',
}

export function runEvent(run: RunResult): RunEvent | 'sin-dato' {
  return run.origin.event ?? 'sin-dato'
}

/** Nearest-rank percentile (p in 0..1): always one of the values, never interpolated. Null for an empty list. */
export function quantile(values: number[], p: number): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)]
}

/** Share of runs in green among the last `window`. */
export function successRate(history: RunResult[], window = INSIGHT_WINDOW) {
  const runs = history.slice(-window)
  const green = runs.filter((r) => r.status === 'passed').length
  return { green, total: runs.length, pct: runs.length ? Math.round((green / runs.length) * 100) : 0 }
}

export type Streak =
  | { state: 'green'; runs: number; since: string }
  | { state: 'red'; runs: number; days: number; lastGreen: { label: string; date: string } | null }

/** Current streak: consecutive runs in the same status as the latest one, and days since the last green run. */
export function streak(history: RunResult[]): Streak {
  const last = history[history.length - 1]
  let i = history.length - 1
  while (i > 0 && history[i - 1].status === last.status) i -= 1
  const runs = history.length - i
  if (last.status === 'passed') return { state: 'green', runs, since: history[i].startedAt }
  const green = i > 0 ? history[i - 1] : null
  return {
    state: 'red',
    runs,
    days: green ? Math.floor((Date.parse(last.startedAt) - Date.parse(green.startedAt)) / DAY_MS) : 0,
    lastGreen: green ? { label: runLabel(green), date: green.startedAt } : null,
  }
}

export function durationStats(history: RunResult[]) {
  const durations = history.map(runDurationMs)
  return { runs: history.length, p50Ms: quantile(durations, 0.5) ?? 0, p95Ms: quantile(durations, 0.95) ?? 0 }
}

/** Tests of a run by type (unit, API, E2E...), most numerous first: the test pyramid. */
export function testPyramid(run: RunResult): { kind: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const t of run.tests) counts.set(testKind(t), (counts.get(testKind(t)) ?? 0) + 1)
  return [...counts.entries()].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind))
}

/** Duration of every stage in each of the last runs, for "¿Dónde se va el tiempo?" (QA-072). */
export function stageTimeline(history: RunResult[], window = INSIGHT_WINDOW) {
  const runs = history.slice(-window)
  const stages: { id: string; name: string }[] = []
  for (const r of runs) for (const s of r.stages) if (!stages.some((x) => x.id === s.id)) stages.push({ id: s.id, name: s.name })
  return {
    stages,
    runs: runs.map((r) => ({
      label: runLabel(r),
      totalMs: runDurationMs(r),
      byStage: stages.map((s) => r.stages.find((x) => x.id === s.id)?.durationMs ?? 0),
    })),
  }
}

export function slowestTests(run: RunResult, count = 10) {
  return [...run.tests]
    .sort((a, b) => b.durationMs - a.durationMs)
    .slice(0, count)
    .map((t) => ({ title: displayTitle(t.title), kind: testKind(t), durationMs: t.durationMs }))
}

const failing = (t: TestResult) => t.status === 'failed'

/** One row per run, newest first, for the "Ejecuciones" tab (QA-071). */
export function runsTable(history: RunResult[]) {
  return [...history].reverse().map((r) => {
    const counts = countByStatus(r.tests)
    return {
      runId: r.runId,
      label: runLabel(r),
      startedAt: r.startedAt,
      event: runEvent(r),
      status: r.status,
      passed: counts.passed,
      total: r.tests.length - counts.skipped,
      durationMs: runDurationMs(r),
      sha: r.git.sha.slice(0, 7),
      workflowRunUrl: r.origin.workflowRunUrl ?? null,
      stages: r.stages.map((s) => ({ name: s.name, status: s.status, durationMs: s.durationMs })),
      failedTests: r.tests.filter(failing).slice(0, 10).map((t) => displayTitle(t.title)),
      failedCount: r.tests.filter(failing).length,
    }
  })
}

export interface InsightTile {
  id: string
  label: string
  value: string
  unit: string
  note: string
  /** Whether the latest change is good news; null when there is nothing to compare. */
  good: boolean | null
  /** Needs attention now (shown highlighted). */
  alert: boolean
  /** Last runs, oldest first, for the sparkline. */
  spark: number[]
}

const executed = (r: RunResult) => r.tests.length - countByStatus(r.tests).skipped
const passPct = (r: RunResult) => (executed(r) ? (countByStatus(r.tests).passed / executed(r)) * 100 : 0)
const flakyPct = (r: RunResult) => (executed(r) ? (countByStatus(r.tests).flaky / executed(r)) * 100 : 0)
const lighthouseAvg = (r: RunResult) => {
  const pages = (r.metrics as { lighthouse?: { performance: number }[] }).lighthouse
  return Array.isArray(pages) && pages.length ? Math.round(pages.reduce((s, p) => s + p.performance, 0) / pages.length) : null
}
const oneDecimal = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 })
const compare = (current: number, previous: number | undefined, higherIsBetter: boolean) =>
  previous === undefined || current === previous ? null : current > previous === higherIsBetter

/** The eight headline indicators of the "Resumen" tab (QA-070). */
export function insights(history: RunResult[]): InsightTile[] {
  const run = history[history.length - 1]
  const prev = history.length > 1 ? history[history.length - 2] : undefined
  const window = history.slice(-INSIGHT_WINDOW)
  const rate = successRate(history)
  const prevRate = prev ? successRate(history.slice(0, -1)) : undefined
  const s = streak(history)
  const dur = durationStats(history)
  const blocking = (r: RunResult) => blockingFindings(r.findings).length
  const lh = lighthouseAvg(run)
  const counts = countByStatus(run.tests)

  return [
    {
      id: 'tests',
      label: 'Tests superados',
      value: oneDecimal(passPct(run)),
      unit: '%',
      note: `${counts.passed} de ${executed(run)}`,
      good: prev ? compare(passPct(run), passPct(prev), true) : null,
      alert: counts.failed > 0,
      spark: window.map(passPct),
    },
    {
      id: 'requirements',
      label: 'Requisitos cubiertos',
      value: String(coveredCount(run)),
      unit: `/ ${run.requirements.length}`,
      note: coveredCount(run) === run.requirements.length ? 'todos con pruebas' : `${run.requirements.length - coveredCount(run)} sin pruebas`,
      good: prev ? compare(coveredCount(run), coveredCount(prev), true) : null,
      alert: coveredCount(run) < run.requirements.length,
      spark: window.map(coveredCount),
    },
    {
      id: 'success-rate',
      label: 'Tasa de éxito del pipeline',
      value: String(rate.pct),
      unit: '%',
      note: `${rate.green} de ${rate.total} ejecuciones en verde`,
      good: prevRate ? compare(rate.pct, prevRate.pct, true) : null,
      alert: false,
      spark: window.map((_, i) => successRate(history.slice(0, history.length - window.length + i + 1), 10).pct),
    },
    s.state === 'red'
      ? {
          id: 'streak',
          label: 'Días en rojo',
          value: String(s.days),
          unit: s.days === 1 ? 'día' : 'días',
          note: s.lastGreen
            ? `${s.runs} ${s.runs === 1 ? 'ejecución' : 'ejecuciones'} en rojo · último verde ${s.lastGreen.label}`
            : 'ninguna ejecución en verde todavía',
          good: false,
          alert: true,
          spark: window.map((r) => (r.status === 'passed' ? 0 : 1)),
        }
      : {
          id: 'streak',
          label: 'Racha en verde',
          value: String(s.runs),
          unit: s.runs === 1 ? 'ejecución' : 'ejecuciones',
          note: 'seguidas sin fallar',
          good: true,
          alert: false,
          spark: window.map((r) => (r.status === 'passed' ? 0 : 1)),
        },
    {
      id: 'duration',
      label: 'Duración del pipeline',
      value: formatDuration(runDurationMs(run)),
      unit: '',
      note: `mediana ${formatDuration(dur.p50Ms)} · p95 ${formatDuration(dur.p95Ms)}`,
      good: runDurationMs(run) <= dur.p50Ms,
      alert: runDurationMs(run) > dur.p95Ms,
      spark: window.map((r) => Math.round(runDurationMs(r) / 1000)),
    },
    {
      id: 'flaky',
      label: 'Tests inestables',
      value: oneDecimal(flakyPct(run)),
      unit: '%',
      note: counts.flaky ? `${counts.flaky} pasaron al reintentar` : 'ninguno necesitó reintento',
      good: prev ? compare(flakyPct(run), flakyPct(prev), false) : null,
      alert: counts.flaky > 0,
      spark: window.map(flakyPct),
    },
    {
      id: 'blocking',
      label: 'Hallazgos que bloquean',
      value: String(blocking(run)),
      unit: '',
      note: blocking(run) ? 'de seguridad, sin excepción aceptada' : 'ninguno de seguridad',
      good: prev ? compare(blocking(run), blocking(prev), false) : null,
      alert: blocking(run) > 0,
      spark: window.map(blocking),
    },
    {
      id: 'performance',
      label: 'Rendimiento (Lighthouse)',
      value: lh === null ? '—' : String(lh),
      unit: lh === null ? '' : '/ 100',
      note: lh === null ? 'sin métricas en esta ejecución' : 'media de las páginas medidas',
      good: prev && lh !== null && lighthouseAvg(prev) !== null ? compare(lh, lighthouseAvg(prev)!, true) : null,
      alert: false,
      spark: window.map((r) => lighthouseAvg(r) ?? 0),
    },
  ]
}

/** Everything the portal adds to the report model (QAL-013), merged into data.js by report/build.ts. */
export function portalModel(history: RunResult[]) {
  const run = history[history.length - 1]
  return {
    event: runEvent(run),
    insights: insights(history),
    successTrend: history.slice(-INSIGHT_WINDOW).map((r, i, all) => ({
      label: runLabel(r),
      pct: successRate(history.slice(0, history.length - all.length + i + 1), 10).pct,
      covered: coveredCount(r),
      blocking: blockingFindings(r.findings).length,
    })),
    durations: durationStats(history),
    stageTimeline: stageTimeline(history),
    slowest: slowestTests(run),
    pyramid: testPyramid(run),
    runs: runsTable(history),
  }
}
