import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
vi.mock('socket.io-client', async () => {
  const { createSocket } = await import('./test/fakeSocket');
  return { io: (url: string, opts: { auth?: unknown }) => createSocket(url, opts) };
});

import { emitOnNamespace, resetFakeSockets } from './test/fakeSocket';

import { useRealtimeRequests } from './useRealtimeRequests';
import type {
  ApprovalRequestedEvent,
  BillingRequest,
  CustomerSession,
} from './types';

const session: CustomerSession = {
  accessToken: 'tok',
  customer: { customerId: 'c1', phoneNumber: '010', address: 'addr' },
  requiresProfileCompletion: false,
  missingFields: [],
};

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function stubFetch(routes: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      for (const [path, body] of Object.entries(routes)) {
        if (url.endsWith(path)) return jsonResponse(body);
      }
      return jsonResponse([]);
    }),
  );
}

function billing(partial: Partial<BillingRequest> & { id: string; orderId: string }): BillingRequest {
  return {
    type: 'BASE',
    status: 'WAITING',
    totalAmount: 1000,
    createdAt: '2026-05-13T01:00:00.000Z',
    resolvedAt: null,
    items: [],
    ...partial,
  };
}

beforeEach(() => {
  resetFakeSockets();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('useRealtimeRequests', () => {
  it('groups billings by orderId into a single message keyed billing:order:<orderId>', async () => {
    stubFetch({
      '/billing/requests': [
        billing({ id: 'b1', orderId: 'o1', totalAmount: 1000 }),
        billing({ id: 'b2', orderId: 'o1', totalAmount: 500, type: 'SUPPLEMENT' }),
        billing({ id: 'b3', orderId: 'o2', totalAmount: 2000 }),
      ],
      '/wash/approval-requests': [],
      '/wash/route-change-requests/pending': [],
    });

    const { result } = renderHook(() => useRealtimeRequests(session));

    emitOnNamespace('/billing', 'connect');
    emitOnNamespace('/exception', 'connect');

    await waitFor(() => expect(result.current.messages.length).toBe(2));

    const byId = Object.fromEntries(result.current.messages.map((m) => [m.id, m]));
    expect(byId['billing:order:o1']).toMatchObject({
      kind: 'billing',
      totalAmount: 1500,
      status: 'waiting',
    });
    expect(byId['billing:order:o2']).toMatchObject({ totalAmount: 2000 });
  });

  it('marks approval message as resolved on exception:approval-resolved', async () => {
    const approval: ApprovalRequestedEvent = {
      approvalRequestId: 'a1',
      flowCode: 'REPAIR_APPROVAL_FLOW',
      itemId: 'item-1',
      options: [],
    };
    stubFetch({
      '/billing/requests': [],
      '/wash/approval-requests': [approval],
      '/wash/route-change-requests/pending': [],
    });

    const { result } = renderHook(() => useRealtimeRequests(session));

    emitOnNamespace('/billing', 'connect');
    emitOnNamespace('/exception', 'connect');

    await waitFor(() => expect(result.current.messages).toHaveLength(1));
    expect(result.current.messages[0]).toMatchObject({ kind: 'approval', status: 'waiting' });

    emitOnNamespace('/exception', 'exception:approval-resolved', {
      approvalRequestId: 'a1',
      decision: 'APPROVE_REPAIR',
      orderItemId: 'item-1',
    });

    await waitFor(() =>
      expect(result.current.messages[0]).toMatchObject({
        status: 'resolved',
        decision: 'APPROVE_REPAIR',
      }),
    );
  });

  it('upsert preserves isProcessing/error across re-pushes of the same id', async () => {
    stubFetch({
      '/billing/requests': [],
      '/wash/approval-requests': [],
      '/wash/route-change-requests/pending': [],
    });

    const { result } = renderHook(() => useRealtimeRequests(session));

    emitOnNamespace('/billing', 'connect');
    emitOnNamespace('/exception', 'connect');

    const initial = [billing({ id: 'b1', orderId: 'o1', totalAmount: 1000 })];
    const updated = [billing({ id: 'b1', orderId: 'o1', totalAmount: 1500 })];

    emitOnNamespace('/billing', 'billing:created', initial);
    await waitFor(() => expect(result.current.messages).toHaveLength(1));

    // Simulate UI-driven processing flag by triggering pay (which sets isProcessing).
    // We can't await it without mocking pay endpoint, so we just patch the fetch
    // to a never-resolving promise and call onPayBilling — it will flip isProcessing=true.
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    act(() => {
      void result.current.onPayBilling('billing:order:o1');
    });
    await waitFor(() => expect(result.current.messages[0].isProcessing).toBe(true));

    // Now a new push for the same order arrives — isProcessing must be preserved.
    emitOnNamespace('/billing', 'billing:created', updated);
    expect(result.current.messages[0]).toMatchObject({ totalAmount: 1500, isProcessing: true });
  });
});
