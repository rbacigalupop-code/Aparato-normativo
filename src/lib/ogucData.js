/**
 * OGUC Data Functions — Cargar datos normativos desde Supabase
 * En desarrollo/offline: fallback a datos locales
 */
import { supabase } from '../supabase.js'

// Datos locales fallback (mismos que en data.js)
const OGUC_RF_LETRAS_LOCAL = {
  a: { 1:'F180', 2:'F120', 3:'F120', 4:'F120', 5:'F120', 6:'F30',  7:'F60',  8:'F120', 9:'F60'  },
  b: { 1:'F150', 2:'F120', 3:'F90',  4:'F90',  5:'F90',  6:'F15',  7:'F30',  8:'F90',  9:'F60'  },
  c: { 1:'F120', 2:'F90',  3:'F60',  4:'F60',  5:'F60',  6:null,   7:'F15',  8:'F60',  9:'F30'  },
  d: { 1:'F120', 2:'F60',  3:'F60',  4:'F60',  5:'F30',  6:null,   7:null,   8:'F30',  9:'F15'  },
}

// Mapeo elemento → columna de la OGUC Tabla 1 (Art. 4.3.3). Los números de
// COLUMNA deben corresponder al orden OFICIAL de los grupos de la tabla:
//   (1) Muros cortafuego
//   (2) Muros zona vertical de seguridad y caja de escalera
//   (3) Muros caja de ascensores
//   (4) Muros divisorios entre unidades (hasta la cubierta)
//   (5) Elementos soportantes verticales      ← estructura
//   (6) Muros no soportantes y tabiques
//   (7) Escaleras                              ← escaleras
//   (8) Elementos soportantes horizontales     ← entrepisos
//   (9) Techumbre incluido cielo falso         ← cubierta
// CORRECCIÓN 2026-12-18 (reporte de Martín, verificado vs Modulor + SVEA +
// formato MINVU AF-01): antes el mapeo era secuencial (estructura:2, cubierta:7,
// escaleras:9…), corrido respecto al orden oficial. Eso hacía, p. ej., que la
// techumbre en tipo D exigiera F-30 (fallback) en vez de F-15, y la estructura
// F-60 (col 2) en vez de F-30 (col 5). Los VALORES de OGUC_RF_LETRAS ya estaban
// bien por columna; solo este mapeo de nombres estaba mal.
const OGUC_ELEM_COL_LOCAL = {
  estructura:   5,   // Elementos soportantes verticales
  muros_sep:    4,   // Muros divisorios entre unidades
  cajas_esc:    2,   // Muros zona vertical de seguridad y caja de escalera
  muros_mismo:  3,   // Muros caja de ascensores (clave sin uso hoy)
  paredes_div:  6,   // Muros no soportantes y tabiques (clave sin uso hoy)
  cubierta:     9,   // Techumbre incluido cielo falso
  entrepisos:   8,   // Elementos soportantes horizontales
  escaleras:    7,   // Escaleras
}

const OGUC_TABLA1_LOCAL = {
  Habitacional: [
    { m2Min: 0, m2Max: Infinity, letras: ['d','d','c','c','b','a','a'] },
  ],
  'Hoteles o similares': [
    { m2Min: 5001, m2Max: Infinity, letras: ['c','b','a','a','a','a','a'] },
    { m2Min: 1501, m2Max: 5000,     letras: ['c','b','b','a','a','a','a'] },
    { m2Min: 501,  m2Max: 1500,     letras: ['c','c','b','b','a','a','a'] },
    { m2Min: 0,    m2Max: 500,      letras: ['d','c','b','b','a','a','a'] },
  ],
  Oficinas: [
    { m2Min: 1501, m2Max: Infinity, letras: ['c','c','b','b','a','a','a'] },
    { m2Min: 501,  m2Max: 1500,     letras: ['c','c','c','b','b','a','a'] },
    { m2Min: 0,    m2Max: 500,      letras: ['d','c','c','b','b','a','a'] },
  ],
  Museos: [
    { m2Min: 1501, m2Max: Infinity, letras: ['c','c','b','b','b','a','a'] },
    { m2Min: 501,  m2Max: 1500,     letras: ['c','c','c','b','b','a','a'] },
    { m2Min: 0,    m2Max: 500,      letras: ['d','c','c','b','b','a','a'] },
  ],
  'Salud (clínica, hospital, laboratorio)': [
    { m2Min: 1001, m2Max: Infinity, letras: ['c','b','b','a','a','a','a'] },
    { m2Min: 0,    m2Max: 1000,     letras: ['c','c','b','b','a','a','a'] },
  ],
  'Salud (policlínico)': [
    { m2Min: 401,  m2Max: Infinity, letras: ['c','c','b','b','b','a','a'] },
    { m2Min: 0,    m2Max: 400,      letras: ['d','c','c','b','b','a','a'] },
  ],
  'Restaurantes y fuentes de soda': [
    { m2Min: 501,  m2Max: Infinity, letras: ['b','a','a','a','a','a','a'] },
    { m2Min: 251,  m2Max: 500,      letras: ['c','b','b','a','a','a','a'] },
    { m2Min: 0,    m2Max: 250,      letras: ['d','c','c','b','b','a','a'] },
  ],
  'Locales comerciales': [
    { m2Min: 501,  m2Max: Infinity, letras: ['c','b','b','a','a','a','a'] },
    { m2Min: 201,  m2Max: 500,      letras: ['c','c','b','a','a','a','a'] },
    { m2Min: 0,    m2Max: 200,      letras: ['d','c','b','b','b','a','a'] },
  ],
  'Educación (pre/primaria)': [
    { m2Min: 1001, m2Max: Infinity, letras: ['b','a','a','a','a','a','a'] },
    { m2Min: 0,    m2Max: 1000,     letras: ['c','b','b','a','a','a','a'] },
  ],
  'Educación (secundaria/superior)': [
    { m2Min: 5001, m2Max: Infinity, letras: ['b','a','a','a','a','a','a'] },
    { m2Min: 1001, m2Max: 5000,     letras: ['c','b','b','a','a','a','a'] },
    { m2Min: 0,    m2Max: 1000,     letras: ['c','c','b','b','a','a','a'] },
  ],
}

