import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { AGENTS, checkAgentPresentations } from '@/qa/agents/registry'

const readme = readFileSync(path.resolve(__dirname, '../../../README.md'), 'utf8')

describe('QA-056 Presentación de los agentes', () => {
  it('el README presenta a todos los agentes del registro, con enlace a su definición', () => {
    expect(checkAgentPresentations(readme)).toEqual([])
  })

  it('las presentaciones siguen el orden del ciclo del registro', () => {
    const positions = AGENTS.map((a) => readme.search(new RegExp(`^### .*${a.name}\\s*$`, 'm')))
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
  })

  it('un agente nuevo sin presentar hace fallar la comprobación, nombrándolo', () => {
    const extra = [...AGENTS, { name: 'Agente de prueba', file: 'qa-prueba.md' }]
    expect(checkAgentPresentations(readme, extra)).toEqual(['README.md: falta la presentación de Agente de prueba'])
  })

  it('una presentación sin enlace a la definición también se detecta', () => {
    const md = '## Conoce a los agentes\n\n### 🔎 Revisor de specs\n\nTexto sin enlace.\n\n## Otra\n'
    expect(checkAgentPresentations(md, [{ name: 'Revisor de specs', file: 'qa-revisor-specs.md' }])).toEqual([
      'README.md: la presentación de Revisor de specs no enlaza a su definición',
    ])
  })
})

describe('QA-066 Guion de demo de los planes de prueba', () => {
  const guide = readFileSync(path.resolve(__dirname, '../../../docs/demo-planes.md'), 'utf8')

  it('la ruta de la visita tiene una parada para el gestor de planes que enlaza al guion', () => {
    const tour = readme.slice(readme.indexOf('## Ruta de la visita'), readme.indexOf('## Cómo funciona'))
    expect(tour).toMatch(/\*\*Sin documentación, un plan de pruebas\.\*\*/)
    expect(tour).toContain('(docs/demo-planes.md)')
  })

  it('el guion recorre problema, exploración, mapa, estrategia, caso, ciclo, exportación, cobertura y cierre', () => {
    for (const step of ['La exploración', 'Mapa de la aplicación', 'Estrategia', 'Planes y casos', 'Ciclos de ejecución', 'exporta', 'Cobertura', 'El cierre']) {
      expect(guide).toContain(step)
    }
  })
})

describe('QA-067 La demo se monta en un comando', () => {
  const repo = path.resolve(__dirname, '../../..')
  const script = readFileSync(path.join(repo, 'scripts/demo.mjs'), 'utf8')

  it('npm run demo ejecuta el script de montaje', () => {
    const pkg = JSON.parse(readFileSync(path.join(repo, 'package.json'), 'utf8'))
    expect(pkg.scripts.demo).toBe('node scripts/demo.mjs')
  })

  it('el script solo usa módulos de Node: funciona antes de instalar dependencias', () => {
    const imports = [...script.matchAll(/^import .* from '([^']+)'/gm)].map((m) => m[1])
    expect(imports.length).toBeGreaterThan(0)
    expect(imports.filter((i) => !i.startsWith('node:'))).toEqual([])
  })

  it('exige Node 24, instala, construye y arranca la tienda y el gestor', () => {
    expect(script).toMatch(/major < 24/)
    for (const step of ['npm ci', 'npx playwright install chromium', 'npm run build', 'next start -p ${STORE}', 'plans/serve.ts']) {
      expect(script).toContain(step)
    }
  })

  it('las instrucciones para Claude Code y el guion explican cómo montarla desde un clon', () => {
    expect(readFileSync(path.join(repo, 'CLAUDE.md'), 'utf8')).toMatch(/## Montar la demo en otro ordenador[\s\S]*npm run demo/)
    expect(readFileSync(path.join(repo, 'docs/demo-planes.md'), 'utf8')).toMatch(/git clone -b change\/qal-012-planes-de-prueba .*npm run demo/)
  })
})
