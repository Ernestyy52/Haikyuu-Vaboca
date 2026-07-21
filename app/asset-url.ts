// Single source for resolving public asset URLs under the deployment base path.
//
// Vite always defines `import.meta.env.BASE_URL` as the configured `base`
// (ending in "/"). It is "/" for the Cloudflare/worker build and
// "/Haikyuu-Vaboca/" for the static GitHub Pages build, so callers must never
// hardcode a leading-slash asset path. Absolute URLs pass through untouched.

const BASE: string =
  (typeof import.meta !== "undefined" && import.meta.env?.BASE_URL) || "/";

export function assetUrl(path: string): string {
  if (/^(https?:)?\/\//.test(path) || path.startsWith("data:")) return path;
  return BASE.replace(/\/?$/, "/") + path.replace(/^\/+/, "");
}
