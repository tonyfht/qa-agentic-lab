// CSV export of the test plans for Excel (QA-063). No dependencies: the manager page and the unit tests share it.
// Semicolon separator (Excel in Spanish), UTF-8 BOM so accents survive, one row per step.
;(function (global) {
  const BOM = '﻿'
  const SEP = ';'

  function cell(value) {
    const text = value == null ? '' : String(value)
    return /[";\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text
  }

  function toCsv(rows) {
    return BOM + rows.map((r) => r.map(cell).join(SEP)).join('\r\n') + '\r\n'
  }

  const CASE_COLUMNS = ['ID', 'Título', 'Tipología', 'Prioridad', 'Módulo', 'Precondiciones', 'Paso', 'Acción', 'Resultado esperado', 'Estado']

  function caseRows(c, typologyName) {
    const pre = (c.precondiciones || []).join(' · ')
    const steps = c.pasos && c.pasos.length ? c.pasos : [{ paso: c.mision || '', esperado: (c.ideas || []).join(' · ') }]
    return steps.map((s, i) => [c.id, c.titulo, typologyName, c.prioridad, c.modulo, pre, i + 1, s.paso, s.esperado, c.estado])
  }

  /** Cases, one row per step. `names` maps typology id → display name. */
  function casesCsv(cases, names) {
    return toCsv([CASE_COLUMNS, ...cases.flatMap((c) => caseRows(c, names[c.tipologia] || c.tipologia))])
  }

  /** A run cycle: the case columns plus result and comment (results: { [caseId]: { result, comment } }). */
  function cycleCsv(cases, names, results) {
    const rows = cases.flatMap((c) => {
      const r = results[c.id] || {}
      return caseRows(c, names[c.tipologia] || c.tipologia).map((row) => [...row, r.result || 'no ejecutado', r.comment || ''])
    })
    return toCsv([[...CASE_COLUMNS, 'Resultado', 'Comentario'], ...rows])
  }

  const api = { toCsv, casesCsv, cycleCsv, CASE_COLUMNS }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else global.QalCsv = api
})(typeof window !== 'undefined' ? window : globalThis)
