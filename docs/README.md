# laundry-user-web — harness docs

Customer-facing web app. Covers a single end-to-end customer journey:
**login → profile completion → catalog/cart → pickup request → order success**, then realtime push for billing and exception flows.

These docs are written for the implementation harness. They state what the backend actually does, what shapes it returns, and what the client must do — not aspirations. Source code is the tiebreaker; if a doc says X and code does Y, fix the doc.

## Index

| Doc | Covers |
|---|---|
| [enums.md](./enums.md) | **Read this first.** All string-enum values used across the API (item codes, route codes, flow codes, decisions, statuses, fulfillment, places). |
| [auth.md](./auth.md) | Customer dev login, profile completion, token rules. |
| [catalog-order.md](./catalog-order.md) | Catalog list/detail, pricing estimate, order create. |
| [billing.md](./billing.md) | Billing REST + `/billing` WebSocket. Push trigger semantics. |
| [exception.md](./exception.md) | Approval requests + route-change requests. `/exception` WebSocket. |
| [testing.md](./testing.md) | MVP test set, stubbing conventions, rules for adding/removing tests. |
| [DESIGN.md](./DESIGN.md) | Design-system tokens (colors, typography). Not part of API contract. |

## Stack

React + Vite + TS, TanStack Query for server state, Zustand for session+cart, `socket.io-client` for `/billing` and `/exception`. No service-worker, no SSR.

## Backend

- Base URL: `VITE_API_BASE_URL` (default `/api`, proxied by Vite to `http://localhost:3000`).
- WebSocket: `VITE_SOCKET_BASE_URL` (default `http://localhost:3000`).
- Swagger: `http://localhost:3000/docs`.
- All customer endpoints accept `Authorization: Bearer <accessToken>`. Sockets accept the same token via `socket.handshake.auth.token = "Bearer <token>"`.

## Screen flow

```
login ──► profile (only if requiresProfileCompletion)
  │            │
  │            ▼
  └────────► catalog ──► request ──► success
                ▲                       │
                └─── new order ◄────────┘
```

Realtime panel renders **on `catalog` and `request` only** (see `App.tsx`). Sockets stay connected as long as `session.accessToken` is set; they reset on logout / session change.

## Source-of-truth pointers

When the doc and code disagree, these are authoritative:

| Concept | File |
|---|---|
| Endpoint list / fetch logic | `src/api.ts` |
| Response/request types | `src/types.ts` |
| Socket wiring, message merge rules | `src/useRealtimeRequests.ts` |
| Step routing + state machine | `src/App.tsx` |
| Korean label fallbacks | `src/labels.ts` |
| Test set + stubbing rules | `docs/testing.md`, `src/test/*` |

## Implementation invariants

These rules don't change across features. Violating them produces silent data drift.

1. **Codes are the wire format, labels are display-only.** Send `code` strings (`shirt`, `regular_wash`, `front_door`) on every request. Use `labels.ts` for Korean rendering only.
2. **Trust server prices, never compute locally.** Use `/pricing/estimate` for in-cart totals and the server's `estimatedMinAmount` / `estimatedMaxAmount` on order success. Don't sum option prices client-side.
3. **Local cart survives validation errors.** Clear cart **only** after `POST /orders` returns 2xx.
4. **Tokens are scoped.** Customer tokens (`subjectType: CUSTOMER`) must never be sent to staff endpoints. On `401`, drop the token and bounce to login.
5. **Billing is pushed by order, not by row.** `billing:created` payload is an **array** of `BillingRequest`. Group by `orderId` and upsert one realtime message per order. See [billing.md](./billing.md#push-semantics).
6. **Photo capture is out of scope.** Ignore `photoRequired` on catalog items. Do not send `photoUrls` on `POST /orders`. The field exists in the DTO but the user-web flow never populates it.
