# Contrast for labels on colored shapes

Import `@ade_oshineye/siren/contrast.css` with your page styles to improve contrast for labels on Git branches, timeline sections and periods, Gantt bars, and sequence numbers. For inline SVG, browsers with `contrast-color()` choose black or white from each opaque fill and update the choice when the theme changes. Older browsers use colors selected for the default palette. The stylesheet leaves SVG output and labels with explicit theme colors unchanged. A page stylesheet cannot reach SVG loaded as an image.

For custom themes, set `--siren-on-series-1` through `--siren-on-series-8`, `--siren-on-accent`, `--siren-on-critical` or `--siren-on-line` on the diagram container to specify the ink for each corresponding fill. These overrides take precedence in every browser.
