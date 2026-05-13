# Exception / Approval API Notes for User Web

## Backend

- Base URL: `http://localhost:3000`
- Auth type: customer
- Token usage: `Authorization: Bearer {accessToken}`

## Overview

When the factory encounters an issue with an item (repair needed, vendor required, etc.), an approval request is sent to the customer. The customer receives a real-time notification via WebSocket and can respond from the app.

The customer's response determines whether the item continues with the exception steps (approve) or skips back to the normal route (decline).

---

## List Pending Approval Requests

`GET /wash/approval-requests`

Purpose:

- Load all `WAITING` approval requests for the logged-in customer.
- Call this on WebSocket connect to recover any requests that were sent while the customer was offline or disconnected.

Response: array of approval request objects.

```json
[
  {
    "approvalRequestId": "approval-request-id",
    "flowCode": "REPAIR_APPROVAL_FLOW",
    "itemId": "order-item-id",
    "options": [
      { "stepType": "REPAIR_ESTIMATE", "displayName": "수선 견적", "offset": 10 },
      { "stepType": "WAIT_CUSTOMER_DECISION", "displayName": "고객 응답 대기", "offset": 30 }
    ],
    "status": "WAITING",
    "createdAt": "2026-05-11T11:00:00.000Z"
  }
]
```

Frontend behavior:

- Call on exception socket `connect` event (handled in `useRealtimeRequests`).
- Merge into the realtime message list using `upsertApprovalMessage` — safe to call even if already present.

---

## Respond to Approval Request

`POST /wash/approval-requests/:id/respond`

Purpose:

- Submit the customer's decision on an exception approval request.

Request:

```json
{
  "decision": "APPROVE_REPAIR"
}
```

`decision` values:

| Value | Meaning |
|---|---|
| `APPROVE_REPAIR` | Approve repair work (may include extra cost) |
| `APPROVE_VENDOR` | Approve outsourcing to a vendor |
| `APPROVE_PREMIUM` | Approve premium processing |
| `CLEAN_WITHOUT_REPAIR` | Proceed with cleaning only, skip repair |
| `APPROVE_AS_IS` | Return item as-is without further processing |
| `RETURN_WITHOUT_PROCESSING` | Cancel processing, return the item |

Response: `200 OK` with no body (void).

Errors:

- `404` — Approval request not found.
- `409` — Already resolved.
- `403` — This approval request does not belong to the logged-in customer.

Frontend behavior:

- Show the approval request with the factory's issue description and available decision options.
- After submitting, show a "response received" state and wait for the next factory update.
- If `APPROVE_*` with extra cost, expect a new `billing:created` WebSocket event shortly.

---

## WebSocket — Exception Events

Connection:

```
ws://localhost:3000/exception
socket.connect({ auth: { token: 'Bearer <customerAccessToken>' } })
```

The server verifies the JWT on connect and joins the socket to `customer:${customerId}`.

### exception:approval-requested

Emitted when the factory activates an exception flow that requires customer approval.

Payload:

```json
{
  "approvalRequestId": "approval-request-id",
  "flowCode": "REPAIR_APPROVAL_FLOW",
  "itemId": "order-item-id",
  "options": [
    { "stepType": "REPAIR_ESTIMATE", "displayName": "수선 견적", "offset": 10 },
    { "stepType": "REQUEST_CUSTOMER_APPROVAL", "displayName": "고객 수선 승인 요청", "offset": 20 },
    { "stepType": "WAIT_CUSTOMER_DECISION", "displayName": "고객 응답 대기", "offset": 30 },
    { "stepType": "APPLY_CUSTOMER_DECISION", "displayName": "고객 결정 반영", "offset": 40 }
  ]
}
```

`flowCode` values and their meaning:

| flowCode | Scenario |
|---|---|
| `REPAIR_APPROVAL_FLOW` | Repair needed |
| `VENDOR_APPROVAL_FLOW` | Vendor outsourcing needed |
| `PREMIUM_APPROVAL_FLOW` | Premium processing needed |
| `DAMAGE_RISK_APPROVAL_FLOW` | Item damage risk |
| `STAIN_REMOVAL_FAILED_FLOW` | Stain removal failed |
| `ADDITIONAL_REPAIR_FLOW` | Additional repair during processing |
| `ADDITIONAL_VENDOR_FLOW` | Additional vendor work during processing |

Frontend behavior:

- Show a notification or modal: "Your item needs attention."
- Display the `flowCode`-based scenario description and available response options.
- Route to the approval response screen with `approvalRequestId`.

### exception:approval-resolved

Emitted after the customer's `respond` call is processed.

Payload:

```json
{
  "approvalRequestId": "approval-request-id",
  "decision": "APPROVE_REPAIR",
  "orderItemId": "order-item-id"
}
```

Frontend behavior:

- Update the item's approval state to "resolved".
- If `decision` is `APPROVE_*`, show "waiting for factory to continue processing".
- If `CLEAN_WITHOUT_REPAIR` or `APPROVE_AS_IS`, show "item will be cleaned without the exception step".
- If `RETURN_WITHOUT_PROCESSING`, show "item will be returned".

---

## Route Change Requests

Separate from approval flows above, the factory can ask the customer to confirm a processing-route change (e.g., switching to repair-and-wash) before continuing.

### List Pending Route Change Requests

`GET /wash/route-change-requests/pending`

Returns `WAITING` route-change requests for the logged-in customer. Call on exception socket `connect` to recover missed requests.

Response item:

```json
{
  "id": "route-change-request-id",
  "orderItemId": "order-item-id",
  "fromRouteCode": "regular_wash",
  "toRouteCode": "repair_and_wash",
  "additionalCost": 12000,
  "reason": "snag found during inspection",
  "status": "WAITING",
  "requestedBy": "factory-user-id",
  "createdAt": "2026-05-11T11:30:00.000Z"
}
```

### Approve / Reject Route Change

- `POST /wash/route-change-requests/:id/approve`
- `POST /wash/route-change-requests/:id/reject`

Both return the updated request view with `status` becoming `APPROVED` or `REJECTED`.

### WebSocket — exception:route-change-requested

Emitted on the `/exception` namespace when a new route-change request is created.

Payload:

```json
{
  "routeChangeRequestId": "route-change-request-id",
  "itemId": "order-item-id",
  "fromRouteCode": "regular_wash",
  "toRouteCode": "repair_and_wash",
  "additionalCost": 12000,
  "reason": "snag found during inspection"
}
```

---

## Flow Summary

```
factory raises approval exception
  → server creates approval_request + sends exception:approval-requested
  → customer responds via POST /wash/approval-requests/:id/respond { decision }
  → server sends exception:approval-resolved
  → if APPROVE_* with extra cost: server sends billing:created (SUPPLEMENT)

factory raises route change
  → server creates route_change_request + sends exception:route-change-requested
  → customer approves or rejects via POST /wash/route-change-requests/:id/{approve|reject}
```

---

## UI Checklist

- Approval request notification (in-app)
- Approval detail screen: issue description, flow steps, decision options
- Approval submitted / resolved state
- Route-change request card with approve / reject actions
- Handle `exception:approval-requested`, `exception:approval-resolved`, `exception:route-change-requested` WebSocket events
- Connect to both `/billing` and `/exception` WebSocket namespaces on app start
