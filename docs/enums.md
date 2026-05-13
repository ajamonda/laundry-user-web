# Enum Reference

Single source for every string-enum value the user-web sends or receives. If a code appears in API JSON or socket payloads, it should appear here. When backend changes an enum, update this file in the same PR.

All codes are case-sensitive. API/DB codes use `snake_case` or `SCREAMING_SNAKE_CASE` as listed.

## Catalog item codes

Sent in `POST /pricing/estimate` and `POST /orders` (`items[].itemCode`), returned by `GET /catalog/items` (`code`).

| Code | Display (Korean) | Notes |
|---|---|---|
| `shirt` | 셔츠 | |
| `accessory_shirt` | 장식 셔츠 | Same option shape as shirt. |
| `pants` | 바지 | |
| `sneakers` | 운동화 | Has `washing_notice` group. |
| `ugg_boots` | 어그 부츠 | Has `washing_notice` group + `characteristics_text` input. |
| `tent` | 텐트 | MATRIX pricing on material × size. |
| `quick_laundry` | 생활 빨래 | Has `bag_characteristics_text` input + `natural_detergent` UNIT-priced option. |

Authoritative seed: `laundry-api/prisma/seed.ts`. Full catalog detail (per-item options, prices): `laundry-api/docs/catalog-pricing/laundry-items.md`.

## Option group codes

Returned in `GET /catalog/items/:itemCode` (`optionGroups[].code`). User-web reads `selectionType`/`required` from the response — these values are not enumerated here because the backend defines them per item.

Commonly seen group codes: `cleaning_method`, `additional_care`, `repair`, `material`, `size_band`, `washing_notice`, `item_characteristics`.

## Price types

`CatalogPrice.priceType` values:

| Value | Fields used | Rendering rule |
|---|---|---|
| `FIXED` | `amount` | Show `amount`. |
| `RANGE` | `minAmount`, `maxAmount` | Show `min - max`. Triggers range estimate at order level. |
| `UNIT` | `baseAmount`, `baseQuantity`, `baseUnit`, `extraUnitAmount`, `extraUnitQuantity` | Show `base / baseQuantity+unit + extra / extraQuantity+unit`. Requires `quantity` in estimate request. |
| `MATRIX` | `amount` (on leaf child option) | Parent option lists materials/sizes; the selected leaf carries the resolved amount. |
| `NONE` | — | Free option. Don't render a price chip. |

See `labels.ts:priceLabel()` for the canonical formatter.

## Order status (server-owned)

Returned by order endpoints. The user-web never sets these directly.

`REQUEST`, `IN_PROGRESS`, `READY_FOR_DELIVERY`, `DELIVERED`, `COMPLETED`, `CANCELLED`.

Initial state after `POST /orders`: `REQUEST`.

## Order item status (server-owned)

