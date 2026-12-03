import { describe, expect, it } from 'vitest'
import { ciEvent } from '@/qa/lib/context'
import type { RunResult, TestResult } from '@/qa/results/schema'
import { insights, portalModel, quantile, runsTable, streak, successRate, testPyramid } from '@/report/insights'
import { executiveSummary } from '@/report/model'
import { sampleRun } from '@/tests/support/sample-runs'

const DAY = 86_400_000
/** A run that started `day` days after 1 Oct 2026 and lasted `seconds`. */
function run(n: number, status: RunResult['status'], { day = n, seconds = 180, ...rest }: Partial<RunResult> & { day?: number; seconds?: number } = {}): RunResult {
  const start = Date.parse('2026-10-01T10:00:00.000Z') + day * DAY
  return sampleRun({
    runId: `run-${n}`,
    status,
    origin: { kind: 'ci', runNumber: n },
    startedAt: new Date(start).toISOString(),
    finishedAt: new Date(start + seconds * 1000).toISOString(),
    ...rest,
  })
}
const tagged = (tags: string[], status: TestResult['status'] = 'passed'): TestResult => ({
  id: `${tags[0]}-${Math.random()}`,
  title: 'x',
  file: 'x',
  stage: 'e2e',
  status,
  durationMs: 10,
  retries: 0,
  requirements: ['QA-001'],
  tags,
})

describe('QA-070 Indicadores principales', () => {
  it('la tasa de éxito cuenta las ejecuciones en verde de la ventana', () => {
    const history = Array.from({ length: 30 }, (_, i) => run(i + 1, i < 3 ? 'failed' : 'passed'))
    expect(successRate(history)).toEqual({ green: 27, total: 30, pct: 90 })
    const tile = insights(history).find((t) => t.id === 'success-rate')!
    expect(tile.value).toBe('90')
    expect(tile.note).toBe('27 de 30 ejecuciones en verde')
  })

  it('días en rojo: desde la última ejecución en verde', () => {
    const history = [run(1, 'passed', { day: 10 }), run(2, 'failed', { day: 11 }), run(3, 'failed', { day: 13 })]
    expect(streak(history)).toEqual({ state: 'red', runs: 2, days: 3, lastGreen: { label: '#1', date: history[0].startedAt } })
    const tile = insights(history).find((t) => t.id === 'streak')!
    expect(tile).toMatchObject({ label: 'Días en rojo', value: '3', unit: 'días', alert: true })
  })

  it('en verde, la racha cuenta las ejecuciones seguidas sin fallar', () => {
    const history = [run(1, 'failed'), run(2, 'passed'), run(3, 'passed')]
    expect(streak(history)).toMatchObject({ state: 'green', runs: 2 })
    expect(insights(history).find((t) => t.id === 'streak')).toMatchObject({ label: 'Racha en verde', value: '2', alert: false })
  })

  it('son ocho, deterministas y con su minigráfica de las últimas ejecuciones', () => {
    const history = [run(1, 'passed'), run(2, 'passed')]
    const tiles = insights(history)
    expect(tiles.map((t) => t.id)).toEqual(['tests', 'requirements', 'success-rate', 'streak', 'duration', 'flaky', 'blocking', 'performance'])
    expect(tiles.every((t) => t.spark.length === 2)).toBe(true)
    expect(insights(history)).toEqual(tiles)
  })

  it('la pirámide agrupa las pruebas por tipología, la más numerosa primero', () => {
    const r = sampleRun({ tests: [tagged(['@unit']), tagged(['@unit']), tagged(['@e2e']), tagged(['@api']), tagged(['@unit'])] })
    expect(testPyramid(r)).toEqual([
      { kind: 'unitaria', count: 3 },
      { kind: 'API', count: 1 },
      { kind: 'E2E', count: 1 },
    ])
  })
})

describe('QA-072 Tiempos', () => {
  it('percentiles por rango más cercano: siempre una duración real', () => {
    expect(quantile([10, 20, 30, 40], 0.5)).toBe(20)
    expect(quantile([10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 0.95)).toBe(100)
    expect(quantile([], 0.5)).toBeNull()
  })

  it('con una sola ejecución, la mediana y el p95 son su duración', () => {
    expect(portalModel([run(1, 'passed', { seconds: 157 })]).durations).toEqual({ runs: 1, p50Ms: 157_000, p95Ms: 157_000 })
  })
})

describe('QA-071 Tipo de ejecución', () => {
  it('se deduce del evento de GitHub Actions', () => {
    expect(ciEvent('push')).toBe('push')
    expect(ciEvent('schedule')).toBe('nocturna')
    expect(ciEvent('workflow_dispatch')).toBe('manual')
    expect(ciEvent('pull_request')).toBe('pull_request')
    expect(ciEvent('merge_group')).toBeUndefined()
    expect(ciEvent(undefined)).toBeUndefined()
  })

  it('las ejecuciones que no lo guardan aparecen como "sin dato"; la tabla va de la más reciente a la más antigua', () => {
    const nightly = run(2, 'failed', { origin: { kind: 'ci', runNumber: 2, event: 'nocturna' } })
    const rows = runsTable([run(1, 'passed'), nightly])
    expect(rows.map((r) => [r.label, r.event])).toEqual([
      ['#2', 'nocturna'],
      ['#1', 'sin-dato'],
    ])
  })
})

describe('QA-037 Resumen ejecutivo', () => {
  const reading = (date: string) => ({
    date,
    agent: 'reportero' as const,
    change: 'QAL-009',
    action: 'resumen ejecutivo',
    summary: 'Sí, se puede salir',
    artifacts: [],
    executedBy: 'prueba',
  })

  it('una lectura escrita tras la última ejecución es la actual', () => {
    const history = [run(1, 'passed', { day: 1 }), run(2, 'passed', { day: 2, agentActions: [reading('2026-10-03T12:00:00.000Z')] })]
    expect(executiveSummary(history).reporter!.about).toEqual({ label: '#2', current: true })
  })

  it('una lectura anterior a la última ejecución dice sobre cuál se escribió', () => {
    const history = [run(1, 'passed', { day: 1 }), run(2, 'failed', { day: 5, agentActions: [reading('2026-10-03T12:00:00.000Z')] })]
    expect(executiveSummary(history).reporter!.about).toEqual({ label: '#1', current: false })
  })
})
