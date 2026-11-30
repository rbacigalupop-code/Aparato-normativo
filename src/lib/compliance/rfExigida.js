// ─────────────────────────────────────────────────────────────────────────────
// rfExigida.js — Accesor canónico de la RF EXIGIDA por OGUC Tabla 1.
//
// Fase 1.5. La exigencia de RF por elemento sale de la OGUC Tabla 1 (letra a/b/c/d
// según destino+superficie+pisos → columna del elemento). Esa lógica estaba
// DUPLICADA inline en construirChecks (Resumen) y en TabFuego (Módulo Fuego), lo
// que ya causó divergencias (≥F30 vs ≥F60). Aquí vive una sola vez.
//
// IMPORTANTE (behavior-preserving): este accesor devuelve SOLO el valor OGUC (o
// null). Los FALLBACKS (RF_PISOS / RF_DEF) difieren por elemento y por vista
// (p. ej. construirChecks añade `|| RF_DEF.cajas_esc`, TabFuego no), así que se
// aplican en cada call-site, NO aquí. Unificarlos cambiaría el comportamiento.
//
// Las funciones OGUC (getLetraOGUC/getRFDeLetra) se INYECTAN ya bindeadas con
// ogucData (igual que en construirChecks) — por eso no se importan aquí.
// ─────────────────────────────────────────────────────────────────────────────

import { USO_TO_OGUC, RF_ELEM_REQ } from '../../data.js'

// Letra OGUC Tabla 1 del proyecto (a/b/c/d) o null si faltan datos. Derivación
// idéntica a la que usaba construirChecks: destino explícito o, si el uso mapea a
// un único destino OGUC, ese; requiere superficie.
export function letraOGUCDe({ destinoOGUC, uso, superficie, pisos }, getLetraOGUC) {
  const _destino = destinoOGUC || (USO_TO_OGUC[uso]?.length === 1 ? USO_TO_OGUC[uso][0] : '')
  return _destino && superficie && getLetraOGUC
    ? getLetraOGUC(_destino, parseFloat(superficie) || 0, parseInt(pisos) || 1)
    : null
}

// RF OGUC de un elemento a partir de una letra ya conocida. null si no hay letra,
// no hay función, o la columna del elemento está vacía en esa letra (p. ej.
// cubierta en Letra D → null, se resuelve con fallback en el call-site).
export function rfDeLetraElemento(letra, elem, getRFDeLetra) {
  return letra && getRFDeLetra ? (getRFDeLetra(letra, elem) || null) : null
}

// Conveniencia: deriva la letra y devuelve la RF OGUC del elemento en un paso.
export function rfOGUCElemento(elem, ctx, getLetraOGUC, getRFDeLetra) {
  return rfDeLetraElemento(letraOGUCDe(ctx, getLetraOGUC), elem, getRFDeLetra)
}

// Mapeo del elemento TÉRMICO (muro/techumbre/piso/tabique…) a su columna OGUC
// Tabla 1 para la RF exigida. Espeja el rol de fuego que ya evalúa TabFuego
// (solForElem): el muro/piso portante es "estructura" (col 2), el techo es
// "cubierta" (col 7), el tabique es "muros_sep" (col 3). puerta/ventana no tienen
// columna en Tabla 1 (la puerta usa PUERTA_RF, vía RF_ELEM_REQ).
const OGUC_COL_SOLUCION = {
  muro: 'estructura', piso: 'estructura',
  techo: 'cubierta', techumbre: 'cubierta',
  tabique: 'muros_sep',
}

// RF EXIGIDA a una solución constructiva por elemento, FUENTE ÚNICA para las
// vistas (Soluciones, tarjetas de Resultados). OGUC Tabla 1 por letra+columna
// PRIMERO (igual que construirChecks/TabFuego), con RF_ELEM_REQ como fallback
// EXACTO (preserva el comportamiento cuando no hay datos OGUC). Decisión
// 2026-11-30: el muro/piso portante exige la RF de estructura OGUC (col 2, p. ej.
// F60 en Letra D), no el RF_PISOS genérico (F30) — así Soluciones no diverge de
// Fuego/Resumen. getLetraOGUC/getRFDeLetra se inyectan ya bindeadas.
export function rfExigidaSolucion(elem, { uso, destinoOGUC, superficie, pisos, zona } = {}, getLetraOGUC, getRFDeLetra) {
  const col = OGUC_COL_SOLUCION[elem]
  const oguc = col ? rfOGUCElemento(col, { destinoOGUC, uso, superficie, pisos }, getLetraOGUC, getRFDeLetra) : null
  return oguc || RF_ELEM_REQ(elem, uso, pisos, zona)
}
