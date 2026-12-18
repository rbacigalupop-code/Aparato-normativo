// ─────────────────────────────────────────────────────────────────────────────
// elevaciones.js — Vistas frontales (elevaciones) SVG paramétricas de puertas y
// ventanas, para la pestaña y el informe. Funciones PURAS que devuelven un string
// SVG a escala (conserva la proporción ancho/alto reales) con cotas y etiqueta.
//
// Pensadas para el informe (fondo claro): trazos oscuros, relleno tenue. Sin
// dependencias ni estado. Tests: src/__tests__/elevaciones.test.js
// ─────────────────────────────────────────────────────────────────────────────

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Geometría común: área de dibujo de alto fijo H_DIBUJO, ancho proporcional a la
// relación de aspecto real; márgenes para las cotas. Devuelve coordenadas del
// rectángulo del elemento y el tamaño del lienzo.
function layout(anchoM, altoM, hDibujo = 230) {
  const aw = Math.max(0.1, Number(anchoM) || 0.9)
  const ah = Math.max(0.1, Number(altoM) || 2.0)
  const mL = 46, mR = 16, mT = 16, mB = 42   // márgenes (cotas a la izquierda y abajo)
  const h = hDibujo
  const w = Math.max(40, h * (aw / ah))       // ancho del elemento, a escala
  return { aw, ah, w, h, mL, mR, mT, mB, W: mL + w + mR, H: mT + h + mB, x: mL, y: mT }
}

// Línea de cota con topes y texto (horizontal u vertical).
function cota({ x1, y1, x2, y2, texto, vertical }) {
  const tick = 4
  const t1 = vertical
    ? `<line x1="${x1 - tick}" y1="${y1}" x2="${x1 + tick}" y2="${y1}" />`
    : `<line x1="${x1}" y1="${y1 - tick}" x2="${x1}" y2="${y1 + tick}" />`
  const t2 = vertical
    ? `<line x1="${x2 - tick}" y1="${y2}" x2="${x2 + tick}" y2="${y2}" />`
    : `<line x1="${x2}" y1="${y2 - tick}" x2="${x2}" y2="${y2 + tick}" />`
  const tx = vertical ? x1 - 8 : (x1 + x2) / 2
  const ty = vertical ? (y1 + y2) / 2 : y1 + 15
  const rot = vertical ? ` transform="rotate(-90 ${tx} ${ty})"` : ''
  return `<g stroke="#94a3b8" stroke-width="1" fill="none">
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />${t1}${t2}</g>
    <text x="${tx}" y="${ty}"${rot} text-anchor="middle" font-size="10" fill="#475569" stroke="none">${esc(texto)}</text>`
}

/**
 * Elevación frontal de una PUERTA.
 * @param {object} o
 *   anchoM, altoM  dimensiones reales (m)
 *   color          color del material de la hoja (ej. HOJAS[].color)
 *   vidriada       true si la hoja tiene paño vidriado
 *   bisagras       'izq' | 'der' (lado de bisagras; la manilla va al lado opuesto)
 *   etiqueta       texto corto bajo el dibujo (ej. nombre de la hoja)
 * @returns {string} SVG
 */
export function elevacionPuertaSVG({ anchoM, altoM, color = '#a16207', vidriada = false, bisagras = 'izq', etiqueta = '', maxAlturaPx = null } = {}) {
  const L = layout(anchoM, altoM)
  const { x, y, w, h } = L
  const marco = Math.max(5, Math.min(14, w * 0.09))   // ancho visible del marco
  const hx = x + marco, hy = y + marco, hw = w - 2 * marco, hh = h - 2 * marco  // hoja
  const ladoManilla = bisagras === 'der' ? 'izq' : 'der'
  const manX = ladoManilla === 'der' ? hx + hw - marco * 0.9 : hx + marco * 0.9
  // Arco de abatimiento (cuarto de círculo) desde el canto de bisagras.
  const bisX = bisagras === 'der' ? hx + hw : hx
  const arcEndX = bisagras === 'der' ? hx + hw - hw : hx + hw
  const sweep = bisagras === 'der' ? 0 : 1
  const r = hw
  const arco = `<path d="M ${bisX} ${hy + hh} L ${bisX} ${hy} A ${r} ${r} 0 0 ${sweep} ${arcEndX} ${hy + hh} Z"
      fill="none" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="4 4" />`
  // Panel vidriado (tercio superior) o panel de tablero.
  const panel = vidriada
    ? `<rect x="${hx + marco * 0.7}" y="${hy + marco * 0.7}" width="${hw - marco * 1.4}" height="${hh * 0.45}" fill="#dbeafe" stroke="#60a5fa" stroke-width="1" rx="2" />`
    : `<rect x="${hx + marco * 0.8}" y="${hy + marco * 0.8}" width="${hw - marco * 1.6}" height="${hh - marco * 1.6}" fill="none" stroke="${esc(color)}" stroke-opacity="0.5" stroke-width="1" rx="2" />`
  return `<svg viewBox="0 0 ${L.W} ${L.H + (etiqueta ? 16 : 0)}" xmlns="http://www.w3.org/2000/svg" role="img" width="100%" style="max-width:${L.W}px;height:auto${maxAlturaPx ? `;max-height:${maxAlturaPx}px` : ''};display:block">
  ${arco}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f1f5f9" stroke="#475569" stroke-width="1.5" />
  <rect x="${hx}" y="${hy}" width="${hw}" height="${hh}" fill="${esc(color)}" fill-opacity="0.28" stroke="${esc(color)}" stroke-width="1.5" />
  ${panel}
  <circle cx="${manX}" cy="${hy + hh / 2}" r="${Math.max(2.2, marco * 0.28)}" fill="#334155" />
  ${cota({ x1: x, y1: y + h + 20, x2: x + w, y2: y + h + 20, texto: `${(L.aw).toFixed(2)} m` })}
  ${cota({ x1: x - 22, y1: y, x2: x - 22, y2: y + h, texto: `${(L.ah).toFixed(2)} m`, vertical: true })}
  ${etiqueta ? `<text x="${L.W / 2}" y="${L.H + 11}" text-anchor="middle" font-size="10" fill="#64748b">${esc(etiqueta)}</text>` : ''}
</svg>`
}

