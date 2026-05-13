import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

if (!('randomUUID' in globalThis.crypto)) {
  let counter = 0;
  // jsdom may not expose randomUUID; ItemConfigurator uses it for cart localId.
  (globalThis.crypto as Crypto & { randomUUID: () => `${string}-${string}-${string}-${string}-${string}` }).randomUUID =
    () => `00000000-0000-0000-0000-${String(++counter).padStart(12, '0')}` as ReturnType<Crypto['randomUUID']>;
}
