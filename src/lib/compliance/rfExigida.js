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

import { USO_TO_OGUC } from '../../data.js'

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
