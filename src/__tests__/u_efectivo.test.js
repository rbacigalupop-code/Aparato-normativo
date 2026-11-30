// ─────────────────────────────────────────────────────────────────────────────
// u_efectivo.test.js — uEfectivo (thermal.js)
//
// El Módulo 2b (Verificación térmica) muestra el U de CADA solución por sistema.
// Antes usaba siempre el U de catálogo (sc.u) → divergía del Resumen ejecutivo,
// que ya prefiere el U calculado (peorUPorElemento / nota B5). Ej. real Liucura:
// techo 1.1.G.M2.1 con catálogo 0,38 pero recalculado a 0,296 en Cálculo U →
// el Módulo 2b decía 0,38 y el Resumen 0,296. uEfectivo unifica la precedencia:
// el U calculado MANDA sobre el de catálogo cuando existe.
// ─────────────────────────────────────────────────────────────────────────────
import { describe, it, expect } from 'vitest'
import { uEfectivo, peorUPorElemento } from '../lib/engines/thermal.js'

describe('uEfectivo — U de una solución puntual (calculado manda)', () => {
  it('CASO LIUCURA: hay U calculado para la estructura → manda sobre el catálogo', () => {
    const calcUInit = { 'albanil::techo': { res: { U: 0.296 } } }
    expect(uEfectivo(calcUInit, 'albanil', 'techo', 0.38)).toEqual({ u: '0.296', calc: true })
  })

  it('sin U calculado para la estructura → usa el de catálogo', () => {
    expect(uEfectivo({}, 'madera', 'techo', 0.14)).toEqual({ u: '0.14', calc: false })
  })

  it('clave simple global (estId=null) lee el cálculo global', () => {
    const calcUInit = { techo: { res: { U: 0.27 } } }
    expect(uEfectivo(calcUInit, null, 'techo', 0.38)).toEqual({ u: '0.27', calc: true })
  })

  it('estId=null sin cálculo global → catálogo', () => {
    expect(uEfectivo({}, null, 'muro', 0.34)).toEqual({ u: '0.34', calc: false })
  })

  it('el cálculo de OTRA estructura no contamina (clave compuesta exacta)', () => {
    const calcUInit = { 'albanil::techo': { res: { U: 0.296 } } }
    // Para 'madera' no hay cálculo → cae al catálogo, no toma el 0.296 de albanil.
    expect(uEfectivo(calcUInit, 'madera', 'techo', 0.14)).toEqual({ u: '0.14', calc: false })
  })

  it('el cálculo de OTRO elemento no contamina (::muro no afecta al techo)', () => {
    const calcUInit = { 'est1::muro': { res: { U: 0.9 } } }
    expect(uEfectivo(calcUInit, 'est1', 'techo', 0.2)).toEqual({ u: '0.2', calc: false })
  })

  it('U calculado no numérico o ≤ 0 → cae al catálogo', () => {
    expect(uEfectivo({ 'a::piso': { res: { U: 0 } } }, 'a', 'piso', 0.33)).toEqual({ u: '0.33', calc: false })
    expect(uEfectivo({ 'a::piso': { res: { U: '—' } } }, 'a', 'piso', 0.33)).toEqual({ u: '0.33', calc: false })
  })

  it('sin cálculo ni catálogo válido → null', () => {
    expect(uEfectivo({}, 'a', 'techo', undefined)).toBeNull()
    expect(uEfectivo({}, 'a', 'techo', 0)).toBeNull()
    expect(uEfectivo({}, 'a', 'techo', '—')).toBeNull()
    expect(uEfectivo(null, 'a', 'techo', '')).toBeNull()
  })

  it('res.U como string numérico también se acepta', () => {
    expect(uEfectivo({ 'a::muro': { res: { U: '0.3853' } } }, 'a', 'muro', 0.63)).toEqual({ u: '0.3853', calc: true })
  })
})

