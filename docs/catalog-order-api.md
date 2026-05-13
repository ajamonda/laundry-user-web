# Catalog / Order API Notes for User Web

## Backend

- Base URL: `http://localhost:3000`
- Swagger: `http://localhost:3000/docs`
- Main flow: load catalog -> configure laundry items -> estimate price -> submit order
- Cart persistence: frontend local state for MVP. Server-side draft cart APIs are TODO.

## Catalog List

`GET /catalog/items`

Purpose:

- Render the first laundry item selection screen.
- Each item represents a selectable laundry type such as `shirt`, `pants`, `sneakers`, `ugg_boots`, `accessory_shirt`, `tent`, or `quick_laundry`.

Important response fields:

- `id`
- `code`
- `displayName`
- `description`
- `sortOrder`

Frontend behavior:

- Sort by `sortOrder`.
- Use `code` as the stable value sent back to the API.
- Use `displayName` for UI labels.

## Catalog Item Detail

`GET /catalog/items/:itemCode`

Purpose:

- Load the option UI after the customer selects one laundry item type.

Important response fields:

- `optionGroups`
- `optionGroups[].code`
- `optionGroups[].displayName`
- `optionGroups[].selectionType`: `SINGLE` or `MULTI`
- `optionGroups[].required`
- `optionGroups[].options`
- `options[].code`
- `options[].displayName`
- `options[].requiresInput`
- `options[].inputType`
- `options[].inputUnit`
- `options[].prices`
- `options[].children`
- `inputs`

Frontend behavior:

- Render each `optionGroup` as a section.
- `SINGLE` groups should allow one selected option.
- `MULTI` groups should allow multiple selected options.
- Nested options use `children`, for example repair category -> repair detail.
- Send selected child option codes to pricing/order APIs.
- Render `washing_notice` as a normal non-priced multi-select option group when it is present.
- Send selected `washing_notice` options in estimate and order requests like any other option.
- Render item-level `inputs`, such as `characteristics_text` or `bag_characteristics_text`.

## Pricing Estimate

`POST /pricing/estimate`

Purpose:

- Show expected payment amount for the local cart.
- Server validates item/option combinations and calculates totals.

Request shape:

```json
{
  "items": [
    {
      "itemCode": "ugg_boots",
      "options": [
        { "groupCode": "cleaning_method", "optionCode": "regular_wash" },
        { "groupCode": "additional_care", "optionCode": "stain_care" },
        { "groupCode": "additional_care", "optionCode": "water_repellent_coating" },
        { "groupCode": "repair", "optionCode": "partial_sole_bonding" },
        { "groupCode": "washing_notice", "optionCode": "fragile_material" }
      ]
    }
  ]
}
```

Quantity example for unit-priced options:

```json
{
  "groupCode": "additional_care",
  "optionCode": "natural_detergent",
  "quantity": 3.5
}
```

Important response fields:

- `estimatedMinAmount`
- `estimatedMaxAmount`
- `items[].estimatedMinAmount`
- `items[].estimatedMaxAmount`
- `items[].selectedOptions[].priceType`

Frontend behavior:

- If min and max are equal, show one amount.
- If min and max differ, show an estimated range.
- Range prices occur for options such as stain care and lint care.
- Treat the result as an estimate. Final billing can change after factory confirmation.

## Create Order

`POST /orders`

Purpose:

- Submit the final laundry request.
- The server creates order items, selected options, item inputs, photos, and price snapshots.

Request shape:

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
        { "groupCode": "additional_care", "optionCode": "stain_care" },
        { "groupCode": "washing_notice", "optionCode": "fragile_material" }
      ],
      "inputs": [
        {
          "inputCode": "characteristics_text",
          "inputValue": "suede scuff and front toe stain"
        }
      ]
    }
  ]
}
```

Response:

```json
{
  "id": "order-id",
  "estimatedMinAmount": 22900,
  "estimatedMaxAmount": 24900
}
```

Frontend behavior:

- Use profile data from auth as defaults for `phoneNumber` and `address`.
- Use `customerId` from the customer session.
- Keep local cart until order creation succeeds.
- Clear local cart after successful order creation.
- If the API returns `400`, show option validation errors and let the user edit the cart.

## Order Request Fields

Fulfillment:

- `DELIVERY`
  - `economy_delivery`: economy delivery
  - `fast_delivery`: fast delivery
  - `regular_delivery`: regular delivery
- `STORAGE`
  - `storage_3_months`: 3 months storage
  - `storage_6_months`: 6 months storage

Pickup or delivery place:

- `front_door`
- `security_office`
- `custom_place_text` with required free text

Second-hand pickup:

- `secondHandPickupRequested`

## MVP UI Checklist

- Item catalog screen
- Item option configuration screen
- Local cart list
- Estimated payment amount
- Pickup schedule and request form
- Order success state with order id
