# User Web Process Harness Notes

## Purpose

User web is the customer-facing entry point. The harness should prove that a customer can create a laundry request with enough item, pickup, delivery, and contact data for the pickup, wash, billing, and delivery apps to continue the process.

## Actor

- Auth type: customer
- Login: simplified dev login with `customerId`
- Required profile data before order submission: `phoneNumber`, `address`
- Token must be a customer token, not a staff token.

## Core Customer Flow

1. Customer logs in.
2. Customer completes missing profile fields if needed.
3. Customer selects laundry item types from the catalog.
4. Customer configures each item with cleaning method, additional care, repair options, customer-selected washing notices when present, and item-specific inputs.
5. Customer adds the configured item to the local cart and checks the estimated price in the cart.
6. Customer moves to a separate pickup request step.
7. Customer submits pickup schedule, fulfillment choice, address, phone number, pickup/delivery place, and second-hand pickup preference.
8. Server creates an order.

Expected initial backend state after order creation:

- `order.status = REQUEST`
- `item.status = INIT`
- `item.location = CUSTOMER_PICK_UP`
- Processing route is not confirmed yet. Treat it as `init` or no active plan.

## Item Configuration Coverage

The harness should cover these catalog families:

- `shirt`: regular wash, premium wash, deodorizing/wrinkle care, stain care, lint care, hand pressing, sleeve repair, snag repair.
- `pants`: regular wash, premium wash, deodorizing/wrinkle care, stain care, lint care, length repair, snag repair.
- `sneakers`: regular wash, premium wash, stain care, lint care, sole bonding, heel/fabric repair, outsole restoration, `washing_notice` multi-select options.
- `ugg_boots`: characteristics text, regular wash, premium wash, stain care, lint care, water-repellent coating, shoe repair, `washing_notice` multi-select options.
- `accessory_shirt`: same option behavior as shirt.
- `tent`: material and size matrix pricing, water-repellent coating, mold removal.
- `quick_laundry`: bag characteristics text, natural detergent quantity, underwear separate wash.

`washing_notice` behavior:

- Render `washing_notice` as a normal non-priced `MULTI` option group when returned by catalog detail.
- Send selected `washing_notice` option codes in both `POST /pricing/estimate` and `POST /orders`.
- Do not render legacy catalog warnings separately. Customer-visible notices for sneakers and ugg boots are selected options, not read-only warning text.

## Request Form Coverage

Address input:

- Customer profile completion and pickup request address fields use Kakao Postcode in the frontend.
- The frontend stores and submits the selected address plus optional detail address as the existing single `address` string.
- Kakao Postcode does not require an API key. Backend DTOs and persistence stay unchanged for the MVP.

Fulfillment:

- `DELIVERY`: `economy_delivery`, `fast_delivery`, `regular_delivery`
- `STORAGE`: `storage_3_months`, `storage_6_months`

Pickup/delivery place:

- `front_door`
- `security_office`
- `custom_place_text` with required free text

Second-hand pickup:

- `secondHandPickupRequested` should be available as a customer request option.
- If true, downstream pickup and wash screens need to show that second-hand pickup was requested.

## Screens To Build Or Exercise

- Step 1: Customer login. Enter `customerId` and continue immediately.
- Step 2: Profile completion. Show only when the customer has not saved `phoneNumber` and `address`.
- Step 3: Catalog and cart. Show item catalog, option configurator, right-side local cart, estimated payment amount, and a cart-level Next button.
- Step 4: Pickup and fulfillment request form. Show pickup schedule, fulfillment choice, fulfillment option, editable address, editable phone number, pickup/delivery place, and second-hand pickup request.
- Step 5: Order success with order id and estimated amount.
- Step 6: Billing request notification appears in the right-side realtime request panel below the cart. The customer can pay or cancel with REST actions.
  - See `billing-api.md` for endpoint and WebSocket spec
- Step 7: Approval request notification appears in the same realtime request panel. The customer can respond with flowCode-based REST actions.
  - See `exception-api.md` for endpoint and WebSocket spec
- Step 8: Route-change request notification appears in the same panel. The customer can approve or reject the proposed processing-route change.
  - See `exception-api.md` (Route Change Requests section).

Realtime request panel:

- The catalog screen and pickup request screen both show a chat-like realtime request panel below the right-side cart.
- The panel connects to `/billing` and `/exception` with the customer token and receives `billing:created`, `exception:approval-requested`, `exception:approval-resolved`, and `exception:route-change-requested`.
- Billing and approval response buttons use the existing REST endpoints. WebSocket remains server-to-client notification only.
- `VITE_SOCKET_BASE_URL` can override the socket server origin. The development default is `http://localhost:3000`.

Photo handling:

- The current user web does not collect photos. The `photoRequired` flag on catalog items is ignored, and `photoUrls` is not sent in `POST /orders`.

## Harness Scenarios

- Login with a new customer and block order submission until profile is completed.
- Create a single regular shirt order and assert order/item initial states.
- Create a multi-item order with range-priced care options and assert estimated min/max amounts.
- Create a quick laundry request with quantity-based natural detergent.
- Create a tent request that uses material/size matrix pricing.
- Create a repair-requested item so wash can route it to `repair_and_wash`.
- Create a premium-requested item so wash can route it to `premium_wash`.
- Create an item likely to require vendor or premium approval without customer preselection, then verify customer approval can be represented later.
- Create an order with `secondHandPickupRequested = true`.
- Submit invalid option combinations and show server validation errors without clearing the cart.

## Frontend Invariants

- Use catalog `code` values as stable API values.
- Use catalog `displayName` for new item selection screens.
- Use code-based Korean fallback labels when backend seed text is not display-safe.
- Preserve order snapshot labels from the server for already-created orders.
- Do not treat pricing estimates as final billing.
- Keep local cart state on pricing or order validation errors so the customer can edit selected options.
- Clear the local cart only after `POST /orders` succeeds.
