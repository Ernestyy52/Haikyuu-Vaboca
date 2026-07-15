# QA report — social lobby and Pages release

Date: 2026-07-15

## Passed

- TypeScript: npx tsc --noEmit
- Production build plus rule/catalog regression suite: npm test — 18/18 passing.
- GitHub Pages static build: npm run build:pages
- GitHub Pages checks: npm run test:pages — 2/2 passing.
- Lint: no errors. Three pre-existing image optimization warnings remain in CollectionCard, HomeScreen, and MatchCard.
- Deployment artifact includes the repository base path, relative PWA scope/start URL, service worker scope derivation, and all 385 card images.

## Manual interaction target

Use two normal browser tabs on the same origin:

1. Open /?screen=social in both tabs.
2. Confirm both avatars show an online status.
3. Move one avatar with WASD/arrows or the on-screen D-pad; confirm it cannot enter the court furniture/collision rectangles.
4. Move avatars together, select the other avatar, send a friend request, and accept it in the other tab.
5. Send a Casual or Ranked mock challenge. Confirm the 60-second countdown, accept/decline/cancel path, and matching room ID/seed shown to both tabs.

## Environment limitation

The automated in-app-browser window could not reach the workstation-local development listener, while an on-machine request returned HTTP 200. This prevented visual two-tab automation in this session; it does not affect the passing build/type/static checks above. The manual interaction target remains required before enabling real PvP.
