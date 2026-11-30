// ─────────────────────────────────────────────────────────────────────────────
// rf_exigida.test.js — Accesor canónico de la RF exigida OGUC (rfExigida.js).
//
// Fija la fuente única de la RF exigida por OGUC Tabla 1 (letra + columna), que
// antes estaba duplicada inline en construirChecks y TabFuego. El golden de
// construirChecks y el Módulo Fuego ahora consumen estas funciones.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect } from 'vitest'
import { letraOGUCDe, rfDeLetraElemento, rfOGUCElemento } from '../lib/compliance/rfExigida.js'
import { obtenerLetraOGUC, obtenerRFdeLetra } from '../lib/engines/fire.js'

// Tablas OGUC reales (espejo de producción; mismas que fire.test.js).
const OGUC_TABLA1_REAL = {
  Habitacional: [{ m2Min: 0, m2Max: Infinity, letras: ['d', 'd', 'c', 'c', 'b', 'a', 'a'] }],
}
const OGUC_RF_LETRAS_REAL = {
  d: { 1: 'F120', 2: 'F60', 3: 'F60', 4: 'F60', 5: 'F30', 6: null, 7: null, 8: 'F30', 9: 'F15' },
}
const OGUC_ELEM_COL_REAL = {
  estructura: 2, muros_sep: 3, cajas_esc: 4, muros_mismo: 5,
  paredes_div: 6, cubierta: 7, entrepisos: 8, escaleras: 9,
}
const getLetraOGUC = (destino, m2, pisos) => obtenerLetraOGUC(destino, m2, pisos, OGUC_TABLA1_REAL)
const getRFDeLetra = (letra, elem) => obtenerRFdeLetra(letra, elem, OGUC_RF_LETRAS_REAL, OGUC_ELEM_COL_REAL)

describe('letraOGUCDe — derivación de la letra OGUC', () => {
  it('Quillón: Habitacional, 120 m², 2 pisos → Letra D', () => {
    expect(letraOGUCDe({ destinoOGUC: 'Habitacional', superficie: '120', pisos: '2' }, getLetraOGUC)).toBe('d')
  })
  it('deriva destino desde el uso cuando mapea a uno solo', () => {
    // Vivienda → Habitacional (único). Si USO_TO_OGUC cambia, este test lo marca.
    const l = letraOGUCDe({ uso: 'Vivienda', superficie: '120', pisos: '2' }, getLetraOGUC)
    expect(l).toBe('d')
  })
  it('sin superficie → null (no se puede determinar la letra)', () => {
    expect(letraOGUCDe({ destinoOGUC: 'Habitacional', superficie: '', pisos: '2' }, getLetraOGUC)).toBe(null)
  })
  it('sin función OGUC → null', () => {
    expect(letraOGUCDe({ destinoOGUC: 'Habitacional', superficie: '120', pisos: '2' }, null)).toBe(null)
  })
})

describe('rfDeLetraElemento — RF OGUC por elemento desde la letra', () => {
  it('Letra D: estructura F60, muros_sep F60, escaleras F15', () => {
    expect(rfDeLetraElemento('d', 'estructura', getRFDeLetra)).toBe('F60')
    expect(rfDeLetraElemento('d', 'muros_sep', getRFDeLetra)).toBe('F60')
    expect(rfDeLetraElemento('d', 'escaleras', getRFDeLetra)).toBe('F15')
  })
  it('Letra D: cubierta col (7) vacía → null (se resuelve con fallback en el call-site)', () => {
    expect(rfDeLetraElemento('d', 'cubierta', getRFDeLetra)).toBe(null)
  })
  it('sin letra o sin función → null', () => {
    expect(rfDeLetraElemento(null, 'estructura', getRFDeLetra)).toBe(null)
    expect(rfDeLetraElemento('d', 'estructura', null)).toBe(null)
  })
})

describe('rfOGUCElemento — deriva letra y RF en un paso (Quillón)', () => {
  const ctx = { destinoOGUC: 'Habitacional', superficie: '120', pisos: '2' }
  it('estructura → F60 (NO el F30 genérico de RF_PISOS)', () => {
    expect(rfOGUCElemento('estructura', ctx, getLetraOGUC, getRFDeLetra)).toBe('F60')
  })
  it('muros_sep → F60', () => {
    expect(rfOGUCElemento('muros_sep', ctx, getLetraOGUC, getRFDeLetra)).toBe('F60')
  })
  it('cubierta → null (fallback a RF_DEF en el call-site)', () => {
    expect(rfOGUCElemento('cubierta', ctx, getLetraOGUC, getRFDeLetra)).toBe(null)
  })
})
