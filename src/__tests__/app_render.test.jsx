// @vitest-environment jsdom
// ─────────────────────────────────────────────────────────────────────────────
// app_render.test.jsx — Smoke test de RENDER de AppInner.
//
// Por qué existe: los errores en tiempo de render (TDZ: usar una variable antes
// de declararla, p. ej. un useMemo cuyo array de dependencias referencia un
// useState posterior) NO los atrapan ni `vite build` ni los tests unitarios,
// porque ninguno renderiza este árbol. Ya pasó dos veces en producción
// (areasBase; cumplimientoInforme/escaleras → "Cannot access 'ua' before
// initialization", pantalla blanca post-login).
//
// Qué hace: monta AppInner con un AuthContext falso (usuario logueado) y lo
// renderiza a string con react-dom/server. renderToStaticMarkup ejecuta el
// cuerpo del componente —incluyendo todos los useState/useMemo en orden—, así
// que un TDZ en el render lanza y el test falla. Requiere entorno jsdom porque
// al importar App.jsx se cargan AuthGate/MigrationGate, que tocan `document` a
// nivel de módulo.
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'
import { AppInner } from '../App.jsx'
import { AuthContext } from '../hooks/useAuth.jsx'

const noop = () => {}
const asyncNoop = async () => ({ ok: true })

// Valor de contexto falso: usuario logueado, sin red. Mismos nombres de campo
// que el value real de AuthProvider (useAuth.jsx) para que AppInner y sus hijos
// lean lo que esperan durante el render.
const fakeAuth = {
  session: { user: { id: 'u-test' } },
  user: { id: 'u-test' },
  perfil: {
    rol: 'user',
    plan: 'pro',
    nombre_completo: 'Usuario Test',
    organizaciones: { id: 'org-test', nombre: 'Estudio Test' },
  },
  organizaciones: [{ id: 'org-test', nombre: 'Estudio Test' }],
  orgActual: { id: 'org-test', nombre: 'Estudio Test' },
  cargando: false,
  error: null,
  modoRecovery: false,
  tokens: { disponibles: 10, usados: 0 },
  isAdmin: false,
  isLoggedIn: true,

  // Funciones (no-ops: los efectos no corren bajo renderToStaticMarkup).
  signUp: asyncNoop, signIn: asyncNoop, signOut: asyncNoop,
  enviarResetPassword: asyncNoop, actualizarPassword: asyncNoop, cancelarRecovery: noop,
  switchOrganzacion: noop, invitarUsuario: asyncNoop, absorberUsuario: asyncNoop,
  setRecibeSignups: asyncNoop, getRecibeSignups: asyncNoop, listarUsuarios: asyncNoop,
  listarInvitacionesPendientes: asyncNoop, cancelarInvitacion: asyncNoop,
  reenviarInvitacion: asyncNoop, cambiarRol: asyncNoop, desactivarUsuario: asyncNoop,
  reactivarYEnviarEmail: asyncNoop, eliminarUsuario: asyncNoop, generarLinkInvitacion: asyncNoop,
  refrescarPerfil: asyncNoop, recargarTokens: asyncNoop, consumirToken: asyncNoop,
  asignarTokens: asyncNoop, establecerTokens: asyncNoop, resetearTokensUsados: asyncNoop,
  listarUsuariosConTokens: asyncNoop,
}

function renderApp() {
  return renderToStaticMarkup(
    React.createElement(AuthContext.Provider, { value: fakeAuth },
      React.createElement(AppInner))
  )
}

describe('AppInner — smoke test de render (guarda contra TDZ / ReferenceError)', () => {
  it('monta sin lanzar en tiempo de render', () => {
    expect(renderApp).not.toThrow()
  })

  it('produce HTML no vacío (el árbol realmente renderizó)', () => {
    const html = renderApp()
    expect(typeof html).toBe('string')
    expect(html.length).toBeGreaterThan(100)
  })
})
