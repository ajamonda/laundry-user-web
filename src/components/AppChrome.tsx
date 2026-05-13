import type { ReactNode } from 'react';
import type { AppStep, CustomerSession } from '../types';

const stepLabels: Array<{ step: AppStep; label: string }> = [
  { step: 'login', label: '로그인' },
  { step: 'profile', label: '프로필' },
  { step: 'catalog', label: '품목' },
  { step: 'request', label: '수거' },
  { step: 'success', label: '완료' },
];

export function AppChrome({
  activeStep,
  children,
  onLogout,
  session,
}: {
  activeStep: AppStep;
  children: ReactNode;
  onLogout: () => void;
  session: CustomerSession | null;
}) {
  return (
    <main>
      <div className="promo-banner">
        <span>세탁 서비스</span>
        <strong>USER</strong>
      </div>

      <nav className="top-nav" aria-label="주요 메뉴">
        <div className="brand-mark">
          <span className="brand-dot" />
          Laundry
        </div>
        <div className="nav-pills" aria-label="진행 단계">
          {stepLabels.map((item) => (
            <span
              className={`pill ${item.step === activeStep ? 'active' : ''}`}
              key={item.step}
            >
              {item.label}
            </span>
          ))}
        </div>
        <div className="nav-actions">
          <span className="search-pill">
            {session?.customer.customerId ?? '고객 ID'}
          </span>
          {session ? (
            <button className="logout-button" type="button" onClick={onLogout}>
              로그아웃
            </button>
          ) : null}
        </div>
      </nav>

      {children}
    </main>
  );
}
