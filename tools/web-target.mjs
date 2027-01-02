import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

mkdirSync('dist', { recursive: true })
execFileSync('blood', ['build', 'siren_web', '--target', 'wasm32-unknown-unknown',
  '--emit', 'cdylib', '--release', '--lto', 'thin', '--opt', 'z',
  '--wasm-stack-size', '262144', '-o', 'dist/siren-web.wasm'], { stdio: 'inherit' })
