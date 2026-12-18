// @vitest-environment jsdom
// ─────────────────────────────────────────────────────────────────────────────
// rf_vista_render.test.jsx — Blindaje de render: la RF exigida que PINTA el
// módulo Soluciones == el accesor canónico rfExigidaSolucion.
//
// Guard del bug de mapeo de columna (reporte de Martín, corregido 2026-12-18):
// el muro (elementos soportantes verticales, OGUC col 5) en Quillón Letra D exige
// F30, NO F60. El F60 salía de leer la col (2) equivocada. Si el mapeo
// OGUC_ELEM_COL volviera a correrse, el encabezado mostraría F60 y este test falla.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { TabSoluciones } from '../App.jsx'
import { rfExigidaSolucion } from '../lib/compliance/rfExigida.js'
import { obtenerLetraOGUC, obtenerRFdeLetra } from '../lib/engines/fire.js'

const OGUC_TABLA1_REAL = { Habitacional: [{ m2Min: 0, m2Max: Infinity, letras: ['d', 'd', 'c', 'c', 'b', 'a', 'a'] }] }
const OGUC_RF_LETRAS_REAL = { d: { 1: 'F120', 2: 'F60', 3: 'F60', 4: 'F60', 5: 'F30', 6: null, 7: null, 8: 'F30', 9: 'F15' } }
// Mapeo CORREGIDO al orden oficial OGUC Tabla 1 (ver ogucData.js).
const OGUC_ELEM_COL_REAL = { estructura: 5, muros_sep: 4, cajas_esc: 2, muros_mismo: 3, paredes_div: 6, cubierta: 9, entrepisos: 8, escaleras: 7 }
const getLetraOGUC = (d, m2, p) => obtenerLetraOGUC(d, m2, p, OGUC_TABLA1_REAL)
const getRFDeLetra = (l, e) => obtenerRFdeLetra(l, e, OGUC_RF_LETRAS_REAL, OGUC_ELEM_COL_REAL)

const proyQuillon = (superficie = '120') => ({
  zona: 'F', uso: 'Vivienda', destinoOGUC: 'Habitacional', superficie, pisos: '2',
  comuna: 'Quillón', estructuras: [],
})

function render(proy, fns = [getLetraOGUC, getRFDeLetra]) {
  return renderToStaticMarkup(
    React.createElement(TabSoluciones, {
      proy, setProy: () => {}, onAplicar: () => {}, onEnviarCalcU: () => {},
      notas: {}, setNotas: () => {}, setTab: () => {}, estadoInforme: null,
      getLetraOGUC: fns[0], getRFDeLetra: fns[1],
    })
  )
}

describe('TabSoluciones — RF exigida pintada == rfExigidaSolucion (muro, Quillón)', () => {
  it('monta sin lanzar', () => {
    expect(() => render(proyQuillon())).not.toThrow()
  })

  it('el encabezado del muro muestra "≥ F30" (OGUC col 5), NUNCA el F60 del bug', () => {
    const ctx = { uso: 'Vivienda', destinoOGUC: 'Habitacional', superficie: '120', pisos: '2', zona: 'F' }
    const esperado = rfExigidaSolucion('muro', ctx, getLetraOGUC, getRFDeLetra)  // F30
    expect(esperado).toBe('F30')
    const html = render(proyQuillon())
    expect(html).toContain(`RF ≥ ${esperado}`)   // render == accesor
    expect(html).not.toContain('RF ≥ F60')       // guard del mapeo corrido
  })

  it('sin datos OGUC (sin funciones) → fallback RF_PISOS: también "≥ F30"', () => {
    const html = render(proyQuillon(), [undefined, undefined])
    expect(html).toContain('RF ≥ F30')
  })
})
