# GitHub Pages Setup

The repository includes `.github/workflows/deploy-pages.yml`. It builds the
static GitHub Pages version with base path `/Haikyuu-Vaboca/` whenever `main`
changes or when a maintainer runs the workflow manually.

## One-time repository setting

In the repository Settings, open **Pages** and select **GitHub Actions** as the
publishing source. The workflow then publishes the built artifact to:

`https://ernestyy52.github.io/Haikyuu-Vaboca/`

## Static mode

GitHub Pages can serve only static assets. The Pages build therefore uses the
browser-local multiplayer mock. It preserves the existing deck validation,
catalog, card assets, rules reducer and AI. It does not expose the existing
Cloudflare D1 `/api/rooms` endpoint.

For real cross-device multiplayer, deploy the existing Cloudflare Worker/D1
path or configure the optional Supabase adapters once credentials are available.

## Local verification

Run the normal test suite first, then build and verify the Pages artifact:

```text
npm test
npm run build:pages
npm run test:pages
```

The workflow uploads `dist/pages`, which must contain `index.html`, compiled
assets and the complete `cards/vobaco` catalog.

## PWA behavior

The manifest uses relative URLs and the service worker derives its scope from
the deployed registration. This lets the installed app work under the repository
subpath instead of assuming the web-server root.
