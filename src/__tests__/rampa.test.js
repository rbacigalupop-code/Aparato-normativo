// ─────────────────────────────────────────────────────────────────────────────
// rampa.test.js — Rampa "Progreso al informe" del módulo Soluciones.
//
// Fija que el estado de la barra deriva de la MISMA fuente que Resultados: el
// helper NO calcula cumplimiento, consume `estadoInforme` (el estado global que
// AppInner obtiene de consolidar(construirChecks(...)), idéntico al del Resumen).
// Así la barra no puede contradecir a Resultados.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect } from 'vitest'
import { estadoRampaInforme, etiquetaSistema } from '../lib/compliance/rampa.js'
import { ESTADO } from '../lib/compliance/status.js'

const sol = (cod) => ({ solucion: { cod }, u: '0.40', rf: 'F60' })
const sistemaCompleto = (desde = '1') => ({
  id: 's' + desde, tipo: 'Estructura de madera', desde, hasta: desde,
  soluciones: { muro: sol('M'), techo: sol('T'), piso: sol('P') },
})

describe('estadoRampaInforme — rampa Soluciones→informe', () => {
  it('Quillón completo + CUMPLE: Muro/Techo/Piso ✓ y botón destacado', () => {
    const r = estadoRampaInforme({
      estructuras: [sistemaCompleto('1'), sistemaCompleto('2')],
      estadoInforme: ESTADO.CUMPLE,
    })
    expect(r.elementos.every(e => e.ok)).toBe(true)
    expect(r.faltantes).toEqual([])
    expect(r.asignacionCompleta).toBe(true)
    expect(r.cumple).toBe(true)
    expect(r.destacado).toBe(true)
  })

  it('quitar Techo de un sistema: lo nombra ("Pisos 2") y no se destaca', () => {
    const s2 = sistemaCompleto('2')
    delete s2.soluciones.techo
    const r = estadoRampaInforme({
      estructuras: [sistemaCompleto('1'), s2],
      estadoInforme: ESTADO.CUMPLE,
    })
    expect(r.elementos.find(e => e.key === 'techo').ok).toBe(false)  // no en TODOS los sistemas
    expect(r.faltantes).toEqual([{ key: 'techo', label: 'Techo', sistema: 'Pisos 2' }])
    expect(r.asignacionCompleta).toBe(false)
    expect(r.destacado).toBe(false)
  })

  it('FUENTE ÚNICA: el CUMPLE de la barra = estadoInforme (no lo recalcula)', () => {
    const ests = [sistemaCompleto('1')]
    expect(estadoRampaInforme({ estructuras: ests, estadoInforme: ESTADO.CUMPLE }).cumple).toBe(true)
    expect(estadoRampaInforme({ estructuras: ests, estadoInforme: ESTADO.NO_CUMPLE }).cumple).toBe(false)
    expect(estadoRampaInforme({ estructuras: ests, estadoInforme: ESTADO.NO_VERIFICADO }).cumple).toBe(false)
    // Asignación completa pero el informe NO CUMPLE → el botón NO se destaca.
    expect(estadoRampaInforme({ estructuras: ests, estadoInforme: ESTADO.NO_CUMPLE }).destacado).toBe(false)
  })

  it('etiquetaSistema usa el rango de pisos', () => {
    expect(etiquetaSistema({ desde: '2', hasta: '2' })).toBe('Pisos 2')
    expect(etiquetaSistema({ desde: '1', hasta: '3' })).toBe('Pisos 1–3')
    expect(etiquetaSistema({ tipo: 'Madera' })).toBe('Madera')
  })

  it('sin sistemas → nada asignado, no destacado', () => {
    const r = estadoRampaInforme({ estructuras: [], estadoInforme: ESTADO.CUMPLE })
    expect(r.asignacionCompleta).toBe(false)
    expect(r.destacado).toBe(false)
    expect(r.elementos.every(e => !e.ok)).toBe(true)
  })
})
