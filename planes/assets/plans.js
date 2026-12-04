// Test plan manager (QA-061, QA-062, QA-063, QA-064). Reads window.QAL_PLANS; no libraries, no network.
;(function () {
  const D = window.QAL_PLANS
  const $ = (id) => document.getElementById(id)
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const TYP = Object.fromEntries(D.typologies.map((t) => [t.id, t]))
  const NAMES = Object.fromEntries(D.typologies.map((t) => [t.id, t.name]))
  const STATE = { generado: 'Generado por IA', revisado: 'Revisado', aprobado: 'Aprobado' }
  const tc = (t) => `style="--tc: var(--t-${t})"`

  // ----- Navigation: one view at a time, driven by the hash -----
  const VIEWS = ['resumen', 'estrategia', 'mapa', 'planes', 'ciclos', 'cobertura']
  function show() {
    const [view, arg] = (location.hash.slice(1) || 'resumen').split('/')
    const current = VIEWS.includes(view) ? view : 'resumen'
    for (const v of VIEWS) $(`view-${v}`).hidden = v !== current
    document.querySelectorAll('#nav a').forEach((a) => (a.dataset.view === current ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
    if (current === 'planes' && arg && TYP[arg]) setTypology(arg)
  }
  window.addEventListener('hashchange', show)

  // ----- Header and summary -----
  const ex = D.exploration
  const approved = D.cases.filter((c) => c.estado === 'aprobado').length
  $('app-meta').textContent = `${D.app} · ${D.url}`
  $('origin').textContent = `Generado por el Estratega de pruebas en caja negra · ${ex.minutos} min · ${ex.herramienta}`
  const cov = D.coverage
  const tiles = [
    ['Pantallas descubiertas', D.map.pantallas.length, `${D.map.flujos.length} flujos, ${D.map.roles.length} roles`],
    ['Casos de prueba', D.cases.length, `${D.typologies.length} tipologías`],
    ['Aprobados por una persona', approved, `${D.cases.length - approved} pendientes de revisión`],
    ['Tiempo de exploración', `${ex.minutosExploracion ?? ex.minutos} min`, `${ex.minutos} min con la redacción`],
  ]
  if (cov) tiles.push(['Requisitos descubiertos', `${cov.discovered.length}/${cov.total}`, 'sin leer la documentación'])
  $('tiles').innerHTML = tiles
    .map(([l, v, h]) => `<div class="tile"><div class="label">${esc(l)}</div><div class="value">${esc(v)}</div><div class="hint">${esc(h)}</div></div>`)
    .join('')
  $('howto').innerHTML = [
    ['Explorar', 'Recorre la aplicación con el navegador como un usuario: pantallas, formularios, errores.'],
    ['Mapear', 'Anota cada pantalla, sus reglas, los flujos y los roles.'],
    ['Analizar riesgos', 'Impacto × probabilidad por módulo, en lenguaje de negocio.'],
    ['Escribir los planes', 'Un plan por tipología, cada caso paso a paso con su resultado esperado.'],
    ['Revisar y aprobar', 'Una persona valida cada caso. La IA propone; el equipo decide.'],
  ]
    .map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`)
    .join('')
  $('typologies').innerHTML = D.typologies
    .map(
      (t) =>
        `<button type="button" class="typology" ${tc(t.id)} data-typology="${t.id}"><div class="n">${t.count}</div><div class="name">${esc(t.name)}</div><div class="p">${esc(t.purpose)}</div><div class="who">Lo ejecuta: ${esc(t.runBy)}</div></button>`,
    )
    .join('')
  $('typologies').addEventListener('click', (e) => {
    const b = e.target.closest('[data-typology]')
    if (b) location.hash = `planes/${b.dataset.typology}`
  })

  // ----- Strategy -----
  $('strategy').innerHTML = D.strategy.html
  $('toc').innerHTML = D.strategy.headings
    .filter((h) => h.level <= 3 && h.level > 1)
    .map((h) => `<li class="l${h.level}"><a href="#estrategia" data-target="${h.id}">${esc(h.text)}</a></li>`)
    .join('')
  $('toc').addEventListener('click', (e) => {
    const a = e.target.closest('[data-target]')
    if (!a) return
    e.preventDefault()
    document.getElementById(a.dataset.target)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  })

  // ----- Map -----
  const screenName = Object.fromEntries(D.map.pantallas.map((s) => [s.id, s.nombre]))
  $('flows').innerHTML = D.map.flujos
    .map(
      (f) =>
        `<li class="flow"><b>${esc(f.nombre)}</b><div class="chain">${f.pantallas
          .map((p) => `<span class="step">${esc(screenName[p] ?? p)}</span>`)
          .join('<span class="arrow" aria-hidden="true">→</span>')}</div></li>`,
    )
    .join('')
  $('roles').innerHTML = D.map.roles.map((r) => `<li><b>${esc(r.nombre)}</b>${r.descripcion ? ` · ${esc(r.descripcion)}` : ''}</li>`).join('')
  $('screens').innerHTML = D.map.pantallas
    .map((s) => {
      const n = D.cases.filter((c) => c.pantalla === s.id).length
      return `<article class="screen">${s.captura ? `<img src="${esc(s.captura)}" alt="Captura de la pantalla ${esc(s.nombre)}" loading="lazy">` : ''}
        <div class="body"><b>${esc(s.nombre)}</b> <code>${esc(s.ruta)}</code><div>${esc(s.descripcion ?? '')}</div>
        ${(s.reglas ?? []).length ? `<ul>${s.reglas.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
        <div style="margin-top:6px;color:var(--ink-2)">${n} caso(s) nacen aquí</div></div></article>`
    })
    .join('')

  // ----- Plans and cases -----
  const filter = { typology: '', prioridad: '', modulo: '', estado: '', texto: '' }
  let selected = null
  $('typology-filter').innerHTML =
    `<button type="button" class="chip" data-t="" aria-pressed="true">Todas</button>` +
    D.typologies.map((t) => `<button type="button" class="chip" data-t="${t.id}" aria-pressed="false">${esc(t.name)}</button>`).join('')
  const modules = [...new Set(D.cases.map((c) => c.modulo))].sort()
  $('f-modulo').innerHTML += modules.map((m) => `<option>${esc(m)}</option>`).join('')
  function setTypology(t) {
    filter.typology = t
    document.querySelectorAll('#typology-filter .chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === t)))
    renderCases()
  }
  $('typology-filter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]')
    if (b) setTypology(b.dataset.t)
  })
  for (const k of ['prioridad', 'modulo', 'estado']) $(`f-${k}`).addEventListener('change', (e) => ((filter[k] = e.target.value), renderCases()))
  $('f-texto').addEventListener('input', (e) => ((filter.texto = e.target.value.toLowerCase()), renderCases()))

  const filtered = () =>
    D.cases.filter(
      (c) =>
        (!filter.typology || c.tipologia === filter.typology) &&
        (!filter.prioridad || c.prioridad === filter.prioridad) &&
        (!filter.modulo || c.modulo === filter.modulo) &&
        (!filter.estado || c.estado === filter.estado) &&
        (!filter.texto || JSON.stringify(c).toLowerCase().includes(filter.texto)),
    )

  function renderCases() {
    const list = filtered()
    $('case-count').textContent = `${list.length} caso(s)${filter.typology ? ` de ${NAMES[filter.typology]}` : ''}`
    if (!list.find((c) => c.id === selected)) selected = list[0]?.id ?? null
    $('case-list').innerHTML = list.length
      ? list
          .map(
            (c) =>
              `<button type="button" class="case-row" ${tc(c.tipologia)} data-id="${c.id}" aria-current="${c.id === selected}"><span class="id">${c.id}</span><span class="t">${esc(c.titulo)}</span><span class="badge ${c.estado}">${c.prioridad}</span></button>`,
          )
          .join('')
      : '<p style="padding:14px">Ningún caso cumple los filtros.</p>'
    renderDetail()
  }
  $('case-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]')
    if (!b) return
    selected = b.dataset.id
    document.querySelectorAll('.case-row').forEach((r) => r.setAttribute('aria-current', String(r.dataset.id === selected)))
    renderDetail()
  })

  function renderDetail() {
    const c = D.cases.find((x) => x.id === selected)
    if (!c) return ($('case-detail').innerHTML = '')
    const list = (title, items) => (items?.length ? `<h3>${title}</h3><ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '')
    const steps = c.pasos.length
      ? `<h3>Pasos</h3><div class="table-wrap"><table class="steps"><thead><tr><th scope="col">#</th><th scope="col">Paso</th><th scope="col">Resultado esperado</th></tr></thead><tbody>${c.pasos
          .map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.paso)}</td><td>${esc(s.esperado)}</td></tr>`)
          .join('')}</tbody></table></div>`
      : ''
    const gov = ['generado', 'revisado', 'aprobado']
      .map((s, i) => {
        const on = gov_index(c.estado) >= i
        const who = s === 'revisado' ? c.revisado_por : s === 'aprobado' ? c.aprobado_por : 'Estratega de pruebas'
        return `<span class="${on ? 'on' : ''}">${STATE[s]}${on && who ? ` (${esc(who)})` : ''}</span>`
      })
      .join('<span aria-hidden="true">→</span>')
    $('case-detail').innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="badge typ" ${tc(c.tipologia)}>${esc(NAMES[c.tipologia])}</span><span class="badge ${c.estado}">${STATE[c.estado]}</span></div>
      <h2>${c.id} · ${esc(c.titulo)}</h2>
      <dl class="meta-grid">
        <div><dt>Prioridad</dt><dd>${c.prioridad}</dd></div>
        <div><dt>Módulo</dt><dd>${esc(c.modulo)}</dd></div>
        <div><dt>Técnica</dt><dd>${esc(c.tecnica)}</dd></div>
        <div><dt>Descubierto en</dt><dd>${esc(c.pantallaNombre)}</dd></div>
        ${c.rol ? `<div><dt>Rol</dt><dd>${esc(c.rol)}</dd></div>` : ''}
        <div><dt>Riesgo si falla</dt><dd>${esc(c.riesgo)}</dd></div>
      </dl>
      ${list('Precondiciones', c.precondiciones)}
      ${list('Datos de prueba', c.datos)}
      ${dataTable(c)}
      ${c.mision ? `<h3>Misión</h3><p>${esc(c.mision)}</p>` : ''}
      ${c.duracion ? `<h3>Duración</h3><p>${esc(c.duracion)}</p>` : ''}
      ${list('Ideas para explorar', c.ideas)}
      ${steps}
      ${list('Criterios de aceptación', c.criterios)}
      <div class="gov" aria-label="Gobierno del caso">${gov}</div>`
  }
  const gov_index = (s) => ['generado', 'revisado', 'aprobado'].indexOf(s)

  // Test data written as a table (decision tables, boundary values): shown as a table, under the data list if any.
  function dataTable(c) {
    const t = c.datosTabla
    if (!t) return ''
    const head = t.cabecera.map((h) => `<th scope="col">${esc(h)}</th>`).join('')
    const rows = t.filas.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')
    const title = c.datos.length ? '' : '<h3>Datos de prueba</h3>'
    return `${title}<div class="table-wrap"><table class="data-table" data-testid="case-data-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`
  }

  function download(name, text) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
    a.download = name
    document.body.appendChild(a)
    a.click()
    setTimeout(() => (URL.revokeObjectURL(a.href), a.remove()), 0)
  }
  $('export-cases').addEventListener('click', () =>
    download(`casos-${filter.typology || 'todos'}.csv`, window.QalCsv.casesCsv(filtered(), NAMES)),
  )

  // ----- Run cycles (browser storage, a demo) -----
  const KEY = 'qal-plans-cycles'
  const load = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || '[]')
    } catch {
      return []
    }
  }
  const save = (cycles) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(cycles))
    } catch {
      /* private mode: the cycle lives until the page closes */
    }
  }
  let cycles = load()
  $('cycle-typology').innerHTML = D.typologies.map((t) => `<option value="${t.id}">${esc(t.name)} (${t.count})</option>`).join('')
  $('cycle-name').addEventListener('input', () => ($('cycle-error').textContent = ''))
  $('new-cycle').addEventListener('submit', (e) => {
    e.preventDefault()
    const name = $('cycle-name').value.trim()
    if (!name) return ($('cycle-error').textContent = 'Pon un nombre al ciclo.')
    cycles.unshift({ id: String(Date.now()), name, typology: $('cycle-typology').value, created: new Date().toISOString(), results: {} })
    save(cycles)
    $('cycle-name').value = ''
    renderCycles()
  })
  const RESULTS = [
    ['pasa', 'Pasa'],
    ['falla', 'Falla'],
    ['bloqueado', 'Bloqueado'],
  ]
  function renderCycles() {
    $('cycles').innerHTML = cycles.length
      ? cycles
          .map((cy) => {
            const cases = D.cases.filter((c) => c.tipologia === cy.typology)
            const count = (r) => cases.filter((c) => cy.results[c.id]?.result === r).length
            const done = count('pasa') + count('falla') + count('bloqueado')
            const pct = (n) => (cases.length ? (100 * n) / cases.length : 0)
            return `<section class="cycle" data-cycle="${cy.id}" aria-label="Ciclo ${esc(cy.name)}">
            <div class="cycle-head"><h2>${esc(cy.name)}</h2><div style="display:flex;gap:6px">
              <button type="button" class="btn" data-export="${cy.id}">Exportar resultados</button>
              <button type="button" class="btn" data-delete="${cy.id}">Borrar ciclo</button></div></div>
            <div class="progress" aria-hidden="true"><span class="pasa" style="width:${pct(count('pasa'))}%"></span><span class="falla" style="width:${pct(count('falla'))}%"></span><span class="bloqueado" style="width:${pct(count('bloqueado'))}%"></span></div>
            <div class="summary" role="status" data-testid="cycle-summary">${done} de ${cases.length} ejecutados · ${count('pasa')} pasa · ${count('falla')} falla · ${count('bloqueado')} bloqueado</div>
            ${cases
              .map((c) => {
                const r = cy.results[c.id] || {}
                return `<div class="run-row" data-case="${c.id}"><span class="id">${c.id}</span><span>${esc(c.titulo)}</span>
                <div class="results" role="group" aria-label="Resultado de ${c.id}">${RESULTS.map(
                  ([v, l]) => `<button type="button" data-r="${v}" aria-pressed="${r.result === v}">${l}</button>`,
                ).join('')}</div>
                <label class="comment"><span class="skip">Comentario de ${c.id}</span><input data-comment value="${esc(r.comment || '')}" placeholder="Comentario (opcional)"></label></div>`
              })
              .join('')}
          </section>`
          })
          .join('')
      : '<p class="lead">Todavía no hay ciclos. Crea uno para ejecutar un plan.</p>'
  }
  $('cycles').addEventListener('click', (e) => {
    const cy = cycles.find((x) => x.id === e.target.closest('[data-cycle]')?.dataset.cycle)
    if (!cy) return
    if (e.target.dataset.export) {
      const cases = D.cases.filter((c) => c.tipologia === cy.typology)
      return download(`ciclo-${cy.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.csv`, window.QalCsv.cycleCsv(cases, NAMES, cy.results))
    }
    if (e.target.dataset.delete) {
      cycles = cycles.filter((x) => x !== cy)
      save(cycles)
      return renderCycles()
    }
    const b = e.target.closest('[data-r]')
    if (!b) return
    const id = b.closest('[data-case]').dataset.case
    const prev = cy.results[id] || {}
    cy.results[id] = { ...prev, result: prev.result === b.dataset.r ? undefined : b.dataset.r }
    save(cycles)
    renderCycles()
    document.querySelector(`[data-cycle="${cy.id}"] [data-case="${id}"] [data-r="${b.dataset.r}"]`)?.focus()
  })
  $('cycles').addEventListener('change', (e) => {
    if (!e.target.matches('[data-comment]')) return
    const cy = cycles.find((x) => x.id === e.target.closest('[data-cycle]').dataset.cycle)
    const id = e.target.closest('[data-case]').dataset.case
    cy.results[id] = { ...(cy.results[id] || {}), comment: e.target.value }
    save(cycles)
  })

  // ----- Coverage -----
  function renderCoverage() {
    if (!cov) return ($('coverage').innerHTML = '<p class="lead">No hay correspondencia de cobertura.</p>')
    const pct = Math.round((100 * cov.discovered.length) / Math.max(cov.total, 1))
    const CAP = { storefront: 'Escaparate', catalog: 'Catálogo', cart: 'Carrito', promotions: 'Promociones', checkout: 'Compra y pago', orders: 'Pedidos', account: 'Cuenta' }
    const caps = cov.scope.map((id) => {
      const d = cov.discovered.filter((r) => r.capability === id).length
      const m = cov.missed.filter((r) => r.capability === id).length
      return { cap: CAP[id] ?? id, d, t: d + m }
    })
    $('coverage').innerHTML = `
      <div class="cov-grid">
        <div class="panel"><div class="big">${cov.discovered.length} de ${cov.total}</div>
          <div>requisitos funcionales descubiertos (${pct} %), sin leer ninguna especificación.</div>
          <p style="font-size:13px;color:var(--ink-2)">Correspondencia preparada por ${esc(cov.preparadoPor)} el ${esc(cov.fecha)} · ${
            cov.revisadoPor ? `revisada por ${esc(cov.revisadoPor)}` : 'pendiente de revisión por una persona'
          }. Los requisitos no funcionales (accesibilidad, rendimiento, seguridad) no se descubren navegando y quedan fuera.</p></div>
        <div class="panel"><b>Por capacidad</b>${caps
          .map(
            (c) =>
              `<div class="cap">${esc(c.cap)} · ${c.d}/${c.t}<div class="bar" role="img" aria-label="${esc(c.cap)}: ${c.d} de ${c.t}"><span style="width:${c.t ? (100 * c.d) / c.t : 0}%"></span></div></div>`,
          )
          .join('')}</div>
      </div>
      <h2>Lo que se le escapó, y por qué</h2>
      <div class="panel" data-testid="missed">${
        cov.missed.length
          ? cov.missed.map((r) => `<div class="req"><code>${r.id}</code> ${esc(r.title)}<div class="why">${esc(r.reason)}</div></div>`).join('')
          : 'Nada: descubrió todos los requisitos del alcance.'
      }</div>
      <h2>Lo que descubrió</h2>
      <div class="panel">${cov.discovered
        .map((r) => `<div class="req"><code>${r.id}</code> ${esc(r.title)} <span class="why">· ${r.cases.join(', ')}</span></div>`)
        .join('')}</div>`
  }

  renderCases()
  renderCycles()
  renderCoverage()
  show()
})()
