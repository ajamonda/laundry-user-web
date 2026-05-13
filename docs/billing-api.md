# Billing API Notes for User Web

## Backend

- Base URL: `http://localhost:3000`
- Auth type: customer
- Token usage: `Authorization: Bearer {accessToken}`

## Overview

Billing requests are created automatically by the server when all order items reach `SORTED` status. The customer receives a real-time notification via WebSocket and can then pay or cancel from the app.

If a repair or vendor exception is approved later, a separate `SUPPLEMENT` billing request may be created and notified the same way.

---

## List Pending Billing Requests

`GET /billing/requests`

Purpose:

- Load all `WAITING` billing requests for the logged-in customer.
- Call this on WebSocket connect to recover any requests that were created while the customer was offline or disconnected.

Response: array of billing request objects (same shape as single GET).

```json
[
  {
    "id": "billing-request-id",
    "orderId": "order-id",
    "type": "BASE",
    "status": "WAITING",
    "totalAmount": 38900,
    "createdAt": "2026-05-11T10:00:00.000Z",
    "resolvedAt": null,
    "items": [...]
  }
]
```

Frontend behavior:

- Call on billing socket `connect` event (handled in `useRealtimeRequests`).
- Merge into the realtime message list using `upsertBillingMessage` — safe to call even if the item is already present.

---

## Get Billing Request

`GET /billing/requests/:id`

Purpose:

- Load billing request detail for the payment screen.
- Poll or load after receiving a `billing:created` WebSocket event.

Response:

```json
{
  "id": "billing-request-id",
  "orderId": "order-id",
  "type": "BASE",
  "status": "WAITING",
  "totalAmount": 38900,
  "createdAt": "2026-05-11T10:00:00.000Z",
  "resolvedAt": null,
  "items": [
    { "id": "item-1", "orderItemId": "order-item-id-1", "amount": 18900 },
    { "id": "item-2", "orderItemId": "order-item-id-2", "amount": 20000 }
  ]
}
```

Key fields:

- `type`: `BASE` (initial billing) or `SUPPLEMENT` (extra cost from exception approval). SUPPLEMENT requests have an empty `items` array.
- `status`: `WAITING` / `PAID` / `CANCELLED`
- `totalAmount`: total in KRW

Ownership: the API returns `403` if the billing request does not belong to the logged-in customer.

---

## Pay Billing Request

`POST /billing/requests/:id/pay`

Purpose:

- Simulate payment approval (no real PG in MVP).

Response: updated billing request (same shape as GET, `status` becomes `PAID`).

Error:

- `409` if the request is already resolved.

Frontend behavior:

- Show payment confirmation screen.
- On success, update local billing state to `PAID` and unlock delivery eligibility display.

---

## Cancel Billing Request

`POST /billing/requests/:id/cancel`

Purpose:

- Cancel the billing request.

Response: updated billing request (`status` becomes `CANCELLED`).

Frontend behavior:

- On success, show cancelled state and offer re-order or contact options.

---

## WebSocket — Billing Events

Connection:

```
ws://localhost:3000/billing
socket.connect({ auth: { token: 'Bearer <customerAccessToken>' } })
```

The server verifies the JWT on connect and joins the socket to `customer:${customerId}`.

### billing:created

Emitted when one or more billing requests are created (BASE or SUPPLEMENT). Payload is an **array** of billing request objects, even if there is only one.

Payload:

```json
[
  {
    "id": "billing-request-id",
    "orderId": "order-id",
    "type": "BASE",
    "status": "WAITING",
    "totalAmount": 38900,
    "createdAt": "2026-05-11T10:00:00.000Z",
    "resolvedAt": null,
    "items": [...]
  }
]
```

Frontend behavior:

- Group billings by `orderId` and upsert one realtime message per order (see `upsertBillingMessages` in `useRealtimeRequests`).
- For `SUPPLEMENT` type, treat as an additional charge on the same order.

---

## UI Checklist

- Billing request detail screen (amount, item breakdown for BASE type)
- Payment confirm action
- Cancel action
- WAITING / PAID / CANCELLED status display
- SUPPLEMENT billing notification (extra charge from exception)
- Handle both BASE and SUPPLEMENT billing received via WebSocket
