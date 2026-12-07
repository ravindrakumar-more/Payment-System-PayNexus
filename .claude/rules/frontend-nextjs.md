---
paths:
  - "paynexus_ui/**"
---

# UI rules (Next.js 13 app router)

- All backend access goes through `lib/api.ts`, which picks `lib/realApi.ts` (live) or `lib/dummyApi.ts`
  (in-browser simulation) behind the single `PayNexusApi` interface in `lib/apiClient.ts`.
  **Every API change must be implemented in both**, and the dummy one must mirror backend business rules
  and error messages.
- Config only from `lib/config.ts` (`NEXT_PUBLIC_*`, inlined at build time). Never put backend secrets in
  `NEXT_PUBLIC_*`; demo passwords come from `NEXT_PUBLIC_DEMO_PASSWORD` (git-ignored `.env.local`).
- Types in `lib/types.ts` mirror `docs/api/*.md` exactly.
- Pages using `useSearchParams` must be wrapped in `<Suspense>` (static build requirement).
- Redirect targets from query strings (`?next=`) must be relative paths starting with `/` (no open redirects).
- Use existing shadcn components in `components/ui`; keep the blue/orange brand; no `any`.
- Before finishing: `npx tsc --noEmit` and `npx next build` (dummy and `NEXT_PUBLIC_DUMMY_DATA=false`).
