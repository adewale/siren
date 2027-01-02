export type SirenErrorCode = 'unsupported-diagram' | 'syntax' | 'semantic' | 'limit'
type DiagnosticInfo = Partial<Pick<PeleError, 'type'|'mermaidType'|'line'|'column'|'snippet'>>
export class PeleError extends Error {
  constructor(message: string, code?: SirenErrorCode, info?: DiagnosticInfo)
  type: string | null
  mermaidType: string | null
  line: number
  column: number
  snippet: string
  code: SirenErrorCode
}
export class SirenError extends PeleError {
  constructor(code: SirenErrorCode, message?: string, info?: DiagnosticInfo)
}
export interface TextMeasurer { width(text: string, size: number, style: number): number }
export type IconResolver = (name: string) => string | null | undefined
export interface LinkInfo { id: string, href: string, internal: boolean }
export type PeleErrorCode = SirenErrorCode
export type MonospacePart = 'members' | 'attributes' | 'files' | 'messages'
export type MathMarkup = {svg:string, width:number, height:number} | {html:string, width:number, height:number}
export type MathResolver = (tex: string, size: number) => MathMarkup | null | undefined
export interface RenderOptions {
  monospace?: readonly MonospacePart[]
  /** Trusted typesetter for inline formulas in rich labels. */
  math?: MathResolver
  measurer?: TextMeasurer
  /** Trusted SVG contents for an existing named icon slot. */
  icons?: IconResolver
  /** Restrict the built-in scheme policy. */
  linkSchemes?: string[]
  imageSchemes?: string[]
  linkRel?: string
  config?: Record<string, unknown>
  now?: number | Date
  maxEdges?: number
  idPrefix?: string
  fontFamily?: string
  fontFamilyMono?: string
  fontSize?: number
  padding?: number
  maxWidth?: number
  autoDirection?: boolean
  directionBreakpoint?: number
  responsive?: boolean
  links?: boolean
  images?: boolean
  limit?: number
  outputLimit?: number
}
export interface RenderResult {
  type: string
  mermaidType: string
  width: number
  height: number
  /** Present for built-in diagrams rendered with a positive maxWidth. */
  fits?: boolean
  svg: string
  links: LinkInfo[]
}
export interface CacheOptions {
  /** Defaults to true. Changing policy drops all existing entries and counters. */
  enabled?: boolean
  /** Shared payload budget in bytes. Defaults to 16 MiB. Zero disables reuse. */
  maxBytes?: number
}
export interface CacheCounters {
  readonly hits: number
  readonly misses: number
  readonly bypasses: number
  readonly entries: number
  readonly bytes: number
  readonly evictions: number
}
/** Drawing lookups, aggregate occupancy and evictions, and per-layer counters. */
export interface CacheStats extends CacheCounters {
  readonly enabled: boolean
  readonly maxBytes: number
  readonly validation: CacheCounters
  readonly drawings: CacheCounters
  readonly graphs: CacheCounters
  readonly widths: CacheCounters
}
export interface Siren {
  configureCache(options: CacheOptions): void
  clearCache(): void
  cacheStats(): CacheStats
  forgetTextWidths(): void
  detectType(text: string): string | null
  supports(text: string): boolean
  render(text: string, options?: RenderOptions): RenderResult
}
// Node exposes fetch and WebAssembly at runtime. Depending on the type
// library, either global may be absent from TypeScript's environment.
type CompiledModule = typeof globalThis extends { WebAssembly: { Module: { prototype: infer T } } } ? T : never
type FetchResponse = typeof globalThis extends { Response: { prototype: infer T } } ? T : never
export function createSiren(bytes: CompiledModule | ArrayBuffer | ArrayBufferView): Siren
export function loadSiren(response: FetchResponse | PromiseLike<FetchResponse>): Promise<Siren>
