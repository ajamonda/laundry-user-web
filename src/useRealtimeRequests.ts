import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { io, type Socket } from 'socket.io-client';
import { api } from './api';
import type {
  ApprovalRequestedEvent,
  ApprovalResolvedEvent,
  BillingRequest,
  CustomerSession,
  RealtimeConnectionState,
  RealtimeMessage,
  RouteChangeRequestedEvent,
  RouteChangeRequestView,
} from './types';

type RealtimeNamespace = 'billing' | 'exception';

type NamespaceState = Record<RealtimeNamespace, RealtimeConnectionState>;

const socketBaseUrl = import.meta.env.VITE_SOCKET_BASE_URL || 'http://localhost:3000';

const initialConnectionState: NamespaceState = {
  billing: 'idle',
  exception: 'idle',
};

export function useRealtimeRequests(session: CustomerSession | null) {
  const accessToken = session?.accessToken;
  const customerId = session?.customer.customerId;
  const [messages, setMessages] = useState<RealtimeMessage[]>([]);
  const [connections, setConnections] = useState<NamespaceState>(initialConnectionState);
  const dismissTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const messagesRef = useRef<RealtimeMessage[]>([]);

  useEffect(() => { messagesRef.current = messages; }, [messages]);

  const connectionState = useMemo<RealtimeConnectionState>(() => {
    if (!accessToken) return 'idle';
    if (connections.billing === 'connected' && connections.exception === 'connected') {
      return 'connected';
    }
    if (connections.billing === 'connecting' || connections.exception === 'connecting') {
      return 'connecting';
    }
    return 'disconnected';
  }, [accessToken, connections]);

  useEffect(() => {
    setMessages([]);
  }, [customerId]);

  useEffect(() => {
    for (const message of messages) {
      if (isDoneMessage(message) && !dismissTimers.current.has(message.id)) {
        const timer = setTimeout(() => {
          setMessages((current) => current.filter((m) => m.id !== message.id));
          dismissTimers.current.delete(message.id);
        }, 5000);
        dismissTimers.current.set(message.id, timer);
      }
    }
  }, [messages]);

  useEffect(() => {
    const timers = dismissTimers.current;
    return () => { timers.forEach((t) => clearTimeout(t)); timers.clear(); };
  }, []);

  // Groups BillingRequest[] by orderId and upserts one message per order
  const upsertBillingMessages = useCallback((billings: BillingRequest[]) => {
    if (billings.length === 0) return;
    const byOrder = new Map<string, BillingRequest[]>();
    for (const b of billings) {
      const list = byOrder.get(b.orderId) ?? [];
      list.push(b);
      byOrder.set(b.orderId, list);
    }
    setMessages((current) => {
      let next = current;
      for (const [orderId, orderBillings] of byOrder) {
        const totalAmount = orderBillings.reduce((sum, b) => sum + b.totalAmount, 0);
        next = upsertMessage(next, {
          id: `billing:order:${orderId}`,
          kind: 'billing',
          billings: orderBillings,
          totalAmount,
          status: 'waiting',
          createdAt: orderBillings[0].createdAt ?? new Date().toISOString(),
          isProcessing: false,
          error: null,
        });
      }
      return next;
    });
  }, []);

  const upsertApprovalMessage = useCallback((approval: ApprovalRequestedEvent) => {
    setMessages((current) =>
      upsertMessage(current, {
        id: `approval:${approval.approvalRequestId}`,
        kind: 'approval',
        approval,
        status: 'waiting',
        decision: null,
        createdAt: new Date().toISOString(),
        isProcessing: false,
        error: null,
      }),
    );
  }, []);

  const resolveApprovalMessage = useCallback((event: ApprovalResolvedEvent) => {
    setMessages((current) =>
      current.map((message) =>
        message.id === `approval:${event.approvalRequestId}` && message.kind === 'approval'
          ? {
              ...message,
              status: 'resolved',
              decision: event.decision,
              isProcessing: false,
              error: null,
            }
          : message,
      ),
    );
  }, []);

  const upsertRouteChangeMessage = useCallback((event: RouteChangeRequestedEvent) => {
    setMessages((current) =>
      upsertMessage(current, {
        id: `route-change:${event.routeChangeRequestId}`,
        kind: 'route-change',
        routeChange: event,
        status: 'waiting',
        createdAt: new Date().toISOString(),
        isProcessing: false,
        error: null,
      }),
    );
  }, []);

  const resolveRouteChangeMessage = useCallback(
    (result: RouteChangeRequestView) => {
      setMessages((current) =>
        current.map((message) =>
          message.id === `route-change:${result.id}` && message.kind === 'route-change'
            ? {
                ...message,
                status: result.status === 'APPROVED' ? 'approved' : 'rejected',
                isProcessing: false,
                error: null,
              }
            : message,
        ),
      );
    },
    [],
  );

  useEffect(() => {
    if (!accessToken) {
      setMessages([]);
      setConnections(initialConnectionState);
      return;
    }

    const auth = { token: `Bearer ${accessToken}` };
    const billingSocket = io(`${socketBaseUrl}/billing`, {
      auth,
      transports: ['websocket'],
    });
    const exceptionSocket = io(`${socketBaseUrl}/exception`, {
      auth,
      transports: ['websocket'],
    });

    setConnections({ billing: 'connecting', exception: 'connecting' });

    billingSocket.on('connect', () => {
      setConnections((c) => ({ ...c, billing: 'connected' }));
      void api.getPendingBillingRequests(accessToken).then((list) => {
        upsertBillingMessages(list);
      });
    });
    billingSocket.on('disconnect', () =>
      setConnections((c) => ({ ...c, billing: 'disconnected' })),
    );
    billingSocket.on('connect_error', () =>
      setConnections((c) => ({ ...c, billing: 'disconnected' })),
    );

    exceptionSocket.on('connect', () => {
      setConnections((c) => ({ ...c, exception: 'connected' }));
      void api.getPendingApprovalRequests(accessToken).then((list) => {
        list.forEach(upsertApprovalMessage);
      });
      void api.getPendingRouteChangeRequests(accessToken).then((list) => {
        list.forEach((r) =>
          upsertRouteChangeMessage({
            routeChangeRequestId: r.id,
            itemId: r.orderItemId,
            fromRouteCode: r.fromRouteCode,
            toRouteCode: r.toRouteCode,
            additionalCost: r.additionalCost,
            reason: r.reason,
          }),
        );
      });
    });
    exceptionSocket.on('disconnect', () =>
      setConnections((c) => ({ ...c, exception: 'disconnected' })),
    );
    exceptionSocket.on('connect_error', () =>
      setConnections((c) => ({ ...c, exception: 'disconnected' })),
    );

    billingSocket.on('billing:created', (list: BillingRequest[]) => upsertBillingMessages(list));
    exceptionSocket.on('exception:approval-requested', upsertApprovalMessage);
    exceptionSocket.on('exception:approval-resolved', resolveApprovalMessage);
    exceptionSocket.on('exception:route-change-requested', upsertRouteChangeMessage);

    return () => {
      billingSocket.disconnect();
      exceptionSocket.disconnect();
    };
  }, [
    accessToken,
    customerId,
    resolveApprovalMessage,
    upsertApprovalMessage,
    upsertBillingMessages,
    upsertRouteChangeMessage,
  ]);

  // messageId is `billing:order:${orderId}`
  const handlePayBilling = useCallback(
    async (messageId: string) => {
      if (!session) return;
      markMessageProcessing(setMessages, messageId);

      const msg = messagesRef.current.find((m) => m.id === messageId);
      if (!msg || msg.kind !== 'billing') return;
      const billingIds = msg.billings.map((b) => b.id);

      try {
        const results = await Promise.all(
          billingIds.map((id) => api.payBillingRequest(session.accessToken, id)),
        );
        const totalAmount = results.reduce((sum, b) => sum + b.totalAmount, 0);
        setMessages((current) =>
          current.map((m) =>
            m.id === messageId && m.kind === 'billing'
              ? { ...m, billings: results, totalAmount, status: 'paid', isProcessing: false, error: null }
              : m,
          ),
        );
      } catch (error) {
        markMessageError(setMessages, messageId, errorMessage(error));
      }
    },
    [session],
  );

  const handleCancelBilling = useCallback(
    async (messageId: string) => {
      if (!session) return;
      markMessageProcessing(setMessages, messageId);

      const msg = messagesRef.current.find((m) => m.id === messageId);
      if (!msg || msg.kind !== 'billing') return;
      const billingIds = msg.billings.map((b) => b.id);

      try {
        const results = await Promise.all(
          billingIds.map((id) => api.cancelBillingRequest(session.accessToken, id)),
        );
        const totalAmount = results.reduce((sum, b) => sum + b.totalAmount, 0);
        setMessages((current) =>
          current.map((m) =>
            m.id === messageId && m.kind === 'billing'
              ? { ...m, billings: results, totalAmount, status: 'cancelled', isProcessing: false, error: null }
              : m,
          ),
        );
      } catch (error) {
        markMessageError(setMessages, messageId, errorMessage(error));
      }
    },
    [session],
  );

  const handleRespondApproval = useCallback(
    async (approvalRequestId: string, decision: string) => {
      if (!session) return;
      const messageId = `approval:${approvalRequestId}`;
      markMessageProcessing(setMessages, messageId);

      try {
        await api.respondApproval(session.accessToken, approvalRequestId, decision);
        setMessages((current) =>
          current.map((message) =>
            message.id === messageId && message.kind === 'approval'
              ? {
                  ...message,
                  status: 'resolved',
                  decision,
                  isProcessing: false,
                  error: null,
                }
              : message,
          ),
        );
      } catch (error) {
        markMessageError(setMessages, messageId, errorMessage(error));
      }
    },
    [session],
  );

  const handleApproveRouteChange = useCallback(
    async (routeChangeRequestId: string) => {
      if (!session) return;
      const messageId = `route-change:${routeChangeRequestId}`;
      markMessageProcessing(setMessages, messageId);
      try {
        const result = await api.approveRouteChange(session.accessToken, routeChangeRequestId);
        resolveRouteChangeMessage(result);
      } catch (error) {
        markMessageError(setMessages, messageId, errorMessage(error));
      }
    },
    [session, resolveRouteChangeMessage],
  );

  const handleRejectRouteChange = useCallback(
    async (routeChangeRequestId: string) => {
      if (!session) return;
      const messageId = `route-change:${routeChangeRequestId}`;
      markMessageProcessing(setMessages, messageId);
      try {
        const result = await api.rejectRouteChange(session.accessToken, routeChangeRequestId);
        resolveRouteChangeMessage(result);
      } catch (error) {
        markMessageError(setMessages, messageId, errorMessage(error));
      }
    },
    [session, resolveRouteChangeMessage],
  );

  return {
    connectionState,
    messages,
    onCancelBilling: handleCancelBilling,
    onPayBilling: handlePayBilling,
    onRespondApproval: handleRespondApproval,
    onApproveRouteChange: handleApproveRouteChange,
    onRejectRouteChange: handleRejectRouteChange,
  };
}


