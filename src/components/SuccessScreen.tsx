import { estimateLabel } from '../labels';
import type { CreateOrderResponse } from '../types';

export function SuccessScreen({
  order,
  onNewOrder,
}: {
  order: CreateOrderResponse;
  onNewOrder: () => void;
}) {
  return (
    <section className="entry-screen compact">
      <div className="auth-card success-card">
        <span className="status-badge success">주문 생성 완료</span>
        <h1>REQUEST 상태로 접수됐습니다</h1>
        <p>공장 확정 전 예상 금액이며, 이후 처리 앱에서 상태를 이어받을 수 있습니다.</p>

        <div className="success-detail">
          <span>Order ID</span>
          <strong>{order.id}</strong>
        </div>
        <div className="success-detail">
          <span>예상 금액</span>
          <strong>{estimateLabel(order.estimatedMinAmount, order.estimatedMaxAmount)}</strong>
        </div>

        <button className="primary-button" type="button" onClick={onNewOrder}>
          새 주문 시작
        </button>
      </div>
    </section>
  );
}
