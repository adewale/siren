export interface RenderOptions {
  fontSize?: number
  padding?: number
  maxWidth?: number
  autoDirection?: boolean
  /** UTC epoch milliseconds. Defaults to 0. */
  now?: number
  responsive?: boolean
  links?: boolean
  images?: boolean
  /** Source length in UTF-16 code units. Defaults to 50,000. */
  limit?: number
  /** SVG length in UTF-16 code units. Defaults to 4,000,000. */
  outputLimit?: number
  /** Expanded graph edges. Defaults to 5,000. */
  maxEdges?: number
  /** Cumulative layout work allowed across attempts. */
  maxLayout?: number
  /** Cumulative routing work allowed across attempts. */
  maxRouting?: number
}

export interface RenderResult {
  type: string
  mermaidType: string
  width: number
  height: number
  svg: string
}

export type SirenErrorCode = 'unsupported-diagram' | 'syntax' | 'semantic' | 'invalid-option' | 'limit'
export class SirenError extends Error {
  private constructor()
  readonly code: SirenErrorCode
  /** One-based authored location when available. Columns count UTF-16 units. */
  readonly line: number
  readonly column: number
  readonly location: string
  readonly resource: string
  readonly limit: number
}

/** Render one Mermaid document synchronously. Throws SirenError for diagram failures. */
export function render(source: string, options?: RenderOptions): RenderResult
/** Identify the family from the header. Only render checks the whole document. */
export function detectType(source: string): string | null
/** Whether the diagram header is recognized. */
export function supports(source: string): boolean
