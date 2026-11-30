// @vitest-environment jsdom
// ─────────────────────────────────────────────────────────────────────────────
// tabtermica_render.test.jsx — Blindaje de RENDER de TabTermica (UI, no solo
// funciones puras).
//
// Qué blinda: la coherencia del U por sistema estructural en la pantalla de
// Verificación Térmica. Una solución asignada a UN sistema guarda su U calculado
// bajo clave compuesta `estId::elem` (ver onAplicar). Si la vista lee con la
// clave global, muestra el catálogo (p. ej. techo 0.38 ✗) aunque el usuario lo
// homologó a 0.28 ✓ en Cálculo U — el bug real reportado (Quillón/Liucura).
//
// Estrategia (sensible al bug, no tautológica): se renderiza TabTermica con el
// MISMO proyecto de un solo sistema, dos veces:
//   A) con el U homologado en calcUInit['est1::techo'] → NO debe aparecer
//      "NO CUMPLE" (techo 0.275 ≤ 0.28) y debe verse el U calculado.
//   B) sin ese cálculo → SÍ debe aparecer "NO CUMPLE" (techo cae al catálogo
//      0.38 > 0.28). Esto prueba que el test detecta la regresión: si la vista
//      volviera a leer la clave equivocada, A mostraría "NO CUMPLE" y fallaría.
// Requiere entorno jsdom (App.jsx importa AuthGate/MigrationGate, que tocan
// `document` a nivel de módulo).
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'
import { TabTermica } from '../App.jsx'
import { uMaxEfectiva } from '../data/pda.js'
import { ZONAS } from '../data.js'

// Proyecto real reducido: Zona F, vivienda, UN solo sistema (entramado madera)
// con muro y techo asignados. termica[] espeja lo que onAplicar propaga; el techo
// de catálogo es 0.38 (1.1.G.M2.1), sobre el U-máx de techo en Zona F (0.28).
const EST_ID = 'est1'
const baseProy = () => ({
  zona: 'F', uso: 'Vivienda', comuna: 'Quillón', pisos: '1',
  estructuras: [{
    id: EST_ID, tipo: 'Entramado madera', sector: 'vivienda',
    desde: '1', hasta: '1',
    soluciones: {
      muro:  { solucion: { cod: '1.2.G.C1.3', desc: 'Entramado madera + lana vidrio 80mm' }, u: '0.3853', rf: 'F30' },
      techo: { solucion: { cod: '1.1.G.M2.1', desc: 'Viga madera + lana mineral 80mm' },      u: '0.38',   rf: 'F30' },
    },
  }],
})
const baseTermica = () => ({
  muro:  { solucion: { cod: '1.2.G.C1.3', desc: 'Entramado madera + lana vidrio 80mm' }, u: '0.3853' },
  techo: { solucion: { cod: '1.1.G.M2.1', desc: 'Viga madera + lana mineral 80mm' },      u: '0.38' },
})

function render(calcUInit) {
  return renderToStaticMarkup(
    React.createElement(TabTermica, {
      proy: baseProy(),
      termica: baseTermica(),
      setTermica: () => {},
      setTab: () => {},
      notas: {},
      setNotas: () => {},
      calcUInit,
    })
  )
}

describe('TabTermica — render: coherencia del U por sistema (clave estId::elem)', () => {
  it('monta sin lanzar', () => {
    expect(() => render({})).not.toThrow()
  })

  it('CON U homologado (est1::techo = 0.2753): techo CUMPLE, sin "NO CUMPLE"', () => {
    const html = render({ [`${EST_ID}::techo`]: { res: { U: 0.2753 } } })
    expect(html).toContain('CUMPLE')          // hay veredictos positivos
    expect(html).not.toContain('NO CUMPLE')   // techo homologado no debe reprobar
    expect(html).toMatch(/0\.275/)            // se ve el U calculado, no el 0.38
  })

  it('SIN U homologado: techo cae al catálogo 0.38 → aparece "NO CUMPLE" (control)', () => {
    const html = render({})
    expect(html).toContain('NO CUMPLE')       // 0.38 > 0.28: el test SÍ detecta el fallo
  })

  it('el badge "calc" marca que manda el U recalculado', () => {
    const html = render({ [`${EST_ID}::techo`]: { res: { U: 0.2753 } } })
    expect(html).toMatch(/calc/)
  })
})

// ── U-máx EXIGIDA vía uMaxEfectiva (Fase 2 #2) ───────────────────────────────
// La tabla de Térmica debe mostrar la U-máx del accesor canónico (override PDA
// por comuna), no el valor crudo de la zona. Caso real: comuna Maule (PDA
// talca_maule exige muro ≤ 0.45) en Zona D (cuyo muro crudo es 0.8).
function renderProy(proy) {
  return renderToStaticMarkup(
    React.createElement(TabTermica, {
      proy, termica: {}, setTermica: () => {}, setTab: () => {},
      notas: {}, setNotas: () => {}, calcUInit: {},
    })
  )
}

describe('TabTermica — U-máx exigida == uMaxEfectiva (no zona cruda)', () => {
  const ZONA = 'D', COMUNA = 'Maule'
  const uZonaMuro = ZONAS[ZONA].muro                                   // 0.8 (crudo)
  const uEfMuro   = uMaxEfectiva(COMUNA, 'muro', uZonaMuro, 'nueva')   // 0.45 (PDA manda)
  const proy = { zona: ZONA, uso: 'Vivienda', comuna: COMUNA, pisos: '1', tipoObra: 'nueva', estructuras: [] }

  it('sanity: el override de PDA cambia el valor (si no, el test no prueba nada)', () => {
    expect(uEfMuro).toBe(0.45)
    expect(uEfMuro).not.toBe(uZonaMuro)
  })

  it('la tabla muestra "≤ 0.45" (uMaxEfectiva), NO "≤ 0.8" (zona cruda)', () => {
    const html = renderProy(proy)
    expect(html).toContain(`≤ ${uEfMuro}`)
    expect(html).not.toContain(`≤ ${uZonaMuro}`)
  })
})
