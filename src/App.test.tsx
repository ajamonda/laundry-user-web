import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
vi.mock('socket.io-client', async () => {
  const { createSocket } = await import('./test/fakeSocket');
  return { io: (url: string, opts: { auth?: unknown }) => createSocket(url, opts) };
});

import { resetFakeSockets } from './test/fakeSocket';

import { App } from './App';
import { renderWithProviders } from './test/renderWithProviders';
import type {
  CatalogItemDetail,
  CatalogItemSummary,
  CreateOrderResponse,
  CustomerSession,
  PricingEstimate,
} from './types';

const loginResponse: CustomerSession = {
  accessToken: 'tok',
  customer: { customerId: 'customer-1', phoneNumber: '010-0000-0000', address: '서울시 강남구 1' },
  requiresProfileCompletion: false,
  missingFields: [],
};

const catalogList: CatalogItemSummary[] = [
  {
    id: 'item-shirt',
    code: 'shirt',
    displayName: 'Shirt',
    description: null,
    photoRequired: false,
    sortOrder: 1,
  },
];

const catalogDetail: CatalogItemDetail = {
  ...catalogList[0],
  optionGroups: [],
  inputs: [],
};

const estimate: PricingEstimate = {
  estimatedMinAmount: 5000,
  estimatedMaxAmount: 5000,
  items: [
    {
      itemCode: 'shirt',
      displayName: 'Shirt',
      estimatedMinAmount: 5000,
      estimatedMaxAmount: 5000,
      selectedOptions: [],
    },
  ],
};

const orderResponse: CreateOrderResponse = {
  id: 'order-xyz',
  estimatedMinAmount: 5000,
  estimatedMaxAmount: 5000,
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  resetFakeSockets();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/customer/dev-login')) return json(loginResponse);
      if (url.endsWith('/catalog/items')) return json(catalogList);
      if (url.endsWith('/catalog/items/shirt')) return json(catalogDetail);
      if (url.endsWith('/pricing/estimate')) return json(estimate);
      if (url.endsWith('/orders')) return json(orderResponse);
      // Pending lists (called on socket connect) — empty.
      return json([]);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App golden path', () => {
  it('login → catalog → add to cart → request → submit → success', async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />);

    expect(screen.getByRole('heading', { name: '고객 ID로 로그인' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '계속' }));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: '품목 선택' })).toBeInTheDocument(),
    );

    // labelFor('shirt', 'Shirt') → '셔츠' (Korean fallback in labels.ts).
    await user.click(await screen.findByRole('button', { name: /셔츠/ }));

    await user.click(await screen.findByRole('button', { name: '장바구니 담기' }));

    await user.click(screen.getByRole('button', { name: '다음' }));

    expect(await screen.findByRole('heading', { name: '수거 요청' })).toBeInTheDocument();

    const submit = screen.getByRole('button', { name: '주문 생성' });
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);

    expect(
      await screen.findByRole('heading', { name: 'REQUEST 상태로 접수됐습니다' }),
    ).toBeInTheDocument();
    expect(screen.getByText('order-xyz')).toBeInTheDocument();
  });
});
