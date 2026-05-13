// Minimal socket.io-client fake used by useRealtimeRequests tests.
// The hook only uses: io(url, opts) → { on(event, fn), disconnect() }.
// Tests drive sockets by calling `emit(namespace, event, ...args)`.

import { act } from '@testing-library/react';

type Listener = (...args: unknown[]) => void;

export type FakeSocket = {
  url: string;
  auth: unknown;
  on: (event: string, fn: Listener) => FakeSocket;
  disconnect: () => void;
  emit: (event: string, ...args: unknown[]) => void;
  disconnected: boolean;
};

const registry = new Map<string, FakeSocket[]>();

export function createSocket(url: string, opts: { auth?: unknown } = {}): FakeSocket {
  const listeners = new Map<string, Listener[]>();
  const socket: FakeSocket = {
    url,
    auth: opts.auth,
    disconnected: false,
    on(event, fn) {
      const list = listeners.get(event) ?? [];
      list.push(fn);
      listeners.set(event, list);
      return socket;
    },
    disconnect() {
      socket.disconnected = true;
      const list = listeners.get('disconnect') ?? [];
      list.forEach((fn) => fn());
    },
    emit(event, ...args) {
      const list = listeners.get(event) ?? [];
      list.forEach((fn) => fn(...args));
    },
  };
  const key = namespaceOf(url);
  const bucket = registry.get(key) ?? [];
  bucket.push(socket);
  registry.set(key, bucket);
  return socket;
}

function namespaceOf(url: string): string {
  // 'http://localhost:3000/billing' → '/billing'
  const idx = url.indexOf('/', 'http://'.length);
  return idx === -1 ? '/' : url.slice(idx);
}

export function resetFakeSockets() {
  registry.clear();
}

export function getSocket(namespace: '/billing' | '/exception'): FakeSocket {
  const bucket = registry.get(namespace);
  if (!bucket || bucket.length === 0) {
    throw new Error(`No fake socket opened for ${namespace}`);
  }
  return bucket[bucket.length - 1];
}

export function emitOnNamespace(
  namespace: '/billing' | '/exception',
  event: string,
  ...args: unknown[]
) {
  act(() => {
    getSocket(namespace).emit(event, ...args);
  });
}
