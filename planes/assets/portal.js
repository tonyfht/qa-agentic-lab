// Shared bar of the portal (QA-068): the three areas (Calidad, Planes de prueba, Agentes), the run on screen and the
// theme. Loaded right after <body> so the saved theme applies before any chart is drawn. Reads window.QAL_PORTAL
// (assets/portal-data.js); a test plan manager built on its own (`npm run plans`) links to the published site instead.
;(function () {
  const PUBLIC = 'https://tonyfht.github.io/qa-agentic-lab/'
  const THEME_KEY = 'qal-theme'
  const P = window.QAL_PORTAL || { standalone: true }
  const area = document.documentElement.dataset.area
  const root = P.root || ''
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved
  } catch {
    /* storage blocked: follow the system theme */
  }

  const href = {
    calidad: P.standalone ? PUBLIC : `${root}index.html`,
    planes: P.standalone ? 'index.html' : `${root}planes/index.html`,
    agentes: P.standalone ? `${PUBLIC}agentes.html` : `${root}agentes.html`,
  }
  const areas = [
    ['calidad', 'Calidad'],
    ...(P.standalone || P.plans ? [['planes', 'Planes de prueba']] : []),
    ['agentes', 'Agentes'],
  ]
  const external = (id) => P.standalone && id !== area
  const links = areas
    .map(
      ([id, name]) =>
        `<a href="${href[id]}" class="pb-area pb-${id}"${id === area ? ' aria-current="page"' : ''}${
          external(id) ? ' title="Abre el portal publicado"' : ''
        }><span class="pb-dot" aria-hidden="true"></span>${name}${external(id) ? ' <span aria-hidden="true">↗</span>' : ''}</a>`,
    )
    .join('')

  const VERDICT = { si: ['ok', '✔'], reservas: ['warn', '⚠'], no: ['bad', '✖'] }
  const run = P.run
  const runInfo = run
    ? `<span class="pb-meta">Ejecución ${
        run.workflowRunUrl ? `<a href="${esc(run.workflowRunUrl)}"><b>${esc(run.label)}</b></a>` : `<b>${esc(run.label)}</b>`
      } · <code>${esc(run.branch)}</code> · <code>${esc(run.sha)}</code></span>` +
      `<span class="pb-chip" data-testid="run-event">${esc(run.eventLabel)}</span>` +
      `<span class="pb-chip ${VERDICT[run.verdict][0]}" data-testid="run-verdict">${VERDICT[run.verdict][1]} ${esc(run.verdictTitle)}</span>`
    : ''

  const bar = document.createElement('header')
  bar.className = 'portal-bar'
  bar.innerHTML =
    `<div class="pb-in"><a class="pb-brand" href="${href.calidad}"><img src="assets/logo.svg" alt="QA Agentic Lab"></a>` +
    `<nav class="pb-areas" aria-label="Áreas del portal">${links}</nav>` +
    `<div class="pb-run">${runInfo}<button type="button" class="pb-theme" id="theme" aria-label="Cambiar tema" title="Cambiar tema">◐</button></div></div>`
  document.body.prepend(bar)

  bar.querySelector('.pb-theme').addEventListener('click', () => {
    const doc = document.documentElement
    const dark = doc.dataset.theme ? doc.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
    doc.dataset.theme = dark ? 'light' : 'dark'
    try {
      localStorage.setItem(THEME_KEY, doc.dataset.theme)
    } catch {
      /* storage blocked: the change lasts until the page closes */
    }
    window.dispatchEvent(new Event('qal-theme'))
  })
})()