function upsertMessage(current: RealtimeMessage[], next: RealtimeMessage) {
  const index = current.findIndex((message) => message.id === next.id);
  if (index === -1) return [...current, next];

  return current.map((message, messageIndex) =>
    messageIndex === index
      ? {
          ...next,
          isProcessing: message.isProcessing,
          error: message.error,
        }
      : message,
  );
}

function markMessageProcessing(
  setMessages: Dispatch<SetStateAction<RealtimeMessage[]>>,
  messageId: string,
) {
  setMessages((current) =>
    current.map((message) =>
      message.id === messageId ? { ...message, isProcessing: true, error: null } : message,
    ),
  );
}

function markMessageError(
  setMessages: Dispatch<SetStateAction<RealtimeMessage[]>>,
  messageId: string,
  messageError: string,
) {
  setMessages((current) =>
    current.map((message) =>
      message.id === messageId
        ? { ...message, isProcessing: false, error: messageError }
        : message,
    ),
  );
}

function isDoneMessage(message: RealtimeMessage): boolean {
  if (message.kind === 'billing') return message.status === 'paid' || message.status === 'cancelled';
  if (message.kind === 'approval') return message.status === 'resolved';
  if (message.kind === 'route-change') return message.status === 'approved' || message.status === 'rejected';
  return false;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : '요청 처리에 실패했어요.';
}
