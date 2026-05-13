# Exception (Approval + Route Change)

Two mid-processing customer-facing flows live on the `/exception` namespace:

1. **Approval requests** — small detour on top of the current route (repair, vendor, premium, damage, …). Customer picks a decision.
2. **Route change requests** — full route replacement (e.g. `GENERAL_CLOTHES_CLEANING` → `REPAIR_AND_CLEANING`). Customer approves or rejects.

Both surface in the realtime panel alongside billing messages.

Enum values: see [enums.md](./enums.md) — sections **Exception flow codes**, **Approval decision values**, **Processing route codes**, **Route-change-request status**, **Approval-request status**.

## Endpoints

| Method | Path | Auth | Use |
|---|---|---|---|
| `GET` | `/wash/approval-requests` | Customer | Recover pending approvals on socket reconnect. |
| `POST` | `/wash/approval-requests/:id/respond` | Customer | Submit decision. |
| `GET` | `/wash/route-change-requests/pending` | Customer | Recover pending route changes on socket reconnect. |
| `POST` | `/wash/route-change-requests/:id/approve` | Customer | Approve. |
| `POST` | `/wash/route-change-requests/:id/reject` | Customer | Reject. |

---

## Approval requests

### `GET /wash/approval-requests`

Response: `ApprovalRequestedEvent[]` (same shape as the WebSocket event).

```json
[
  {
    "approvalRequestId": "uuid",
    "flowCode": "REPAIR_APPROVAL_FLOW",
    "itemId": "order-item-uuid",
    "options": [
      { "stepType": "REPAIR_ESTIMATE",         "displayName": "수선 견적",       "offset": 10 },
      { "stepType": "REQUEST_CUSTOMER_APPROVAL","displayName": "고객 수선 승인 요청","offset": 20 },
      { "stepType": "WAIT_CUSTOMER_DECISION",  "displayName": "고객 응답 대기",   "offset": 30 },
      { "stepType": "APPLY_CUSTOMER_DECISION", "displayName": "고객 결정 반영",   "offset": 40 }
    ]
  }
]
```

`options[]` is the exception flow's step template — the customer doesn't usually need to see every step, but it's available for context display.

### `POST /wash/approval-requests/:id/respond`

Request:
```json
{
  "decision": "APPROVE_REPAIR",
  "extraAmount": 15000
}
```

- `decision`: one of the six [approval decision values](./enums.md#approval-decision-values).
- `extraAmount` (optional, signed integer): KRW delta for `APPROVE_REPAIR` / `APPROVE_VENDOR` / `APPROVE_PREMIUM`. Positive → SUPPLEMENT charge, negative → refund SUPPLEMENT. Omit or send `0` if no charge applies. **Currently `api.ts:respondApproval` only sends `decision`** — extra-amount UI is not wired in user-web yet. When you add it, send `extraAmount` only for `APPROVE_*` decisions.

Response: `200 OK` with empty body.

Errors:

| Status | Cause |
|---|---|
| 403 | Approval belongs to another customer. |
| 404 | Id not found. |
| 409 | Already resolved (CAS lost the race). |

### `exception:approval-requested` (WS)

Emitted when the factory activates an exception flow that includes a `WAIT_CUSTOMER_DECISION` step. Payload matches the GET response item shape exactly.

### `exception:approval-resolved` (WS)

Emitted after the customer's `respond` succeeds (the customer also receives this — the same socket — even though they're the one who triggered it, because backend broadcasts to the room).

```json
{
  "approvalRequestId": "uuid",
  "decision": "APPROVE_REPAIR",
  "orderItemId": "order-item-uuid"
}
```

The user-web uses this event to mark the matching realtime message as `resolved` if the response came from another tab; the same-tab response path also flips status to `resolved` locally without waiting for the event.

---

## Route change requests

### `GET /wash/route-change-requests/pending`

Response: `RouteChangeRequestView[]`.

