import type { Siren } from './siren.mjs'
export * from './siren.mjs'
import type { DiagramModel } from '../dist/model-types/models.js'
import type { Diagram } from '../dist/model-types/types.js'
import type { DiagramType, MermaidType } from '../dist/model-types/detect.js'
export type * from '../dist/model-types/models.js'
export type { Diagram, DiagramType, MermaidType }
export type ParsedDiagramModel = DiagramModel & { readonly mermaidType: MermaidType }
export type ParseOptions = Pick<RenderOptions, 'limit' | 'maxEdges' | 'config'>
export function parse(text: string, options?: ParseOptions): ParsedDiagramModel
export function register(...diagrams: Diagram<any>[]): void
export function registered(type: DiagramType): boolean
export function render(source: string | DiagramModel, options?: RenderOptions): RenderResult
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
