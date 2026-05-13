import type { RealtimeConnectionState, RealtimeMessage } from '../types';

type ApprovalAction = {
  decision: string;
  label: string;
  tone?: 'primary' | 'secondary' | 'danger';
};

type FlowCopy = {
  title: string;
  body: string;
  actions: ApprovalAction[];
};

const flowCopy: Record<string, FlowCopy> = {
  REPAIR_APPROVAL_FLOW: {
    title: '수선 승인 요청',
    body: '상품에 수선이 필요한 부분이 확인됐습니다. 수선을 진행할지 선택해 주세요.',
    actions: [
      { decision: 'APPROVE_REPAIR', label: '수선 승인', tone: 'primary' },
      { decision: 'CLEAN_WITHOUT_REPAIR', label: '세탁만 진행' },
      { decision: 'RETURN_WITHOUT_PROCESSING', label: '처리 없이 반환', tone: 'danger' },
    ],
  },
  ADDITIONAL_REPAIR_FLOW: {
    title: '추가 수선 승인 요청',
    body: '처리 중 추가 수선이 필요한 부분이 확인됐습니다.',
    actions: [
      { decision: 'APPROVE_REPAIR', label: '추가 수선 승인', tone: 'primary' },
      { decision: 'CLEAN_WITHOUT_REPAIR', label: '수선 없이 진행' },
      { decision: 'RETURN_WITHOUT_PROCESSING', label: '처리 없이 반환', tone: 'danger' },
    ],
  },
  VENDOR_APPROVAL_FLOW: {
    title: '외주 처리 승인 요청',
    body: '전문 외주 처리가 필요한 상태입니다. 외주 진행 여부를 선택해 주세요.',
    actions: [
      { decision: 'APPROVE_VENDOR', label: '외주 승인', tone: 'primary' },
      { decision: 'APPROVE_AS_IS', label: '외주 없이 진행' },
      { decision: 'RETURN_WITHOUT_PROCESSING', label: '처리 없이 반환', tone: 'danger' },
    ],
  },
  ADDITIONAL_VENDOR_FLOW: {
    title: '추가 외주 처리 승인 요청',
    body: '처리 중 전문 외주 작업이 추가로 필요한 상태입니다.',
    actions: [
      { decision: 'APPROVE_VENDOR', label: '외주 승인', tone: 'primary' },
      { decision: 'APPROVE_AS_IS', label: '외주 없이 진행' },
      { decision: 'RETURN_WITHOUT_PROCESSING', label: '처리 없이 반환', tone: 'danger' },
    ],
  },
  PREMIUM_APPROVAL_FLOW: {
    title: '프리미엄 처리 승인 요청',
    body: '상품 상태상 프리미엄 처리가 권장됩니다. 진행 여부를 선택해 주세요.',
    actions: [
      { decision: 'APPROVE_PREMIUM', label: '프리미엄 승인', tone: 'primary' },
      { decision: 'APPROVE_AS_IS', label: '프리미엄 없이 진행' },
      { decision: 'RETURN_WITHOUT_PROCESSING', label: '처리 없이 반환', tone: 'danger' },
    ],
  },
  DAMAGE_RISK_APPROVAL_FLOW: {
    title: '손상 위험 확인 요청',
    body: '세탁 또는 처리 과정에서 손상 위험이 있어 고객 확인이 필요합니다.',
    actions: [
      { decision: 'APPROVE_AS_IS', label: '확인 후 진행', tone: 'primary' },
      { decision: 'RETURN_WITHOUT_PROCESSING', label: '처리 없이 반환', tone: 'danger' },
    ],
  },
  STAIN_REMOVAL_FAILED_FLOW: {
    title: '얼룩 제거 결과 확인 요청',
    body: '얼룩 제거가 기대만큼 진행되지 않았습니다. 이후 처리 방향을 선택해 주세요.',
    actions: [
      { decision: 'APPROVE_AS_IS', label: '확인 후 진행', tone: 'primary' },
      { decision: 'RETURN_WITHOUT_PROCESSING', label: '처리 없이 반환', tone: 'danger' },
    ],
  },
};

