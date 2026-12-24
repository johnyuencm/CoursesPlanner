# #331: Explore fast load shows no loading box (2026-12-23, PR #339)

- Cause: vinext `next/dynamic` with `ssr: false` mounts a new `Suspense` fallback. React then holds the content for 300 ms.
- Fix: `components/explore-workspace.tsx` imports the map code in an effect. No dependency patch. The 300 ms / 500 ms house rule did not change.
- Trap: React's fallback throttle is not visible under `act`. `tests/explore-map-reveal.test.ts` runs without `act`.
- #265 has the same throttle. This change removes it for the Explore map only.
