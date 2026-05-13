import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import { AppChrome } from './components/AppChrome';
import { CatalogScreen } from './components/CatalogScreen';
import { LoginScreen } from './components/LoginScreen';
import { PickupRequestScreen } from './components/PickupRequestScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { RealtimeRequestPanel } from './components/RealtimeRequestPanel';
import { SuccessScreen } from './components/SuccessScreen';
import { defaultOrderForm, toSelectedOption } from './orderUtils';
import { useAppStore } from './store';
import type { AppStep, CartItem, CreateOrderRequest, CreateOrderResponse, CustomerSession } from './types';
import { useRealtimeRequests } from './useRealtimeRequests';

export function App() {
  const queryClient = useQueryClient();
  const { cart, session, addCartItem, clearCart, removeCartItem, setSession } = useAppStore();
  const [step, setStep] = useState<AppStep>(() => initialStep(session));
  const [activeItemCode, setActiveItemCode] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<CreateOrderResponse | null>(null);
  const [orderForm, setOrderForm] = useState(() => defaultOrderForm(session));
  const realtimeRequests = useRealtimeRequests(session);

  useEffect(() => {
    if (!session) {
      setStep('login');
      return;
    }
    setStep(session.requiresProfileCompletion ? 'profile' : 'catalog');
  }, [session?.customer.customerId]);

  const catalogQuery = useQuery({
    queryKey: ['catalog-items'],
    queryFn: api.getCatalogItems,
    enabled: step === 'catalog' || step === 'request',
  });

  const detailQuery = useQuery({
    queryKey: ['catalog-item', activeItemCode],
    queryFn: () => api.getCatalogItem(activeItemCode!),
    enabled: Boolean(activeItemCode) && step === 'catalog',
  });

  const estimateQuery = useQuery({
    queryKey: ['pricing-estimate', cart],
    queryFn: () =>
      api.estimatePricing(
        cart.map((item) => ({
          itemCode: item.itemCode,
          options: item.options.map(toSelectedOption),
        })),
      ),
    enabled: cart.length > 0,
  });

  const createOrderMutation = useMutation({
    mutationFn: (order: CreateOrderRequest) => api.createOrder(order),
    onSuccess: (order) => {
      clearCart();
      setCreatedOrder(order);
      setStep('success');
      void queryClient.invalidateQueries({ queryKey: ['pricing-estimate'] });
    },
  });

  function handleLoggedIn(nextSession: CustomerSession) {
    setSession(nextSession);
    hydrateOrderForm(nextSession);
    setStep(nextSession.requiresProfileCompletion ? 'profile' : 'catalog');
  }

  function handleProfileCompleted(nextSession: CustomerSession) {
    setSession(nextSession);
    hydrateOrderForm(nextSession);
    setStep('catalog');
  }

  function handleAddCartItem(item: CartItem) {
    addCartItem(item);
    setCreatedOrder(null);
  }

  function handleGoToRequest() {
    if (!session || cart.length === 0) return;
    hydrateOrderForm(session);
    setStep('request');
  }

  function handleNewOrder() {
    setCreatedOrder(null);
    setActiveItemCode(null);
    setOrderForm(defaultOrderForm(session));
    setStep(session?.requiresProfileCompletion ? 'profile' : 'catalog');
  }

  function handleLogout() {
    clearCart();
    setSession(null);
    setCreatedOrder(null);
    setActiveItemCode(null);
    setOrderForm(defaultOrderForm(null));
    setStep('login');
  }

  function hydrateOrderForm(nextSession: CustomerSession) {
    setOrderForm((current) => ({
      ...current,
      address: nextSession.customer.address ?? current.address,
      phoneNumber: nextSession.customer.phoneNumber ?? current.phoneNumber,
    }));
  }

  return (
    <AppChrome activeStep={step} onLogout={handleLogout} session={session}>
      {step === 'login' ? (
        <LoginScreen
          defaultCustomerId={session?.customer.customerId ?? 'customer-1'}
          onLoggedIn={handleLoggedIn}
        />
      ) : null}

      {step === 'profile' && session ? (
        <ProfileScreen session={session} onCompleted={handleProfileCompleted} />
      ) : null}

      {step === 'catalog' ? (
        <CatalogScreen
          activeItemCode={activeItemCode}
          cart={cart}
          catalogQuery={catalogQuery}
          detailQuery={detailQuery}
          estimate={estimateQuery.data}
          estimateError={estimateQuery.error}
          isEstimating={estimateQuery.isFetching}
          onAddCartItem={handleAddCartItem}
          onNext={handleGoToRequest}
          onRemoveCartItem={removeCartItem}
          onSelectItem={setActiveItemCode}
          realtimePanel={<RealtimeRequestPanel {...realtimeRequests} />}
        />
      ) : null}

      {step === 'request' && session ? (
        <PickupRequestScreen
          cart={cart}
          createError={createOrderMutation.error}
          estimate={estimateQuery.data}
          estimateError={estimateQuery.error}
          form={orderForm}
          isCreating={createOrderMutation.isPending}
          isEstimating={estimateQuery.isFetching}
          onBack={() => setStep('catalog')}
          onFormChange={setOrderForm}
          onRemoveCartItem={removeCartItem}
          onSubmit={(order) => createOrderMutation.mutate(order)}
          realtimePanel={<RealtimeRequestPanel {...realtimeRequests} />}
          session={session}
        />
      ) : null}

      {step === 'success' && createdOrder ? (
        <SuccessScreen order={createdOrder} onNewOrder={handleNewOrder} />
      ) : null}
    </AppChrome>
  );
}

function initialStep(session: CustomerSession | null): AppStep {
  if (!session) return 'login';
  return session.requiresProfileCompletion ? 'profile' : 'catalog';
}
