import { FormEvent, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api } from '../api';
import type { CustomerSession } from '../types';
import { AddressSearchField } from './AddressSearchField';
import { ErrorNotice } from './ErrorNotice';

export function ProfileScreen({
  session,
  onCompleted,
}: {
  session: CustomerSession;
  onCompleted: (session: CustomerSession) => void;
}) {
  const [phoneNumber, setPhoneNumber] = useState(session.customer.phoneNumber ?? '');
  const [address, setAddress] = useState(session.customer.address ?? '');
  const profileMutation = useMutation({
    mutationFn: () => api.completeProfile(session.accessToken, { phoneNumber, address }),
    onSuccess: (profile) =>
      onCompleted({
        ...profile,
        accessToken: session.accessToken,
      }),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    profileMutation.mutate();
  }

  return (
    <section className="entry-screen compact">
      <form className="auth-card" onSubmit={handleSubmit}>
        <span className="eyebrow">Step 2</span>
        <h1>연락처와 주소 입력</h1>
        <p>처음 로그인한 고객은 주문 전에 휴대폰 번호와 주소를 저장해야 합니다.</p>

        <label>
          휴대폰 번호
          <input
            autoFocus
            value={phoneNumber}
            onChange={(event) => setPhoneNumber(event.target.value)}
            placeholder="010-0000-0000"
          />
        </label>

        <AddressSearchField label="주소" required value={address} onChange={setAddress} />

        {profileMutation.error ? <ErrorNotice error={profileMutation.error} /> : null}

        <button
          className="primary-button"
          type="submit"
          disabled={profileMutation.isPending || !phoneNumber.trim() || !address.trim()}
        >
          저장하고 품목 선택
        </button>
      </form>
    </section>
  );
}
