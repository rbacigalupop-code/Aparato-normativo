// ─────────────────────────────────────────────────────────────────────────────
// fire.test.js — Regresión de las funciones OGUC/RF (fire.js).
//
// Bloquea el contrato de obtenerLetraOGUC / obtenerRFdeLetra / obtenerRFOGUC.
// Este test habría atrapado el bug de la firma descolocada (auditoría 2026-05-27),
// donde obtenerRFOGUC recibía los argumentos en orden incorrecto y nunca pasaba
// el elemento → siempre devolvía null → contradicciones CUMPLE/NO CUMPLE.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect } from 'vitest'
import {
  obtenerLetraOGUC, obtenerRFdeLetra, obtenerRFOGUC, rfStringToNumber,
  evaluarSeccionResidual, requiereCajaEscalera,
} from '../lib/engines/fire.js'
import { RF_DEF, RF_PISOS } from '../data.js'

// ── B3 · escalera de evacuación exigible por uso/pisos (unifamiliar exenta) ───
describe('requiereCajaEscalera — vivienda unifamiliar de 2 pisos EXENTA (B3)', () => {
  it('vivienda 2 pisos → NO exige (no impone F60 a la escalera)', () => {
    expect(requiereCajaEscalera('Vivienda', 2)).toBe(false)
  })
  it('vivienda 4+ pisos → exige', () => {
    expect(requiereCajaEscalera('Vivienda', 4)).toBe(true)
  })
  it('educación/salud 2 pisos → exige (Art. 4.5.7 aplica a estos usos)', () => {
    expect(requiereCajaEscalera('Educacion', 2)).toBe(true)
    expect(requiereCajaEscalera('Salud', 2)).toBe(true)
  })
  it('1 piso → nunca exige', () => {
    expect(requiereCajaEscalera('Educacion', 1)).toBe(false)
  })
})

// ── B2 · método de sección residual (madera/CLT) — no acredita solo ──────────
describe('evaluarSeccionResidual — no acredita con sección insuficiente (B2)', () => {
  it('90mm, β₀=0.65, t=60 → residual 12mm, NO aplicable', () => {
    const r = evaluarSeccionResidual(90, 0.65, 60)
    expect(r.carbon).toBeCloseTo(39, 5)
    expect(r.residual).toBeCloseTo(12, 5)   // 90 − 2×39
    expect(r.aplicable).toBe(false)          // 13% de la sección → no acredita por sí solo
  })
  it('sección amplia con residual ≥ 50% → aplicable', () => {
    const r = evaluarSeccionResidual(200, 0.7, 30)  // carbon 21, residual 158 = 79%
    expect(r.aplicable).toBe(true)
  })
  it('sección totalmente carbonizada → residual ≤ 0, NO aplicable', () => {
    const r = evaluarSeccionResidual(60, 0.7, 60)   // carbon 42, residual −24
    expect(r.residual).toBeLessThan(0)
    expect(r.aplicable).toBe(false)
  })
})

// ── Fixture mínimo OGUC Tabla 1 (Habitacional, simplificado) ─────────────────
// Letra según pisos: 1p→a, 2p→b, 3p→c, 4p+→d
const OGUC_TABLA1 = {
  Habitacional: [
    { m2Min: 0, m2Max: 500, letras: ['a', 'b', 'c', 'd', 'd', 'd', 'd'] },
    { m2Min: 501, m2Max: 5000, letras: ['b', 'c', 'd', 'd', 'd', 'd', 'd'] },
  ],
}
// RF por letra y columna
const OGUC_RF_LETRAS = {
  a: { esc: 'F15', cub: 'F15', estr: 'F30' },
  b: { esc: 'F15', cub: 'F15', estr: 'F60' },
  c: { esc: 'F30', cub: 'F30', estr: 'F90' },
  d: { esc: 'F60', cub: 'F30', estr: 'F120' },
}
const OGUC_ELEM_COL = { escaleras: 'esc', cubierta: 'cub', estructura: 'estr' }

