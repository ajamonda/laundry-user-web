import type {
  CartOption,
  CustomerSession,
  FulfillmentType,
  OrderFormState,
  SelectedOrderOption,
} from './types';

export const fulfillmentOptions = {
  DELIVERY: ['economy_delivery', 'fast_delivery', 'regular_delivery'],
  STORAGE: ['storage_3_months', 'storage_6_months'],
} satisfies Record<FulfillmentType, string[]>;

export const pickupPlaces = ['front_door', 'security_office', 'custom_place_text'];

export function defaultOrderForm(session: CustomerSession | null): OrderFormState {
  return {
    pickupSchedule: nextMorningLocalDateTime(),
    fulfillmentType: 'DELIVERY',
    fulfillmentOptionCode: 'regular_delivery',
    address: session?.customer.address ?? '',
    phoneNumber: session?.customer.phoneNumber ?? '',
    pickupDeliveryPlaceCode: 'front_door',
    pickupDeliveryPlaceText: '',
    secondHandPickupRequested: false,
  };
}

export function toSelectedOption(option: CartOption): SelectedOrderOption {
  const inputValue = option.inputValue?.trim();
  const quantity =
    inputValue && Number.isFinite(Number(inputValue)) ? Number(inputValue) : undefined;

  return {
    groupCode: option.groupCode,
    optionCode: option.optionCode,
    inputValue: quantity === undefined ? inputValue || undefined : undefined,
    quantity,
  };
}

function nextMorningLocalDateTime() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  const timezoneOffset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - timezoneOffset).toISOString().slice(0, 16);
}
