# Catalog / Pricing / Order

The customer-side ordering pipeline: list items → load options → estimate → submit. All four endpoints are unauthenticated read or customer-authed.

Enum values live in [enums.md](./enums.md). This doc only describes shape and rules.

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/catalog/items` | none | List items for the catalog screen. |
| `GET` | `/catalog/items/:itemCode` | none | Load option groups + inputs for one item. |
| `POST` | `/pricing/estimate` | none | Server-validated cart total. Re-run on every cart change. |
| `POST` | `/orders` | Customer | Submit the final order. |

---

## `GET /catalog/items`

Response: `CatalogItemSummary[]`.

```json
[
  {
    "id": "uuid",
    "code": "shirt",
    "displayName": "셔츠",
    "description": "...",
    "photoRequired": false,
    "sortOrder": 10
  }
]
```

Rules:
- Sort by `sortOrder` ascending.
- Use `code` as the stable key for navigation and detail fetches.
- Render `displayName` via `labelFor(code, displayName)` so the Korean fallback in `labels.ts` covers any odd backend display strings.
- **Ignore `photoRequired`.** It exists in the DTO but user-web does not collect photos.

## `GET /catalog/items/:itemCode`

Response: `CatalogItemDetail` = `CatalogItemSummary & { optionGroups, inputs }`.

```json
{
  "id": "uuid",
  "code": "ugg_boots",
  "displayName": "어그 부츠",
  "description": null,
  "photoRequired": false,
  "sortOrder": 60,
  "optionGroups": [
    {
      "id": "uuid",
      "code": "cleaning_method",
      "displayName": "세탁 방식",
      "selectionType": "SINGLE",
      "required": true,
      "minSelect": null,
      "maxSelect": null,
      "sortOrder": 10,
      "options": [
        {
          "id": "uuid",
          "code": "regular_wash",
          "displayName": "일반 세탁",
          "parentOptionId": null,
          "requiresInput": false,
          "inputType": null,
          "inputUnit": null,
          "sortOrder": 10,
          "prices": [{ "priceType": "FIXED", "amount": 18900, /* ... */ }],
          "children": []
        }
      ]
    }
  ],
  "inputs": [
    {
      "id": "uuid",
      "code": "characteristics_text",
      "displayName": "특징",
      "inputType": "TEXT",
      "required": false,
      "sortOrder": 10
    }
  ]
}
```

### Rendering rules

- Sort `optionGroups` and `options` and `children` by their own `sortOrder`.
- `selectionType`:
  - `SINGLE` — radio behavior. At most one option selected; selecting clears the previous one. `required` groups must have one selected before order submit.
  - `MULTI` — checkbox behavior. `minSelect` / `maxSelect` may constrain count (currently unused — backend leaves them `null`).
- **Nested options** (`children.length > 0`): the parent option is **not selectable** on its own — render the parent as a section heading and the children as the actual buttons. Send only the child code when the user picks a leaf. See `ItemConfigurator.tsx` for the canonical implementation.
- **`requiresInput`**: when `true`, the option needs an extra value the customer enters next to it. `inputType` ∈ `{NUMBER, TEXT}`. For `NUMBER`, default to `"1"`, validate `> 0`, and send as `quantity` (number) in estimate/order. For `TEXT`, send as `inputValue` (string).
- **Item-level `inputs`**: rendered as plain text fields under the option groups. Required inputs block order submit. Send only non-empty inputs.
- **`washing_notice`** is just a regular `MULTI` option group when present — no special UI. Selected codes ride in the same `options[]` array on estimate and order. Legacy "warning text" rendering is dead — remove if you find it.

### Price rendering

Each option has `prices: CatalogPrice[]` (almost always length 0 or 1). See [enums.md → Price types](./enums.md#price-types) for the formatting rule per `priceType`. Canonical formatter: `labels.ts:priceLabel()`.

---

## `POST /pricing/estimate`

Request:
```json
{
  "items": [
    {
      "itemCode": "ugg_boots",
      "options": [
        { "groupCode": "cleaning_method", "optionCode": "regular_wash" },
        { "groupCode": "additional_care",  "optionCode": "stain_care" },
        { "groupCode": "additional_care",  "optionCode": "natural_detergent", "quantity": 3.5 },
        { "groupCode": "repair",           "optionCode": "partial_sole_bonding" },
        { "groupCode": "washing_notice",   "optionCode": "fragile_material" }
      ]
    }
  ]
}
```

`quantity` is only sent for `UNIT`-priced options that have `requiresInput && inputType === "NUMBER"`. The number must be `> 0`. For `TEXT` inputs, **do not** send a wire-level field on estimate — text inputs only affect the order, not pricing.

Response:
```json
{
  "estimatedMinAmount": 22900,
  "estimatedMaxAmount": 24900,
  "items": [
    {
      "itemCode": "ugg_boots",
      "displayName": "어그 부츠",
      "estimatedMinAmount": 22900,
      "estimatedMaxAmount": 24900,
      "selectedOptions": [
        {
          "groupCode": "additional_care",
          "optionCode": "stain_care",
          "displayName": "얼룩 케어",
          "priceType": "RANGE",
          "estimatedMinAmount": 2900,
          "estimatedMaxAmount": 4900
        }
      ]
    }
  ]
}
```

Rules:
- If `estimatedMinAmount === estimatedMaxAmount`, render a single amount; otherwise a range.
- The estimate is **not** a quote. Final amount is set by factory at tag time (`OrderItem.finalAmount`). Don't display the estimate as the bill anywhere.
- 400 means the option combination is invalid (missing required, wrong group, etc.). Keep cart intact and surface `ApiError.message`.

---

## `POST /orders`

Request:
```json
{
  "customerId": "customer-1",
  "pickupSchedule": "2026-05-11T09:00:00.000Z",
  "fulfillmentType": "DELIVERY",
  "fulfillmentOptionCode": "regular_delivery",
  "address": "Seoul Gangnam-gu Teheran-ro 1",
  "phoneNumber": "010-0000-0000",
  "pickupDeliveryPlaceCode": "front_door",
  "pickupDeliveryPlaceText": null,
  "secondHandPickupRequested": false,
  "items": [
    {
      "itemCode": "ugg_boots",
      "options": [
        { "groupCode": "cleaning_method", "optionCode": "regular_wash" },
        { "groupCode": "additional_care",  "optionCode": "stain_care" },
        { "groupCode": "washing_notice",   "optionCode": "fragile_material" }
      ],
      "inputs": [
        { "inputCode": "characteristics_text", "inputValue": "suede scuff, front toe stain" }
      ]
    }
  ]
}
```

Field rules:

| Field | Source | Notes |
|---|---|---|
| `customerId` | `session.customer.customerId` | Required. |
| `pickupSchedule` | form ISO 8601 | Future timestamp. |
| `fulfillmentType`, `fulfillmentOptionCode` | form | Pair must match — see [enums.md → Fulfillment](./enums.md#fulfillment). |
| `address`, `phoneNumber` | form (pre-filled from session) | Per-order override allowed. |
| `pickupDeliveryPlaceCode` | form | One of `front_door` / `security_office` / `custom_place_text`. |
| `pickupDeliveryPlaceText` | form | Non-empty when code is `custom_place_text`; otherwise `null`. |
| `secondHandPickupRequested` | form | Bool. Downstream pickup/wash UIs surface this. |
| `items` | local cart | `inputs` is optional; omit if no inputs were entered. |

Do **not** send `photoUrls` — the user-web does not collect photos.

Response:
```json
{ "id": "order-uuid", "estimatedMinAmount": 22900, "estimatedMaxAmount": 24900 }
```

After-server state (informational — the user-web does not depend on it):
- `order.status = REQUEST`
- `item.status = INIT`, `item.location = CUSTOMER_PICK_UP`
- An `ItemProcessingPlan` is auto-created for items whose route can be resolved from `itemCode + cleaning_method + repair?` (catalog repo's `resolveRouteCode`). For items where it can't resolve, the wash operator creates the plan later via `/wash/tags/:tag/assign-route`. User-web doesn't see this difference.

### Frontend rules

- Keep the cart on validation error. Clear only after 2xx.
- On success: store the response as `createdOrder`, switch to `success` step, invalidate `pricing-estimate` query cache.
- Show server validation errors verbatim (`ApiError.message`).

---

## Cart shape (client-side only)

User-web's local cart (`useAppStore`) uses these wider types (see `types.ts`):

```ts
type CartItem = {
  localId: string;          // crypto.randomUUID() — not sent to server
  itemCode: string;
  itemLabel: string;        // Korean display, snapshot from labelFor()
  options: CartOption[];    // adds groupLabel + optionLabel for display
  inputs: CartInput[];      // adds inputLabel for display
}
```

Wire conversion happens at submit time via `orderUtils.ts:toSelectedOption`, which strips the display-only fields. Don't send `localId`, `itemLabel`, `groupLabel`, `optionLabel`, `inputLabel`, or `priceLabel` to the backend.