describe('obtenerLetraOGUC', () => {
  it('Habitacional 100m² 1 piso → letra a', () => {
    expect(obtenerLetraOGUC('Habitacional', 100, 1, OGUC_TABLA1)).toBe('a')
  })
  it('Habitacional 100m² 2 pisos → letra b', () => {
    expect(obtenerLetraOGUC('Habitacional', 100, 2, OGUC_TABLA1)).toBe('b')
  })
  it('destino inexistente → null', () => {
    expect(obtenerLetraOGUC('NoExiste', 100, 1, OGUC_TABLA1)).toBe(null)
  })
})

describe('obtenerRFdeLetra', () => {
  it('letra a, escaleras → F15', () => {
    expect(obtenerRFdeLetra('a', 'escaleras', OGUC_RF_LETRAS, OGUC_ELEM_COL)).toBe('F15')
  })
  it('letra d, escaleras → F60', () => {
    expect(obtenerRFdeLetra('d', 'escaleras', OGUC_RF_LETRAS, OGUC_ELEM_COL)).toBe('F60')
  })
})

describe('obtenerRFOGUC — contrato corregido (destino, m², pisos, elemento, …)', () => {
  it('Habitacional 100m² 1 piso, escaleras → F15', () => {
    // Caso de Martin Contreras: vivienda 100m² 1 piso → letra a → escaleras F15.
    // (Antes el wrapper roto devolvía null → fallback a F60 → contradicción.)
    const rf = obtenerRFOGUC('Habitacional', 100, 1, 'escaleras', OGUC_TABLA1, OGUC_RF_LETRAS, OGUC_ELEM_COL)
    expect(rf).toBe('F15')
  })
  it('Habitacional 100m² 1 piso, cubierta → F15', () => {
    const rf = obtenerRFOGUC('Habitacional', 100, 1, 'cubierta', OGUC_TABLA1, OGUC_RF_LETRAS, OGUC_ELEM_COL)
    expect(rf).toBe('F15')
  })
  it('Habitacional 100m² 4 pisos, estructura → F120', () => {
    const rf = obtenerRFOGUC('Habitacional', 100, 4, 'estructura', OGUC_TABLA1, OGUC_RF_LETRAS, OGUC_ELEM_COL)
    expect(rf).toBe('F120')
  })
  it('sin elemento → null (no crashea)', () => {
    expect(obtenerRFOGUC('Habitacional', 100, 1, null, OGUC_TABLA1, OGUC_RF_LETRAS, OGUC_ELEM_COL)).toBe(null)
  })
})

