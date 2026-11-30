// ─────────────────────────────────────────────────────────────────────────────
// checks.js — construirChecks: FUENTE ÚNICA de los checks del Resumen.
//
// Extraído de App.jsx (Fase 1.5) para que el accesor canónico del cumplimiento
// viva en un módulo HOJA, sin imports de vuelta a las vistas (evita el ciclo/TDZ
// que tiró la pantalla blanca). La función es idéntica a la que estaba en
// App.jsx; su comportamiento está congelado por construir_checks_golden.test.jsx.
//
// La usan TabResultados (tabla + Resumen) y AppInner (rampa de Soluciones). Al
// compartir esta función, la barra de Soluciones no puede diferir de Resultados.
// Las funciones OGUC (getLetraOGUC/getRFDeLetra) se INYECTAN como parámetros
// (vienen bindeadas con ogucData desde App.jsx) — por eso no se importan aquí.
// ─────────────────────────────────────────────────────────────────────────────

import { peorUPorElemento, uCumpleMax } from '../engines/thermal.js'
import { ESTADO, aplicarResoluciones } from './status.js'
import { LISTADO_LOSCAT, validarVigenciaFicha } from '../../data/normativa/registry.js'
import { reglaPiso, tipoPisoEfectivo, tipoPisoInferido } from './piso.js'
import { rfEfectivo } from './fuego.js'
import { rfStringToNumber, requiereCajaEscalera } from '../engines/fire.js'
import { rwFachadaCompuesta, lnwConMejora } from '../engines/acoustic.js'
import { uMaxEfectiva } from '../../data/pda.js'
import {
  RF_DEF, RF_PISOS, USO_TO_OGUC, AC_DEF, AC_IMPACT_DEF, PUERTA_U, MAT_ESCAL,
} from '../../data.js'

const rfN = rfStringToNumber
// L'n,w efectivo del entrepiso = base − ΔL,w del revestimiento elegido (si hay).
const lnwEfectivo = (acImpactoPisos) => lnwConMejora(acImpactoPisos?.lnw, acImpactoPisos?.mejora)

