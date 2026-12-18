// ─────────────────────────────────────────────────────────────────────────────
// elevaciones.test.js — Vistas frontales SVG de puertas y ventanas (puras).
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect } from 'vitest'
import {
  elevacionPuertaSVG, elevacionVentanaSVG, colorMarcoDeNombre, tipoVidrioDeNombre,
} from '../lib/charts/elevaciones.js'

describe('elevacionPuertaSVG', () => {
  it('devuelve un SVG con las cotas en metros', () => {
    const svg = elevacionPuertaSVG({ anchoM: 0.85, altoM: 2.0, color: '#6b7280', etiqueta: 'Acero PU' })
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).toContain('0.85 m')
    expect(svg).toContain('2.00 m')
    expect(svg).toContain('Acero PU')
    expect(svg).toContain('#6b7280')  // color del material de la hoja
  })
  it('conserva la proporción real (más alta que ancha → viewBox más alto)', () => {
    const svg = elevacionPuertaSVG({ anchoM: 0.85, altoM: 2.1 })
    const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)
    expect(vb).toBeTruthy()
    const [, w, h] = vb.map(Number)
    expect(h).toBeGreaterThan(w)
  })
  it('vidriada dibuja un paño de vidrio (azul)', () => {
    const svg = elevacionPuertaSVG({ anchoM: 0.9, altoM: 2.0, vidriada: true })
    expect(svg).toContain('#dbeafe')
  })
  it('no lanza con valores faltantes (defaults)', () => {
    expect(() => elevacionPuertaSVG({})).not.toThrow()
  })
})

describe('elevacionVentanaSVG', () => {
  it('dibuja n paños de vidrio', () => {
    const svg = elevacionVentanaSVG({ anchoM: 1.2, altoM: 1.2, nPanos: 3, tipoVidrio: 'DVH', etiqueta: 'Al + DVH' })
    // 3 paños → 3 rects de vidrio con fill #dbeafe
    const panos = (svg.match(/fill="#dbeafe"/g) || []).length
    expect(panos).toBe(3)
    expect(svg).toContain('1.20 m')
    expect(svg).toContain('3 paños')  // la etiqueta anota el n° de paños cuando n>1
  })
  it('DVH dibuja la línea de cámara; monolítico no', () => {
    const dvh = elevacionVentanaSVG({ anchoM: 1, altoM: 1, nPanos: 1, tipoVidrio: 'DVH' })
    const mono = elevacionVentanaSVG({ anchoM: 1, altoM: 1, nPanos: 1, tipoVidrio: 'monolítico' })
    expect((dvh.match(/#93c5fd/g) || []).length).toBeGreaterThan(0)   // cámara interior
    expect((mono.match(/#93c5fd/g) || []).length).toBe(0)
  })
  it('usa el color de marco indicado', () => {
    const svg = elevacionVentanaSVG({ anchoM: 1, altoM: 1, colorMarco: '#b45309' })
    expect(svg).toContain('#b45309')
  })
  it('no lanza con valores faltantes', () => {
    expect(() => elevacionVentanaSVG({})).not.toThrow()
  })
})

describe('colorMarcoDeNombre / tipoVidrioDeNombre', () => {
  it('color por material', () => {
    expect(colorMarcoDeNombre('Marco PVC 3 cámaras')).toBe('#e5e7eb')
    expect(colorMarcoDeNombre('Marco de madera')).toBe('#b45309')
    expect(colorMarcoDeNombre('Marco Al RPT')).toBe('#9ca3af')
  })
  it('tipo de vidrio por nombre', () => {
    expect(tipoVidrioDeNombre('DVH 4/12/4 argon')).toBe('DVH')
    expect(tipoVidrioDeNombre('TVH 4/12/4/12/4')).toBe('TVH')
    expect(tipoVidrioDeNombre('Vidrio monolítico 6mm')).toBe('monolítico')
  })
})
