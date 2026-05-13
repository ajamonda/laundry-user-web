import { FormEvent, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api } from '../api';
import type { CustomerSession } from '../types';
import { ErrorNotice } from './ErrorNotice';

export function LoginScreen({
  defaultCustomerId,
  onLoggedIn,
}: {
  defaultCustomerId: string;
  onLoggedIn: (session: CustomerSession) => void;
}) {
  const [customerId, setCustomerId] = useState(defaultCustomerId);
  const loginMutation = useMutation({
    mutationFn: api.customerDevLogin,
    onSuccess: onLoggedIn,
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = customerId.trim();
    if (trimmed) loginMutation.mutate(trimmed);
  }

  return (
    <section className="entry-screen">
      <form className="auth-card" onSubmit={handleSubmit}>
        <span className="eyebrow">Step 1</span>
        <h1>고객 ID로 로그인</h1>
        <p>개발용 고객 ID를 입력하면 다음 단계로 바로 이동합니다.</p>

        <label>
          Customer ID
          <input
            autoFocus
            value={customerId}
            onChange={(event) => setCustomerId(event.target.value)}
            placeholder="customer-1"
          />
        </label>

        {loginMutation.error ? <ErrorNotice error={loginMutation.error} /> : null}

        <button className="primary-button" type="submit" disabled={loginMutation.isPending}>
          계속
        </button>
      </form>
      <div className="entry-photo" aria-hidden="true" />
    </section>
  );
}
