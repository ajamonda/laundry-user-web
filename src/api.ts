import type {
  ApprovalRequestedEvent,
  BillingRequest,
  CatalogItemDetail,
  CatalogItemSummary,
  CreateOrderRequest,
  CreateOrderResponse,
  CustomerSession,
  PricingEstimate,
  RouteChangeRequestView,
} from './types';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api';

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH';
  token?: string;
  body?: unknown;
};

export class ApiError extends Error {
  status: number;
  details: unknown;

  constructor(status: number, message: string, details: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export const api = {
  customerDevLogin(customerId: string) {
    return request<CustomerSession>('/auth/customer/dev-login', {
      body: { customerId },
    });
  },
  completeProfile(token: string, input: { phoneNumber: string; address: string }) {
    return request<Omit<CustomerSession, 'accessToken'>>('/auth/customer/me/profile', {
      method: 'PATCH',
      token,
      body: input,
    });
  },
  getCatalogItems() {
    return request<CatalogItemSummary[]>('/catalog/items');
  },
  getCatalogItem(itemCode: string) {
    return request<CatalogItemDetail>(`/catalog/items/${itemCode}`);
  },
  estimatePricing(items: Array<{ itemCode: string; options: unknown[] }>) {
    return request<PricingEstimate>('/pricing/estimate', {
      body: { items },
    });
  },
  createOrder(order: CreateOrderRequest) {
    return request<CreateOrderResponse>('/orders', {
      body: order,
    });
  },
  getBillingRequest(token: string, billingRequestId: string) {
    return request<BillingRequest>(`/billing/requests/${billingRequestId}`, {
      token,
    });
  },
  payBillingRequest(token: string, billingRequestId: string) {
    return request<BillingRequest>(`/billing/requests/${billingRequestId}/pay`, {
      method: 'POST',
      token,
    });
  },
  cancelBillingRequest(token: string, billingRequestId: string) {
    return request<BillingRequest>(`/billing/requests/${billingRequestId}/cancel`, {
      method: 'POST',
      token,
    });
  },
  respondApproval(token: string, approvalRequestId: string, decision: string) {
    return request<void>(`/wash/approval-requests/${approvalRequestId}/respond`, {
      method: 'POST',
      token,
      body: { decision },
    });
  },
  getPendingBillingRequests(token: string) {
    return request<BillingRequest[]>('/billing/requests', { token });
  },
  getPendingApprovalRequests(token: string) {
    return request<ApprovalRequestedEvent[]>('/wash/approval-requests', { token });
  },
  getPendingRouteChangeRequests(token: string) {
    return request<RouteChangeRequestView[]>('/wash/route-change-requests/pending', { token });
  },
  approveRouteChange(token: string, routeChangeRequestId: string) {
    return request<RouteChangeRequestView>(`/wash/route-change-requests/${routeChangeRequestId}/approve`, {
      method: 'POST',
      token,
    });
  },
  rejectRouteChange(token: string, routeChangeRequestId: string) {
    return request<RouteChangeRequestView>(`/wash/route-change-requests/${routeChangeRequestId}/reject`, {
      method: 'POST',
      token,
    });
  },
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers();
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`);

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const text = await response.text();
  const payload = text ? parseJson(text) : null;

  if (!response.ok) {
    const message =
      typeof payload === 'object' && payload && 'message' in payload
        ? String((payload as { message: unknown }).message)
        : `요청에 실패했어요. (${response.status})`;
    throw new ApiError(response.status, message, payload);
  }

  return payload as T;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