// Color de marco según material mencionado en el nombre (Al / PVC / madera).
export function colorMarcoDeNombre(nombre = '') {
  const n = String(nombre).toLowerCase()
  if (n.includes('pvc')) return '#e5e7eb'
  if (n.includes('mader')) return '#b45309'
  if (n.includes('al') || n.includes('alumin')) return '#9ca3af'
  return '#9ca3af'
}

// Tipo de vidrio (monolítico / DVH / TVH) desde el nombre, para el dibujo.
export function tipoVidrioDeNombre(nombre = '') {
  const n = String(nombre).toLowerCase()
  if (n.includes('tvh') || n.includes('triple')) return 'TVH'
  if (n.includes('dvh') || n.includes('doble') || n.includes('termopanel')) return 'DVH'
  return 'monolítico'
}

/**
 * Elevación frontal de una VENTANA.
 * @param {object} o
 *   anchoM, altoM  dimensiones reales (m)
 *   nPanos         n° de paños lado a lado (≥1)
 *   tipoVidrio     'monolítico' | 'DVH' | 'TVH' (dibuja 1/2/3 líneas de vidrio)
 *   colorMarco     color del perfil (ver colorMarcoDeNombre)
 *   marcoB         ancho visible del marco/montante (m)
 *   etiqueta       texto corto bajo el dibujo
 * @returns {string} SVG
 */
export function elevacionVentanaSVG({ anchoM, altoM, nPanos = 1, tipoVidrio = 'DVH', colorMarco = '#9ca3af', marcoB = 0.06, etiqueta = '', maxAlturaPx = null } = {}) {
  const L = layout(anchoM, altoM)
  const { x, y, w, h } = L
  const n = Math.max(1, Math.round(Number(nPanos) || 1))
  // Marco perimetral + montantes, a escala (px por metro = w/anchoReal).
  const pxM = w / L.aw
  const b = Math.max(4, Math.min(w / (n + 1) * 0.5, (Number(marcoB) || 0.06) * pxM))
  const capas = tipoVidrio === 'TVH' ? 3 : tipoVidrio === 'DVH' ? 2 : 1
  const paños = []
  const anchoPano = (w - (n + 1) * b) / n
  for (let i = 0; i < n; i++) {
    const px = x + b + i * (anchoPano + b)
    const py = y + b, pw = anchoPano, ph = h - 2 * b
    // Vidrio + líneas de cámara (DVH/TVH) dibujadas como marcos concéntricos.
    let vidrio = `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="#dbeafe" stroke="#3b82f6" stroke-width="1" />`
    for (let c = 1; c < capas; c++) {
      const off = 2 + (c - 1) * 2
      vidrio += `<rect x="${px + off}" y="${py + off}" width="${Math.max(0, pw - 2 * off)}" height="${Math.max(0, ph - 2 * off)}" fill="none" stroke="#93c5fd" stroke-width="0.8" />`
    }
    // Reflejo diagonal (lectura de "vidrio").
    vidrio += `<line x1="${px + pw * 0.15}" y1="${py + ph * 0.75}" x2="${px + pw * 0.6}" y2="${py + ph * 0.2}" stroke="#ffffff" stroke-width="1.2" stroke-opacity="0.7" />`
    paños.push(vidrio)
  }
  return `<svg viewBox="0 0 ${L.W} ${L.H + (etiqueta ? 16 : 0)}" xmlns="http://www.w3.org/2000/svg" role="img" width="100%" style="max-width:${L.W}px;height:auto${maxAlturaPx ? `;max-height:${maxAlturaPx}px` : ''};display:block">
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${esc(colorMarco)}" stroke="#475569" stroke-width="1.5" />
  ${paños.join('\n  ')}
  ${cota({ x1: x, y1: y + h + 20, x2: x + w, y2: y + h + 20, texto: `${(L.aw).toFixed(2)} m` })}
  ${cota({ x1: x - 22, y1: y, x2: x - 22, y2: y + h, texto: `${(L.ah).toFixed(2)} m`, vertical: true })}
  ${etiqueta ? `<text x="${L.W / 2}" y="${L.H + 11}" text-anchor="middle" font-size="10" fill="#64748b">${esc(etiqueta)}${n > 1 ? ` · ${n} paños` : ''}</text>` : ''}
</svg>`
}
