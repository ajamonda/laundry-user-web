# Auth

Customer login + profile completion. No password / PG in MVP — dev login upserts a customer record.

## Endpoints

| Method | Path | Auth |
|---|---|---|
| `POST` | `/auth/customer/dev-login` | none |
| `PATCH` | `/auth/customer/me/profile` | Customer token |

Customer token shape (decoded JWT): `{ subjectType: "CUSTOMER", customerId }`. Staff tokens (`subjectType: "STAFF"`) must never be used here — the customer guard rejects them.

---

## `POST /auth/customer/dev-login`

Request:
```json
{ "customerId": "customer-1" }
```

Response (`CustomerSession`):
```json
{
  "accessToken": "<jwt>",
  "customer": {
    "customerId": "customer-1",
    "phoneNumber": null,
    "address": null
  },
  "requiresProfileCompletion": true,
  "missingFields": ["phoneNumber", "address"]
}
```

- `missingFields` is a subset of `["phoneNumber", "address"]`.
- `requiresProfileCompletion === missingFields.length > 0`.

## `PATCH /auth/customer/me/profile`

Headers: `Authorization: Bearer <accessToken>`.

Request:
```json
{
  "phoneNumber": "010-0000-0000",
  "address": "Seoul Gangnam-gu Teheran-ro 1"
}
```

Both fields required. Server stores them on the customer row and re-computes `missingFields`. Returns the updated session **without** rotating `accessToken`:

```json
{
  "customer": { "customerId": "customer-1", "phoneNumber": "010-0000-0000", "address": "Seoul ..." },
  "requiresProfileCompletion": false,
  "missingFields": []
}
```

---

## Frontend rules

1. **After login**, store the full session (`accessToken` + `customer` + flags) in Zustand. Persistence is keyed by `customerId` so a different user gets a clean store.
2. **Step routing** (`App.tsx:initialStep`):
   - no session → `login`
   - `requiresProfileCompletion` → `profile`
   - else → `catalog`
3. **Profile screen** must be shown before any flow that needs `phoneNumber` or `address`. The pickup request form pre-fills from `customer.phoneNumber` / `customer.address`; the customer may still edit per-order.
4. **Token rotation**: don't replace the token on profile completion. The same token continues to be valid.
5. **401 handling**: clear session, return to `login`. Don't try to refresh — there is no refresh flow in MVP.
6. **Address input** uses Kakao Postcode in the frontend (no API key required). The selected address plus optional detail is stored as the single `address` string.

## Error shape

All API errors come through `request()` in `api.ts` as `ApiError`:

```ts
class ApiError extends Error {
  status: number;        // HTTP status
  details: unknown;      // parsed JSON body if any
}
```

Backend error body is generally:
```json
{ "statusCode": 400, "message": "...", "error": "Bad Request" }
```
or for class-validator errors:
```json
{ "statusCode": 400, "message": ["phoneNumber must be a string", "..."], "error": "Bad Request" }
```

`ApiError.message` is set from `details.message` when present, otherwise to a Korean fallback. Render `ApiError.message` directly in error notices.
