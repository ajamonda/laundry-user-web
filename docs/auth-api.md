# Auth API Notes for User Web

## Backend

- Base URL: `http://localhost:3000`
- Swagger: `http://localhost:3000/docs`
- Auth type: customer
- Token usage: `Authorization: Bearer {accessToken}`

## Customer Dev Login

`POST /auth/customer/dev-login`

Request:

```json
{
  "customerId": "customer-1"
}
```

Response:

```json
{
  "accessToken": "jwt-token",
  "customer": {
    "customerId": "customer-1",
    "phoneNumber": null,
    "address": null
  },
  "requiresProfileCompletion": true,
  "missingFields": ["phoneNumber", "address"]
}
```

Frontend behavior:

- Store `accessToken` after login.
- Store or cache `customer.customerId`, `phoneNumber`, and `address` for the current session.
- If `requiresProfileCompletion` is `true`, send the user to the profile completion screen before customer workflows that need contact or pickup/delivery information.
- Use `missingFields` to decide which fields to highlight or require.

## Complete Customer Profile

`PATCH /auth/customer/me/profile`

Headers:

```text
Authorization: Bearer {accessToken}
```

Request:

```json
{
  "phoneNumber": "010-0000-0000",
  "address": "Seoul"
}
```

Response:

```json
{
  "customer": {
    "customerId": "customer-1",
    "phoneNumber": "010-0000-0000",
    "address": "Seoul"
  },
  "requiresProfileCompletion": false,
  "missingFields": []
}
```

Frontend behavior:

- Submit both `phoneNumber` and `address`.
- Keep the same customer token after profile completion.
- After `requiresProfileCompletion` becomes `false`, continue to the intended customer workflow.

## Token Rules

- Customer token payload contains `subjectType: "CUSTOMER"` and `customerId`.
- Customer token must not be used for staff screens.
- If an API returns `401`, clear the stored token and send the user back to customer login.
