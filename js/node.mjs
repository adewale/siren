import {readFileSync} from 'node:fs';
import {createSiren} from './siren.mjs';

export {SirenError,createSiren} from './siren.mjs';
export const {render,detectType} = createSiren(readFileSync(new URL('../dist/siren-web.wasm',import.meta.url)));
