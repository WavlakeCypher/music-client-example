# DX Friction Log — @wavlake/ecash SDK

**Date:** 2026-02-13  
**Goal:** Build a minimal music streaming client with ecash wallet using the SDK  
**Persona:** External developer with no monorepo access  

---

## Setup & Installation

### 🔴 Package ships raw TypeScript — cannot be consumed externally
The package's `main` and `exports` point to `./index.ts`, and internal imports use `.js` extensions (`from './src/types.js'`), but no compiled `.js` files exist. This means:
- `npm install` of the tarball works
- But `import { ... } from '@wavlake/ecash'` fails at build time in any bundler
- **Workaround:** Next.js `transpilePackages` + webpack `extensionAlias` config mapping `.js` → `.ts/.tsx`
- **Suggestion:** Add a build step (tsup/tsc) to produce compiled JS + `.d.ts` files before publishing

### 🔴 React 18 peer dep vs React 19 (current Next.js default)
- `create-next-app` (latest) installs React 19
- The SDK requires `react: ^18` as a peer dependency
- `npm install` fails without `--legacy-peer-deps`
- **Suggestion:** Update peer dep to `react: ^18 || ^19` or test with React 19

### 🟡 `nak` npm package is NOT the Nostr Army Knife
- The README/instructions suggest using `nak` for key generation
- `npm i -g nak` installs a file search tool, not the Nostr CLI
- The real `nak` (fiatjaf/nak) is a Go binary, not on npm
- **Workaround:** Used `crypto.getRandomValues()` directly for key generation
- **Suggestion:** Document that `nak` must be installed from Go source, or provide a JS alternative

### 🟡 `zustand` not mentioned in setup docs
- The README lists zustand as a peer dep in a table, but there's no "Getting Started" section
- Had to read `package.json` to discover all three peer deps
- **Suggestion:** Add a quick-start installation command: `npm install @wavlake/ecash @cashu/cashu-ts zustand react`

### 🟢 No npm package published
- Had to `npm pack` from monorepo source to create a tarball
- Expected but worth noting — this is pre-release

---

## API Clarity

### 🟢 Public API barrel export is well-organized
- `index.ts` has a clear categorized export with JSDoc comments
- Easy to see what's available: Provider, hooks, storage, types
- Architecture section in README is excellent

### 🟡 No "Getting Started" / "Hello World" example
- The README is an architecture doc (great for contributors, bad for consumers)
- No example showing: wrap app in EcashProvider → use hooks → deposit → pay
- **Had to read source code** to understand how to wire up `EcashProvider` (what props are required, what `storage` means)
- **Suggestion:** Add a 10-line quick-start example to the README

### 🟡 `mintUrl` — which mint should I use?
- `EcashProvider` requires a `mintUrl` but there's no guidance on which Cashu mint to use
- Is there a Wavlake-recommended mint? A default?
- **Suggestion:** Document recommended mints, or provide a default

### 🟡 `unit` defaults to `'usd'` but deposit amounts are unclear
- The `useMint.createQuote(amount)` — is amount in cents? dollars? sats?
- The unit depends on the mint, but that's not obvious
- **Suggestion:** Document what `amount` means in relation to `unit`

### 🟢 Hook return types are well-typed and self-documenting
- `UseWalletReturn` and `UseMintReturn` interfaces are clear
- Method names are descriptive (`ensureExactProof`, `swapWithRetry`)

### 🟡 No payment/streaming integration
- The SDK handles wallet operations (deposit, proof management, swaps)
- But there's no `usePayment` or `payForTrack` hook
- How do I actually **pay** a Wavlake artist for a stream?
- Is it via Nostr zaps? Lightning invoice? Ecash token transfer?
- **This is the biggest missing piece** for building a music client
- **Suggestion:** Add a `usePayment` hook or document the payment flow

### 🟡 No Wavlake API documentation
- Had to discover `catalog.wavlake.com` by trial and error
- Search endpoint works (`/v1/search?term=...`) but no docs exist
- Track streaming URLs are in the response (`liveUrl`) but it's not documented
- **Suggestion:** Publish API docs (even a simple endpoint list)

---

## Missing Features

### 🔴 No compiled JS output
- As noted above, the package needs a build step for external consumers

### 🟡 No payment flow for content
- Wallet management is solid, but the "pay for content" flow is entirely absent
- Expected: `usePayment({ trackId, amount })` → returns status
- Got: Raw proof management (useful, but lower-level than expected)

### 🟡 No token sending/receiving between users
- `encodeToken` and `receiveToken` exist (great!)
- But no convenience hook for "send X sats to npub/address"

### 🟢 No React Native support documented
- Would be nice to know if it works in React Native (with memory storage adapter)

---

## Workarounds Used

1. **extensionAlias webpack config** — to resolve `.js` → `.ts` imports
2. **`--legacy-peer-deps`** — to bypass React 18 vs 19 conflict
3. **`--webpack` flag** — Next.js 16 defaults to Turbopack which has different config
4. **Manual key generation** — couldn't use `nak` from npm
5. **Trial-and-error API discovery** — for Wavlake catalog API endpoints
6. **Read monorepo source** — to understand provider setup, hook usage, and storage adapter pattern

---

## Summary & Scores

| Area | Score | Notes |
|------|-------|-------|
| **Installation** | 3/10 | Raw TS + peer dep conflicts = broken out of the box |
| **Documentation** | 4/10 | Architecture doc is great, but no getting-started guide |
| **API Design** | 8/10 | Clean, well-typed, composable hooks |
| **Completeness** | 5/10 | Wallet ops solid, but no payment/content integration |
| **Overall DX** | 4/10 | Too many blockers for an external dev to succeed quickly |

### Top 3 Recommendations
1. **Add a build step** — Ship compiled JS + type declarations
2. **Write a Getting Started guide** — 5-minute tutorial from install to first deposit
3. **Add payment flow** — `usePayment` hook connecting wallet to content payments
