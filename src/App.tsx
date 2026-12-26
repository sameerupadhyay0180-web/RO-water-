import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { MessageCircle, ShoppingBag } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AdminPortalView } from './components/AdminPortalView';
import { CatalogView } from './components/CatalogView';
import { CustomerLedgerView } from './components/CustomerLedgerView';
import { DeliveryView } from './components/DeliveryView';
import { Header } from './components/Header';
import { OrderDrawer } from './components/OrderDrawer';
import { ProfileModal } from './components/ProfileModal';
import {
  ADMIN_EMAIL,
  DEFAULT_OFFERS,
  DEFAULT_PLANT_CONFIG,
  DEFAULT_PRODUCTS,
} from './data/defaults';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './firebase';
import type {
  AppView,
  CartItem,
  Offer,
  Order,
  OrderStatus,
  PaymentMode,
  PlantConfig,
  Product,
  UserProfile,
} from './types';
import {
  calculateBill,
  computeLedgerSummary,
  formatINR,
  generateOrderCode,
  type BillCalculation,
} from './utils/billing';
import {
  buildWhatsAppBookingMessage,
  createWhatsAppUrl,
} from './utils/whatsapp';

const CART_STORAGE_KEY = 'amrit_kailash_cart_v1';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('catalog');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileRequired, setProfileRequired] = useState(false);

  const [config, setConfig] = useState<PlantConfig>(DEFAULT_PLANT_CONFIG);
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [offers, setOffers] = useState<Offer[]>(DEFAULT_OFFERS);

  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [allCustomers, setAllCustomers] = useState<UserProfile[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lastSavedOrder, setLastSavedOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isAdmin = Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  // Persist cart draft in localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3000);
  };

  // Startup connection check & Auth listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setCustomerOrders([]);
        setAdminOrders([]);
        setAllCustomers([]);
        setProfileRequired(false);
      }
    });
    return unsub;
  }, []);

  // Load public catalog, plant config, and offers cleanly (one-time reads; graceful fallback to defaults)
  useEffect(() => {
    let active = true;
    async function loadPublicData() {
      try {
        const configSnap = await getDoc(doc(db, 'plantConfig', 'main'));
        if (active && configSnap.exists()) {
          setConfig({
            ...DEFAULT_PLANT_CONFIG,
            ...(configSnap.data() as Partial<PlantConfig>),
          });
        }
      } catch {
        // Fallback smoothly to DEFAULT_PLANT_CONFIG if not yet published
      }

      try {
        const prodSnap = await getDocs(
          query(collection(db, 'products'), limit(20))
        );
        if (active && !prodSnap.empty) {
          const loaded = prodSnap.docs.map((d) => ({
            ...(d.data() as Product),
            id: d.id,
          }));
          setProducts(loaded);
        }
      } catch {
        // Fallback to DEFAULT_PRODUCTS
      }

      try {
        const offerSnap = await getDocs(
          query(collection(db, 'offers'), limit(30))
        );
        if (active && !offerSnap.empty) {
          const loaded = offerSnap.docs.map((d) => ({
            ...(d.data() as Offer),
            id: d.id,
          }));
          setOffers(loaded);
        }
      } catch {
        // Fallback to DEFAULT_OFFERS
      }
    }
    void loadPublicData();
    return () => {
      active = false;
    };
  }, [user?.uid]);

  // Load signed-in customer profile & live scoped orders
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;
    const currentUid = uid;
    let active = true;

    async function fetchProfile() {
      const path = `users/${currentUid}`;
      try {
        const snap = await getDoc(doc(db, 'users', currentUid));
        if (!active) return;
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
          setProfileRequired(false);
        } else {
          setProfile(null);
          setProfileRequired(true);
          setProfileModalOpen(true);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
    void fetchProfile();

    setOrdersLoading(true);
    const ordersPath = 'orders';
    const customerQuery = query(
      collection(db, ordersPath),
      where('customerId', '==', uid),
      limit(100)
    );
    const unsubOrders = onSnapshot(
      customerQuery,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ ...(d.data() as Order), id: d.id }))
          .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
        setCustomerOrders(list);
        setOrdersLoading(false);
      },
      (error) => {
        setOrdersLoading(false);
        handleFirestoreError(error, OperationType.LIST, ordersPath);
      }
    );

    return () => {
      active = false;
      unsubOrders();
    };
  }, [authReady, uid]);

  // Admin live listeners (strictly gated on verified admin email)
  useEffect(() => {
    if (!authReady || !isAdmin) return;

    const unsubAdminOrders = onSnapshot(
      query(collection(db, 'orders'), limit(200)),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ ...(d.data() as Order), id: d.id }))
          .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
        setAdminOrders(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
    );

    const unsubCustomers = onSnapshot(
      query(collection(db, 'users'), limit(200)),
      (snapshot) => {
        const list = snapshot.docs.map((d) => d.data() as UserProfile);
        setAllCustomers(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'users')
    );

    return () => {
      unsubAdminOrders();
      unsubCustomers();
    };
  }, [authReady, isAdmin]);

  const customerSummary = useMemo(
    () => computeLedgerSummary(customerOrders),
    [customerOrders]
  );

  const billPreview = useMemo(
    () => calculateBill(cart, products, offers, config),
    [cart, products, offers, config]
  );

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in successfully.');
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('popup-closed')
          ? 'Sign-in cancelled.'
          : 'Unable to sign in with Google. Please try again.';
      showToast(msg);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setProfileModalOpen(false);
    setActiveView('catalog');
    showToast('Signed out.');
  };

  const handleSaveProfile = async (input: {
    shopName: string;
    mobile: string;
    deliveryLocation: string;
    areaZone: string;
  }) => {
    if (!user) return;
    const path = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);
    const exists = Boolean(profile);
    try {
      if (exists) {
        await updateDoc(ref, {
          shopName: input.shopName,
          mobile: input.mobile,
          deliveryLocation: input.deliveryLocation,
          areaZone: input.areaZone,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || input.shopName,
          shopName: input.shopName,
          mobile: input.mobile,
          deliveryLocation: input.deliveryLocation,
          areaZone: input.areaZone,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setProfile({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || input.shopName,
        shopName: input.shopName,
        mobile: input.mobile,
        deliveryLocation: input.deliveryLocation,
        areaZone: input.areaZone,
      });
      setProfileRequired(false);
      showToast('Shop details saved.');
    } catch (error) {
      handleFirestoreError(
        error,
        exists ? OperationType.UPDATE : OperationType.CREATE,
        path
      );
    }
  };

  const handleAddOrUpdateCart = (
    productId: string,
    qty: number,
    customLabelText: string
  ) => {
    setLastSavedOrder(null);
    setCart((prev) => {
      const existingIndex = prev.findIndex((item) => item.productId === productId);
      if (existingIndex >= 0) {
        const next = [...prev];
        next[existingIndex] = { productId, qty, customLabelText };
        return next;
      }
      return [...prev, { productId, qty, customLabelText }];
    });
  };

  const handleUpdateQty = (productId: string, qty: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, qty } : item
      )
    );
  };

  const handleUpdateLabel = (productId: string, label: string) => {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, customLabelText: label } : item
      )
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const handleClearCart = () => setCart([]);

  const handleSubmitOrder = async (payload: {
    shopName: string;
    mobile: string;
    deliveryLocation: string;
    areaZone: string;
    paymentMode: PaymentMode;
    notes: string;
    bill: BillCalculation;
  }): Promise<Order | null> => {
    if (!user) return null;
    const orderCode = generateOrderCode();
    const orderId = orderCode.toLowerCase();
    const path = `orders/${orderId}`;

    const newOrderData = {
      id: orderId,
      orderCode,
      customerId: user.uid,
      customerEmail: user.email || '',
      shopName: payload.shopName,
      mobile: payload.mobile,
      deliveryLocation: payload.deliveryLocation,
      areaZone: payload.areaZone,
      items: payload.bill.items,
      subtotal: payload.bill.subtotal,
      discountAmount: payload.bill.discountAmount,
      appliedOfferTitle: payload.bill.appliedOfferTitle,
      deliveryFee: payload.bill.deliveryFee,
      totalAmount: payload.bill.totalAmount,
      amountPaid: 0,
      balanceDue: payload.bill.totalAmount,
      paymentMode: payload.paymentMode,
      paymentStatus: 'unpaid' as const,
      orderStatus: 'pending' as const,
      notes: payload.notes,
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'orders', orderId), newOrderData);

      // Keep customer's saved shop details synced on checkout
      if (!profile) {
        await handleSaveProfile({
          shopName: payload.shopName,
          mobile: payload.mobile,
          deliveryLocation: payload.deliveryLocation,
          areaZone: payload.areaZone,
        });
      }

      const savedOrder: Order = { ...newOrderData };
      setLastSavedOrder(savedOrder);
      setCart([]);
      showToast(`Order ${orderCode} saved to your ledger.`);
      return savedOrder;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        orderStatus: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      showToast('Order cancelled.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleReorder = (order: Order) => {
    setLastSavedOrder(null);
    setCart(
      order.items.map((item) => ({
        productId: item.productId,
        qty: item.qty,
        customLabelText: item.customLabelText ?? '',
      }))
    );
    setActiveView('catalog');
    setDrawerOpen(true);
  };

  // Admin Firestore Mutations
  const handleAdminSaveConfig = async (next: PlantConfig) => {
    const path = 'plantConfig/main';
    try {
      await setDoc(doc(db, 'plantConfig', 'main'), {
        ...next,
        updatedAt: serverTimestamp(),
      });
      setConfig(next);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const handleAdminSaveProduct = async (product: Product) => {
    const path = `products/${product.id}`;
    try {
      await setDoc(doc(db, 'products', product.id), {
        ...product,
        updatedAt: serverTimestamp(),
      });
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === product.id);
        return exists
          ? prev.map((p) => (p.id === product.id ? product : p))
          : [...prev, product];
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const handleAdminSaveOffer = async (offer: Offer, isNew: boolean) => {
    const path = `offers/${offer.id}`;
    try {
      if (isNew) {
        await setDoc(doc(db, 'offers', offer.id), {
          ...offer,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setOffers((prev) => [offer, ...prev]);
      } else {
        await updateDoc(doc(db, 'offers', offer.id), {
          title: offer.title,
          description: offer.description,
          discountType: offer.discountType,
          discountValue: offer.discountValue,
          minOrderAmount: offer.minOrderAmount,
          minQuantity: offer.minQuantity,
          applicableProductId: offer.applicableProductId,
          active: offer.active,
          updatedAt: serverTimestamp(),
        });
        setOffers((prev) => prev.map((o) => (o.id === offer.id ? offer : o)));
      }
    } catch (error) {
      handleFirestoreError(
        error,
        isNew ? OperationType.CREATE : OperationType.UPDATE,
        path
      );
    }
  };

  const handleAdminDeleteOffer = async (offerId: string) => {
    const path = `offers/${offerId}`;
    try {
      await deleteDoc(doc(db, 'offers', offerId));
      setOffers((prev) => prev.filter((o) => o.id !== offerId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleAdminUpdateOrder = async (
    orderId: string,
    patch: {
      orderStatus: OrderStatus;
      amountPaid: number;
      balanceDue: number;
      paymentStatus: 'unpaid' | 'partial' | 'paid';
      adminNotes: string;
    }
  ) => {
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleAdminDeleteOrder = async (orderId: string) => {
    const path = `orders/${orderId}`;
    try {
      await deleteDoc(doc(db, 'orders', orderId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleAdminUpdateCustomer = async (
    customerUid: string,
    patch: {
      shopName: string;
      mobile: string;
      deliveryLocation: string;
      areaZone: string;
    }
  ) => {
    const path = `users/${customerUid}`;
    try {
      await updateDoc(doc(db, 'users', customerUid), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleAdminSeedDefaults = async () => {
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'plantConfig', 'main'), {
        ...DEFAULT_PLANT_CONFIG,
        updatedAt: serverTimestamp(),
      });
      for (const product of DEFAULT_PRODUCTS) {
        batch.set(doc(db, 'products', product.id), {
          ...product,
          updatedAt: serverTimestamp(),
        });
      }
      for (const offer of DEFAULT_OFFERS) {
        batch.set(doc(db, 'offers', offer.id), {
          ...offer,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setConfig(DEFAULT_PLANT_CONFIG);
      setProducts(DEFAULT_PRODUCTS);
      setOffers(DEFAULT_OFFERS);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'plantConfig/main');
    }
  };

  const quickWhatsAppUrl = createWhatsAppUrl(
    config.whatsappNumber,
    buildWhatsAppBookingMessage({
      plantName: config.plantName,
      shopName: profile?.shopName || '',
      mobile: profile?.mobile || '',
      deliveryLocation: profile?.deliveryLocation || '',
      areaZone: profile?.areaZone || '',
      items: billPreview.items,
      subtotal: billPreview.subtotal,
      discountAmount: billPreview.discountAmount,
      appliedOfferTitle: billPreview.appliedOfferTitle,
      deliveryFee: billPreview.deliveryFee,
      totalAmount: billPreview.totalAmount,
      paymentMode: 'cod_upi',
      previousPendingBill: user ? customerSummary.pendingBill : 0,
    })
  );

  const accountLabel = profile?.shopName || user?.displayName?.split(' ')[0] || 'Account';

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FB] text-[#0F1D2B]">
      <Header
        plantName={config.plantName}
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        isSignedIn={Boolean(user)}
        isAdmin={isAdmin}
        accountLabel={accountLabel}
        onAccountClick={() => {
          if (!user) {
            void handleSignIn();
          } else {
            setProfileModalOpen(true);
          }
        }}
      />

      <main className="flex-1">
        {activeView === 'catalog' && (
          <CatalogView
            config={config}
            products={products}
            offers={offers}
            cart={cart}
            onAddOrUpdate={handleAddOrUpdateCart}
            onOpenOrderDrawer={() => setDrawerOpen(true)}
            onGoToLedger={() => setActiveView('ledger')}
            onGoToDelivery={() => setActiveView('delivery')}
          />
        )}

        {activeView === 'ledger' && (
          <CustomerLedgerView
            isSignedIn={Boolean(user)}
            loading={ordersLoading}
            profile={profile}
            orders={customerOrders}
            config={config}
            onSignIn={() => void handleSignIn()}
            onEditProfile={() => setProfileModalOpen(true)}
            onReorder={handleReorder}
            onCancelOrder={handleCancelOrder}
            onGoToCatalog={() => setActiveView('catalog')}
          />
        )}

        {activeView === 'delivery' && (
          <DeliveryView
            config={config}
            onGoToCatalog={() => setActiveView('catalog')}
          />
        )}

        {activeView === 'admin' && (
          <AdminPortalView
            isSignedIn={Boolean(user)}
            isAdmin={isAdmin}
            userEmail={user?.email || ''}
            config={config}
            products={products}
            offers={offers}
            orders={adminOrders}
            customers={allCustomers}
            onSignIn={() => void handleSignIn()}
            onSaveConfig={handleAdminSaveConfig}
            onSaveProduct={handleAdminSaveProduct}
            onSaveOffer={handleAdminSaveOffer}
            onDeleteOffer={handleAdminDeleteOffer}
            onUpdateOrder={handleAdminUpdateOrder}
            onDeleteOrder={handleAdminDeleteOrder}
            onUpdateCustomer={handleAdminUpdateCustomer}
            onSeedDefaults={handleAdminSeedDefaults}
          />
        )}
      </main>

      {/* Slim Bottom Order Bar when items are in cart (<= 56px, respects 15% mobile sticky cap) */}
      {cart.length > 0 && activeView === 'catalog' && (
        <div className="sticky bottom-0 z-30 bg-[#0F1D2B] text-white border-t border-[#24374A]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex items-center gap-2.5 text-sm font-medium cursor-pointer truncate"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span className="font-mono tabular-nums">
                {billPreview.totalUnits} units · {formatINR(billPreview.totalAmount)}
              </span>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={quickWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#15803D] hover:bg-[#166534] text-white rounded-lg transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Send on WhatsApp
              </a>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="px-4 py-2 text-xs font-medium bg-white text-[#0F1D2B] hover:bg-[#EEF3F7] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Review Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean Quiet Footer */}
      <footer className="bg-white border-t border-[#DCE4EC] mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#4E6275]">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#0F1D2B]">
              {config.plantName} Packaged Drinking Water Plant
            </p>
            <p>
              Owned by {config.ownerName} · Site control by {config.siteControllerName} · {config.experienceYears}+ years experience · {config.deliveryRadius} delivery
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-mono">Ph: {config.contactPhone}</span>
            <button
              type="button"
              onClick={() => setActiveView('admin')}
              className="hover:text-[#0B5E8E] cursor-pointer"
            >
              Admin Portal
            </button>
          </div>
        </div>
      </footer>

      <OrderDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        cart={cart}
        products={products}
        offers={offers}
        config={config}
        profile={profile}
        isSignedIn={Boolean(user)}
        previousPendingBill={customerSummary.pendingBill}
        lastSavedOrder={lastSavedOrder}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveCartItem}
        onUpdateLabel={handleUpdateLabel}
        onClearCart={handleClearCart}
        onSubmitOrder={handleSubmitOrder}
        onSignIn={() => void handleSignIn()}
        onResetLastOrder={() => setLastSavedOrder(null)}
      />

      {user && (
        <ProfileModal
          open={profileModalOpen}
          onClose={() => setProfileModalOpen(false)}
          userEmail={user.email || ''}
          userDisplayName={user.displayName || ''}
          profile={profile}
          config={config}
          requiredSetup={profileRequired}
          onSave={handleSaveProfile}
          onSignOut={() => void handleSignOut()}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-50 px-4 py-2.5 bg-[#0F1D2B] text-white text-xs font-medium rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

function getMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (ts instanceof Date) return ts.getTime();
  return 0;
}
