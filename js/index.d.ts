export * from './node.js'
import type { RenderOptions, RenderResult } from './siren.mjs'

// The embedded module can be used in a process without a DOM. In that
// case mount and enableZoom have no usable target.
type DOMInstance<Name extends string> =
  typeof globalThis extends Record<Name, { prototype: infer T }> ? T : never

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
export interface MountOptions extends RenderOptions {
  onRender?: (result: RenderResult) => void
  onError?: (error: unknown) => void
  sanitize?: (svg: string) => DOMInstance<'Node'>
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
export function mount(element: DOMInstance<'HTMLElement'>, text: string, options?: MountOptions): Mounted
export function enableZoom(element: DOMInstance<'HTMLElement'>, options?: ZoomOptions): Zoom
