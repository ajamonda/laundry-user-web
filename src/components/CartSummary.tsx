import { estimateLabel, priceTypeLabel } from '../labels';
import type { CartItem, PriceType, PricingEstimate } from '../types';
import { ErrorNotice } from './ErrorNotice';
import { TrashIcon } from './Icons';

export function CartSummary({
  cart,
  estimate,
  estimateError,
  isEstimating,
  onNext,
  onRemove,
  showNext = false,
}: {
  cart: CartItem[];
  estimate?: PricingEstimate;
  estimateError: unknown;
  isEstimating: boolean;
  onNext?: () => void;
  onRemove: (localId: string) => void;
  showNext?: boolean;
}) {
  return (
    <section className="cart-summary">
      <div className="cart-heading">
        <div>
          <span className="eyebrow">Cart</span>
          <h2>장바구니</h2>
        </div>
        <span className="counter">{cart.length}</span>
      </div>

      {cart.length === 0 ? <p className="empty-copy">선택한 세탁물이 없습니다.</p> : null}

      <div className="cart-list">
        {cart.map((item, index) => (
          <article className="cart-item" key={item.localId}>
            <div className="cart-item-top">
              <div>
                <strong>
                  {index + 1}. {item.itemLabel}
                </strong>
                <span>{item.itemCode}</span>
              </div>
              <button
                className="icon-button flat"
                type="button"
                onClick={() => onRemove(item.localId)}
                aria-label="삭제"
              >
                <TrashIcon />
              </button>
            </div>
            <ul>
              {item.options.map((option) => (
                <li key={`${option.groupCode}-${option.optionCode}`}>
                  <span>{option.optionLabel}</span>
                  {option.priceLabel ? <strong>{option.priceLabel}</strong> : null}
                </li>
              ))}
            </ul>
            {item.inputs.length > 0 ? (
              <p className="meta-line">
                {item.inputs.map((input) => `${input.inputLabel}: ${input.inputValue}`).join(', ')}
              </p>
            ) : null}
          </article>
        ))}
      </div>

      <div className="estimate-box">
        <span>{isEstimating ? '견적 계산 중' : '예상 금액'}</span>
        <strong>
          {estimate
            ? estimateLabel(estimate.estimatedMinAmount, estimate.estimatedMaxAmount)
            : cart.length === 0
              ? '-'
              : '대기'}
        </strong>
      </div>

      {estimate ? <EstimateTags estimate={estimate} /> : null}
      {estimateError ? <ErrorNotice error={estimateError} /> : null}

      {showNext ? (
        <button className="buy-button" type="button" disabled={cart.length === 0} onClick={onNext}>
          다음
        </button>
      ) : null}
    </section>
  );
}

function EstimateTags({ estimate }: { estimate: PricingEstimate }) {
  const tags = Array.from(
    new Set(
      estimate.items.flatMap((item) =>
        item.selectedOptions
          .filter((option) => option.priceType === 'RANGE' || option.priceType === 'UNIT')
          .map((option) => priceTypeLabel(option.priceType as PriceType)),
      ),
    ),
  );

  if (tags.length === 0) return null;

  return (
    <div className="estimate-tags">
      {tags.map((tag) => (
        <span className="status-badge attention" key={tag}>
          {tag}
        </span>
      ))}
    </div>
  );
}
