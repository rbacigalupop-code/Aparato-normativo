// ─────────────────────────────────────────────────────────────────────────────
// construir_checks_golden.test.jsx — Golden / caracterización de construirChecks.
//
// RED DE SEGURIDAD para la Fase 1.5 (extracción de construirChecks de App.jsx a
// un módulo hoja). construirChecks es el corazón del cumplimiento (lo consumen
// TabResultados y la rampa de Soluciones) y HOY no tiene test directo. Antes de
// moverlo, este test congela su salida sobre fixtures reales: si la extracción
// cambiara el comportamiento en lo más mínimo, el snapshot deja de cuajar.
//
// Determinista: las funciones OGUC se bindean con las MISMAS tablas reales que
// usa producción (espejo de supabase/ogucData), inline — sin cargar nada async.
// Requiere jsdom porque importar App.jsx arrastra AuthGate/MigrationGate (tocan
// `document` a nivel de módulo).
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect } from 'vitest'
import { construirChecks } from '../lib/compliance/checks.js'
import { consolidar } from '../lib/compliance/status.js'
import { obtenerLetraOGUC, obtenerRFdeLetra } from '../lib/engines/fire.js'
import { ZONAS } from '../data.js'

// Tablas OGUC reales (espejo de producción; mismas que fire.test.js).
const OGUC_TABLA1_REAL = {
  Habitacional: [{ m2Min: 0, m2Max: Infinity, letras: ['d', 'd', 'c', 'c', 'b', 'a', 'a'] }],
}
const OGUC_RF_LETRAS_REAL = {
  d: { 1: 'F120', 2: 'F60', 3: 'F60', 4: 'F60', 5: 'F30', 6: null,   7: null,   8: 'F30', 9: 'F15' },
  c: { 1: 'F120', 2: 'F90', 3: 'F60', 4: 'F60', 5: 'F60', 6: null,   7: 'F15',  8: 'F60', 9: 'F30' },
}
// Mapeo CORREGIDO 2026-12-18 al orden oficial OGUC Tabla 1 (ver ogucData.js).
const OGUC_ELEM_COL_REAL = {
  estructura: 5, muros_sep: 4, cajas_esc: 2, muros_mismo: 3,
  paredes_div: 6, cubierta: 9, entrepisos: 8, escaleras: 7,
}
const getLetraOGUC = (destino, m2, pisos) => obtenerLetraOGUC(destino, m2, pisos, OGUC_TABLA1_REAL)
const getRFDeLetra = (letra, elemId) => obtenerRFdeLetra(letra, elemId, OGUC_RF_LETRAS_REAL, OGUC_ELEM_COL_REAL)

// Proyección estable de los checks (ignora campos de estilo/efímeros).
const proj = (checks) => checks.map(c => ({
  label: c.label, val: c.val ?? null, max: c.max ?? null, ok: !!c.ok,
  obligatorio: !!c.obligatorio, estado: c.estado ?? null,
  informativo: !!c.informativo, noAplica: !!c.noAplica,
}))

function run(ctx) {
  const checks = construirChecks({ ...ctx, getLetraOGUC, getRFDeLetra })
  const cons = consolidar(checks)
  return { rows: proj(checks), estado: cons.estado, contadores: cons.contadores }
}

describe('construirChecks — golden (congela el comportamiento antes de extraer)', () => {
  // Fixture A — Quillón: Zona F, vivienda Habitacional, 2 pisos → Letra D.
  // Techo 1.1.G.M2.1 catálogo 0.38 pero homologado a 0.2754 en Cálculo U
  // (clave estId::techo). Muro 0.3853. RF de estructura/muros desde OGUC.
  it('A · Quillón (Zona F, vivienda 2 pisos, techo homologado) — snapshot', () => {
    const out = run({
      proy: {
        zona: 'F', uso: 'Vivienda', destinoOGUC: 'Habitacional', superficie: '120',
        pisos: '2', comuna: 'Quillón', tipoObra: 'obra_nueva',
        estructuras: [{
          id: 'est1', tipo: 'Entramado madera', desde: '1', hasta: '2',
          soluciones: {
            muro:  { solucion: { cod: '1.2.G.C1.3' }, u: '0.3853', rf: 'F30' },
            techo: { solucion: { cod: '1.1.G.M2.1' }, u: '0.38',   rf: 'F30' },
          },
        }],
      },
      termica: {
        muro:  { solucion: { cod: '1.2.G.C1.3' }, u: '0.3853', rf: 'F30' },
        techo: { solucion: { cod: '1.1.G.M2.1' }, u: '0.38',   rf: 'F30' },
        estructura: { rf: 'F60' }, muros_sep: { rf: 'F60' }, cubierta: { rf: 'F15' },
      },
      calcUInit: { 'est1::techo': { res: { U: 0.2754 } }, 'est1::muro': { res: { U: 0.3853 } } },
      zona: ZONAS['F'], uso: 'Vivienda', escaleras: {}, resolucionesNV: {},
    })
    expect(out).toMatchSnapshot()
  })

  // Fixture B — proyecto incompleto: zona/uso pero sin soluciones ni térmica.
  // Debe producir obligatorios NO_VERIFICADO (no fail-open) → estado global
  // distinto de CUMPLE. Congela ese comportamiento de "no vacío = CUMPLE".
  it('B · incompleto (Zona F, vivienda 1 piso, sin datos) — snapshot', () => {
    const out = run({
      proy: { zona: 'F', uso: 'Vivienda', destinoOGUC: 'Habitacional', superficie: '80', pisos: '1', comuna: 'Quillón', estructuras: [] },
      termica: {},
      calcUInit: {},
      zona: ZONAS['F'], uso: 'Vivienda', escaleras: {}, resolucionesNV: {},
    })
    expect(out).toMatchSnapshot()
  })

  it('invariante: sin zona o sin uso → checks vacíos', () => {
    expect(construirChecks({ proy: {}, termica: {}, calcUInit: {}, zona: null, uso: '', escaleras: {}, resolucionesNV: {}, getLetraOGUC, getRFDeLetra })).toEqual([])
    expect(construirChecks({ proy: {}, termica: {}, calcUInit: {}, zona: ZONAS['F'], uso: '', escaleras: {}, resolucionesNV: {}, getLetraOGUC, getRFDeLetra })).toEqual([])
  })
})
