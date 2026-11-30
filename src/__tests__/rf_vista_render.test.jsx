// @vitest-environment jsdom
// ─────────────────────────────────────────────────────────────────────────────
// rf_vista_render.test.jsx — Blindaje de render: la RF exigida que PINTA el
// módulo Soluciones == el accesor canónico rfExigidaSolucion (Fase 2 #1).
//
// Guard del flip 2026-11-30: con datos OGUC (Quillón, Letra D), el encabezado de
// RF del muro debe mostrar "≥ F60" (OGUC estructura), NO "≥ F30" (RF_PISOS
// genérico). Sin datos OGUC debe caer a F30 (behavior-preserving). Si una vista
// volviera a leer RF_ELEM_REQ directo, este test lo caza.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { TabSoluciones } from '../App.jsx'
import { rfExigidaSolucion } from '../lib/compliance/rfExigida.js'
import { obtenerLetraOGUC, obtenerRFdeLetra } from '../lib/engines/fire.js'

const OGUC_TABLA1_REAL = { Habitacional: [{ m2Min: 0, m2Max: Infinity, letras: ['d', 'd', 'c', 'c', 'b', 'a', 'a'] }] }
const OGUC_RF_LETRAS_REAL = { d: { 1: 'F120', 2: 'F60', 3: 'F60', 4: 'F60', 5: 'F30', 6: null, 7: null, 8: 'F30', 9: 'F15' } }
const OGUC_ELEM_COL_REAL = { estructura: 2, muros_sep: 3, cajas_esc: 4, muros_mismo: 5, paredes_div: 6, cubierta: 7, entrepisos: 8, escaleras: 9 }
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

  it('FLIP con OGUC: el encabezado del muro muestra "≥ F60" (no F30)', () => {
    const html = render(proyQuillon())
    // elem inicial = 'muro'. El accesor confirma el valor esperado:
    expect(rfExigidaSolucion('muro', { uso: 'Vivienda', destinoOGUC: 'Habitacional', superficie: '120', pisos: '2', zona: 'F' }, getLetraOGUC, getRFDeLetra)).toBe('F60')
    expect(html).toContain('RF ≥ F60')
    expect(html).not.toContain('RF ≥ F30')
  })

  it('sin datos OGUC (sin funciones) → fallback RF_PISOS: "≥ F30"', () => {
    const html = render(proyQuillon(), [undefined, undefined])
    expect(html).toContain('RF ≥ F30')
  })
})
