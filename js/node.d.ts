import type { RenderOptions, RenderResult, Siren } from './siren.mjs'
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
export function forgetTextWidths(): void
export const configureCache: Siren['configureCache']
export const clearCache: Siren['clearCache']
export const cacheStats: Siren['cacheStats']
