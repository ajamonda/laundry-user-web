# Billing

Customer pays after the factory processes items. The user-web shows pending billings in the realtime panel and lets the customer pay or cancel.

Two row types — `BASE` (one per item, frozen at tag time) and `SUPPLEMENT` (extra charge or refund from approval / route-change). The customer doesn't distinguish — both appear together under one order-level card.

Enum values: see [enums.md → Billing](./enums.md#billing).

## Endpoints

| Method | Path | Auth | Use |
|---|---|---|---|
| `GET` | `/billing/requests` | Customer | Recover pending billings on socket reconnect. |
| `GET` | `/billing/requests/:id` | Customer | Single row (not used by current user-web). |
| `POST` | `/billing/requests/:id/pay` | Customer | CAS `WAITING → PAID`. |
| `POST` | `/billing/requests/:id/cancel` | Customer | CAS `WAITING → CANCELLED`. |

`GET /billing/requests` only returns rows that have already been pushed (`notifiedAt IS NOT NULL`). Pre-push rows are deliberately hidden — the customer learns about a billing only via the push trigger (below).

Both `pay` and `cancel` return the updated row. `409 BillingAlreadyResolved` if the row is no longer `WAITING`.

## `BillingRequest` shape

```json
{
  "id": "uuid",
  "orderId": "uuid",
  "type": "BASE",                 // BASE | SUPPLEMENT
  "status": "WAITING",            // WAITING | PAID | CANCELLED
  "totalAmount": 38900,           // KRW; signed (SUPPLEMENT may be negative)
  "createdAt": "2026-05-11T10:00:00.000Z",
  "resolvedAt": null,
  "items": [
    { "id": "uuid", "orderItemId": "uuid", "amount": 18900 }
  ]
}
```

- `items[]` is populated only on `BASE` rows. `SUPPLEMENT` rows have `items: []`.
- `totalAmount` is signed — negative SUPPLEMENT means a refund. Don't `Math.abs` on display.

## WebSocket — `/billing`

| | |
|---|---|
| URL | `${VITE_SOCKET_BASE_URL}/billing` (default `http://localhost:3000/billing`) |
| Auth | `socket.handshake.auth.token = "Bearer <accessToken>"` |
| Transports | `["websocket"]` (no polling fallback) |
| Room | `customer:${customerId}` — server joins on connect after JWT verify |

### `billing:created` (server → client)

Payload: `BillingRequest[]` — the order's **complete WAITING set** at the moment of the trigger, **not just the new row**. The client must replace by `orderId`, not append.

```json
[
  {
    "id": "uuid-1",
    "orderId": "order-A",
    "type": "BASE",
    "status": "WAITING",
    "totalAmount": 18900,
    "items": [{ "id": "...", "orderItemId": "...", "amount": 18900 }],
    "createdAt": "2026-05-11T10:00:00.000Z",
    "resolvedAt": null
  },
  {
    "id": "uuid-2",
    "orderId": "order-A",
    "type": "SUPPLEMENT",
    "status": "WAITING",
    "totalAmount": 12000,
    "items": [],
    "createdAt": "2026-05-11T10:05:00.000Z",
    "resolvedAt": null
  }
]
```

## Push semantics

This is the part everyone gets wrong. Reading carefully here saves debugging later.

- BASE rows are **created** at tag-item time (one per `OrderItem`). They are **not pushed** then. `notifiedAt = null`.
- SUPPLEMENT rows are **created** at approval response or route-change approval, also with `notifiedAt = null`. **Not pushed** then either.
- A push **only fires** when an item of the order reaches `READY_TO_PACKAGE` **and** at least one previously-unnotified row was claimed by that trigger.
- The push carries the order's full current `WAITING` set — previously notified + freshly claimed. The client replaces by `orderId` (so a stale partial set never sticks).

Implication for the client:

| Scenario | Sees push? |
|---|---|
| Order placed | no |
| All items tagged | no |
| First item reaches RTP in a multi-item order | yes — batched payload of every BASE |
| Subsequent sibling reaches RTP with no SUPPLEMENT created in between | **no** (server suppresses) |
| SUPPLEMENT created (approval/route-change), then any RTP arrives | yes — full WAITING set including the SUPPLEMENT |
| Customer reconnects after missing events | use `GET /billing/requests` |

## Frontend rules

`useRealtimeRequests.ts` is the canonical implementation. Logic to preserve:

1. **On `/billing` socket `connect`**: call `GET /billing/requests`, feed into `upsertBillingMessages`. This is how a reconnecting client recovers.
2. **Group by `orderId`**: one realtime message per order, id = `billing:order:${orderId}`. `totalAmount` shown to the customer is the **sum** of the array's `totalAmount` values for that order.
3. **`billing:created` is a list**, not a single row. Always iterate.
4. **Pay/cancel action affects every billing under the same message**: `Promise.all` over `msg.billings.map(b => api.payBillingRequest(token, b.id))`. The realtime UI shows one "pay" button per order, but it dispatches N requests under the hood. After all settle, replace the message's `billings` with the returned rows and set `status` to `paid` / `cancelled`.
5. **Auto-dismiss**: paid or cancelled messages disappear from the panel after 5s (see `isDoneMessage`).
6. **Per-message error state**: keep `isProcessing` and `error` on the message during the pay/cancel call. Don't drop the message if any call fails — let the user retry.
7. **`socket.disconnect()` on logout / customer change**: cleared in `useEffect` cleanup keyed by `customerId`.

## Error responses

| Status | Body `message` | Cause |
|---|---|---|
| 401 | "..." | Token invalid or expired. |
| 403 | "..." | Billing row belongs to a different customer. |
| 404 | "..." | Billing id not found. |
| 409 | "..." | Row is already `PAID` or `CANCELLED`. |

Render `ApiError.message` directly in `message.error` for the affected card.

## Delivery gate (informational)

Delivery's `scan-outbound` is gated on `countWaitingBillings(orderId) === 0` — the order ships only when every `BASE` and `SUPPLEMENT` row is `PAID` or `CANCELLED`. The user-web doesn't enforce or surface this; it's just why "pay everything" matters.
