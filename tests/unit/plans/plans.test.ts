import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { markdownToHtml } from '@/plans/markdown'
import { checkCase, checkGovernance, loadPlans, parseCase, planCoverage, TYPOLOGIES, type PlanCase } from '@/plans/model'
import { AGENTS, readAgentActions } from '@/qa/agents/registry'
import type { Requirement } from '@/qa/results/schema'

const root = path.resolve(__dirname, '../../..')
const require = createRequire(import.meta.url)
const csv = require('../../../plans/template/csv.js') as {
  casesCsv: (cases: unknown[], names: Record<string, string>) => string
  cycleCsv: (cases: unknown[], names: Record<string, string>, results: Record<string, { result?: string; comment?: string }>) => string
}

const REG = `---
id: REG-001
titulo: Cupón con importe mínimo
tipologia: regresion
prioridad: P1
modulo: Carrito
pantalla: carrito
riesgo: Descuentos indebidos
tecnica: Valores límite
estado: generado
---

## Precondiciones

- Carrito vacío.

## Datos de prueba

- Cupón BIENVENIDA10

## Pasos

| # | Paso | Resultado esperado |
|---|---|---|
| 1 | Añadir 49,99 € y aplicar el cupón | Mensaje: no alcanza el mínimo |
| 2 | Añadir hasta 50,00 € y aplicar | Descuento aplicado \\| 5,00 € |
`

const screens = new Set(['carrito'])
const reg = () => parseCase(REG, 'test-plans/casos/regresion/REG-001.md')

