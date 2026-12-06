# Browser PPTX rendering research

- `pptx-glimpse` repository: https://github.com/hirokisakabe/pptx-glimpse
  - MIT-licensed browser/Node renderer; converts PPTX to SVG/PNG without Microsoft Office or LibreOffice.
  - Useful reference, but the current integration selected `@aiden0z/pptx-renderer` because it exposes a browser viewer API.
- `pptx-renderer` repository: https://github.com/aiden0z/pptx-renderer
  - Apache-2.0; browser-native OOXML renderer.
  - README states support for shapes, rich text, images, tables, charts, SmartArt, equations, groups, backgrounds, gradients, patterns, shadows/reflections, and OOXML color inheritance.
  - Browser usage: `PptxViewer.open(arrayBuffer, container, options)`.
  - Supports lazy slides/media, fit mode, zoom, slide list rendering, and caller-owned disposal.
- PPTXjs demos: https://pptx.js.org/pages/demos.html
  - Browser viewer can open local PPTX and render slides, but the selected renderer has a stronger typed API for React integration.
- React viewer package reference: https://www.npmjs.com/package/@christophervr/pptx-viewer
  - Another browser viewer family; not selected for this integration.

Installed dependency: `@aiden0z/pptx-renderer@1.4.0` using `--legacy-peer-deps` because its optional `pdfjs-dist >=5` peer conflicts with the app's existing `pdfjs-dist@4.10.38`. The renderer's PDF support is optional, so the existing PDF reader dependency is retained.