// ── Exigencia RF: Resumen (TabResultados) == Módulo Fuego (TabFuego) ──────────
// Regresión del bug: el Resumen mostraba la exigencia de Estructura desde
// RF_PISOS (F30) mientras el módulo Fuego la derivaba de la Tabla 1 OGUC por
// letra+columna (F60). Ambas vistas deben resolver la exigencia desde la MISMA
// fuente (OGUC-first), para cada elemento de fuego. Ver App.jsx TabResultados
// (_rfReqEstr/_rfReqMuros/_rfReqCub) y TabFuego (rfReqFromOGUC).
describe('Exigencia RF — fuente única OGUC (Resumen == módulo Fuego)', () => {
  // Datos REALES de producción (espejo de supabase.js). Quillón: vivienda
  // Habitacional, 2 pisos → Letra D.
  const OGUC_TABLA1_REAL = {
    Habitacional: [{ m2Min: 0, m2Max: Infinity, letras: ['d', 'd', 'c', 'c', 'b', 'a', 'a'] }],
  }
  const OGUC_RF_LETRAS_REAL = {
    d: { 1: 'F120', 2: 'F60', 3: 'F60', 4: 'F60', 5: 'F30', 6: null, 7: null, 8: 'F30', 9: 'F15' },
  }
  // Mapeo elemento→columna CORREGIDO (2026-12-18) al orden oficial de la OGUC
  // Tabla 1: estructura=soportantes verticales (5), muros_sep=divisorios (4),
  // cajas_esc=zona seg./caja escalera (2), cubierta=techumbre+cielo falso (9),
  // escaleras (7). Antes estaba corrido (estructura:2, cubierta:7, escaleras:9).
  const OGUC_ELEM_COL_REAL = {
    estructura: 5, muros_sep: 4, cajas_esc: 2, muros_mismo: 3,
    paredes_div: 6, cubierta: 9, entrepisos: 8, escaleras: 7,
  }

  const uso = 'Vivienda'      // uso interno de la app
  const destino = 'Habitacional'  // destino OGUC Tabla 1
  const pisos = 2
  const letra = obtenerLetraOGUC(destino, 120, pisos, OGUC_TABLA1_REAL)
  const oguc = (elem) => obtenerRFdeLetra(letra, elem, OGUC_RF_LETRAS_REAL, OGUC_ELEM_COL_REAL)
  const rfDef = RF_DEF[uso] || {}

  // Expresiones de cada vista (copiadas de los dos sitios en App.jsx tras el fix).
  const rfResumen = {
    estructura: oguc('estructura') || (pisos ? RF_PISOS(uso, pisos) : rfDef.estructura),
    muros_sep:  oguc('muros_sep')  || rfDef.muros_sep || null,
    cubierta:   oguc('cubierta')   || rfDef.cubierta  || 'F0',
  }
  const rfModulo = {
    estructura: oguc('estructura') || (pisos ? RF_PISOS(uso, pisos) : rfDef.estructura),
    muros_sep:  oguc('muros_sep')  || rfDef.muros_sep,
    cubierta:   oguc('cubierta')   || rfDef.cubierta,
  }

  it('Quillón → Letra D', () => {
    expect(letra).toBe('d')
  })

  it('la exigencia del Resumen coincide con la del módulo por elemento', () => {
    for (const elem of ['estructura', 'muros_sep', 'cubierta']) {
      expect(rfResumen[elem], `elemento ${elem}`).toBe(rfModulo[elem])
    }
  })

  // CORRECCIÓN 2026-12-18: la estructura (elementos soportantes verticales) en
  // Letra D es F30 por OGUC col (5) — que COINCIDE con RF_PISOS. El F60 anterior
  // salía de leer la col (2) equivocada (muros zona seguridad). RF_PISOS siempre
  // fue el valor correcto para la estructura.
  it('Estructura → F30 por OGUC col (5), coincide con RF_PISOS', () => {
    expect(oguc('estructura')).toBe('F30')
    expect(rfResumen.estructura).toBe('F30')
    expect(rfResumen.estructura).toBe(RF_PISOS(uso, pisos))
  })

  it('Muros de separación → F60 (OGUC col (4) divisorios entre unidades)', () => {
    expect(rfResumen.muros_sep).toBe('F60')
  })

  // CORRECCIÓN 2026-12-18 (reporte de Martín): la techumbre/cielo falso en Letra D
  // es F15 por OGUC col (9) — NO N.R. ni el F30 del fallback. Antes leía la col (7)
  // (escaleras = null en D) y caía a RF_DEF → F30 en destinos no-vivienda.
  it('Cubierta/cielo falso → F15 por OGUC col (9), directo (no fallback)', () => {
    expect(oguc('cubierta')).toBe('F15')
    expect(rfResumen.cubierta).toBe('F15')
  })

  // La escalera en Letra D es N.R. por OGUC col (7) — antes leía col (9) = F15.
  it('Escaleras → N.R. por OGUC col (7) en Letra D', () => {
    expect(oguc('escaleras')).toBe(null)
  })
})

describe('rfStringToNumber — orden de RF', () => {
  it('F15 < F30 < F60 < F120', () => {
    expect(rfStringToNumber('F15')).toBeLessThan(rfStringToNumber('F30'))
    expect(rfStringToNumber('F30')).toBeLessThan(rfStringToNumber('F60'))
    expect(rfStringToNumber('F60')).toBeLessThan(rfStringToNumber('F120'))
  })
})
