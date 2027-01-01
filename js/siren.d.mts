export type SirenErrorCode = 'unsupported-diagram' | 'syntax' | 'limit'
export class SirenError extends Error {
  constructor(code: SirenErrorCode)
  code: SirenErrorCode
}
export interface RenderOptions {
  responsive?: boolean
  limit?: number
  outputLimit?: number
}
export interface RenderResult {
  type: string
  mermaidType: string
  width: number
  height: number
  svg: string
  /** External link support is currently disabled. */
  links: []
}
export interface Siren {
  detectType(text: string): string | null
  supports(text: string): boolean
  render(text: string, options?: RenderOptions): RenderResult
}
export function createSiren(bytes: WebAssembly.Module | BufferSource): Siren