// ── Chips "Soluciones constructivas por sistema estructural" (TabTermica) ──────
// Regresión del bug reportado (Quillón, Zona F, techo 1.1.G.M2.1): el chip-resumen
// mostraba el U de catálogo CRUDO (0.38 ✗) aunque el usuario ya lo homologó en
// Cálculo U a 0.2754 (✓). El veredicto correcto (CUMPLE) ya salía en la tabla de
// verificación, el Resumen y el informe, que sí usan uEfectivo; solo el chip
// quedaba sin la precedencia. Tras el fix el chip consume uEfectivo → mismo número
// y mismo veredicto que el resto. Este test fija la fuente de datos del chip + su
// comparación de cumplimiento (U ≤ umax), que es exactamente lo que evalúa.
describe('Chip "por sistema estructural" — veredicto == U calculado, no catálogo', () => {
  const chipU = (calcUInit, estId, elem, uCat) => {
    const ef = uEfectivo(calcUInit, estId, elem, uCat)
    return ef ? ef.u : uCat
  }
  const cumple = (uShow, umax) => !umax || parseFloat(uShow || 99) <= umax

  it('CASO QUILLÓN: techo homologado 0.2754 manda sobre catálogo 0.38 → CUMPLE ≤ 0.28', () => {
    const calcUInit = { 'albanil::techo': { res: { U: 0.2754 } } }
    const uShow = chipU(calcUInit, 'albanil', 'techo', 0.38)
    expect(uShow).toBe('0.2754')              // no el 0.38 de catálogo
    expect(cumple(uShow, 0.28)).toBe(true)    // ✓ (antes mostraba 0.38 → ✗)
  })

  it('sin homologar: el chip muestra el catálogo y su veredicto real', () => {
    const uShow = chipU({}, 'albanil', 'techo', 0.38)
    expect(uShow).toBe('0.38')                // uEfectivo normaliza el catálogo a string
    expect(cumple(uShow, 0.28)).toBe(false)   // ✗ legítimo: 0.38 > 0.28
  })

  it('chip global (estId=null) con cálculo global también homologa', () => {
    const calcUInit = { techo: { res: { U: 0.27 } } }
    const uShow = chipU(calcUInit, null, 'techo', 0.38)
    expect(uShow).toBe('0.27')
    expect(cumple(uShow, 0.28)).toBe(true)
  })
})

// ── Sistema ÚNICO: tabla y chip deben leer la clave compuesta estId::elem ──────
// Bug reportado (Quillón madera, 1 sistema): al asignar la solución a UN sistema,
// onAplicar guarda el cálculo bajo `estId::techo` y borra la clave global `techo`.
// La vista de sistema único leía con clave global (uEfectivo null / gate `>1`),
// no encontraba el cálculo y mostraba el catálogo (0.38 ✗) aunque el usuario lo
// homologó a 0.28 en Cálculo U. El Resumen/informe sí acertaban porque usan
// peorUPorElemento (que busca `::techo`). Este test replica las dos resoluciones
// corregidas en TabTermica para un proyecto de UN solo sistema.
describe('Sistema único — Térmica lee el cálculo por sistema (estId::elem)', () => {
  const est = { id: 'est1', tipo: 'Entramado madera', soluciones: { techo: { u: 0.38 } } }
  const estructuras = [est]
  const calcUInit = { 'est1::techo': { res: { U: 0.28 } } }  // homologado en Cálculo U

  // Resolución de la TABLA de verificación (uGobStr), espejo de App.jsx:
  // multi-sistema → peorUPorElemento; sistema único/global → uEfectivo con el estId
  // del sistema que tiene la solución (así encuentra la clave compuesta estId::elem).
  const uTabla = (ci, ests, id, uRaw) => {
    const sistemasSolElem = (ests?.length > 1) ? ests.filter(e => e.soluciones?.[id]) : []
    const estIdSol = (ests || []).find(e => e.soluciones?.[id])?.id ?? null
    return sistemasSolElem.length > 0
      ? (peorUPorElemento(ci, ests, id) ?? '')
      : (uEfectivo(ci, estIdSol, id, uRaw)?.u ?? '')
  }
  // Resolución del CHIP: estId del sistema con la solución.
  const uChipSist = (ci, ests, k, cat) => {
    const estId = (ests || []).find(e => e.soluciones?.[k])?.id ?? null
    const ef = uEfectivo(ci, estId, k, cat)
    return ef ? ef.u : cat
  }

  it('tabla: muestra 0.28 (homologado), no 0.38 de catálogo', () => {
    expect(uTabla(calcUInit, estructuras, 'techo', '0.38')).toBe('0.28')
  })

  it('tabla: sin homologar, muestra el catálogo real (0.38)', () => {
    expect(uTabla({}, estructuras, 'techo', '0.38')).toBe('0.38')
  })

  it('chip: muestra 0.28 (homologado), no 0.38 de catálogo', () => {
    expect(uChipSist(calcUInit, estructuras, 'techo', 0.38)).toBe('0.28')
  })

  it('tabla y chip COINCIDEN entre sí y con el Resumen (peorUPorElemento)', () => {
    const t = uTabla(calcUInit, estructuras, 'techo', '0.38')
    const c = uChipSist(calcUInit, estructuras, 'techo', 0.38)
    const resumen = peorUPorElemento(calcUInit, estructuras, 'techo')
    expect(t).toBe(c)
    expect(t).toBe(resumen)
    expect(t).toBe('0.28')
  })
})