/**
 * Obtiene OGUC_RF_LETRAS (mapping de letra → RF por columna)
 * Intenta desde Supabase, fallback a local
 */
export async function obtenerOGUCRFLetras() {
  try {
    if (!supabase) return OGUC_RF_LETRAS_LOCAL

    const { data, error } = await supabase
      .from('oguc_rf_letras')
      .select('*')
      .single()

    if (error) {
      console.warn('Error cargando OGUC_RF_LETRAS desde DB:', error.message)
      return OGUC_RF_LETRAS_LOCAL
    }

    return data?.data || OGUC_RF_LETRAS_LOCAL
  } catch (err) {
    console.warn('Usando OGUC_RF_LETRAS local:', err.message)
    return OGUC_RF_LETRAS_LOCAL
  }
}

/**
 * Obtiene OGUC_TABLA1 (mapping de destino + m² + pisos → letra)
 * Intenta desde Supabase, fallback a local
 */
export async function obtenerOGUCTabla1() {
  try {
    if (!supabase) return OGUC_TABLA1_LOCAL

    const { data, error } = await supabase
      .from('oguc_tabla1')
      .select('*')
      .single()

    if (error) {
      console.warn('Error cargando OGUC_TABLA1 desde DB:', error.message)
      return OGUC_TABLA1_LOCAL
    }

    return data?.data || OGUC_TABLA1_LOCAL
  } catch (err) {
    console.warn('Usando OGUC_TABLA1 local:', err.message)
    return OGUC_TABLA1_LOCAL
  }
}

/**
 * Obtiene OGUC_ELEM_COL (mapping de elemento → columna OGUC)
 * Intenta desde Supabase, fallback a local
 */
export async function obtenerOGUCElemCol() {
  try {
    if (!supabase) return OGUC_ELEM_COL_LOCAL

    const { data, error } = await supabase
      .from('oguc_elem_col')
      .select('*')
      .single()

    if (error) {
      console.warn('Error cargando OGUC_ELEM_COL desde DB:', error.message)
      return OGUC_ELEM_COL_LOCAL
    }

    return data?.data || OGUC_ELEM_COL_LOCAL
  } catch (err) {
    console.warn('Usando OGUC_ELEM_COL local:', err.message)
    return OGUC_ELEM_COL_LOCAL
  }
}

/**
 * Carga todos los datos OGUC en paralelo
 * Retorna { OGUC_RF_LETRAS, OGUC_TABLA1, OGUC_ELEM_COL }
 */
export async function cargarDatosOGUC() {
  const [rfLetras, tabla1, elemCol] = await Promise.all([
    obtenerOGUCRFLetras(),
    obtenerOGUCTabla1(),
    obtenerOGUCElemCol(),
  ])

  return {
    OGUC_RF_LETRAS: rfLetras,
    OGUC_TABLA1: tabla1,
    OGUC_ELEM_COL: elemCol,
  }
}

/**
 * Exporta datos locales para bootstrap/offline
 */
export {
  OGUC_RF_LETRAS_LOCAL,
  OGUC_TABLA1_LOCAL,
  OGUC_ELEM_COL_LOCAL,
}