export function RealtimeRequestPanel({
  connectionState,
  messages,
  onCancelBilling,
  onPayBilling,
  onRespondApproval,
  onApproveRouteChange,
  onRejectRouteChange,
}: {
  connectionState: RealtimeConnectionState;
  messages: RealtimeMessage[];
  onCancelBilling: (messageId: string) => void;
  onPayBilling: (messageId: string) => void;
  onRespondApproval: (approvalRequestId: string, decision: string) => void;
  onApproveRouteChange: (routeChangeRequestId: string) => void;
  onRejectRouteChange: (routeChangeRequestId: string) => void;
}) {
  return (
    <section className="realtime-panel">
      <div className="realtime-heading">
        <div>
          <span className="eyebrow">Live</span>
          <h2>실시간 요청</h2>
        </div>
        <span className={`connection-pill ${connectionState}`}>
          {connectionLabel(connectionState)}
        </span>
      </div>

      <div className="realtime-feed" aria-live="polite">
        {messages.length === 0 ? (
          <p className="empty-copy">결제 요청이나 승인 요청이 여기에 표시됩니다.</p>
        ) : null}

        {messages.map((message) =>
          message.kind === 'billing' ? (
            <BillingBubble
              key={message.id}
              message={message}
              onCancelBilling={onCancelBilling}
              onPayBilling={onPayBilling}
            />
          ) : message.kind === 'route-change' ? (
            <RouteChangeBubble
              key={message.id}
              message={message}
              onApprove={onApproveRouteChange}
              onReject={onRejectRouteChange}
            />
          ) : (
            <ApprovalBubble
              key={message.id}
              message={message}
              onRespondApproval={onRespondApproval}
            />
          ),
        )}
      </div>
    </section>
  );
}

function BillingBubble({
  message,
  onCancelBilling,
  onPayBilling,
}: {
  message: Extract<RealtimeMessage, { kind: 'billing' }>;
  onCancelBilling: (messageId: string) => void;
  onPayBilling: (messageId: string) => void;
}) {
  const isWaiting = message.status === 'waiting';
  const isSupplement = message.billings.some((b) => b.type === 'SUPPLEMENT');

  return (
    <article className={`request-bubble ${message.status}`}>
      <div className="bubble-topline">
        <span>{isSupplement ? '추가 결제 요청' : '결제 요청'}</span>
        <time>{timeLabel(message.createdAt)}</time>
      </div>
      <h3>{formatAmount(message.totalAmount)}</h3>
      <p>
        {isSupplement
          ? '승인된 추가 작업에 대한 결제가 필요합니다.'
          : '분류가 완료되어 결제가 필요합니다.'}
      </p>

      {isWaiting ? (
        <div className="bubble-actions">
          <button
            className="secondary-button realtime-action"
            disabled={message.isProcessing}
            type="button"
            onClick={() => onPayBilling(message.id)}
          >
            결제하기
          </button>
          <button
            className="ghost-button realtime-action danger"
            disabled={message.isProcessing}
            type="button"
            onClick={() => onCancelBilling(message.id)}
          >
            취소하기
          </button>
        </div>
      ) : (
        <p className="resolved-copy">
          {message.status === 'paid' ? '결제가 완료됐습니다.' : '결제 요청을 취소했습니다.'}
        </p>
      )}

      {message.isProcessing ? <p className="processing-copy">처리 중입니다.</p> : null}
      {message.error ? <p className="field-error">{message.error}</p> : null}
    </article>
  );
}