describe('QA-059 Plantilla de los casos de prueba', () => {
  it('lee la cabecera, las listas y los pasos, con barras escapadas en una celda', () => {
    const c = reg()
    expect(c).toMatchObject({ id: 'REG-001', tipologia: 'regresion', prioridad: 'P1', pantalla: 'carrito', estado: 'generado' })
    expect(c.precondiciones).toEqual(['Carrito vacío.'])
    expect(c.datos).toEqual(['Cupón BIENVENIDA10'])
    expect(c.pasos).toEqual([
      { paso: 'Añadir 49,99 € y aplicar el cupón', esperado: 'Mensaje: no alcanza el mínimo' },
      { paso: 'Añadir hasta 50,00 € y aplicar', esperado: 'Descuento aplicado | 5,00 €' },
    ])
    expect(checkCase(c, 'regresion', screens)).toEqual([])
  })

  it('los datos de prueba en tabla se leen con su cabecera y sus filas', () => {
    const c = parseCase(
      REG.replace('- Cupón BIENVENIDA10', '| Subtotal | Resultado |\n|---|---|\n| 29,99 € | No se aplica |\n| 30,00 € | Se aplica |'),
      'test-plans/casos/regresion/REG-001.md',
    )
    expect(c.datos).toEqual([])
    expect(c.datosTabla).toEqual({ cabecera: ['Subtotal', 'Resultado'], filas: [['29,99 €', 'No se aplica'], ['30,00 €', 'Se aplica']] })
    expect(checkCase(c, 'regresion', screens)).toEqual([])
  })

  it('el texto que el gestor no mostraría se señala, en vez de perderse', () => {
    const c = parseCase(REG.replace('- Carrito vacío.', 'Carrito vacío, sin guion.'), 'test-plans/casos/regresion/REG-001.md')
    expect(checkCase(c, 'regresion', screens)).toEqual([
      'test-plans/casos/regresion/REG-001.md: sin precondiciones',
      'test-plans/casos/regresion/REG-001.md: el gestor no mostraría «Precondiciones: Carrito vacío, sin guion.» (usa una lista o, en datos, una tabla)',
    ])
  })

  it('un paso sin resultado esperado se señala con fichero y paso', () => {
    const c = parseCase(REG.replace('| Mensaje: no alcanza el mínimo |', '|  |'), 'test-plans/casos/regresion/REG-001.md')
    expect(checkCase(c, 'regresion', screens)).toEqual(['test-plans/casos/regresion/REG-001.md: el paso 1 no tiene resultado esperado'])
  })

  it('una pantalla que no está en el mapa se señala', () => {
    expect(checkCase(reg(), 'regresion', new Set(['portada']))).toEqual([
      'test-plans/casos/regresion/REG-001.md: la pantalla «carrito» no está en el mapa',
    ])
  })

  it('el ID sigue el prefijo de la tipología y coincide con el fichero y la carpeta', () => {
    const c = parseCase(REG.replace('id: REG-001', 'id: HUM-001'), 'test-plans/casos/humo/REG-001.md')
    expect(checkCase(c, 'humo', screens)).toEqual([
      'test-plans/casos/humo/REG-001.md: la tipología regresion no coincide con su carpeta humo',
      'test-plans/casos/humo/REG-001.md: el ID HUM-001 no sigue REG-NNN',
      'test-plans/casos/humo/REG-001.md: el ID HUM-001 no coincide con el nombre del fichero',
    ])
  })

  it('aceptación exige rol y criterios; exploratoria exige misión, duración e ideas en vez de pasos', () => {
    const uat = parseCase(REG.replace('id: REG-001', 'id: UAT-001').replace('tipologia: regresion', 'tipologia: uat'), 'test-plans/casos/uat/UAT-001.md')
    expect(checkCase(uat, 'uat', screens)).toEqual([
      'test-plans/casos/uat/UAT-001.md: aceptación sin rol',
      'test-plans/casos/uat/UAT-001.md: aceptación sin criterios de aceptación',
    ])
    const exp = parseCase(
      REG.replace('id: REG-001', 'id: EXP-001').replace('tipologia: regresion', 'tipologia: exploratoria').replace(/## Pasos[\s\S]*$/, '## Misión\n\nRomper el carrito.\n'),
      'test-plans/casos/exploratoria/EXP-001.md',
    )
    expect(checkCase(exp, 'exploratoria', screens)).toEqual([
      'test-plans/casos/exploratoria/EXP-001.md: exploratoria sin duración',
      'test-plans/casos/exploratoria/EXP-001.md: exploratoria sin ideas',
    ])
  })
})

describe('QA-060 Gobierno humano de los casos', () => {
  const base = { id: 'HUM-001' }
  it('aprobado por una persona, con fechas, es válido', () => {
    expect(
      checkGovernance({ ...base, estado: 'aprobado', revisado_por: 'Ana Gómez', fecha_revision: '2026-11-30', aprobado_por: 'Luis Pérez', fecha_aprobacion: '2026-12-01' }),
    ).toEqual([])
  })
  it('un agente no aprueba', () => {
    expect(
      checkGovernance({ ...base, estado: 'aprobado', revisado_por: 'Ana Gómez', fecha_revision: '2026-11-30', aprobado_por: 'Estratega de pruebas', fecha_aprobacion: '2026-12-01' }),
    ).toEqual(['HUM-001: aprobado_por es un agente («Estratega de pruebas»): un agente no revisa ni aprueba'])
  })
  it('aprobado sin revisión se señala', () => {
    expect(checkGovernance({ ...base, estado: 'aprobado', aprobado_por: 'Luis Pérez', fecha_aprobacion: '2026-12-01' })).toEqual([
      'HUM-001: estado aprobado sin revisado_por',
      'HUM-001: estado aprobado sin fecha_revision válida',
    ])
  })
})

describe('QA-064 Cobertura descubierta frente a especificada', () => {
  const catalog: Requirement[] = [
    { id: 'CART-001', title: 'Añadir', capability: 'cart', source: 'x' },
    { id: 'CART-002', title: 'Quitar', capability: 'cart', source: 'x' },
    { id: 'EXP-001', title: 'Accesible', capability: 'experience', source: 'x' },
  ]
  it('cada requisito del alcance queda descubierto o con motivo, y lo no funcional queda fuera', () => {
    const r = planCoverage(catalog, { preparadoPor: 'p', fecha: 'f', casos: { 'HUM-001': ['CART-001'] }, noDescubiertos: { 'CART-002': 'No se ve' } }, new Set(['HUM-001']))
    expect(r.errors).toEqual([])
    expect(r.total).toBe(2)
    expect(r.discovered).toEqual([{ id: 'CART-001', title: 'Añadir', capability: 'cart', cases: ['HUM-001'] }])
    expect(r.missed.map((m) => m.id)).toEqual(['CART-002'])
  })
  it('un requisito inexistente o sin clasificar se señala', () => {
    const r = planCoverage(catalog, { preparadoPor: 'p', fecha: 'f', casos: { 'HUM-001': ['CART-099'] }, noDescubiertos: {} }, new Set(['HUM-001']))
    expect(r.errors).toEqual([
      'cobertura.json: el requisito CART-099 (caso HUM-001) no existe',
      'cobertura.json: CART-001 no figura como descubierto ni tiene motivo de no descubierto',
      'cobertura.json: CART-002 no figura como descubierto ni tiene motivo de no descubierto',
    ])
  })
})

describe('QA-063 Exportación a Excel', () => {
  const names = Object.fromEntries(TYPOLOGIES.map((t) => [t.id, t.name]))
  it('una fila por paso, columnas acordadas, marca UTF-8 y separador punto y coma', () => {
    const out = csv.casesCsv([reg()], names)
    expect(out.startsWith('﻿ID;Título;Tipología;Prioridad;Módulo;Precondiciones;Paso;Acción;Resultado esperado;Estado\r\n')).toBe(true)
    expect(out.trim().split('\r\n')).toHaveLength(3)
    expect(out).toContain('REG-001;Cupón con importe mínimo;Regresión;P1;Carrito;Carrito vacío.;1;')
  })
  it('conserva comillas, punto y coma y saltos de línea', () => {
    const c = { ...reg(), pasos: [{ paso: 'Escribir "hola; adiós"\nen el campo', esperado: 'Se acepta' }] } as PlanCase
    expect(csv.casesCsv([c], names)).toContain('"Escribir ""hola; adiós""\nen el campo"')
  })
  it('el ciclo añade resultado y comentario, y lo no marcado sale como no ejecutado', () => {
    const out = csv.cycleCsv([reg()], names, { 'REG-001': { result: 'falla', comment: 'Descuento de 4,99 €' } })
    const lines = out.trim().split('\r\n')
    expect(lines[0].endsWith(';Resultado;Comentario')).toBe(true)
    expect(lines[1].endsWith(';falla;Descuento de 4,99 €')).toBe(true)
    expect(csv.cycleCsv([reg()], names, {}).trim().split('\r\n')[1].endsWith(';no ejecutado;')).toBe(true)
  })
})

describe('QA-061 Gestor de planes de prueba', () => {
  it('la estrategia se convierte a HTML sin dejar pasar marcado del origen', () => {
    const { html, headings } = markdownToHtml('## Riesgos\n\n<script>x</script> **alto**\n\n| A | B |\n|---|---|\n| 1 | 2 |\n')
    expect(html).toContain('<h3 id="riesgos">Riesgos</h3>')
    expect(html).toContain('&lt;script&gt;x&lt;/script&gt; <strong>alto</strong>')
    expect(html).toContain('<td>1</td><td>2</td>')
    expect(headings).toEqual([{ level: 2, text: 'Riesgos', id: 'riesgos' }])
  })
})

describe('QA-058 Estrategia de pruebas generada en caja negra', () => {
  it('la carpeta test-plans cumple la plantilla, con mapa, estrategia, duración y todas las tipologías', () => {
    const { data, errors } = loadPlans(root)
    expect(errors).toEqual([])
    for (const t of TYPOLOGIES) expect(data!.cases.some((c) => c.tipologia === t.id)).toBe(true)
    expect(data!.exploration.minutos).toBeGreaterThan(0)
  })

  it('la definición del Estratega le prohíbe leer el código y las specs, y aprobar', () => {
    const def = readFileSync(path.join(root, '.claude/agents/qa-estratega.md'), 'utf8')
    const forbidden = def.slice(def.indexOf('## Prohibido'), def.indexOf('## Registro'))
    expect(forbidden).toMatch(/Leer el código, las especificaciones, los `\.feature` o los tests/)
    expect(forbidden).toMatch(/`revisado` o `aprobado`/)
  })

})

describe('QA-065 Estratega de pruebas', () => {
  it('es el primero del registro, de la familia de diseño, en requisitos y diseño', () => {
    expect(AGENTS[0]).toMatchObject({ id: 'estratega', family: 'diseno', stops: ['spec', 'design'] })
    expect(existsSync(path.join(root, '.claude/agents', AGENTS[0].file))).toBe(true)
  })

  it('su actuación queda registrada con pantallas, casos y duración', () => {
    const own = readAgentActions(root).actions.filter((a) => a.agent === 'estratega')
    expect(own.length).toBeGreaterThan(0)
    expect(own.at(-1)!.summary).toMatch(/pantallas.*casos.*min/s)
  })
})
