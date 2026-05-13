import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { descriptionFor, labelFor, visualFor } from '../labels';
import type { CartItem, CatalogItemDetail, CatalogItemSummary, PricingEstimate } from '../types';
import { CartSummary } from './CartSummary';
import { ErrorNotice } from './ErrorNotice';
import { ItemConfigurator } from './ItemConfigurator';

export function CatalogScreen({
  activeItemCode,
  cart,
  catalogQuery,
  detailQuery,
  estimate,
  estimateError,
  isEstimating,
  onAddCartItem,
  onNext,
  onRemoveCartItem,
  onSelectItem,
  realtimePanel,
}: {
  activeItemCode: string | null;
  cart: CartItem[];
  catalogQuery: UseQueryResult<CatalogItemSummary[], Error>;
  detailQuery: UseQueryResult<CatalogItemDetail, Error>;
  estimate?: PricingEstimate;
  estimateError: unknown;
  isEstimating: boolean;
  onAddCartItem: (item: CartItem) => void;
  onNext: () => void;
  onRemoveCartItem: (localId: string) => void;
  onSelectItem: (itemCode: string) => void;
  realtimePanel: ReactNode;
}) {
  return (
    <section className="catalog-layout step-content">
      <div className="catalog-main">
        <header className="section-header">
          <span className="eyebrow">Step 3</span>
          <h1>품목 선택</h1>
          <p>품목을 고르면 아래에 옵션이 펼쳐지고, 선택한 옵션은 우측 장바구니에 담깁니다.</p>
        </header>

        {catalogQuery.isLoading ? <SkeletonGrid /> : null}
        {catalogQuery.error ? <ErrorNotice error={catalogQuery.error} /> : null}

        <div className="catalog-grid">
          {catalogQuery.data
            ?.slice()
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((item) => (
              <button
                className={`item-card ${activeItemCode === item.code ? 'selected' : ''}`}
                key={item.code}
                type="button"
                onClick={() => onSelectItem(item.code)}
              >
                <span className="item-visual" aria-hidden="true">{visualFor(item.code, item.displayName)}</span>
                <span className="item-name">{labelFor(item.code, item.displayName)}</span>
                <span className="item-description">{descriptionFor(item.code, item.description)}</span>
              </button>
            ))}
        </div>

        {detailQuery.data ? (
          <ItemConfigurator detail={detailQuery.data} onAdd={onAddCartItem} />
        ) : null}
        {detailQuery.error ? <ErrorNotice error={detailQuery.error} /> : null}
      </div>

      <aside className="cart-panel" aria-label="장바구니">
        <CartSummary
          cart={cart}
          estimate={estimate}
          estimateError={estimateError}
          isEstimating={isEstimating}
          onNext={onNext}
          onRemove={onRemoveCartItem}
          showNext
        />
        {realtimePanel}
      </aside>
    </section>
  );
}

function SkeletonGrid() {
  return (
    <div className="catalog-grid" aria-hidden="true">
      {Array.from({ length: 4 }).map((_, index) => (
        <div className="item-card skeleton" key={index} />
      ))}
    </div>
  );
}
