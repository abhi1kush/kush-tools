# Kush Tools

**Live site:** [https://abhi1kush.github.io/kush-tools/](https://abhi1kush.github.io/kush-tools/)

Kush Tools is a privacy-first toolbox that runs entirely in the browser. Files are processed on your device and are never uploaded. The home page is a streaming-style hub: a sticky header with search and category links, a featured hero, and horizontal shelves of widescreen tool posters. Choose **Launch** to open a tool. Each tool has a direct link (`#/tool/<id>`) so reloads and GitHub Pages subpath hosting keep working.

Auto theme follows your local clock: light from 6:00 AM to 6:00 PM, and night from 6:00 PM to 6:00 AM. The header switcher also offers Light and Night, and the choice is remembered in this browser. An open tab checks the clock about once a minute.

## Current tools

| Tool | Category | What it does |
| --- | --- | --- |
| [Form Image Editor](https://abhi1kush.github.io/kush-tools/#/tool/form-image-editor) | Image & Photo | Crop, rotate, flip, resize, and compress photos and signatures for Indian government and application forms. Presets cover passport photos, signatures, and PAN card images. |
| [Images to PDF](https://abhi1kush.github.io/kush-tools/#/tool/images-to-pdf) | Documents & PDF | Upload JPEG, PNG, or WebP images, reorder them, and download one PDF with a page for each image. |

Image & Photo and Documents & PDF are in use. File Conversion is defined for later tools and stays hidden until one is registered.

Images to PDF is 100% client-side. Photos are decoded in the browser, including phone EXIF orientation, then written into a PDF with the maintained `@cantoo/pdf-lib` library. Each page can fit the image or use A4 with the image centered.

The Form Image Editor is 100% client-side. JPEG, PNG, and WebP decoding, cropping, rotation, flipping, Lanczos3 resizing, brightness, contrast, grayscale, background fill, and encoding all run in a Rust crate compiled to WebAssembly. JPEG and WebP use a binary search over encoder quality to land under an optional file-size limit. PNG stays lossless, and the editor says so when a size target cannot be met.

## Tech stack

- **UI:** React, TypeScript, and Vite. The hub is a registry of lazy-loaded tools with hash routing, so the site can live at `/kush-tools/` on GitHub Pages.
- **Image processing:** Rust (`wasm/image_editor`) with `wasm-bindgen` and the `image` crate, plus `image-webp` for lossy WebP. `wasm-pack --target web` produces the package the editor loads.
- **PDF creation:** `@cantoo/pdf-lib`, the maintained fork of pdf-lib, builds the Images to PDF download in the browser.
- **Where it runs:** the WebAssembly module loads only when you open the Form Image Editor, inside a web worker, so heavy encodes do not freeze the page. PDF creation stays in JavaScript because page assembly does not need the image-processing crate.

## Local development

You need Node.js 22+, Rust stable (1.88 or newer), the `wasm32-unknown-unknown` target, and [wasm-pack](https://rustwasm.github.io/wasm-pack/installer/).

```bash
rustup target add wasm32-unknown-unknown
curl https://rustwasm.github.io/wasm-pack/installer/init.sh -sSf | sh
npm install
```

Test the image engine, build the WebAssembly package, and start the site:

```bash
cargo test --manifest-path wasm/image_editor/Cargo.toml
npm run wasm
npm run dev
```

The dev server uses the GitHub Pages base path: [http://localhost:5173/kush-tools/](http://localhost:5173/kush-tools/).

Other checks:

```bash
npm test          # Vitest: registry, categories, DPI math, crop geometry, PDF order
npm run typecheck # TypeScript; run npm run wasm first
npm run build     # wasm-pack, typecheck, and the production bundle
npm run preview   # serve dist/ at http://localhost:4173/kush-tools/
npm run test:e2e  # Playwright against the production build (desktop and 390×844)
```

Run `npm run build` before `npm run test:e2e`. End-to-end tests need the Playwright browser once: `npx playwright install chromium`.

## Add a tool

1. Create `src/tools/<tool-id>/` and export a React component as the default export. Keep the folder self-contained. If the tool needs heavy work, put that work in a worker or a Rust crate and load it when the tool opens.
2. Register one entry in `src/tools/registry.ts`:
   - `id` — used in the URL `#/tool/<id>`
   - `name` and `description` — shown on the hub card and included in search
   - `categoryId` — must match a category `id`
   - `icon` — an icon name the hub already knows how to draw
   - `keywords` — extra search words
   - `loadComponent` — `() => import('./<tool-id>/<Component>')`
   - `featured`, `tagline`, `highlights`, `accentColor`, and `thumbnail` — optional. A featured tool fills the hero. `tagline` is the one-line pitch, `highlights` are the hero chips, and `thumbnail` picks built-in artwork such as `form-studio`.
3. Open `#/tool/<tool-id>`. The hero, poster, search, and category link pick the tool up from the registry. Only registered tools are shown.

## Add a category

1. Add an object to `toolCategories` in `src/tools/categories.ts` with an `id`, `name`, and `description`.
2. Set a tool's `categoryId` to that `id`.
3. The category link appears in the header once at least one registered tool uses it. A category with no tools stays in the list for later and is not shown as an empty filter.

## GitHub Pages

Pushes to `main` run `.github/workflows/deploy.yml`. The workflow installs Rust and wasm-pack, tests the image crate, tests the hub, builds `dist/` with Vite `base: '/kush-tools/'`, and deploys that folder with `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages`.

The published site is [https://abhi1kush.github.io/kush-tools/](https://abhi1kush.github.io/kush-tools/).
