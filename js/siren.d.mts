export type SirenErrorCode = 'unsupported-diagram' | 'syntax' | 'semantic' | 'limit'
export class PeleError extends Error {
  constructor(message: string, code?: SirenErrorCode, info?: Partial<Pick<PeleError, 'type'|'mermaidType'|'line'|'column'|'snippet'>>)
  type: string | null
  mermaidType: string | null
  line: number
  column: number
  snippet: string
  code: SirenErrorCode
}
export class SirenError extends PeleError {
  constructor(code: SirenErrorCode)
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
export interface Siren {
  forgetTextWidths(): void
  detectType(text: string): string | null
  supports(text: string): boolean
  render(text: string, options?: RenderOptions): RenderResult
}
export function createSiren(bytes: WebAssembly.Module | BufferSource): Siren
export function loadSiren(response: Response | PromiseLike<Response>): Promise<Siren>