function ApprovalBubble({
  message,
  onRespondApproval,
}: {
  message: Extract<RealtimeMessage, { kind: 'approval' }>;
  onRespondApproval: (approvalRequestId: string, decision: string) => void;
}) {
  const copy = flowCopy[message.approval.flowCode] ?? fallbackFlowCopy;
  const isWaiting = message.status === 'waiting';

  return (
    <article className={`request-bubble approval ${message.status}`}>
      <div className="bubble-topline">
        <span>승인 요청</span>
        <time>{timeLabel(message.createdAt)}</time>
      </div>
      <h3>{copy.title}</h3>
      <p>{copy.body}</p>
      <p className="bubble-meta">품목 ID {message.approval.itemId}</p>

      {isWaiting ? (
        <div className="bubble-actions">
          {copy.actions.map((action) => (
            <button
              className={`${buttonClass(action)} realtime-action`}
              disabled={message.isProcessing}
              key={action.decision}
              type="button"
              onClick={() => onRespondApproval(message.approval.approvalRequestId, action.decision)}
            >
              {action.label}
            </button>
          ))}
        </div>
      ) : (
        <p className="resolved-copy">
          {decisionLabel(message.decision)} 응답을 보냈습니다.
        </p>
      )}

      {message.isProcessing ? <p className="processing-copy">처리 중입니다.</p> : null}
      {message.error ? <p className="field-error">{message.error}</p> : null}
    </article>
  );
}

function RouteChangeBubble({
  message,
  onApprove,
  onReject,
}: {
  message: Extract<RealtimeMessage, { kind: 'route-change' }>;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}) {
  const isWaiting = message.status === 'waiting';
  const { routeChange } = message;

  return (
    <article className={`request-bubble approval ${message.status === 'waiting' ? 'waiting' : 'resolved'}`}>
      <div className="bubble-topline">
        <span>경로 변경 요청</span>
        <time>{timeLabel(message.createdAt)}</time>
      </div>
      <h3>처리 경로 변경 승인 요청</h3>
      <p>세탁물의 처리 경로를 변경하려고 합니다.</p>
      <p className="bubble-meta">
        {routeChange.fromRouteCode} → {routeChange.toRouteCode}
      </p>
      {routeChange.additionalCost ? (
        <p className="bubble-meta">추가 비용: {formatAmount(routeChange.additionalCost)}</p>
      ) : null}
      <p className="bubble-meta">사유: {routeChange.reason}</p>

      {isWaiting ? (
        <div className="bubble-actions">
          <button
            className="secondary-button realtime-action"
            disabled={message.isProcessing}
            type="button"
            onClick={() => onApprove(routeChange.routeChangeRequestId)}
          >
            승인
          </button>
          <button
            className="ghost-button realtime-action danger"
            disabled={message.isProcessing}
            type="button"
            onClick={() => onReject(routeChange.routeChangeRequestId)}
          >
            거절
          </button>
        </div>
      ) : (
        <p className="resolved-copy">
          {message.status === 'approved' ? '경로 변경을 승인했습니다.' : '경로 변경을 거절했습니다.'}
        </p>
      )}

      {message.isProcessing ? <p className="processing-copy">처리 중입니다.</p> : null}
      {message.error ? <p className="field-error">{message.error}</p> : null}
    </article>
  );
}

const fallbackFlowCopy: FlowCopy = {
  title: '고객 확인 요청',
  body: '처리 과정에서 고객 확인이 필요한 요청이 도착했습니다.',
  actions: [
    { decision: 'APPROVE_AS_IS', label: '확인 후 진행', tone: 'primary' },
    { decision: 'RETURN_WITHOUT_PROCESSING', label: '처리 없이 반환', tone: 'danger' },
  ],
};

function buttonClass(action: ApprovalAction) {
  if (action.tone === 'primary') return 'secondary-button';
  if (action.tone === 'danger') return 'ghost-button danger';
  return 'ghost-button';
}

function connectionLabel(state: RealtimeConnectionState) {
  if (state === 'connected') return '연결됨';
  if (state === 'connecting') return '연결 중';
  if (state === 'disconnected') return '끊김';
  return '대기';
}

function decisionLabel(decision: string | null) {
  if (!decision) return '승인';
  const labels: Record<string, string> = {
    APPROVE_REPAIR: '수선 승인',
    APPROVE_VENDOR: '외주 승인',
    APPROVE_PREMIUM: '프리미엄 승인',
    CLEAN_WITHOUT_REPAIR: '세탁만 진행',
    APPROVE_AS_IS: '확인 후 진행',
    RETURN_WITHOUT_PROCESSING: '처리 없이 반환',
  };
  return labels[decision] ?? decision;
}

function formatAmount(amount: number) {
  return `${new Intl.NumberFormat('ko-KR').format(amount)}원`;
}

function timeLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
}
