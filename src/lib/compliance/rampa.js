// ─────────────────────────────────────────────────────────────────────────────
// rampa.js — Estado de la barra "Progreso al informe" del módulo Soluciones.
//
// FUENTE ÚNICA: este helper NO calcula cumplimiento. Recibe `estadoInforme`
// (el estado global que AppInner obtiene de consolidar(construirChecks(...)),
// exactamente el mismo que muestra el Resumen de Resultados) y el estado de
// asignación de soluciones por sistema (proy.estructuras[].soluciones). Así la
// barra no puede contradecir a Resultados.
// ─────────────────────────────────────────────────────────────────────────────

import { ESTADO } from './status.js'

// Elementos REQUERIDOS para el informe (tabique es opcional).
export const ELEMS_RAMPA = [
  { key: 'muro',  label: 'Muro'  },
  { key: 'techo', label: 'Techo' },
  { key: 'piso',  label: 'Piso'  },
]

// Etiqueta corta y concreta de un sistema estructural (ej. "Pisos 2").
export function etiquetaSistema(est) {
  if (!est) return 'Sistema'
  if (est.desde != null && est.desde !== '') {
    const h = est.hasta != null && est.hasta !== '' && est.hasta !== est.desde ? `–${est.hasta}` : ''
    return `Pisos ${est.desde}${h}`
  }
  return est.sector || est.tipo || 'Sistema'
}

const asignado = (est, key) => !!est?.soluciones?.[key]?.solucion

/**
 * Deriva el estado de la rampa.
 * @param {object} args
 *   estructuras   - proy.estructuras (array de sistemas con .soluciones)
 *   estadoInforme - estado global de Resultados (ESTADO.*): MISMA fuente.
 * @returns {{ elementos, faltantes, asignacionCompleta, cumple, destacado, estadoInforme }}
 */
export function estadoRampaInforme({ estructuras = [], estadoInforme = null } = {}) {
  const sistemas = Array.isArray(estructuras) ? estructuras : []

  // Por elemento requerido: ✓ solo si está asignado en TODOS los sistemas.
  const elementos = ELEMS_RAMPA.map(e => ({
    key: e.key,
    label: e.label,
    ok: sistemas.length > 0 && sistemas.every(est => asignado(est, e.key)),
  }))

  // Faltantes concretos (elemento + sistema) para nombrarlos en la barra.
  const faltantes = []
  for (const est of sistemas) {
    for (const e of ELEMS_RAMPA) {
      if (!asignado(est, e.key)) faltantes.push({ key: e.key, label: e.label, sistema: etiquetaSistema(est) })
    }
  }

  const asignacionCompleta = sistemas.length > 0 && faltantes.length === 0
  const cumple = estadoInforme === ESTADO.CUMPLE  // fuente única: consolidar() de Resultados

  return {
    elementos,
    faltantes,
    asignacionCompleta,
    cumple,
    // El botón se destaca solo cuando el set mínimo está completo Y el informe CUMPLE.
    destacado: asignacionCompleta && cumple,
    estadoInforme,
  }
}