`INIT`, `PICKED_UP`, `RECEIVED`, `TAGGED`, `SORTED`, `PROCESSING`, `READY_TO_PACKAGE`, `READY_FOR_DELIVERY`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`.

Initial state: `INIT`, `location = CUSTOMER_PICK_UP`.

## Fulfillment

`fulfillmentType` is `DELIVERY` or `STORAGE`. `fulfillmentOptionCode` must match the type:

| `fulfillmentType` | Valid `fulfillmentOptionCode` values |
|---|---|
| `DELIVERY` | `economy_delivery`, `fast_delivery`, `regular_delivery` |
| `STORAGE` | `storage_3_months`, `storage_6_months` |

Cross-field rule: enforce locally before submit — server rejects mismatched pairs.

## Pickup / delivery place

`pickupDeliveryPlaceCode`:

| Code | Free-text required? |
|---|---|
| `front_door` | no |
| `security_office` | no |
| `custom_place_text` | **yes** — `pickupDeliveryPlaceText` must be non-empty. |

For non-custom codes, send `pickupDeliveryPlaceText: null`.

## Processing route codes

Server-internal route templates. The user-web only **renders** them inside route-change requests (`fromRouteCode`, `toRouteCode`). No need to send them.

Authoritative list (13 routes, `laundry-api/docs/processing-route/README.md`):

| Code | Used for |
|---|---|
| `GENERAL_CLOTHES_CLEANING` | shirt/pants regular wash |
| `REPAIR_AND_CLEANING` | shirt/pants regular + repair |
| `PREMIUM_CLEANING` | shirt/pants premium |
| `REPAIR_AND_PREMIUM_CLEANING` | shirt/pants premium + repair |
| `STANDARD_SHOES_CLEANING` | sneakers regular |
| `REPAIR_AND_SHOES_CLEANING` | sneakers regular + repair |
| `PREMIUM_SHOES_CLEANING` | sneakers premium |
| `REPAIR_AND_PREMIUM_SHOES_CLEANING` | sneakers premium + repair |
| `OUTSOURCED_CLEANING` | ugg boots, vendored |
| `OUTSOURCED_PREMIUM_SHOES_CLEANING` | ugg boots premium |
| `OUTSOURCED_ONLY_CLEANING` | tent (vendor-only) |
| `QUICK_LAUNDRY` | quick laundry |
| `SECOND_HAND_PROCESSING` | second-hand pickup path |

**Display rule for route codes in customer UI:** these are operator-facing identifiers. When showing a route-change request to the customer, map to Korean via a route-label helper (TODO: not yet implemented in `labels.ts`). Today the codes leak through as raw SCREAMING_SNAKE_CASE — that's a known bug.

## Exception flow codes

`flowCode` on `exception:approval-requested` payload (and `POST /wash/items/:id/activate-exception-flow` body on the staff side).

| Code | Scenario |
|---|---|
| `REPAIR_APPROVAL_FLOW` | Repair needed mid-process. |
| `VENDOR_APPROVAL_FLOW` | Outsourcing needed. |
| `PREMIUM_APPROVAL_FLOW` | Premium processing needed. |
| `DAMAGE_RISK_APPROVAL_FLOW` | Damage risk discovered. |
| `STAIN_REMOVAL_FAILED_FLOW` | Stain cannot be removed. |
| `REWASH_FLOW` | Item must be rewashed. |
| `ADDITIONAL_REPAIR_FLOW` | Extra repair surfaces during processing. |
| `ADDITIONAL_VENDOR_FLOW` | Extra vendor work surfaces during processing. |
| `PAYMENT_RETRY_FLOW` | Payment retry needed. |
| `PAYMENT_PENDING_FLOW` | Payment pending. |
| `RETURN_WITHOUT_PROCESSING_FLOW` | Returning item without processing. |

## Approval decision values

`POST /wash/approval-requests/:id/respond` body (`decision`):

| Value | Effect (server) |
|---|---|
| `APPROVE_REPAIR` | Advance OVERRIDE step. `extraAmount > 0` → SUPPLEMENT billing. |
| `APPROVE_VENDOR` | Same as above (vendor). |
| `APPROVE_PREMIUM` | Same as above (premium). |
| `CLEAN_WITHOUT_REPAIR` | Skip remaining overrides, return to ROUTE. |
| `APPROVE_AS_IS` | Skip remaining overrides, return to ROUTE. |
| `RETURN_WITHOUT_PROCESSING` | Skip overrides, resolve exception context, item returns unprocessed. |

**flowCode → valid decision mapping**: the backend does not enforce per-flow decision restrictions — any of the six values is accepted by the DTO regardless of `flowCode`. The user-web is expected to present only the decisions that make sense for the displayed flow.

Typical pairings:

| `flowCode` | Recommended decisions to show |
|---|---|
| `REPAIR_APPROVAL_FLOW`, `ADDITIONAL_REPAIR_FLOW` | `APPROVE_REPAIR`, `CLEAN_WITHOUT_REPAIR`, `RETURN_WITHOUT_PROCESSING` |
| `VENDOR_APPROVAL_FLOW`, `ADDITIONAL_VENDOR_FLOW` | `APPROVE_VENDOR`, `CLEAN_WITHOUT_REPAIR`, `RETURN_WITHOUT_PROCESSING` |
| `PREMIUM_APPROVAL_FLOW` | `APPROVE_PREMIUM`, `APPROVE_AS_IS` |
| `DAMAGE_RISK_APPROVAL_FLOW` | `APPROVE_AS_IS`, `RETURN_WITHOUT_PROCESSING` |
| `STAIN_REMOVAL_FAILED_FLOW` | `APPROVE_AS_IS`, `RETURN_WITHOUT_PROCESSING` |

## Billing

| `BillingRequest.type` | When |
|---|---|
| `BASE` | One per item, created at tag-item time. Frozen amount = `estimatedMinAmount` at tag time. Has non-empty `items[]`. |
| `SUPPLEMENT` | Created on approval response (`extraAmount`) or route-change approval (`additionalCost`). Empty `items[]`. Signed amount — negatives allowed for refunds. |

| `BillingRequest.status` | Meaning |
|---|---|
| `WAITING` | Awaiting customer action. |
| `PAID` | Customer paid. |
| `CANCELLED` | Customer cancelled. |

## Route-change-request status

`RouteChangeRequestView.status`:

`PENDING`, `APPROVED`, `REJECTED`.

## Approval-request status

`WAITING`, `RESOLVED`.

## Realtime connection state

User-web-internal (`useRealtimeRequests`):

`idle`, `connecting`, `connected`, `disconnected`. Aggregated across `/billing` + `/exception`: `connected` only when both sockets are connected.
