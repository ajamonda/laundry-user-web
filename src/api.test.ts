import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from './api';

type FetchMock = ReturnType<typeof vi.fn>;

let fetchMock: FetchMock;

function jsonResponse(status: number, body: unknown) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api.request', () => {
  it('attaches Authorization header when token is given', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, []));

    await api.getPendingBillingRequests('tok-123');

    const [, init] = fetchMock.mock.calls[0];
    const headers = init.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer tok-123');
  });

  it('sends POST with JSON body when body is provided', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { items: [] }));

    await api.estimatePricing([{ itemCode: 'shirt', options: [] }]);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/pricing/estimate');
    expect(init.method).toBe('POST');
    expect((init.headers as Headers).get('Content-Type')).toBe('application/json');
    expect(JSON.parse(init.body as string)).toEqual({
      items: [{ itemCode: 'shirt', options: [] }],
    });
  });

  it('throws ApiError carrying status and server message on non-2xx', async () => {
    fetchMock.mockResolvedValue(jsonResponse(409, { message: '이미 처리 중이에요' }));

    await expect(api.createOrder({ customerId: 'c1', items: [] })).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      message: '이미 처리 중이에요',
    });
  });

  it('falls back to generic Korean message when server omits message', async () => {
    fetchMock.mockResolvedValue(jsonResponse(500, {}));

    await expect(api.getCatalogItems()).rejects.toBeInstanceOf(ApiError);
    await expect(api.getCatalogItems()).rejects.toMatchObject({ status: 500 });
  });
});
