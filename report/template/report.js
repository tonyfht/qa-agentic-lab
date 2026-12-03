/* global echarts */
// Renders the quality report from window.QAL_REPORT (written by report/build.ts). No network, no server:
// the page works the same opened from disk, from `npm run report` or from GitHub Pages.
;(function () {
  const data = window.QAL_REPORT
  const $ = (id) => document.getElementById(id)
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim()

  const LABEL = {
    passed: '✔ Superado',
    failed: '✖ Fallido',
    flaky: '⚠ Inestable',
    skipped: '○ Omitido',
    untested: '○ Sin pruebas',
    not_run: '⛔ No ejecutada',
  }
  const STAGE_LABEL = { passed: '✔', failed: '✖', skipped: '○ Omitida', not_run: '⛔ No ejecutada' }
  const badge = (status, text) => `<span class="badge ${status}">${esc(text ?? LABEL[status])}</span>`
  const seconds = (ms) => (ms < 1000 ? `${ms} ms` : ms < 60000 ? `${Math.round(ms / 1000)} s` : `${Math.floor(ms / 60000)} min ${Math.round((ms % 60000) / 1000)} s`)
  const table = (head, rows) =>
    `<table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows
      .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`)
      .join('')}</tbody></table>`

  if (!data) {
    document.querySelector('.wrap').innerHTML = '<p class="empty">No hay datos: ejecuta <code>npm run qa</code> primero.</p>'
    return
  }

  const run = data.run

  // Executive summary: release recommendation, comparison and the Reportero's reading (QA-036, QA-037)
  const exec = data.executive
  const VERDICT = { si: ['passed', '✔'], reservas: ['flaky', '⚠'], no: ['failed', '✖'] }
  const REASON_ICON = { blocker: '✖', reservation: '⚠', ok: '✔' }
  const [vClass, vIcon] = VERDICT[exec.verdict.verdict]
  $('verdict').innerHTML = badge(vClass, `${vIcon} ${exec.verdict.title}`)
  $('verdict-reasons').innerHTML = exec.verdict.reasons
    .map((r) => `<li class="${r.kind}"><span class="k" aria-hidden="true">${REASON_ICON[r.kind]}</span><span>${esc(r.text)}</span></li>`)
    .join('')
  $('exec-compare').innerHTML = table(
    ['', 'Ahora', 'Antes'],
    exec.compare.map((c) => [
      esc(c.label),
      `<b>${esc(c.current)}</b>${c.better === null ? '' : ` <span class="delta ${c.better ? 'better' : 'worse'}">${c.better ? '▲ mejor' : '▼ peor'}</span>`}`,
      esc(c.previous ?? '—'),
    ]),
  )
  const repo = 'https://github.com/tonyfht/qa-agentic-lab/blob/main/'
  $('exec-reporter').innerHTML = exec.reporter
    ? `${reporterAbout(exec.reporter)}<p>${esc(exec.reporter.summary)}</p><p class="nodetail">${esc(new Date(exec.reporter.date).toLocaleDateString('es-ES'))} · ${esc(exec.reporter.change)} · ${exec.reporter.artifacts
        .map((p) => `<a href="${repo}${esc(p)}">${esc(p)}</a>`)
        .join(' · ')}</p>`
    : '<p class="nodetail" data-testid="reporter-none">El Reportero todavía no ha escrito ninguna lectura.</p>'

  // QA-037: a reading written about an earlier run says so, instead of sitting next to a verdict it may contradict.
  function reporterAbout(r) {
    if (r.about && r.about.current) return ''
    $('exec-reporter').classList.add('stale')
    const which = r.about ? `sobre la ejecución ${esc(r.about.label)}` : 'antes de la primera ejecución del histórico'
    return `<p class="stale-note" data-testid="reporter-stale">Lectura escrita ${which}, no sobre la actual (${esc(run.label)}).</p>`
  }

  // QA-070: headline indicators, each with its sparkline of the last runs.
  function spark(values, color) {
    if (values.length < 2) return ''
    const w = 200, h = 34, max = Math.max(...values), min = Math.min(...values), range = max - min || 1
    const pts = values.map((v, i) => `${((i / (values.length - 1)) * (w - 4) + 2).toFixed(1)},${(h - 4 - ((v - min) / range) * (h - 10)).toFixed(1)}`).join(' ')
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`
  }
  function renderInsights() {
    $('insights').innerHTML = data.insights
      .map((k) => {
        const tone = k.good === null ? '' : k.good ? 'better' : 'worse'
        const color = css(k.alert ? '--critical' : '--brand')
        return `<div class="tile ins${k.alert ? ' alert' : ''}" data-insight="${esc(k.id)}"><div class="label">${esc(k.label)}</div>` +
          `<div class="value">${esc(k.value)}${k.unit ? ` <small>${esc(k.unit)}</small>` : ''}</div>` +
          `<div class="delta ${tone}">${esc(k.note)}</div>${spark(k.spark, color)}</div>`
      })
      .join('')
  }

  $('pipeline').innerHTML = data.stages
    .map(
      (s, i) =>
        `<li class="stage ${s.status}"><div class="name">${i + 1} · ${esc(s.name)}</div>` +
        `<div class="dur">${esc(STAGE_LABEL[s.status])} ${s.status === 'passed' || s.status === 'failed' ? seconds(s.durationMs) : ''}${
          s.reason ? ` · ${esc(s.reason.split('\n')[0])}` : ''
        }</div></li>`,
    )
    .join('')

  // Traceability: tests grouped per requirement; the list opens by itself when something fails.
  function testsCell(r) {
    const kinds = {}
    r.tests.forEach((t) => (kinds[t.kind] = (kinds[t.kind] ?? 0) + 1))
    const summary = `${r.tests.length} prueba${r.tests.length > 1 ? 's' : ''} · ${Object.entries(kinds)
      .map(([k, n]) => `${k} ${n}`)
      .join(' · ')}`
    const items = r.tests
      .map(
        (t) =>
          `<li>${esc(t.title)} <span class="nodetail">(${esc(t.kind)})</span> ${t.status !== 'passed' ? badge(t.status) : ''} ${
            t.status === 'failed' || t.status === 'flaky'
              ? t.detailHref
                ? `<a href="${esc(t.detailHref)}" data-testid="detail-link">ver detalle técnico</a>`
                : '<span class="nodetail" data-testid="no-detail">sin detalle técnico disponible</span>'
              : ''
          }</li>`,
      )
      .join('')
    const open = r.status === 'failed' || r.status === 'flaky' ? ' open' : ''
    return `<details${open}><summary>${esc(summary)}</summary><ul>${items}</ul></details>`
  }

  $('trace').innerHTML =
    '<thead><tr><th>Requisito</th><th>Qué pide</th><th>Pruebas</th><th>Último resultado</th></tr></thead><tbody>' +
    data.traceability
      .map(
        (r) =>
          `<tr data-requirement="${esc(r.id)}"><td class="id">${esc(r.id)}</td><td>${esc(r.title)}<span class="cap">${esc(r.capability)}</span></td>` +
          `<td>${r.tests.length ? testsCell(r) : '—'}</td><td>${badge(r.status)}</td></tr>`,
      )
      .join('') +
    '</tbody>'
  $('untraced').innerHTML = data.untraced.length
    ? `<div class="card untraced"><b>Tests sin trazar (${data.untraced.length}):</b> no están ligados a ningún requisito.<ul>${data.untraced
        .map((t) => `<li>${esc(t.title)} <span class="nodetail">${esc(t.file)}</span></li>`)
        .join('')}</ul></div>`
    : ''

  // Tables behind every chart (accessible alternative)
  $('trend-table').innerHTML = table(
    ['Ejecución', 'Superados', 'Inestables', 'Fallidos', 'Omitidos'],
    data.trend.runs.map((r) => [esc(r.label), r.passed, r.flaky, r.failed, r.skipped]),
  )
  $('stages-table').innerHTML = table(
    ['Etapa', 'Estado', 'Duración'],
    data.stages.map((s) => [esc(s.name), esc(STAGE_LABEL[s.status]), seconds(s.durationMs)]),
  )
  $('coverage-table').innerHTML = table(
    ['Estado', 'Requisitos'],
    Object.entries(data.coverage).map(([k, v]) => [esc(LABEL[k]), v]),
  )
  // Gaps by capability (QA-038)
  const CAPABILITY = {
    account: 'Cuenta', cart: 'Carrito', catalog: 'Catálogo', checkout: 'Pago', compliance: 'Cumplimiento',
    experience: 'Experiencia', 'lab-guide': 'Guía', orders: 'Pedidos', promotions: 'Cupones', 'qa-agents': 'Agentes de QA',
    'quality-pipeline': 'Pipeline', 'quality-report': 'Informe', 'repo-governance': 'Gobierno', security: 'Seguridad',
  }
  const capName = (c) => CAPABILITY[c] ?? c
  const GAP_STATES = [['passed', '--good'], ['flaky', '--warning'], ['failed', '--critical'], ['untested', '--skipped']]
  $('gaps-table').innerHTML = table(
    ['Capacidad', ...GAP_STATES.map(([k]) => LABEL[k])],
    data.coverageByCapability.map((c) => [`${esc(capName(c.capability))} <span class="nodetail">${esc(c.capability)}</span>`, ...GAP_STATES.map(([k]) => c[k])]),
  )
  // Experience (QA-018)
  const PAGE_NAMES = { '/': 'Portada', '/catalogo': 'Catálogo', '/producto/mantel-antimanchas': 'Ficha' }
  const exp = data.experience
  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
  const lcp = avg(exp.lighthouse.map((p) => p.lcpMs))
  const a11yOk = exp.a11y.filter((t) => t.status === 'passed').length
  const kpi = (label, value, ok, note) =>
    `<div class="tile"><div class="label">${esc(label)}</div><div class="value">${esc(value)}</div>` +
    `<div class="delta ${ok === null ? '' : ok ? 'better' : 'worse'}">${esc(note)}</div></div>`
  $('exp-kpis').innerHTML =
    kpi('LCP medio', lcp === null ? '—' : `${(lcp / 1000).toLocaleString('es-ES', { maximumFractionDigits: 2 })} s`, lcp === null ? null : lcp <= exp.budget.lcpMs, `presupuesto ≤ ${exp.budget.lcpMs / 1000} s`) +
    kpi('p95 con 20 usuarios', exp.load ? `${exp.load.p95Ms} ms` : '—', exp.load ? exp.load.p95Ms < exp.thresholds.p95Ms : null, exp.load ? `umbral < ${exp.thresholds.p95Ms} ms · ${exp.load.requests} peticiones` : 'Sin prueba de carga en esta ejecución') +
    kpi('Errores con carga', exp.load ? `${(exp.load.errorRate * 100).toLocaleString('es-ES', { maximumFractionDigits: 2 })} %` : '—', exp.load ? exp.load.errorRate < exp.thresholds.errorRate : null, `umbral < ${exp.thresholds.errorRate * 100} %`) +
    kpi('Páginas sin barreras', exp.a11y.length ? `${a11yOk} / ${exp.a11y.length}` : '—', exp.a11y.length ? a11yOk === exp.a11y.length : null, 'WCAG 2.1 AA, sin violaciones graves')
  $('exp-lighthouse-table').innerHTML = table(
    ['Página', 'Rendimiento', 'Accesibilidad', 'Buenas prácticas', 'SEO', 'LCP', 'CLS', 'TBT'],
    exp.lighthouse.map((p) => [esc(p.page), p.performance, p.accessibility, p.bestPractices, p.seo, `${p.lcpMs} ms`, p.cls, `${p.tbtMs} ms`]),
  )
  $('exp-trend-table').innerHTML = table(
    ['Ejecución', 'Rendimiento medio', 'p95 de carga'],
    exp.trend.map((r) => [esc(r.label), r.performance ?? '—', r.p95Ms === null ? '—' : `${r.p95Ms} ms`]),
  )
  $('exp-a11y').innerHTML = exp.a11y.length
    ? exp.a11y.map((t) => `<li>${badge(t.status)} ${esc(t.title)}</li>`).join('')
    : '<li>No hay comprobaciones de accesibilidad en esta ejecución.</li>'

  // Security and compliance (QA-026)
  const sec = data.security
  const SEV = [
    ['critical', '✖ Crítica', '--critical'],
    ['high', '▲ Alta', '--serious'],
    ['medium', '◆ Media', '--warning'],
    ['low', '● Baja', '--series-1'],
    ['info', '○ Informativa', '--skipped'],
  ]
  const SRC = { semgrep: 'SAST (Semgrep)', 'npm-audit': 'Dependencias', licenses: 'Licencias', zap: 'DAST (ZAP)' }
  const prodHigh = sec.production.critical + sec.production.high
  $('sec-kpis').innerHTML =
    kpi('Hallazgos que bloquean', String(sec.blocking), sec.ran ? sec.blocking === 0 : null, 'altos, críticos o medios de ZAP sin aceptar') +
    kpi('Altos o críticos en producción', String(prodHigh), sec.ran ? prodHigh === 0 : null, 'excluidas dependencias de desarrollo') +
    kpi('Excepciones aceptadas', String(sec.accepted.length), null, 'cada una con su motivo versionado') +
    kpi('Componentes en el SBOM', sec.sbomComponents === null ? '—' : String(sec.sbomComponents), null, 'CycloneDX, dependencias de producción')
  $('sec-table').innerHTML = table(
    ['Fuente', ...SEV.map((s) => s[1])],
    Object.entries(SRC).map(([k, label]) => [esc(label), ...SEV.map((s) => sec.bySource[k][s[0]])]),
  )
  $('sec-checks').innerHTML = sec.checks.length
    ? sec.checks.map((c) => `<li>${badge(c.status)} ${esc(c.title)}${c.status === 'skipped' && c.message ? ` <span class="nodetail">${esc(c.message)}</span>` : ''}</li>`).join('')
    : '<li>La etapa de seguridad no se ejecutó en esta ejecución.</li>'
  $('sec-accepted').innerHTML = sec.accepted.length
    ? table(['Hallazgo', 'Fuente', 'Motivo'], sec.accepted.map((a) => [esc(a.title), esc(SRC[a.source] ?? a.source), esc(a.reason)]))
    : '<p class="nodetail">Ninguna.</p>'

  // Agents (QA-017)
  const agents = data.agents
  const totalActions = agents.byAgent.reduce((n, a) => n + a.count, 0)
  $('agents-table').innerHTML = table(
    ['Agente', 'Fase', 'Actuaciones'],
    agents.byAgent.map((a) => [esc(a.name), esc(a.phase), a.count]),
  )
  $('agents-latest').innerHTML = agents.latest.length
    ? agents.latest
        .map(
          (x) =>
            `<li><div class="who">${esc(x.agent)} · ${esc(x.action)}</div>` +
            `<div class="when">${esc(new Date(x.date).toLocaleDateString('es-ES'))} · ${esc(x.change)}</div>` +
            `<div>${esc(x.summary)}</div>` +
            `<div class="when">${x.artifacts.map((p) => `<a href="${repo}${esc(p)}">${esc(p)}</a>`).join(' · ')}</div></li>`,
        )
        .join('')
    : '<li data-testid="agents-empty">Todavía no hay actuaciones de agentes registradas.</li>'

  // Stability (QA-053)
  const stab = data.stability
  const pctText = (n) => `${n.toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`
  $('stab-table').innerHTML = table(
    ['Ejecución', 'Inestables', 'Ejecutados', '% inestables'],
    stab.runs.map((r) => [esc(r.label), r.flaky, r.executed, pctText(r.ratePct)]),
  )
  $('stab-unstable').innerHTML = stab.unstable.length
    ? table(
        ['Test', 'Inestable', 'Última vez'],
        stab.unstable.map((t) => [
          `${esc(t.title)} <span class="nodetail">${esc(t.file)}</span>`,
          `${t.flaky} de ${t.runs} (${pctText(t.ratePct)})`,
          esc(new Date(t.lastFlakyAt).toLocaleDateString('es-ES')),
        ]),
      )
    : `<p class="nodetail" data-testid="stability-none">Ningún test ha sido inestable en las últimas ${stab.window} ejecuciones.</p>`
  $('stab-quarantine').innerHTML = stab.quarantine.length
    ? table(
        ['Test', 'Motivo', 'Caduca'],
        stab.quarantine.map((q) => [`${esc(q.titulo)} <a href="${esc(q.issue)}">issue</a>`, esc(q.motivo), esc(q.hasta)]),
      )
    : '<p class="nodetail">Ningún test en cuarentena.</p>'

  // Operations: triage of this run and what the operation agents did (QA-054)
  const ops = data.operations
  if (ops.injectedDefect) {
    const demo = $('demo-banner')
    demo.hidden = false
    demo.innerHTML = `<span><b>⚠ Ejecución de demostración</b> con el defecto <code>${esc(ops.injectedDefect)}</code> inyectado a propósito. No entra en el histórico publicado.</span>`
  }
  const TRIAGE_ICON = { producto: '✖', test: '⚙', entorno: '☁', inestable: '⚠', desconocido: '?' }
  const triagedTotal = ops.byCategory.reduce((n, c) => n + c.count, 0)
  $('ops-kpis').innerHTML = ops.byCategory
    .map((c) => kpi(`${TRIAGE_ICON[c.category]} ${c.label}`, String(c.count), null, triagedTotal ? `${Math.round((c.count / triagedTotal) * 100)} % de los fallos` : 'sin fallos'))
    .join('')
  $('ops-failures').innerHTML = ops.failures.length
    ? table(
        ['Test', 'Requisitos', 'Categoría', 'Motivo'],
        ops.failures.map((x) => [esc(x.title), esc(x.requirements.join(', ') || '—'), `${TRIAGE_ICON[x.category]} ${esc(x.label)}`, esc(x.reason)]),
      )
    : '<p class="nodetail" data-testid="operations-none">Ningún test ha fallado ni ha sido inestable en esta ejecución.</p>'
  $('ops-actions').innerHTML = ops.actions.length
    ? ops.actions
        .map(
          (x) =>
            `<li><div class="who">${esc(x.agent)} · ${esc(x.action)}</div>` +
            `<div class="when">${esc(new Date(x.date).toLocaleDateString('es-ES'))} · ${esc(x.change)}</div>` +
            `<div>${esc(x.summary)}</div>` +
            `<div class="when">${x.artifacts.map((p) => `<a href="${repo}${esc(p)}">${esc(p)}</a>`).join(' · ')}</div></li>`,
        )
        .join('')
    : '<li>El Sanador, el Detector de inestables y el Triaje todavía no han registrado actuaciones.</li>'

  $('footer').textContent = `Informe generado el ${new Date(data.generatedAt).toLocaleString('es-ES')} · QA Agentic Lab`

  // Charts
  const charts = []
  function render() {
    charts.splice(0).forEach((c) => c.dispose())
    const textStyle = { color: css('--ink-2'), fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif' }
    const tooltip = { backgroundColor: css('--surface'), borderColor: css('--border'), textStyle: { color: css('--ink') } }
    const axis = {
      axisLine: { lineStyle: { color: css('--axis') } },
      axisTick: { show: false },
      axisLabel: { color: css('--muted') },
      splitLine: { lineStyle: { color: css('--grid') } },
    }

    const trendEl = $('trend')
    if (data.trend.runs.length < data.trend.minRuns) {
      trendEl.className = 'chart empty'
      trendEl.setAttribute('data-testid', 'trend-empty')
      trendEl.textContent = `La tendencia necesita al menos ${data.trend.minRuns} ejecuciones. De momento hay ${data.trend.runs.length}: vuelve tras la siguiente.`
    } else {
      const series = [
        ['✔ Superados', 'passed', '--good'],
        ['⚠ Inestables', 'flaky', '--warning'],
        ['✖ Fallidos', 'failed', '--critical'],
        ['○ Omitidos', 'skipped', '--skipped'],
      ].map(([name, key, color], i, all) => ({
        name,
        type: 'bar',
        stack: 'r',
        barMaxWidth: 36,
        data: data.trend.runs.map((r) => r[key]),
        itemStyle: {
          color: css(color),
          borderColor: css('--surface'),
          borderWidth: 1,
          borderRadius: i === all.length - 1 ? [4, 4, 0, 0] : 0,
        },
        emphasis: { focus: 'series' },
      }))
      const c = echarts.init(trendEl)
      c.setOption({
        textStyle,
        tooltip: { ...tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
        legend: { top: 0, textStyle, icon: 'roundRect', itemWidth: 12, itemHeight: 12 },
        grid: { left: 44, right: 16, top: 64, bottom: 44 },
        xAxis: { type: 'category', data: data.trend.runs.map((r) => r.label), name: 'Ejecución', nameLocation: 'middle', nameGap: 30, nameTextStyle: { color: css('--muted') }, ...axis, splitLine: { show: false } },
        yAxis: { type: 'value', name: 'Tests', minInterval: 1, nameTextStyle: { color: css('--muted') }, ...axis },
        series,
      })
      charts.push(c)
    }

    const st = echarts.init($('stages'))
    st.setOption({
      textStyle,
      tooltip: { ...tooltip, trigger: 'item', formatter: (p) => `${p.name}: ${seconds(p.value)}` },
      grid: { left: 150, right: 56, top: 8, bottom: 24 },
      xAxis: { type: 'value', splitNumber: 3, ...axis, axisLabel: { color: css('--muted'), formatter: (v) => seconds(v) } },
      yAxis: { type: 'category', inverse: true, data: data.stages.map((s) => s.name), ...axis, axisLabel: { color: css('--ink-2') } },
      series: [{
        type: 'bar',
        barMaxWidth: 22,
        data: data.stages.map((s) => s.durationMs),
        itemStyle: { color: css('--brand'), borderRadius: [0, 4, 4, 0] },
        label: { show: true, position: 'right', color: css('--ink-2'), formatter: (p) => seconds(p.value) },
      }],
    })
    charts.push(st)

    const total = Object.values(data.coverage).reduce((a, b) => a + b, 0)
    const covered = total - data.coverage.untested
    const cv = echarts.init($('coverage'))
    cv.setOption({
      textStyle,
      tooltip: { ...tooltip, trigger: 'item', formatter: '{b}: {c} requisitos ({d} %)' },
      legend: { right: 0, top: 'middle', orient: 'vertical', textStyle },
      series: [{
        type: 'pie',
        radius: ['55%', '80%'],
        center: ['35%', '50%'],
        padAngle: 1,
        itemStyle: { borderColor: css('--surface'), borderWidth: 2, borderRadius: 4 },
        label: { show: true, position: 'center', formatter: () => `${covered} / ${total}`, fontSize: 22, fontWeight: 700, color: css('--ink') },
        labelLine: { show: false },
        data: [
          { name: LABEL.passed, value: data.coverage.passed, itemStyle: { color: css('--good') } },
          { name: LABEL.flaky, value: data.coverage.flaky, itemStyle: { color: css('--warning') } },
          { name: LABEL.failed, value: data.coverage.failed, itemStyle: { color: css('--critical') } },
          { name: LABEL.untested, value: data.coverage.untested, itemStyle: { color: css('--skipped') } },
        ],
      }],
    })
    charts.push(cv)

    const gp = echarts.init($('gaps'))
    gp.setOption({
      textStyle,
      tooltip: { ...tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { top: 0, textStyle, icon: 'roundRect', itemWidth: 10, itemHeight: 10 },
      grid: { left: 120, right: 16, top: 40, bottom: 24 },
      xAxis: { type: 'value', minInterval: 1, name: 'Requisitos', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: css('--muted') }, ...axis },
      yAxis: { type: 'category', inverse: true, data: data.coverageByCapability.map((c) => capName(c.capability)), ...axis, axisLabel: { color: css('--ink-2') } },
      series: GAP_STATES.map(([key, color]) => ({
        name: LABEL[key],
        type: 'bar',
        stack: 'g',
        barMaxWidth: 18,
        data: data.coverageByCapability.map((c) => c[key]),
        itemStyle: { color: css(color), borderColor: css('--surface'), borderWidth: 1 },
      })),
    })
    charts.push(gp)

    // Lighthouse: pages × categories, with the budget as a reference line (one axis, 0–100).
    const lhEl = $('exp-lighthouse')
    if (!exp.lighthouse.length) {
      lhEl.className = 'chart short empty'
      lhEl.setAttribute('data-testid', 'experience-empty')
      lhEl.textContent = 'No hay métricas de rendimiento en esta ejecución (la etapa "Rendimiento y carga" no se ejecutó).'
    } else {
      const cats = [
        ['Rendimiento', 'performance', '--series-1'],
        ['Accesibilidad', 'accessibility', '--series-2'],
        ['Buenas prácticas', 'bestPractices', '--series-3'],
        ['SEO', 'seo', '--series-4'],
      ]
      const lh = echarts.init(lhEl)
      lh.setOption({
        textStyle,
        tooltip: { ...tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
        legend: { top: 0, textStyle, icon: 'roundRect', itemWidth: 10, itemHeight: 10 },
        grid: { left: 36, right: 12, top: 52, bottom: 28 },
        xAxis: { type: 'category', data: exp.lighthouse.map((p) => PAGE_NAMES[p.page] ?? p.page), ...axis, axisLabel: { color: css('--muted'), interval: 0 }, splitLine: { show: false } },
        yAxis: { type: 'value', min: 0, max: 100, ...axis },
        series: cats.map(([name, key, color], i) => ({
          name,
          type: 'bar',
          barMaxWidth: 14,
          data: exp.lighthouse.map((p) => p[key]),
          itemStyle: { color: css(color), borderRadius: [3, 3, 0, 0] },
          ...(i === 0 ? { markLine: { symbol: 'none', silent: true, lineStyle: { color: css('--muted'), type: 'dashed' }, label: { formatter: `presupuesto ${exp.budget.performance}`, color: css('--muted'), position: 'insideStartTop' }, data: [{ yAxis: exp.budget.performance }] } } : {}),
        })),
      })
      charts.push(lh)
    }

    const trEl = $('exp-trend')
    const points = exp.trend.filter((r) => r.performance !== null)
    if (points.length < 2) {
      trEl.className = 'chart short empty'
      trEl.textContent = 'La evolución del rendimiento necesita al menos 2 ejecuciones con métricas.'
    } else {
      const tr = echarts.init(trEl)
      tr.setOption({
        textStyle,
        tooltip: { ...tooltip, trigger: 'axis' },
        grid: { left: 36, right: 16, top: 24, bottom: 28 },
        xAxis: { type: 'category', data: exp.trend.map((r) => r.label), ...axis, splitLine: { show: false } },
        yAxis: { type: 'value', name: 'Rendimiento medio', min: 0, max: 100, nameTextStyle: { color: css('--muted') }, ...axis },
        series: [{ type: 'line', data: exp.trend.map((r) => r.performance), connectNulls: true, symbolSize: 8, lineStyle: { width: 2, color: css('--brand') }, itemStyle: { color: css('--brand') } }],
      })
      charts.push(tr)
    }

    const secEl = $('sec-chart')
    if (!sec.ran) {
      secEl.className = 'chart short empty'
      secEl.setAttribute('data-testid', 'security-empty')
      secEl.textContent = 'No hay resultados de seguridad en esta ejecución (la etapa "Seguridad y cumplimiento" no se ejecutó).'
    } else {
      const sc = echarts.init(secEl)
      sc.setOption({
        textStyle,
        tooltip: { ...tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
        legend: { top: 0, textStyle, icon: 'roundRect', itemWidth: 10, itemHeight: 10 },
        grid: { left: 110, right: 16, top: 52, bottom: 24 },
        xAxis: { type: 'value', minInterval: 1, ...axis },
        yAxis: { type: 'category', inverse: true, data: Object.values(SRC), ...axis, axisLabel: { color: css('--ink-2') } },
        series: SEV.map(([key, name, color]) => ({
          name,
          type: 'bar',
          stack: 's',
          barMaxWidth: 20,
          data: Object.keys(SRC).map((k) => sec.bySource[k][key]),
          itemStyle: { color: css(color), borderColor: css('--surface'), borderWidth: 1 },
        })),
      })
      charts.push(sc)
    }

    const stEl = $('stab-chart')
    if (stab.runs.every((r) => r.flaky === 0)) {
      stEl.className = 'chart short empty'
      stEl.setAttribute('data-testid', 'stability-empty')
      stEl.textContent = `Ningún test ha sido inestable en las últimas ${stab.window} ejecuciones.`
    } else {
      const sb = echarts.init(stEl)
      sb.setOption({
        textStyle,
        tooltip: { ...tooltip, trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (p) => `${p[0].name}: ${pctText(p[0].value)} (${stab.runs[p[0].dataIndex].flaky} de ${stab.runs[p[0].dataIndex].executed})` },
        grid: { left: 44, right: 16, top: 16, bottom: 28 },
        xAxis: { type: 'category', data: stab.runs.map((r) => r.label), ...axis, splitLine: { show: false } },
        yAxis: { type: 'value', name: '% inestables', min: 0, nameTextStyle: { color: css('--muted') }, ...axis, axisLabel: { color: css('--muted'), formatter: (v) => `${v} %` } },
        series: [{
          type: 'bar',
          barMaxWidth: 28,
          data: stab.runs.map((r) => r.ratePct),
          itemStyle: { color: css('--warning'), borderRadius: [4, 4, 0, 0] },
        }],
      })
      charts.push(sb)
    }

    renderPortalCharts(textStyle, tooltip, axis)

    const agEl = $('agents-chart')
    if (totalActions === 0) {
      agEl.className = 'chart short empty'
      agEl.setAttribute('data-testid', 'agents-chart-empty')
      agEl.textContent = 'Los agentes todavía no han registrado actuaciones.'
    } else {
      const ag = echarts.init(agEl)
      ag.setOption({
        textStyle,
        tooltip: { ...tooltip, trigger: 'item', formatter: (p) => `${p.name}: ${p.value} actuaciones` },
        grid: { left: 140, right: 40, top: 8, bottom: 24 },
        xAxis: { type: 'value', minInterval: 1, ...axis },
        yAxis: { type: 'category', inverse: true, data: agents.byAgent.map((a) => a.name), ...axis, axisLabel: { color: css('--ink-2') } },
        series: [{
          type: 'bar',
          barMaxWidth: 22,
          data: agents.byAgent.map((a) => a.count),
          itemStyle: { color: css('--accent'), borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', color: css('--ink-2') },
        }],
      })
      charts.push(ag)
    }
  }

  // QA-071: the history by what triggered each run, and the detail of the one chosen.
  const EVENTS = [['', 'Todas'], ['push', 'Cada cambio (push)'], ['nocturna', 'Nocturna'], ['manual', 'Manual'], ['pull_request', 'Pull request'], ['local', 'Local'], ['sin-dato', 'Sin dato']]
  const EVENT_LABEL = { push: 'push', nocturna: 'nocturna', manual: 'manual', pull_request: 'pull request', local: 'local', 'sin-dato': 'sin dato' }
  const present = new Set(data.runs.map((r) => r.event))
  let eventFilter = ''
  let chosen = data.runs[0] && data.runs[0].runId
  $('event-filter').innerHTML = EVENTS.filter(([k]) => k === '' || present.has(k))
    .map(([k, label]) => `<button type="button" class="pill" data-event="${k}" aria-pressed="${k === ''}">${esc(label)}</button>`)
    .join('')
  $('event-filter').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-event]')
    if (!b) return
    eventFilter = b.dataset.event
    $('event-filter').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
    renderRuns()
  })
  const dateTime = (d) => new Date(d).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  const median = (xs) => {
    const sorted = [...xs].sort((a, b) => a - b)
    return sorted.length ? sorted[Math.ceil(sorted.length / 2) - 1] : 0
  }
  const runBadge = (r) => badge(r.status === 'passed' ? 'passed' : 'failed', r.status === 'passed' ? '✔ Verde' : '✖ Rojo')
  function renderRuns() {
    const list = data.runs.filter((r) => !eventFilter || r.event === eventFilter)
    const green = list.filter((r) => r.status === 'passed').length
    $('runs-kpis').innerHTML =
      kpi('Ejecuciones', String(list.length), null, eventFilter ? `de tipo ${EVENT_LABEL[eventFilter]}` : 'de todos los tipos') +
      kpi('En verde', list.length ? `${Math.round((green / list.length) * 100)} %` : '—', null, `${green} de ${list.length}`) +
      kpi('Duración mediana', list.length ? seconds(median(list.map((r) => r.durationMs))) : '—', null, 'de estas ejecuciones')
    $('runs-table').innerHTML =
      '<thead><tr><th>Ejecución</th><th>Fecha</th><th>Tipo</th><th>Resultado</th><th>Tests</th><th>Duración</th></tr></thead><tbody>' +
      list
        .map(
          (r) =>
            `<tr data-run="${esc(r.runId)}" data-event="${esc(r.event)}"${r.runId === chosen ? ' class="sel"' : ''}>` +
            `<td><button type="button" class="linklike" aria-pressed="${r.runId === chosen}">${esc(r.label)}</button></td>` +
            `<td>${esc(dateTime(r.startedAt))}</td><td><span class="badge skipped">${esc(EVENT_LABEL[r.event])}</span></td>` +
            `<td>${runBadge(r)}</td><td>${r.passed} / ${r.total}</td><td>${seconds(r.durationMs)}</td></tr>`,
        )
        .join('') +
      '</tbody>'
    renderRunDetail()
  }
  function renderRunDetail() {
    const r = data.runs.find((x) => x.runId === chosen)
    if (!r) {
      $('run-detail').innerHTML = '<p class="nodetail">Elige una ejecución.</p>'
      return
    }
    $('run-detail').innerHTML =
      `<h3>Ejecución ${esc(r.label)} ${runBadge(r)}</h3>` +
      `<p class="nodetail">${esc(dateTime(r.startedAt))} · ${esc(EVENT_LABEL[r.event])} · commit <code>${esc(r.sha)}</code> · ${seconds(r.durationMs)}` +
      `${r.workflowRunUrl ? ` · <a href="${esc(r.workflowRunUrl)}">ver en GitHub Actions</a>` : ''}</p>` +
      `<ol class="pipeline compact">${r.stages
        .map(
          (s) =>
            `<li class="stage ${s.status}"><div class="name">${esc(s.name)}</div><div class="dur">${esc(STAGE_LABEL[s.status])} ${
              s.status === 'passed' || s.status === 'failed' ? seconds(s.durationMs) : ''
            }</div></li>`,
        )
        .join('')}</ol>` +
      (r.failedCount
        ? `<p><b>Tests fallidos (${r.failedCount})</b></p><ul>${r.failedTests.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`
        : '<p class="nodetail">Ningún test falló en esta ejecución.</p>')
  }
  $('runs-table').addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-run]')
    if (!tr) return
    chosen = tr.dataset.run
    renderRuns()
  })
  renderRuns()

  // QA-072: typical duration, the slowest stage and the slowest tests.
  const avgByStage = data.stageTimeline.stages.map((s, i) => ({
    name: s.name,
    ms: data.stageTimeline.runs.reduce((n, r) => n + r.byStage[i], 0) / Math.max(1, data.stageTimeline.runs.length),
  }))
  const slowestStage = [...avgByStage].sort((a, b) => b.ms - a.ms)[0]
  $('times-kpis').innerHTML =
    kpi('Mediana (p50)', seconds(data.durations.p50Ms), null, `en ${data.durations.runs} ejecuciones`) +
    kpi('Percentil 95', seconds(data.durations.p95Ms), null, 'solo 1 de cada 20 tarda más') +
    kpi('Etapa más lenta', slowestStage ? slowestStage.name : '—', null, slowestStage ? `${seconds(Math.round(slowestStage.ms))} de media` : '')
  $('slowest').innerHTML = data.slowest.length
    ? table(['Test', 'Tipo', 'Duración'], data.slowest.map((t) => [esc(t.title), esc(t.kind), seconds(t.durationMs)]))
    : '<p class="nodetail">Sin tests en esta ejecución.</p>'
  $('stage-timeline-table').innerHTML = table(
    ['Ejecución', ...data.stageTimeline.stages.map((s) => s.name), 'Total'],
    data.stageTimeline.runs.map((r) => [esc(r.label), ...r.byStage.map(seconds), seconds(r.totalMs)]),
  )
  $('pyramid-table').innerHTML = table(['Tipología', 'Pruebas'], data.pyramid.map((p) => [esc(p.kind), p.count]))
  $('success-table').innerHTML = table(['Ejecución', '% en verde (10 anteriores)'], data.successTrend.map((r) => [esc(r.label), `${r.pct} %`]))
  $('blocking-table').innerHTML = table(['Ejecución', 'Hallazgos que bloquean'], data.successTrend.map((r) => [esc(r.label), r.blocking]))

  function renderPortalCharts(textStyle, tooltip, axis) {
    const labels = data.successTrend.map((r) => r.label)
    const sc = echarts.init($('success-trend'))
    sc.setOption({
      textStyle,
      tooltip: { ...tooltip, trigger: 'axis', valueFormatter: (v) => `${v} %` },
      grid: { left: 48, right: 16, top: 16, bottom: 28 },
      xAxis: { type: 'category', data: labels, ...axis, splitLine: { show: false } },
      yAxis: { type: 'value', min: 0, max: 100, ...axis, axisLabel: { color: css('--muted'), formatter: (v) => `${v} %` } },
      series: [{ type: 'line', data: data.successTrend.map((r) => r.pct), symbolSize: 6, areaStyle: { opacity: 0.12, color: css('--series-1') }, lineStyle: { width: 2, color: css('--series-1') }, itemStyle: { color: css('--series-1') } }],
    })
    charts.push(sc)

    const bk = echarts.init($('blocking-trend'))
    bk.setOption({
      textStyle,
      tooltip: { ...tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: 36, right: 16, top: 16, bottom: 28 },
      xAxis: { type: 'category', data: labels, ...axis, splitLine: { show: false } },
      yAxis: { type: 'value', minInterval: 1, ...axis },
      series: [{ type: 'bar', barMaxWidth: 18, data: data.successTrend.map((r) => r.blocking), itemStyle: { color: css('--critical'), borderRadius: [3, 3, 0, 0] } }],
    })
    charts.push(bk)

    const palette = ['--series-1', '--series-2', '--series-3', '--series-4', '--brand', '--accent', '--skipped']
    const tl = echarts.init($('stage-timeline'))
    tl.setOption({
      textStyle,
      tooltip: { ...tooltip, trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => seconds(v) },
      legend: { top: 0, textStyle, icon: 'roundRect', itemWidth: 10, itemHeight: 10 },
      grid: { left: 64, right: 16, top: 56, bottom: 28 },
      xAxis: { type: 'category', data: data.stageTimeline.runs.map((r) => r.label), ...axis, splitLine: { show: false } },
      yAxis: { type: 'value', ...axis, axisLabel: { color: css('--muted'), formatter: (v) => seconds(v) } },
      series: data.stageTimeline.stages.map((s, i) => ({
        name: s.name,
        type: 'bar',
        stack: 't',
        barMaxWidth: 26,
        data: data.stageTimeline.runs.map((r) => r.byStage[i]),
        itemStyle: { color: css(palette[i % palette.length]), borderColor: css('--surface'), borderWidth: 1 },
        ...(i === 0
          ? {
              markLine: {
                symbol: 'none',
                silent: true,
                lineStyle: { color: css('--muted'), type: 'dashed' },
                label: { color: css('--ink-2'), position: 'insideEndTop', formatter: (p) => `${p.name} ${seconds(p.value)}` },
                data: [
                  { name: 'p50', yAxis: data.durations.p50Ms },
                  { name: 'p95', yAxis: data.durations.p95Ms },
                ],
              },
            }
          : {}),
      })),
    })
    charts.push(tl)

    const py = echarts.init($('pyramid'))
    py.setOption({
      textStyle,
      tooltip: { ...tooltip, trigger: 'item', formatter: (p) => `${p.name}: ${p.value} pruebas` },
      grid: { left: 110, right: 48, top: 8, bottom: 24 },
      xAxis: { type: 'value', minInterval: 1, ...axis },
      yAxis: { type: 'category', inverse: true, data: data.pyramid.map((p) => p.kind), ...axis, axisLabel: { color: css('--ink-2') } },
      series: [{ type: 'bar', barMaxWidth: 20, data: data.pyramid.map((p) => p.count), itemStyle: { color: css('--brand'), borderRadius: [0, 4, 4, 0] }, label: { show: true, position: 'right', color: css('--ink-2') } }],
    })
    charts.push(py)
  }

  // QA-069: tabs. The tab lives in the URL (#tiempos) so it can be linked; charts are resized once visible.
  const TABS = [...document.querySelectorAll('[role="tab"]')].map((t) => t.dataset.tab)
  function showTab(fromHash) {
    const wanted = location.hash.slice(1)
    const tab = TABS.includes(wanted) ? wanted : 'resumen'
    document.querySelectorAll('[role="tab"]').forEach((t) => {
      const on = t.dataset.tab === tab
      t.setAttribute('aria-selected', String(on))
      t.tabIndex = on ? 0 : -1
    })
    document.querySelectorAll('[role="tabpanel"]').forEach((p) => (p.hidden = p.id !== `p-${tab}`))
    charts.forEach((c) => c.resize())
    if (fromHash) window.scrollTo(0, 0)
  }
  $('tabs').addEventListener('click', (e) => {
    const t = e.target.closest('[role="tab"]')
    if (t) location.hash = t.dataset.tab
  })
  $('tabs').addEventListener('keydown', (e) => {
    const i = TABS.indexOf(document.activeElement.dataset.tab)
    if (i < 0 || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length
    location.hash = TABS[next]
    $(`t-${TABS[next]}`).focus()
  })
  window.addEventListener('hashchange', () => showTab(true))

  renderInsights()
  render()
  showTab(false)
  window.addEventListener('resize', () => charts.forEach((c) => c.resize()))
  const redraw = () => {
    renderInsights()
    render()
    charts.forEach((c) => c.resize())
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw)
  window.addEventListener('qal-theme', redraw)
})()
