# 2026-12-23 issue 331: Explore fast load shows no loading box

- Cause: vinext `next/dynamic` with `ssr: false` mounts a new `Suspense` fallback after hydration. React holds the content of a fallback until 300 ms after it. So the map came after the box started to fade in.
- Fix: `components/explore-workspace.tsx` imports the map code in an effect and renders the view from state. No `Suspense` fallback mounts, so no throttle applies. The house rule (300 ms, 500 ms) did not change.
- The same React throttle is the subject of #265. This change removes it for the Explore map only.
- TL327-2: the backup panel now waits for the box hold.
- UA327-2: a box that holds now also gives its status text.
- TL327-3: new tests cover a fade-in with no start time and the Explore hold after Try again. `tests/explore-map-reveal.test.ts` sees the React throttle, because it runs without `act`.
- TL327-4: not fixed. See the verification record for the reason.
- Record: `docs/reviews/2026-12-23-issue331-verification.md`.