```json
[
  {
    "id": "uuid",
    "orderItemId": "uuid",
    "fromRouteCode": "GENERAL_CLOTHES_CLEANING",
    "toRouteCode": "REPAIR_AND_CLEANING",
    "additionalCost": 12000,
    "reason": "snag found during inspection",
    "status": "PENDING",
    "requestedBy": "staff-uuid",
    "createdAt": "2026-05-11T11:30:00.000Z"
  }
]
```

`additionalCost` may be `null` (no charge change), positive (extra charge), or negative (refund). Render the absolute value with a label that matches the sign.

### `POST /wash/route-change-requests/:id/approve` / `:id/reject`

No request body. Response: updated `RouteChangeRequestView` with `status` becoming `APPROVED` or `REJECTED`.

On approve with `additionalCost !== 0`, the server:
1. Switches the processing route (`switchRoute`).
2. Creates a SUPPLEMENT billing for the order. **Not pushed immediately** — see [billing.md → push semantics](./billing.md#push-semantics). Customer will see the SUPPLEMENT in the next `billing:created` burst when an item reaches `READY_TO_PACKAGE`.

Errors: 403 / 404 / 409, same shape as billing.

### `exception:route-change-requested` (WS)

```json
{
  "routeChangeRequestId": "uuid",
  "itemId": "order-item-uuid",
  "fromRouteCode": "GENERAL_CLOTHES_CLEANING",
  "toRouteCode": "REPAIR_AND_CLEANING",
  "additionalCost": 12000,
  "reason": "snag found during inspection"
}
```

There is **no** `route-change-resolved` event from the server today. The user-web flips local status after its own approve/reject REST call returns. If route-change resolution from a different tab needs to propagate, that's a future enhancement.

---

## WebSocket — `/exception`

| | |
|---|---|
| URL | `${VITE_SOCKET_BASE_URL}/exception` |
| Auth | `socket.handshake.auth.token = "Bearer <accessToken>"` |
| Transports | `["websocket"]` |
| Room | `customer:${customerId}` |

Events the customer client subscribes to:

| Event | Payload |
|---|---|
| `exception:approval-requested` | `ApprovalRequestedEvent` |
| `exception:approval-resolved` | `ApprovalResolvedEvent` |
| `exception:route-change-requested` | `RouteChangeRequestedEvent` |

## Frontend rules

`useRealtimeRequests.ts` is canonical. Logic to preserve:

1. **On `/exception` socket `connect`**, fan out both:
   - `GET /wash/approval-requests` → `upsertApprovalMessage` for each
   - `GET /wash/route-change-requests/pending` → map `RouteChangeRequestView` → `RouteChangeRequestedEvent` shape, then `upsertRouteChangeMessage` for each.
2. **One message per request**, keyed by `approval:${approvalRequestId}` or `route-change:${routeChangeRequestId}`.
3. **Decision UI per flow**: see [enums.md → flowCode → decision mapping](./enums.md#approval-decision-values) for which decisions to show. Backend accepts any of the six regardless of `flowCode`; user-web is responsible for not showing nonsensical ones.
4. **Extra-amount input**: not wired in user-web today. If you add it, show only for `APPROVE_REPAIR` / `APPROVE_VENDOR` / `APPROVE_PREMIUM`, allow integer KRW including negatives.
5. **Route code rendering**: today the codes display as raw `GENERAL_CLOTHES_CLEANING → REPAIR_AND_CLEANING`. Add a route-label helper to `labels.ts` when humanizing this is in scope. Until then it's known-ugly, not a bug.
6. **Auto-dismiss** done messages (`resolved` / `approved` / `rejected`) after 5s.
7. **Per-message error state**: keep `isProcessing` + `error` on the card; don't drop on failure.

## Interaction with billing

Both flows can produce SUPPLEMENT billing — but **never pushed at response time**. The customer learns about the extra charge at the next `READY_TO_PACKAGE` of any sibling item in the order. Don't expect a billing card to appear immediately after approving a route change.
