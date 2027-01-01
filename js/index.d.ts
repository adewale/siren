import type { Siren } from './siren.mjs'
export * from './siren.mjs'
export const render: Siren['render']
export const detectType: Siren['detectType']
export const supports: Siren['supports']

export interface ZoomOptions {
  always?: boolean
  maxScale?: number
  controls?: boolean
  labels?: { zoomIn?: string, zoomOut?: string, reset?: string }
}
export interface Zoom {
  readonly scale: number
  readonly fit: number
  zoomBy(factor: number): void
  zoomTo(scale: number): void
  reset(): void
  refresh(): void
  destroy(): void
}
import type { RenderOptions, RenderResult } from './siren.mjs'
export interface MountOptions extends RenderOptions {
  onRender?: (result: RenderResult) => void
  onError?: (error: unknown) => void
  sanitize?: (svg: string) => Node
  zoom?: boolean | 'auto' | ZoomOptions
}
export interface Mounted {
  readonly source: string
  readonly error: unknown
  readonly result: RenderResult | undefined
  readonly zoom: Zoom | undefined
  update(text: string, options?: MountOptions): void
  refresh(): void
  destroy(): void
}
export function mount(element: HTMLElement, text: string, options?: MountOptions): Mounted
export function enableZoom(element: HTMLElement, options?: ZoomOptions): Zoom
export function forgetTextWidths(): void
