import { FormEvent } from 'react';
import type { ReactNode } from 'react';
import { labelFor } from '../labels';
import { fulfillmentOptions, pickupPlaces, toSelectedOption } from '../orderUtils';
import type {
  CartItem,
  CreateOrderRequest,
  CustomerSession,
  FulfillmentType,
  OrderFormState,
  PricingEstimate,
} from '../types';
import { AddressSearchField } from './AddressSearchField';
import { CartSummary } from './CartSummary';
import { ErrorNotice } from './ErrorNotice';
import { SegmentedControl, SelectField } from './FormControls';

export function PickupRequestScreen({
  cart,
  createError,
  estimate,
  estimateError,
  form,
  isCreating,
  isEstimating,
  onBack,
  onFormChange,
  onRemoveCartItem,
  onSubmit,
  realtimePanel,
  session,
}: {
  cart: CartItem[];
  createError: unknown;
  estimate?: PricingEstimate;
  estimateError: unknown;
  form: OrderFormState;
  isCreating: boolean;
  isEstimating: boolean;
  onBack: () => void;
  onFormChange: (form: OrderFormState) => void;
  onRemoveCartItem: (localId: string) => void;
  onSubmit: (order: CreateOrderRequest) => void;
  realtimePanel: ReactNode;
  session: CustomerSession;
}) {
  const customPlaceReady =
    form.pickupDeliveryPlaceCode !== 'custom_place_text' ||
    form.pickupDeliveryPlaceText.trim().length > 0;
  const canSubmit =
    cart.length > 0 &&
    form.address.trim().length > 0 &&
    form.phoneNumber.trim().length > 0 &&
    customPlaceReady &&
    !isCreating;

  function update(patch: Partial<OrderFormState>) {
    onFormChange({ ...form, ...patch });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;

    const customPlaceText =
      form.pickupDeliveryPlaceCode === 'custom_place_text'
        ? form.pickupDeliveryPlaceText.trim()
        : null;

    onSubmit({
      customerId: session.customer.customerId,
      pickupSchedule: form.pickupSchedule ? new Date(form.pickupSchedule).toISOString() : undefined,
      fulfillmentType: form.fulfillmentType,
      fulfillmentOptionCode: form.fulfillmentOptionCode,
      address: form.address.trim(),
      phoneNumber: form.phoneNumber.trim(),
      pickupDeliveryPlaceCode: form.pickupDeliveryPlaceCode,
      pickupDeliveryPlaceText: customPlaceText,
      secondHandPickupRequested: form.secondHandPickupRequested,
      items: cart.map((item) => ({
        itemCode: item.itemCode,
        options: item.options.map(toSelectedOption),
        inputs: item.inputs.map(({ inputCode, inputValue }) => ({ inputCode, inputValue })),
      })),
    });
  }

  return (
    <section className="request-step step-content">
      <div className="request-window">
        <div className="request-main">
          <header className="section-header">
            <span className="eyebrow">Step 4</span>
            <h1>수거 요청</h1>
            <p>고객 프로필의 주소와 연락처를 기본값으로 채우고, 주문마다 수정할 수 있습니다.</p>
          </header>

          <form className="request-form" onSubmit={handleSubmit}>
            <label>
              수거 희망 시간
              <input
                type="datetime-local"
                value={form.pickupSchedule}
                onChange={(event) => update({ pickupSchedule: event.target.value })}
              />
            </label>

            <SegmentedControl
              label="이행 방식"
              options={[
                { value: 'DELIVERY', label: '배송' },
                { value: 'STORAGE', label: '보관' },
              ]}
              value={form.fulfillmentType}
              onChange={(value) => {
                const fulfillmentType = value as FulfillmentType;
                update({
                  fulfillmentType,
                  fulfillmentOptionCode: fulfillmentOptions[fulfillmentType][0],
                });
              }}
            />

            <SelectField
              label="상세 옵션"
              value={form.fulfillmentOptionCode}
              options={fulfillmentOptions[form.fulfillmentType].map((code) => ({
                value: code,
                label: labelFor(code),
              }))}
              onChange={(value) => update({ fulfillmentOptionCode: value })}
            />

            <AddressSearchField
              label="주소"
              required
              value={form.address}
              onChange={(address) => update({ address })}
            />

            <label>
              연락처
              <input
                value={form.phoneNumber}
                onChange={(event) => update({ phoneNumber: event.target.value })}
                placeholder="010-0000-0000"
              />
            </label>

            <SelectField
              label="수거/배송 장소"
              value={form.pickupDeliveryPlaceCode}
              options={pickupPlaces.map((code) => ({ value: code, label: labelFor(code) }))}
              onChange={(value) => update({ pickupDeliveryPlaceCode: value })}
            />

            {form.pickupDeliveryPlaceCode === 'custom_place_text' ? (
              <label>
                장소 메모
                <input
                  value={form.pickupDeliveryPlaceText}
                  onChange={(event) => update({ pickupDeliveryPlaceText: event.target.value })}
                  placeholder="공동현관 안쪽 선반"
                />
              </label>
            ) : null}

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.secondHandPickupRequested}
                onChange={(event) => update({ secondHandPickupRequested: event.target.checked })}
              />
              헌옷 수거 요청
            </label>

            {createError ? <ErrorNotice error={createError} /> : null}

            <div className="request-actions">
              <button className="ghost-button" type="button" onClick={onBack}>
                이전
              </button>
              <button className="buy-button" type="submit" disabled={!canSubmit}>
                주문 생성
              </button>
            </div>
          </form>
        </div>

        <aside className="request-cart">
          <CartSummary
            cart={cart}
            estimate={estimate}
            estimateError={estimateError}
            isEstimating={isEstimating}
            onRemove={onRemoveCartItem}
          />
          {realtimePanel}
        </aside>
      </div>
    </section>
  );
}
