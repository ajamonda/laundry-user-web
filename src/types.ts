export type PriceType = 'FIXED' | 'RANGE' | 'UNIT' | 'MATRIX' | 'NONE';

export type CatalogPrice = {
  id: string;
  priceType: PriceType;
  currency: string;
  amount: number | null;
  minAmount: number | null;
  maxAmount: number | null;
  baseAmount: number | null;
  baseQuantity: string | null;
  baseUnit: string | null;
  extraUnitQuantity: string | null;
  extraUnitAmount: number | null;
};

export type CatalogOption = {
  id: string;
  code: string;
  displayName: string;
  parentOptionId: string | null;
  requiresInput: boolean;
  inputType: string | null;
  inputUnit: string | null;
  sortOrder: number;
  prices: CatalogPrice[];
  children: CatalogOption[];
};

export type CatalogOptionGroup = {
  id: string;
  code: string;
  displayName: string;
  selectionType: 'SINGLE' | 'MULTI';
  required: boolean;
  minSelect: number | null;
  maxSelect: number | null;
  sortOrder: number;
  options: CatalogOption[];
};

export type CatalogItemInput = {
  id: string;
  code: string;
  displayName: string;
  inputType: string;
  required: boolean;
  sortOrder: number;
};

export type CatalogItemSummary = {
  id: string;
  code: string;
  displayName: string;
  description: string | null;
  photoRequired: boolean;
  sortOrder: number;
};

export type CatalogItemDetail = CatalogItemSummary & {
  optionGroups: CatalogOptionGroup[];
  inputs: CatalogItemInput[];
};

export type SelectedOrderOption = {
  groupCode: string;
  optionCode: string;
  inputValue?: string;
  quantity?: number;
};

export type CartOption = SelectedOrderOption & {
  groupLabel: string;
  optionLabel: string;
  priceLabel?: string;
};

export type CartInput = {
  inputCode: string;
  inputValue: string;
  inputLabel: string;
};

export type CartItem = {
  localId: string;
  itemCode: string;
  itemLabel: string;
  options: CartOption[];
  inputs: CartInput[];
};

export type EstimateItemRequest = {
  itemCode: string;
  options: SelectedOrderOption[];
};

export type CreateOrderItemRequest = EstimateItemRequest & {
  inputs?: Array<{ inputCode: string; inputValue: string }>;
  photoUrls?: string[];
};

export type PricingEstimate = {
  estimatedMinAmount: number;
  estimatedMaxAmount: number;
  items: Array<{
    itemCode: string;
    displayName: string;
    estimatedMinAmount: number;
    estimatedMaxAmount: number;
    selectedOptions: Array<{
      groupCode: string;
      optionCode: string;
      displayName: string;
      priceType: PriceType;
      estimatedMinAmount: number;
      estimatedMaxAmount: number;
    }>;
  }>;
};

export type Customer = {
  customerId: string;
  phoneNumber: string | null;
  address: string | null;
};

export type CustomerSession = {
  accessToken: string;
  customer: Customer;
  requiresProfileCompletion: boolean;
  missingFields: Array<'phoneNumber' | 'address'>;
};

export type FulfillmentType = 'DELIVERY' | 'STORAGE';

export type AppStep = 'login' | 'profile' | 'catalog' | 'request' | 'success';

export type OrderFormState = {
  pickupSchedule: string;
  fulfillmentType: FulfillmentType;
  fulfillmentOptionCode: string;
  address: string;
  phoneNumber: string;
  pickupDeliveryPlaceCode: string;
  pickupDeliveryPlaceText: string;
  secondHandPickupRequested: boolean;
};

export type CreateOrderRequest = {
  customerId: string;
  pickupSchedule?: string;
  fulfillmentType?: FulfillmentType;
  fulfillmentOptionCode?: string;
  address?: string;
  phoneNumber?: string;
  pickupDeliveryPlaceCode?: string;
  pickupDeliveryPlaceText?: string | null;
  secondHandPickupRequested?: boolean;
  items: CreateOrderItemRequest[];
};

export type CreateOrderResponse = {
  id: string;
  estimatedMinAmount: number;
  estimatedMaxAmount: number;
};

export type BillingRequest = {
  id: string;
  orderId: string;
  type: 'BASE' | 'SUPPLEMENT' | string;
  status: 'WAITING' | 'PAID' | 'CANCELLED' | string;
  totalAmount: number;
  createdAt: string;
  resolvedAt: string | null;
  items: Array<{
    id: string;
    orderItemId: string;
    amount: number;
  }>;
};

export type ApprovalRequestedEvent = {
  approvalRequestId: string;
  flowCode: string;
  itemId: string;
  options: Array<{
    stepType: string;
    displayName: string;
    offset: number;
  }>;
};

export type RouteChangeRequestView = {
  id: string;
  orderItemId: string;
  fromRouteCode: string;
  toRouteCode: string;
  additionalCost: number | null;
  reason: string;
  status: string;
  requestedBy: string;
  createdAt: string;
};

export type RouteChangeRequestedEvent = {
  routeChangeRequestId: string;
  itemId: string;
  fromRouteCode: string;
  toRouteCode: string;
  additionalCost: number | null;
  reason: string;
};

export type ApprovalResolvedEvent = {
  approvalRequestId: string;
  decision: string;
  orderItemId: string;
};

export type RealtimeConnectionState = 'idle' | 'connecting' | 'connected' | 'disconnected';

export type RealtimeMessage =
  | {
      id: string;
      kind: 'billing';
      billings: BillingRequest[];
      totalAmount: number;
      status: 'waiting' | 'paid' | 'cancelled';
      createdAt: string;
      isProcessing: boolean;
      error: string | null;
    }
  | {
      id: string;
      kind: 'approval';
      approval: ApprovalRequestedEvent;
      status: 'waiting' | 'resolved';
      decision: string | null;
      createdAt: string;
      isProcessing: boolean;
      error: string | null;
    }
  | {
      id: string;
      kind: 'route-change';
      routeChange: RouteChangeRequestedEvent;
      status: 'waiting' | 'approved' | 'rejected';
      createdAt: string;
      isProcessing: boolean;
      error: string | null;
    };
