# Siren editor

From the repository root, install the development tools with `npm ci --ignore-scripts`, then run these checks with the pinned Blood toolchain, Node 24.4+ and Chromium. Set `CHROMIUM` when the executable is outside `/usr/bin/chromium`. Set `BUN` to require a particular Bun executable.

```sh
npm run build:web
npm run test:npm
version=$(node -p "require('./package.json').version")
SIREN_TARBALL="$PWD/dist/ade_oshineye-siren-$version.tgz" npm run test:site
```

The package test installs the candidate offline in a temporary consumer, checks the public import and writes the tested tarball and checksum to `dist/`. The site build verifies that the supplied archive still matches the checkout. For a local iteration, `npm run site` packs the current build when `SIREN_TARBALL` is unset.

The build copies the worker into the temporary consumer and resolves its package import there. The worker contains one embedded Blood renderer. The browser needs no package registry or external runtime assets. The package version and tarball digest appear in `dist/site/licenses.txt`.

Serve `dist/site/` as a static directory. The browser suite exercises the deployed `/siren/` subpath, local files, all nine samples, malformed input, resource limits, zoom, mobile layout, SVG and Mermaid downloads, and stale worker and image completions. Tests leave Pages and npm publication untouched.