// ctx: { proy, termica, calcUInit, zona (objeto ZONAS[proy.zona]), uso,
//        escaleras, resolucionesNV, getLetraOGUC, getRFDeLetra }
export function construirChecks({ proy, termica, calcUInit, zona, uso, escaleras, resolucionesNV, getLetraOGUC, getRFDeLetra }) {
    if (!zona || !uso) return []
    // Peor U por elemento (U máximo = más exigente). Combina los U CALCULADOS
    // en Cálculo U (claves 'elem' y 'estId::elem') con el U de CATÁLOGO de las
    // soluciones asignadas por sistema que aún no se recalcularon — así una
    // solución no conforme (p.ej. un techo de otra estructura con U de ficha
    // > U-máx) no desaparece del resumen mientras el Módulo 2b la marca NO
    // CUMPLE. Ver peorUPorElemento() en thermal.js.
    const uMuro  = peorUPorElemento(calcUInit, proy.estructuras, 'muro')  ?? termica.muro?.u
    const uTecho = peorUPorElemento(calcUInit, proy.estructuras, 'techo') ?? termica.techo?.u
    const uPiso  = peorUPorElemento(calcUInit, proy.estructuras, 'piso')  ?? termica.piso?.u
    const uPuerta = termica.puerta?.u
    // RF dinámicos desde OGUC Tabla 1 (letra a/b/c/d según superficie + pisos).
    // Si no hay datos OGUC, fallback al estático RF_DEF. CRÍTICO: los checks
    // del resumen DEBEN usar el mismo criterio que la pestaña Fuego, sino
    // aparecen contradicciones (ej. tabla muestra CUMPLE pero resumen NO CUMPLE).
    //
    // Reporte de Martin Contreras 2026-05-27: escaleras F30 vs F15 (OGUC letra
    // D) cumplía en la tabla pero el resumen seguía exigiendo F60 (RF_DEF).
    //
    // Causa raíz descubierta 2026-05-27 (2do screenshot): el wrapper
    // getRFOGUC_loaded en App.jsx:8948 pasa los args a obtenerRFOGUC en
    // ORDEN INCORRECTO (uso, destino, m2, pisos vs uso, superficie, pisos,
    // elemento) y NUNCA pasa elemId. Resultado: siempre retorna null →
    // siempre se usa el fallback RF_DEF.
    //
    // Workaround: usar la MISMA cadena que TabFuego (getLetraOGUC +
    // getRFDeLetra). Bypassa obtenerRFOGUC entera, garantiza coherencia.
    const _destinoOGUC = proy.destinoOGUC || (USO_TO_OGUC[uso]?.length === 1 ? USO_TO_OGUC[uso][0] : '')
    const _letraOgucR  = _destinoOGUC && proy.superficie && getLetraOGUC
      ? getLetraOGUC(_destinoOGUC, parseFloat(proy.superficie) || 0, parseInt(proy.pisos) || 1)
      : null
    const _ogucRfEsc   = _letraOgucR && getRFDeLetra ? getRFDeLetra(_letraOgucR, 'escaleras')  : null
    const _ogucRfCub   = _letraOgucR && getRFDeLetra ? getRFDeLetra(_letraOgucR, 'cubierta')   : null
    const _ogucRfCaja  = _letraOgucR && getRFDeLetra ? getRFDeLetra(_letraOgucR, 'cajas_esc')  : null
    // Estructura y muros de separación: MISMA fuente que el Módulo Fuego (OGUC
    // Tabla 1 por letra+columna primero). Antes el Resumen saltaba este paso y
    // mostraba RF_PISOS/RF_DEF, divergiendo de la pestaña Fuego (p. ej. F30 vs F60).
    const _ogucRfEstr  = _letraOgucR && getRFDeLetra ? getRFDeLetra(_letraOgucR, 'estructura') : null
    const _ogucRfMuros = _letraOgucR && getRFDeLetra ? getRFDeLetra(_letraOgucR, 'muros_sep')  : null
    const _rfReqEsc    = _ogucRfEsc  || RF_DEF[uso]?.escaleras || 'F0'
    const _rfReqCub    = _ogucRfCub  || RF_DEF[uso]?.cubierta  || 'F0'
    const _rfReqCaja   = _ogucRfCaja || RF_DEF[uso]?.cajas_esc || null
    // Fallbacks espejo de TabFuego: estructura→RF_PISOS, muros_sep→RF_DEF.
    const _rfReqEstr   = _ogucRfEstr  || (proy.pisos ? RF_PISOS(uso, proy.pisos) : RF_DEF[uso]?.estructura)
    const _rfReqMuros  = _ogucRfMuros || RF_DEF[uso]?.muros_sep || null
    // U-máx efectiva (zona DS N°15 vs PDA según tipo de obra) — misma fuente que
    // los paneles de Cálculo U y Térmica, para que los resúmenes no diverjan.
    const _umMuro  = uMaxEfectiva(proy.comuna, 'muro',  zona.muro,  proy.tipoObra)
    const _umTecho = uMaxEfectiva(proy.comuna, 'techo', zona.techo, proy.tipoObra)
    const _umPiso  = uMaxEfectiva(proy.comuna, 'piso',  zona.piso,  proy.tipoObra)
    // Rw de fachada: prioridad manual (override) → composición muro+ventana en
    // paralelo (el vidrio baja el conjunto) → null. Mismo criterio que el panel
    // Acústica, para que resumen y panel no diverjan.
    const _acFachReq = AC_DEF[uso]?.fachada || 0
    const _rwFachManual = termica.ac_fachada?.rw ? parseFloat(termica.ac_fachada.rw) : null
    const _rwFachComp = _rwFachManual == null
      ? rwFachadaCompuesta({ rwMuro: parseFloat(termica.muro?.rw) || 0, rwVentana: termica.ac_fachada?.rwVentana, pctVidriado: termica.ac_fachada?.pctVidriado })
      : null
    const _rwFachVal = _rwFachManual != null ? _rwFachManual : (_rwFachComp ? _rwFachComp.combinado : null)
    // RF efectiva (override manual o, si no, la de la solución aplicada) — MISMA
    // fuente que el Módulo 3 (lib/compliance/fuego.js), para que no se contradigan.
    const _rfEstr     = rfEfectivo(termica, 'estructura')
    const _rfMurosSep = rfEfectivo(termica, 'muros_sep')
    const _rfCub      = rfEfectivo(termica, 'cubierta')
    const _rows = [
      { label:'Muro U',            val: uMuro  ? String(parseFloat(uMuro).toFixed(4))  : null, max:`≤ ${_umMuro} W/m²K`,  ok: !uMuro  || uCumpleMax(uMuro,  _umMuro),  obligatorio: !!_umMuro },
      { label:'Techo U',           val: uTecho ? String(parseFloat(uTecho).toFixed(4)) : null, max:`≤ ${_umTecho} W/m²K`, ok: !uTecho || uCumpleMax(uTecho, _umTecho), obligatorio: !!_umTecho },
      (() => {
        // Piso: no se asume "ventilado". El tipo EFECTIVO = override de Diagnóstico
        // (proy.tipoPiso) o, si está vacío, el inferido de la solución de piso
        // aplicada (fuente única; ver piso.js). Sin clasificar y con U → NO_VERIFICADO.
        const _rp  = reglaPiso(tipoPisoEfectivo(proy, termica))
        const _inf = tipoPisoInferido(proy, termica)
        const _norma = `DS N°15 · ${_rp.label}${_inf ? ' (inferido de la solución)' : ''}`
        const _base = { label:'Piso U', val: uPiso ? String(parseFloat(uPiso).toFixed(4)) : null, max:`≤ ${_umPiso} W/m²K`, ok: !uPiso || uCumpleMax(uPiso, _umPiso), obligatorio: !!_umPiso, norma:_norma }
        if (uPiso && _rp.requiereClasificar) {
          return { ..._base, estado: ESTADO.NO_VERIFICADO, max: 'Clasifique el piso (ventilado / sobre terreno)' }
        }
        return _base
      })(),
      { label:'Puerta U',          val: uPuerta,                    max: PUERTA_U[proy.zona]?`≤ ${PUERTA_U[proy.zona]} W/m²K`:'—', ok: !uPuerta || !PUERTA_U[proy.zona] || parseFloat(uPuerta) <= PUERTA_U[proy.zona] },
      { label:'RF Estructura',     val: _rfEstr || null,            max:`≥ ${_rfReqEstr}`,            ok: !_rfEstr || rfN(_rfEstr) >= rfN(_rfReqEstr), obligatorio: rfN(_rfReqEstr) > 0 },
      { label:'RF Muros sep.',     val: _rfMurosSep || null,        max:`≥ ${_rfReqMuros}`,           ok: !_rfMurosSep || rfN(_rfMurosSep) >= rfN(_rfReqMuros||'F0'), norma:'OGUC Art. 4.5.4' },
      // RF Caja escalera: solo se evalúa si la caja está en uso (OGUC obliga
      // o el usuario opt-in vía escaleras.tieneCaja). El val viene del state
      // lifted de escaleras (material elegido en CalcRFEscalera).
      ...(() => {
        const _cajaActiva = escaleras?.tieneCaja === null || escaleras?.tieneCaja === undefined
          ? requiereCajaEscalera(uso, proy.pisos)
          : !!escaleras?.tieneCaja
        if (!_cajaActiva) return []  // no se exige → fuera del resumen
        const _matCajaSel = MAT_ESCAL.find(m => m.id === (escaleras?.matCajaId || 'ha'))
        const _rfCajaSel  = _matCajaSel?.rfBase || null
        return [{
          label:'RF Caja escalera',
          val:   _rfCajaSel,
          max:   _rfReqCaja ? `≥ ${_rfReqCaja}` : '—',
          ok:    !_rfCajaSel || !_rfReqCaja || rfN(_rfCajaSel) >= rfN(_rfReqCaja),
          norma: 'OGUC Art. 4.5.7 Col.(4)',
          obligatorio: rfN(_rfReqCaja) > 0,
        }]
      })(),
      // RF Escaleras: prioridad val → 1) input manual del dropdown · 2) material
      // elegido en CalcRFEscalera (escaleras.matId → MAT_ESCAL[].rfBase).
      (() => {
        // Escalera de evacuación exigible según uso/pisos (vivienda unifamiliar exenta)
        const _escReq = requiereCajaEscalera(uso, proy.pisos)
        const _matEscSel = MAT_ESCAL.find(m => m.id === (escaleras?.matId || 'ha'))
        const _valEsc = termica.rf_escaleras?.rf || _matEscSel?.rfBase || null
        if (!_escReq) return {
          label:'RF Escaleras', val:'No exigible (uso/pisos)', max:'—', ok:true,
          informativo:true, noAplica:true, norma:'OGUC Art. 4.5.7 Col.(9)',
        }
        return {
          label:'RF Escaleras',
          val:   _valEsc,
          max:   `≥ ${_rfReqEsc}`,
          ok:    !_valEsc || rfN(_valEsc) >= rfN(_rfReqEsc),
          norma: 'OGUC Art. 4.5.7 Col.(9)',
          obligatorio: rfN(_rfReqEsc) > 0,
        }
      })(),
      { label:'RF Cubierta',       val: _rfCub || null,             max:`≥ ${_rfReqCub}`,             ok: !_rfCub || rfN(_rfCub) >= rfN(_rfReqCub), norma:'OGUC Art. 4.5.7 Col.(7)', obligatorio: rfN(_rfReqCub) > 0 },
      { label:'Rw entre unidades', val: termica.ac_entre_unidades?.rw ? termica.ac_entre_unidades.rw+' dB':null, max:`≥ ${AC_DEF[uso]?.entre_unidades} dB`, ok: !termica.ac_entre_unidades?.rw || parseFloat(termica.ac_entre_unidades.rw) >= (AC_DEF[uso]?.entre_unidades||0) },
      { label:'Rw fachada',        val: _rwFachVal != null ? `${_rwFachVal} dB${_rwFachComp ? ' (muro+ventana)' : ''}` : null, max:`≥ ${AC_DEF[uso]?.fachada} dB`, ok: _rwFachVal == null || _rwFachVal >= _acFachReq, norma: _rwFachComp ? 'Composición muro+ventana en paralelo (ISO 12354-3)' : undefined },
      { label:'Rw entre pisos',    val: termica.ac_entre_pisos?.rw  ? termica.ac_entre_pisos.rw+' dB':null,   max:`≥ ${AC_DEF[uso]?.entre_pisos} dB`,    ok: !termica.ac_entre_pisos?.rw   || parseFloat(termica.ac_entre_pisos.rw)   >= (AC_DEF[uso]?.entre_pisos||0) },
      (() => {
        // B7 · no aplica si el entrepiso no separa unidades distintas (Art. 4.1.6)
        const noAplicaImp = termica.ac_impacto_pisos?.entreUnidades === false
        const { base, mejora, efectivo } = lnwEfectivo(termica.ac_impacto_pisos)
        const lim = AC_IMPACT_DEF[uso]?.entre_pisos
        return { label:"L'n,w impacto pisos",
          val: noAplicaImp ? 'Misma unidad' : (base ? (mejora ? `${efectivo} dB (con ${mejora.codigo})` : `${base} dB`) : null),
          max: noAplicaImp ? '—' : `≤ ${lim} dB`,
          ok: noAplicaImp || !base || efectivo <= (lim||99),
          informativo: noAplicaImp || undefined,
          noAplica: noAplicaImp || undefined,
          norma: uso==='Vivienda' ? 'OGUC Art. 4.1.6 (L\'nT,w ≤ 75 dB)' : 'NCh352:2013 (referencia)' }
      })(),
    ]
    // Cruce acústico ESTIMADO de una solución PDA de muro (Rw ley de masa vs
    // fachada NCh352). No certificado → informativo: se muestra pero NO gatea el
    // cumplimiento. Solo si el usuario aún no ingresó un Rw certificado de fachada.
    const _pdaMuro = termica.muro?.solucion
    if (_pdaMuro?.esPDA && _pdaMuro.rwEstimado != null && AC_DEF[uso]?.fachada && _rwFachVal == null) {
      _rows.push({
        label: 'Rw fachada (PDA · estimado)',
        val: `~${_pdaMuro.rwEstimado} dB`,
        max: `≥ ${AC_DEF[uso].fachada} dB`,
        ok: _pdaMuro.rwEstimado >= AC_DEF[uso].fachada,
        norma: 'Ley de masa (ISO 15712) — estimado, no certificado',
        informativo: true,
      })
    }
    // Vigencia de fichas LOSCAT (regla 1.6 del Listado E14): una ficha cuya
    // vigencia esté vencida NO acredita el cumplimiento del Art. 4.1.10 OGUC.
    const _codigosAsignados = new Set()
    ;['muro','techo','piso','tabique'].forEach(el => { const c = termica[el]?.solucion?.cod; if (c) _codigosAsignados.add(c) })
    ;(proy.estructuras || []).forEach(est => Object.values(est.soluciones || {}).forEach(d => { if (d?.solucion?.cod) _codigosAsignados.add(d.solucion.cod) }))
    if (_codigosAsignados.size > 0) {
      const _vencidas = [..._codigosAsignados].map(cod => ({ cod, v: validarVigenciaFicha(cod) })).filter(x => !x.v.vigente)
      _rows.push({
        label: 'Vigencia fichas LOSCAT',
        val: _vencidas.length ? `${_vencidas.length} ficha(s) vencida(s): ${_vencidas.map(x => x.cod).join(', ')}` : `Vigentes · ${LISTADO_LOSCAT}`,
        max: 'Ficha vigente (regla 1.6)',
        ok: _vencidas.length === 0,
        obligatorio: true,
        norma: 'LOSCAT E14 · Art. 4.1.10 OGUC',
      })
    }
    // Los checks OBLIGATORIOS sin dato NO se descartan: quedan como
    // NO_VERIFICADO (ver status.js) y bloquean el CUMPLE global. Los opcionales
    // sin dato sí se ocultan. Esto elimina el fail-open (proyecto vacío = CUMPLE).
    // Sobre ese resultado se aplican las resoluciones declaradas por el profesional
    // (No aplica / Acreditado por documento), que solo actúan sobre NO_VERIFICADO.
    return aplicarResoluciones(_rows.filter(c => c.val || c.obligatorio), resolucionesNV)
}
