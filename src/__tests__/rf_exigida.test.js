// ─────────────────────────────────────────────────────────────────────────────
// rf_exigida.test.js — Accesor canónico de la RF exigida OGUC (rfExigida.js).
//
// Fija la fuente única de la RF exigida por OGUC Tabla 1 (letra + columna), que
// antes estaba duplicada inline en construirChecks y TabFuego. El golden de
// construirChecks y el Módulo Fuego ahora consumen estas funciones.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect } from 'vitest'
import { letraOGUCDe, rfDeLetraElemento, rfOGUCElemento, rfExigidaSolucion } from '../lib/compliance/rfExigida.js'
import { obtenerLetraOGUC, obtenerRFdeLetra } from '../lib/engines/fire.js'
import { RF_PISOS, RF_DEF, PUERTA_RF } from '../data.js'

// Tablas OGUC reales (espejo de producción; mismas que fire.test.js).
const OGUC_TABLA1_REAL = {
  Habitacional: [{ m2Min: 0, m2Max: Infinity, letras: ['d', 'd', 'c', 'c', 'b', 'a', 'a'] }],
}
const OGUC_RF_LETRAS_REAL = {
  d: { 1: 'F120', 2: 'F60', 3: 'F60', 4: 'F60', 5: 'F30', 6: null, 7: null, 8: 'F30', 9: 'F15' },
}
// Mapeo CORREGIDO 2026-12-18 al orden oficial OGUC Tabla 1 (ver ogucData.js).
const OGUC_ELEM_COL_REAL = {
  estructura: 5, muros_sep: 4, cajas_esc: 2, muros_mismo: 3,
  paredes_div: 6, cubierta: 9, entrepisos: 8, escaleras: 7,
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
  // CORRECCIÓN 2026-12-18: columnas al orden oficial. estructura=col(5), cubierta=
  // col(9) techumbre, escaleras=col(7).
  it('Letra D: estructura F30 (col 5), muros_sep F60 (col 4), cubierta F15 (col 9)', () => {
    expect(rfDeLetraElemento('d', 'estructura', getRFDeLetra)).toBe('F30')
    expect(rfDeLetraElemento('d', 'muros_sep', getRFDeLetra)).toBe('F60')
    expect(rfDeLetraElemento('d', 'cubierta', getRFDeLetra)).toBe('F15')
  })
  it('Letra D: escaleras col (7) vacía → null (N.R. en la Tabla 1)', () => {
    expect(rfDeLetraElemento('d', 'escaleras', getRFDeLetra)).toBe(null)
  })
  it('sin letra o sin función → null', () => {
    expect(rfDeLetraElemento(null, 'estructura', getRFDeLetra)).toBe(null)
    expect(rfDeLetraElemento('d', 'estructura', null)).toBe(null)
  })
})

describe('rfOGUCElemento — deriva letra y RF en un paso (Quillón)', () => {
  const ctx = { destinoOGUC: 'Habitacional', superficie: '120', pisos: '2' }
  it('estructura → F30 (OGUC col 5 = RF_PISOS correcto)', () => {
    expect(rfOGUCElemento('estructura', ctx, getLetraOGUC, getRFDeLetra)).toBe('F30')
  })
  it('muros_sep → F60 (col 4)', () => {
    expect(rfOGUCElemento('muros_sep', ctx, getLetraOGUC, getRFDeLetra)).toBe('F60')
  })
  it('cubierta → F15 (col 9 techumbre + cielo falso), directo de OGUC', () => {
    expect(rfOGUCElemento('cubierta', ctx, getLetraOGUC, getRFDeLetra)).toBe('F15')
  })
})

// ── rfExigidaSolucion — accesor de las VISTAS (Soluciones, tarjetas Resultados) ─
// OGUC Tabla 1 primero, mismo criterio que Fuego/Resumen; fallback RF_ELEM_REQ.
// CORRECCIÓN 2026-12-18: el muro/piso portante exige la estructura OGUC col (5) =
// F30 en Letra D (NO F60; la col 2 anterior era un mapeo equivocado). Resulta que
// F30 coincide con RF_PISOS — el valor genérico siempre fue el correcto aquí.
describe('rfExigidaSolucion — fuente única de las vistas (Quillón, Letra D)', () => {
  const ctx = { uso: 'Vivienda', destinoOGUC: 'Habitacional', superficie: '120', pisos: '2', zona: 'F' }

  it('muro → F30 (OGUC estructura col 5), coincide con RF_PISOS', () => {
    expect(rfExigidaSolucion('muro', ctx, getLetraOGUC, getRFDeLetra)).toBe('F30')
    expect(RF_PISOS('Vivienda', '2')).toBe('F30')
  })
  it('piso → F30 (OGUC estructura col 5)', () => {
    expect(rfExigidaSolucion('piso', ctx, getLetraOGUC, getRFDeLetra)).toBe('F30')
  })
  it('techo/techumbre → F15 (OGUC cubierta col 9 techumbre+cielo falso), directo', () => {
    expect(rfExigidaSolucion('techo', ctx, getLetraOGUC, getRFDeLetra)).toBe('F15')
    expect(rfExigidaSolucion('techumbre', ctx, getLetraOGUC, getRFDeLetra)).toBe('F15')
  })
  it('tabique → muros_sep OGUC col (4) = F60', () => {
    expect(rfExigidaSolucion('tabique', ctx, getLetraOGUC, getRFDeLetra)).toBe('F60')
    expect(RF_DEF.Vivienda.muros_sep).toBe('F60')
  })
  it('puerta → sin columna OGUC → fallback PUERTA_RF por zona', () => {
    expect(rfExigidaSolucion('puerta', ctx, getLetraOGUC, getRFDeLetra)).toBe(PUERTA_RF['F'] || '')
  })
  it('behavior-preserving: sin datos OGUC → RF_ELEM_REQ (muro F30)', () => {
    const sinOGUC = { ...ctx, superficie: '' }  // no se puede derivar letra
    expect(rfExigidaSolucion('muro', sinOGUC, getLetraOGUC, getRFDeLetra)).toBe('F30')
  })
})
