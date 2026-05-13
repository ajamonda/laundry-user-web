# testing — harness rules

Scope: **MVP-only**. Tests guard the four places where regression silently corrupts orders or money. Do not expand the suite beyond what this doc lists unless a new invariant is added here first.

## Stack

- **Runner**: Vitest (`environment: 'jsdom'`, globals on). Config: `vitest.config.ts`.
- **DOM**: `@testing-library/react` + `@testing-library/user-event` + `@testing-library/jest-dom/vitest`.
- **HTTP**: `vi.stubGlobal('fetch', vi.fn(...))`. **No MSW.** Match by `url.endsWith(path)`.
- **Sockets**: `vi.mock('socket.io-client', ...)` + the in-repo `src/test/fakeSocket.ts`. Drive events with `emitOnNamespace('/billing'|'/exception', event, ...args)`.

Run: `npm test` (CI) or `npm run test:watch`.

## File layout

```
src/test/
  setup.ts                 # registered via vitest.config setupFiles
  fakeSocket.ts            # socket.io-client mock + emitOnNamespace
  renderWithProviders.tsx  # QueryClient (retry off, gcTime 0) wrapper
src/*.test.ts(x)           # colocated with source
```

Tests live next to the file under test. Do not put tests under `__tests__/` or a top-level `tests/` directory.

## Required tests (MVP set — do not delete)

Each entry names the file, the invariant it pins, and the README section it backs.

| Test file | Pins invariant | README §, doc § |
|---|---|---|
| `src/orderUtils.test.ts` | `toSelectedOption` routes numeric strings to `quantity` and non-numeric to `inputValue`. Wire-format correctness for `POST /pricing/estimate` and `POST /orders`. | README invariant 1 (codes are wire format). |
| `src/api.test.ts` | `request` attaches `Authorization: Bearer <token>` when token given; POSTs JSON when body given; throws `ApiError` carrying server `message` and `status` on non-2xx. | [auth.md](./auth.md), README invariant 4. |
| `src/useRealtimeRequests.test.tsx` | (a) Billings grouped by `orderId` under id `billing:order:<orderId>`; (b) `exception:approval-resolved` transitions matching message to `resolved`; (c) repeat push for an already-processing message preserves `isProcessing`/`error`. | README invariant 5 (billing pushed by order). [billing.md](./billing.md), [exception.md](./exception.md). |
| `src/App.test.tsx` | Golden path: login (no profile completion) → catalog → add item with no required options → request → submit → success screen renders `order.id`. | Screen flow in [README](./README.md). |

If you change code that breaks any of these tests, **fix the code** or **update this table** — never delete the test silently.

## Adding tests (when allowed)

A new test is allowed only when one of the following becomes true; add a row to the table above in the same change:

1. A new README invariant is added.
2. A new wire-format conversion is introduced (treat like `toSelectedOption`).
3. A new realtime message kind or socket event is wired in `useRealtimeRequests`.
4. A new top-level screen is added to the App state machine (`AppStep` in `src/types.ts`).

Component-level tests for pure presentational components (`FormControls`, `AppChrome`, `SuccessScreen`, label helpers, `CartSummary` rendering, `AddressSearchField` Daum integration) are **out of scope**. Do not add them.

## Conventions

### fetch stubbing

```ts
vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
  const url = typeof input === 'string' ? input : input.toString();
  if (url.endsWith('/auth/customer/dev-login')) return json(loginResponse);
  // ...
  return json([]);          // safe default for unmocked endpoints
}));
```

- Always handle the pending-list endpoints (`/billing/requests`, `/wash/approval-requests`, `/wash/route-change-requests/pending`) even if empty — `useRealtimeRequests` fires them on socket `connect`.
- Use `url.endsWith(...)` not `includes(...)`. Many endpoints share prefixes.

### socket.io stubbing

```ts
vi.mock('socket.io-client', async () => {
  const { createSocket } = await import('./test/fakeSocket');
  return { io: (url: string, opts: { auth?: unknown }) => createSocket(url, opts) };
});
import { emitOnNamespace, resetFakeSockets } from './test/fakeSocket';

beforeEach(() => resetFakeSockets());
```

- The factory **must** dynamic-import `createSocket` (Vitest hoists `vi.mock` above top-level imports — referencing a top-level binding inside the factory will throw).
- `emitOnNamespace` wraps emissions in `act()`. Do not wrap call sites again.
- Trigger initial state by emitting `'connect'`. Without it, the hook stays in `'connecting'` and pending-list fetches don't fire.

### Query client

Use `renderWithProviders` — it builds a fresh `QueryClient` with `retry: false` and `gcTime: 0` so tests don't leak cache between cases.

### Korean labels

Catalog item codes are translated by `src/labels.ts` (e.g. `shirt` → `셔츠`). When asserting button names or headings produced from catalog data, use the Korean label, not the server's `displayName`.

## Things tests do NOT cover (by design)

- Daum Postcode SDK loading (`AddressSearchField`) — external dependency, manual-mode fallback is intentional.
- `localStorage` persistence of session (Zustand `persist`). Not asserted; cleared between tests in `setup.ts`.
- Pricing math beyond payload shape. Server is the source of truth (README invariant 2).
- Multi-billing partial-failure recovery in `onPayBilling` (`Promise.all`). Known fragile; documented in `useRealtimeRequests.ts` but unguarded.

If a future change touches these, add a test in the same PR and update the table above.
