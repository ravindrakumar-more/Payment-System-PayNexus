---
applyTo: "paynexus_ui/**"
---

# UI rules (Next.js 13 app router)

- Route backend access through `lib/api.ts` and the shared `PayNexusApi` interface in `lib/apiClient.ts`.
  Implement every API change in both `lib/realApi.ts` and `lib/dummyApi.ts`; dummy behavior and errors
  should mirror the backend.
- Keep types in `lib/types.ts` aligned with `docs/api/*.md`.
- Read runtime/build-time UI configuration only through `lib/config.ts`. Never put backend secrets in
  `NEXT_PUBLIC_*`; demo password configuration uses `NEXT_PUBLIC_DEMO_PASSWORD`.
- Wrap pages that use `useSearchParams` in `<Suspense>` to satisfy static builds.
- Redirect targets from query parameters such as `?next=` must be relative paths beginning with `/`.
- Reuse components from `components/ui`, preserve the blue/orange brand, and avoid `any`.
- Validate UI changes with `npx tsc --noEmit` and `npx next build`; for API changes also build with
  `NEXT_PUBLIC_DUMMY_DATA=false`.
