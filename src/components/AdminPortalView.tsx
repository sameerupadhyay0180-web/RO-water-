import {
  LayoutDashboard,
  MessageCircle,
  Package,
  Plus,
  Settings,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ADMIN_EMAIL } from '../data/defaults';
import type {
  DiscountType,
  Offer,
  Order,
  OrderStatus,
  PlantConfig,
  Product,
  UserProfile,
} from '../types';
import {
  aggregateCustomerStats,
  computeLedgerSummary,
  derivePaymentStatus,
  formatINR,
} from '../utils/billing';
import { sanitizeSlug, validatePhone } from '../utils/validation';
import {
  buildWhatsAppOrderSummaryMessage,
  createWhatsAppUrl,
} from '../utils/whatsapp';

type AdminTab = 'overview' | 'orders' | 'customers' | 'pricing' | 'plant';

interface AdminPortalViewProps {
  isSignedIn: boolean;
  isAdmin: boolean;
  userEmail: string;
  config: PlantConfig;
  products: Product[];
  offers: Offer[];
  orders: Order[];
  customers: UserProfile[];
  onSignIn: () => void;
  onSaveConfig: (next: PlantConfig) => Promise<void>;
  onSaveProduct: (product: Product) => Promise<void>;
  onSaveOffer: (offer: Offer, isNew: boolean) => Promise<void>;
  onDeleteOffer: (offerId: string) => Promise<void>;
  onUpdateOrder: (
    orderId: string,
    patch: {
      orderStatus: OrderStatus;
      amountPaid: number;
      balanceDue: number;
      paymentStatus: 'unpaid' | 'partial' | 'paid';
      adminNotes: string;
    }
  ) => Promise<void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onUpdateCustomer: (
    uid: string,
    patch: {
      shopName: string;
      mobile: string;
      deliveryLocation: string;
      areaZone: string;
    }
  ) => Promise<void>;
  onSeedDefaults: () => Promise<void>;
}

const TABS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders & Bills', icon: Package },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'pricing', label: 'Prices & Offers', icon: Tag },
  { id: 'plant', label: 'Plant Controls', icon: Settings },
];

export function AdminPortalView({
  isSignedIn,
  isAdmin,
  userEmail,
  config,
  products,
  offers,
  orders,
  customers,
  onSignIn,
  onSaveConfig,
  onSaveProduct,
  onSaveOffer,
  onDeleteOffer,
  onUpdateOrder,
  onDeleteOrder,
  onUpdateCustomer,
  onSeedDefaults,
}: AdminPortalViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [paymentModalOrder, setPaymentModalOrder] = useState<Order | null>(null);
  const [paymentInput, setPaymentInput] = useState('0');
  const [adminNoteInput, setAdminNoteInput] = useState('');
  const [editingCustomer, setEditingCustomer] = useState<UserProfile | null>(null);
  const [custForm, setCustForm] = useState({
    shopName: '',
    mobile: '',
    deliveryLocation: '',
    areaZone: '',
  });
  const [configDraft, setConfigDraft] = useState<PlantConfig>(config);
  const [newArea, setNewArea] = useState('');
  const [offerDraft, setOfferDraft] = useState<{
    id: string;
    title: string;
    description: string;
    discountType: DiscountType;
    discountValue: number;
    minOrderAmount: number;
    minQuantity: number;
    applicableProductId: string;
    active: boolean;
  }>({
    id: '',
    title: '',
    description: '',
    discountType: 'flat',
    discountValue: 50,
    minOrderAmount: 0,
    minQuantity: 5,
    applicableProductId: 'all',
    active: true,
  });
  const [saving, setSaving] = useState(false);

  const summary = useMemo(() => computeLedgerSummary(orders), [orders]);
  const customerAggs = useMemo(
    () => aggregateCustomerStats(customers, orders),
    [customers, orders]
  );

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (orderFilter !== 'all' && order.orderStatus !== orderFilter) return false;
      if (!q) return true;
      return (
        order.orderCode.toLowerCase().includes(q) ||
        order.shopName.toLowerCase().includes(q) ||
        order.mobile.toLowerCase().includes(q) ||
        order.deliveryLocation.toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderFilter]);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 3500);
  };

  if (!isSignedIn || !isAdmin) {
    return (
      <section className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-8 text-center">
          <h1 className="text-2xl font-semibold text-[#0F1D2B]">
            Admin Portal — Restricted
          </h1>
          <p className="mt-3 text-sm text-[#4E6275] leading-relaxed">
            Site management, live pricing, offers, customer locations, and payment controls are restricted to <span className="font-mono text-xs text-[#0F1D2B]">{ADMIN_EMAIL}</span>.
          </p>
          {isSignedIn ? (
            <p className="mt-4 text-xs text-[#B45309]">
              Currently signed in as {userEmail}. Please sign in with the verified admin Google account.
            </p>
          ) : null}
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 px-6 py-2.5 text-sm font-medium text-white bg-[#0B5E8E] rounded-lg hover:bg-[#084970] transition-colors cursor-pointer"
          >
            {isSignedIn ? 'Switch Google Account' : 'Sign In as Admin'}
          </button>
        </div>
      </section>
    );
  }

  const handleTogglePlant = async () => {
    setSaving(true);
    try {
      const next = { ...config, isAcceptingOrders: !config.isAcceptingOrders };
      await onSaveConfig(next);
      setConfigDraft(next);
      showNotice(
        'ok',
        next.isAcceptingOrders
          ? 'Plant is now open and accepting orders.'
          : 'Plant orders paused.'
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePlantConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatePhone(configDraft.whatsappNumber) || !validatePhone(configDraft.contactPhone)) {
      showNotice('err', 'Enter valid 10–16 digit phone and WhatsApp numbers.');
      return;
    }
    setSaving(true);
    try {
      await onSaveConfig(configDraft);
      showNotice('ok', 'Plant controls and delivery zones saved live.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not save plant config.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddArea = () => {
    const trimmed = newArea.trim();
    if (!trimmed) return;
    if (configDraft.serviceableAreas.length >= 25) {
      showNotice('err', 'Maximum 25 serviceable areas allowed.');
      return;
    }
    if (!configDraft.serviceableAreas.includes(trimmed)) {
      setConfigDraft((prev) => ({
        ...prev,
        serviceableAreas: [...prev.serviceableAreas, trimmed],
      }));
    }
    setNewArea('');
  };

  const handleRemoveArea = (area: string) => {
    setConfigDraft((prev) => ({
      ...prev,
      serviceableAreas: prev.serviceableAreas.filter((item) => item !== area),
    }));
  };

  const handleSavePayment = async () => {
    if (!paymentModalOrder) return;
    const paid = Math.min(
      paymentModalOrder.totalAmount,
      Math.max(0, Math.round(Number(paymentInput) || 0))
    );
    const balance = Math.max(0, paymentModalOrder.totalAmount - paid);
    const paymentStatus = derivePaymentStatus(paymentModalOrder.totalAmount, paid);
    setSaving(true);
    try {
      await onUpdateOrder(paymentModalOrder.id, {
        orderStatus: paymentModalOrder.orderStatus,
        amountPaid: paid,
        balanceDue: balance,
        paymentStatus,
        adminNotes: adminNoteInput.trim().slice(0, 280),
      });
      setPaymentModalOrder(null);
      showNotice('ok', `Payment updated for ${paymentModalOrder.orderCode}.`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to update payment.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    try {
      await onUpdateOrder(order.id, {
        orderStatus: nextStatus,
        amountPaid: order.amountPaid,
        balanceDue: Math.max(0, order.totalAmount - order.amountPaid),
        paymentStatus: derivePaymentStatus(order.totalAmount, order.amountPaid),
        adminNotes: order.adminNotes || '',
      });
      showNotice('ok', `Order ${order.orderCode} updated to ${nextStatus.replace(/_/g, ' ')}.`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (offerDraft.title.trim().length < 2) {
      showNotice('err', 'Enter an offer title.');
      return;
    }
    const id = sanitizeSlug(offerDraft.title) || `offer-${Date.now()}`;
    setSaving(true);
    try {
      await onSaveOffer(
        {
          id,
          title: offerDraft.title.trim(),
          description: offerDraft.description.trim() || offerDraft.title.trim(),
          discountType: offerDraft.discountType,
          discountValue: Math.max(1, Number(offerDraft.discountValue) || 1),
          minOrderAmount: Math.max(0, Number(offerDraft.minOrderAmount) || 0),
          minQuantity: Math.max(1, Number(offerDraft.minQuantity) || 1),
          applicableProductId: offerDraft.applicableProductId,
          active: offerDraft.active,
        },
        true
      );
      setOfferDraft({
        id: '',
        title: '',
        description: '',
        discountType: 'flat',
        discountValue: 50,
        minOrderAmount: 0,
        minQuantity: 5,
        applicableProductId: 'all',
        active: true,
      });
      showNotice('ok', 'Offer published live.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not save offer.');
    } finally {
      setSaving(false);
    }
  };

  const openCustomerEdit = (cust: UserProfile) => {
    setEditingCustomer(cust);
    setCustForm({
      shopName: cust.shopName,
      mobile: cust.mobile,
      deliveryLocation: cust.deliveryLocation,
      areaZone: cust.areaZone,
    });
  };

  const handleSaveCustomerEdit = async () => {
    if (!editingCustomer) return;
    setSaving(true);
    try {
      await onUpdateCustomer(editingCustomer.uid, custForm);
      setEditingCustomer(null);
      showNotice('ok', 'Customer delivery details updated.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to update customer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar */}
        <aside className="lg:w-60 shrink-0">
          <div className="lg:sticky lg:top-24 space-y-1">
            <p className="px-3 pb-2 text-xs font-medium text-[#5B7083]">
              Admin Control · Sameer
            </p>
            <div className="flex lg:flex-col overflow-x-auto gap-1 pb-2 lg:pb-0">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      if (tab.id === 'plant') setConfigDraft(config);
                    }}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EEF5FA] text-[#0B5E8E]'
                        : 'text-[#4E6275] hover:bg-[#EEF2F6] hover:text-[#0F1D2B]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 space-y-6">
          {notice && (
            <div
              role="status"
              className={`px-4 py-2.5 rounded-lg text-sm font-medium border ${
                notice.type === 'ok'
                  ? 'bg-[#F0F7F4] border-[#CBE4D5] text-[#14532D]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DCE4EC] pb-5">
                <div>
                  <h1 className="text-2xl font-semibold text-[#0F1D2B]">
                    Plant Operations Overview
                  </h1>
                  <p className="text-sm text-[#4E6275]">
                    {config.plantName} · Owner: {config.ownerName}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleTogglePlant}
                    className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                      config.isAcceptingOrders
                        ? 'bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]'
                        : 'bg-[#15803D] text-white hover:bg-[#166534]'
                    }`}
                  >
                    {config.isAcceptingOrders ? 'Pause Orders' : 'Resume Orders'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await onSeedDefaults();
                        showNotice('ok', 'Default catalog, plant config, and offers published to Firestore.');
                      } catch (err) {
                        showNotice('err', err instanceof Error ? err.message : 'Publish failed.');
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="px-4 py-2 text-sm font-medium text-[#0B5E8E] border border-[#BFD0DE] bg-white rounded-lg hover:bg-[#F7F9FB] cursor-pointer"
                  >
                    Sync Default Catalog
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#4E6275]">Pending Receivables</p>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#B45309]">
                    {formatINR(summary.pendingBill)}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#4E6275]">Total Supply Revenue</p>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0F1D2B]">
                    {formatINR(summary.totalSupplyBilled)}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#4E6275]">Amount Collected</p>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#15803D]">
                    {formatINR(summary.totalPaid)}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#4E6275]">Registered Shops</p>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0F1D2B]">
                    {customers.length}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-3">
                <h2 className="text-base font-semibold text-[#0F1D2B]">
                  Live Plant Snapshot
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-[#5B7083]">Order Acceptance</p>
                    <p className="font-medium text-[#0F1D2B]">
                      {config.isAcceptingOrders ? 'Open for bookings' : 'Paused'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5B7083]">WhatsApp Dispatch Number</p>
                    <p className="font-mono text-[#0F1D2B]">{config.whatsappNumber}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5B7083]">Active Delivery Zones</p>
                    <p className="font-medium text-[#0F1D2B]">
                      {config.serviceableAreas.length} zones ({config.deliveryRadius})
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ORDERS & PAYMENTS */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h1 className="text-2xl font-semibold text-[#0F1D2B]">
                  Orders &amp; Payments
                </h1>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search shop, mobile, ID"
                    className="px-3 py-2 text-sm bg-white border border-[#CFD9E3] rounded-lg"
                  />
                  <select
                    aria-label="Filter admin orders"
                    value={orderFilter}
                    onChange={(e) => setOrderFilter(e.target.value as 'all' | OrderStatus)}
                    className="px-3 py-2 text-xs font-medium bg-white border border-[#CFD9E3] rounded-lg"
                  >
                    <option value="all">All Status</option>
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="out_for_delivery">Out for Delivery</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-x-auto">
                {filteredOrders.length === 0 ? (
                  <p className="p-8 text-sm text-center text-[#4E6275]">
                    No orders match this view yet.
                  </p>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F7F9FB] border-b border-[#DCE4EC] text-xs font-semibold text-[#4E6275]">
                        <th className="py-3 px-4">Order</th>
                        <th className="py-3 px-4">Shop &amp; Location</th>
                        <th className="py-3 px-4">Items</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Total / Due</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDF3] text-xs">
                      {filteredOrders.map((order) => {
                        const due =
                          order.orderStatus === 'cancelled'
                            ? 0
                            : Math.max(0, order.totalAmount - order.amountPaid);
                        const customerWaUrl = createWhatsAppUrl(
                          order.mobile,
                          buildWhatsAppOrderSummaryMessage(config.plantName, order)
                        );

                        return (
                          <tr key={order.id} className="hover:bg-[#F9FBFD]">
                            <td className="py-3 px-4 font-mono font-semibold text-[#0F1D2B] whitespace-nowrap">
                              {order.orderCode}
                            </td>
                            <td className="py-3 px-4 min-w-[180px]">
                              <p className="font-semibold text-[#0F1D2B]">{order.shopName}</p>
                              <p className="text-[#4E6275] font-mono">{order.mobile}</p>
                              <p className="text-[#5B7083] truncate max-w-[220px]">
                                {order.deliveryLocation}
                              </p>
                            </td>
                            <td className="py-3 px-4 min-w-[160px] text-[#334659]">
                              {order.items
                                .map(
                                  (item) =>
                                    `${item.name} × ${item.qty}${
                                      item.customLabelText ? ` [${item.customLabelText}]` : ''
                                    }`
                                )
                                .join(', ')}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <select
                                aria-label={`Status for ${order.orderCode}`}
                                value={order.orderStatus}
                                onChange={(e) =>
                                  handleStatusChange(order, e.target.value as OrderStatus)
                                }
                                className="px-2 py-1.5 text-xs bg-[#F7F9FB] border border-[#CFD9E3] rounded-md"
                              >
                                <option value="pending">Pending</option>
                                <option value="confirmed">Confirmed</option>
                                <option value="out_for_delivery">Out for Delivery</option>
                                <option value="delivered">Delivered</option>
                                <option value="cancelled">Cancelled</option>
                              </select>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                              <p className="font-semibold text-[#0F1D2B]">
                                {formatINR(order.totalAmount)}
                              </p>
                              <p
                                className={
                                  due > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                                }
                              >
                                {due > 0 ? `Due ${formatINR(due)}` : 'Paid'}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPaymentModalOrder(order);
                                    setPaymentInput(String(order.amountPaid));
                                    setAdminNoteInput(order.adminNotes || '');
                                  }}
                                  className="text-[#0B5E8E] font-medium hover:underline cursor-pointer"
                                >
                                  Payment
                                </button>
                                <a
                                  href={customerWaUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Message ${order.shopName} on WhatsApp`}
                                  className="text-[#15803D] font-medium hover:underline inline-flex items-center gap-1"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  WA
                                </a>
                                <button
                                  type="button"
                                  aria-label={`Delete order ${order.orderCode}`}
                                  onClick={async () => {
                                    await onDeleteOrder(order.id);
                                    showNotice('ok', `Order ${order.orderCode} removed.`);
                                  }}
                                  className="text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* CUSTOMERS & LOCATIONS */}
          {activeTab === 'customers' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-semibold text-[#0F1D2B]">
                Customers &amp; Saved Locations
              </h1>
              <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-x-auto">
                {customerAggs.length === 0 ? (
                  <p className="p-8 text-sm text-center text-[#4E6275]">
                    No registered customers yet. Shops appear here once they sign in and save their profile.
                  </p>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F7F9FB] border-b border-[#DCE4EC] text-xs font-semibold text-[#4E6275]">
                        <th className="py-3 px-4">Shop / Hotel</th>
                        <th className="py-3 px-4">Contact</th>
                        <th className="py-3 px-4">Saved Location</th>
                        <th className="py-3 px-4 text-right">Supply</th>
                        <th className="py-3 px-4 text-right">Pending Bill</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDF3] text-xs">
                      {customerAggs.map(({ user, totalSupply, pendingBill, totalOrders }) => (
                        <tr key={user.uid} className="hover:bg-[#F9FBFD]">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#0F1D2B]">{user.shopName}</p>
                            <p className="text-[#5B7083]">{totalOrders} orders</p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-mono text-[#0F1D2B]">{user.mobile}</p>
                            <p className="text-[#5B7083]">{user.email}</p>
                          </td>
                          <td className="py-3 px-4 min-w-[200px]">
                            <p className="text-[#0F1D2B]">{user.deliveryLocation}</p>
                            <p className="text-[#5B7083]">{user.areaZone}</p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F1D2B]">
                            {formatINR(totalSupply)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#B45309]">
                            {formatINR(pendingBill)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => openCustomerEdit(user)}
                              className="text-[#0B5E8E] font-medium hover:underline cursor-pointer"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* LIVE PRICES & OFFERS */}
          {activeTab === 'pricing' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-2xl font-semibold text-[#0F1D2B]">
                  Live Product Prices
                </h1>
                <p className="text-sm text-[#4E6275]">
                  Changes update the storefront catalog immediately for all customers.
                </p>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {products.map((product) => (
                    <ProductPriceEditor
                      key={product.id}
                      product={product}
                      onSave={async (updated) => {
                        await onSaveProduct(updated);
                        showNotice('ok', `Updated ${updated.name} price to ${formatINR(updated.unitPrice)}.`);
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <h2 className="text-xl font-semibold text-[#0F1D2B]">
                  Offers &amp; Bulk Discounts
                </h2>

                <form
                  onSubmit={handleCreateOffer}
                  className="bg-white border border-[#DCE4EC] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                >
                  <input
                    type="text"
                    required
                    maxLength={80}
                    placeholder="Offer title (e.g. Summer Bulk Deal)"
                    value={offerDraft.title}
                    onChange={(e) =>
                      setOfferDraft((prev) => ({ ...prev, title: e.target.value }))
                    }
                    className="px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg sm:col-span-2"
                  />
                  <select
                    aria-label="Offer product scope"
                    value={offerDraft.applicableProductId}
                    onChange={(e) =>
                      setOfferDraft((prev) => ({
                        ...prev,
                        applicableProductId: e.target.value,
                      }))
                    }
                    className="px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  >
                    <option value="all">All Products</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Discount type"
                    value={offerDraft.discountType}
                    onChange={(e) =>
                      setOfferDraft((prev) => ({
                        ...prev,
                        discountType: e.target.value as DiscountType,
                      }))
                    }
                    className="px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  >
                    <option value="flat">Flat ₹ Off</option>
                    <option value="percent">Percent % Off</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    placeholder="Discount value"
                    value={offerDraft.discountValue}
                    onChange={(e) =>
                      setOfferDraft((prev) => ({
                        ...prev,
                        discountValue: Number(e.target.value),
                      }))
                    }
                    className="px-3 py-2 text-sm font-mono bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Min qty"
                    value={offerDraft.minQuantity}
                    onChange={(e) =>
                      setOfferDraft((prev) => ({
                        ...prev,
                        minQuantity: Number(e.target.value),
                      }))
                    }
                    className="px-3 py-2 text-sm font-mono bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Min order ₹"
                    value={offerDraft.minOrderAmount}
                    onChange={(e) =>
                      setOfferDraft((prev) => ({
                        ...prev,
                        minOrderAmount: Number(e.target.value),
                      }))
                    }
                    className="px-3 py-2 text-sm font-mono bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-sm font-medium text-white bg-[#0B5E8E] rounded-lg hover:bg-[#084970] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add Offer
                  </button>
                  <input
                    type="text"
                    maxLength={200}
                    placeholder="Short customer-facing description"
                    value={offerDraft.description}
                    onChange={(e) =>
                      setOfferDraft((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    className="px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg sm:col-span-2 lg:col-span-4"
                  />
                </form>

                <div className="space-y-2.5">
                  {offers.map((offer) => (
                    <div
                      key={offer.id}
                      className="bg-white border border-[#DCE4EC] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#0F1D2B]">
                          {offer.title}{' '}
                          <span className="font-mono text-xs font-normal text-[#0B5E8E]">
                            ({offer.discountType === 'percent' ? `${offer.discountValue}%` : formatINR(offer.discountValue)} off)
                          </span>
                        </p>
                        <p className="text-xs text-[#4E6275]">{offer.description}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={async () => {
                            await onSaveOffer({ ...offer, active: !offer.active }, false);
                            showNotice('ok', `${offer.title} ${!offer.active ? 'activated' : 'paused'}.`);
                          }}
                          className="text-xs font-medium text-[#0B5E8E] hover:underline cursor-pointer"
                        >
                          {offer.active ? 'Active · Pause' : 'Paused · Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteOffer(offer.id);
                            showNotice('ok', `Deleted ${offer.title}.`);
                          }}
                          aria-label={`Delete offer ${offer.title}`}
                          className="text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PLANT CONTROLS */}
          {activeTab === 'plant' && (
            <form onSubmit={handleSavePlantConfig} className="space-y-6">
              <h1 className="text-2xl font-semibold text-[#0F1D2B]">
                Plant Controls &amp; Delivery Zones
              </h1>

              <div className="bg-white border border-[#DCE4EC] rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334659] mb-1">
                    Plant Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={configDraft.plantName}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({ ...prev, plantName: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334659] mb-1">
                    Owner Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={configDraft.ownerName}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({ ...prev, ownerName: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334659] mb-1">
                    Site Controller Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={configDraft.siteControllerName}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        siteControllerName: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334659] mb-1">
                    WhatsApp Order Phone (with 91)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={16}
                    value={configDraft.whatsappNumber}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        whatsappNumber: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334659] mb-1">
                    Display Contact Phone
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={16}
                    value={configDraft.contactPhone}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        contactPhone: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334659] mb-1">
                    Operating Hours
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={configDraft.operatingHours}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        operatingHours: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334659] mb-1">
                    Free Delivery Above (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={configDraft.freeDeliveryThreshold}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        freeDeliveryThreshold: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334659] mb-1">
                    Standard Delivery Charge (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={configDraft.deliveryCharge}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        deliveryCharge: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#334659] mb-1">
                    Top Announcement Banner (leave blank to hide)
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    value={configDraft.announcementBanner}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        announcementBanner: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0F1D2B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configDraft.isAcceptingOrders}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          isAcceptingOrders: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-[#0B5E8E]"
                    />
                    Plant is currently open and accepting customer orders
                  </label>
                </div>
                {!configDraft.isAcceptingOrders && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#334659] mb-1">
                      Pause Reason Shown to Customers
                    </label>
                    <input
                      type="text"
                      maxLength={180}
                      value={configDraft.pauseReason}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          pauseReason: e.target.value,
                        }))
                      }
                      placeholder="e.g. Scheduled filter maintenance until 4 PM"
                      className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                    />
                  </div>
                )}
              </div>

              {/* Serviceable Areas */}
              <div className="bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4">
                <h2 className="text-base font-semibold text-[#0F1D2B]">
                  Serviceable Delivery Locations ({configDraft.deliveryRadius})
                </h2>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={80}
                    value={newArea}
                    onChange={(e) => setNewArea(e.target.value)}
                    placeholder="Add a delivery area or landmark"
                    className="flex-1 px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={handleAddArea}
                    className="px-4 py-2 text-sm font-medium text-[#0B5E8E] border border-[#BFD0DE] rounded-lg hover:bg-[#EEF5FA] cursor-pointer"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {configDraft.serviceableAreas.map((area) => (
                    <span
                      key={area}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#F3F6F9] border border-[#DCE4EC] rounded-lg text-[#0F1D2B]"
                    >
                      {area}
                      <button
                        type="button"
                        onClick={() => handleRemoveArea(area)}
                        aria-label={`Remove area ${area}`}
                        className="text-[#5B7083] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 text-sm font-medium text-white bg-[#0B5E8E] rounded-lg hover:bg-[#084970] transition-colors cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving Controls...' : 'Save Plant Controls'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Record Payment Modal */}
      {paymentModalOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1D2B]/45 px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Record payment"
        >
          <div className="w-full max-w-md bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#0F1D2B]">
                Update Payment · {paymentModalOrder.orderCode}
              </h2>
              <button
                type="button"
                onClick={() => setPaymentModalOrder(null)}
                className="p-1.5 text-[#4E6275] cursor-pointer"
                aria-label="Close payment modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#4E6275]">
              {paymentModalOrder.shopName} — Total Bill:{' '}
              <span className="font-mono font-semibold text-[#0F1D2B]">
                {formatINR(paymentModalOrder.totalAmount)}
              </span>
            </p>
            <div>
              <label className="block text-xs font-medium text-[#334659] mb-1">
                Total Amount Received (₹)
              </label>
              <input
                type="number"
                min={0}
                max={paymentModalOrder.totalAmount}
                value={paymentInput}
                onChange={(e) => setPaymentInput(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
              />
              <button
                type="button"
                onClick={() => setPaymentInput(String(paymentModalOrder.totalAmount))}
                className="mt-1.5 text-xs font-medium text-[#0B5E8E] hover:underline cursor-pointer"
              >
                Mark full amount paid ({formatINR(paymentModalOrder.totalAmount)})
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334659] mb-1">
                Admin Note (optional)
              </label>
              <input
                type="text"
                maxLength={280}
                value={adminNoteInput}
                onChange={(e) => setAdminNoteInput(e.target.value)}
                placeholder="e.g. Received via UPI / Cash"
                className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPaymentModalOrder(null)}
                className="px-4 py-2 text-sm border border-[#CFD9E3] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSavePayment}
                className="px-5 py-2 text-sm font-medium text-white bg-[#0B5E8E] rounded-lg hover:bg-[#084970] cursor-pointer"
              >
                Save Payment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Customer Modal */}
      {editingCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1D2B]/45 px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit customer delivery location"
        >
          <div className="w-full max-w-md bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#0F1D2B]">
              Edit Customer Details
            </h2>
            <input
              type="text"
              value={custForm.shopName}
              onChange={(e) => setCustForm((p) => ({ ...p, shopName: e.target.value }))}
              placeholder="Shop Name"
              className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
            />
            <input
              type="text"
              value={custForm.mobile}
              onChange={(e) => setCustForm((p) => ({ ...p, mobile: e.target.value }))}
              placeholder="Mobile"
              className="w-full px-3 py-2 text-sm font-mono bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
            />
            <input
              type="text"
              value={custForm.areaZone}
              onChange={(e) => setCustForm((p) => ({ ...p, areaZone: e.target.value }))}
              placeholder="Delivery Area Zone"
              className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
            />
            <textarea
              rows={2}
              value={custForm.deliveryLocation}
              onChange={(e) =>
                setCustForm((p) => ({ ...p, deliveryLocation: e.target.value }))
              }
              placeholder="Delivery Address"
              className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="px-4 py-2 text-sm border border-[#CFD9E3] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveCustomerEdit}
                className="px-5 py-2 text-sm font-medium text-white bg-[#0B5E8E] rounded-lg cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function ProductPriceEditor({
  product,
  onSave,
}: {
  product: Product;
  onSave: (updated: Product) => Promise<void>;
}) {
  const [unitPrice, setUnitPrice] = useState(String(product.unitPrice));
  const [unitLabel, setUnitLabel] = useState(product.unitLabel);
  const [minQty, setMinQty] = useState(String(product.minQty));
  const [available, setAvailable] = useState(product.available);
  const [saving, setSaving] = useState(false);

  return (
    <div className="bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#0F1D2B]">{product.name}</h3>
          <p className="text-xs text-[#5B7083]">{product.id}</p>
        </div>
        <label className="inline-flex items-center gap-1.5 text-xs text-[#334659] cursor-pointer">
          <input
            type="checkbox"
            checked={available}
            onChange={(e) => setAvailable(e.target.checked)}
            className="w-3.5 h-3.5 accent-[#0B5E8E]"
          />
          In Stock
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-[#4E6275] mb-1">Price (₹)</label>
          <input
            type="number"
            min={0}
            value={unitPrice}
            onChange={(e) => setUnitPrice(e.target.value)}
            className="w-full px-3 py-1.5 text-sm font-mono bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs text-[#4E6275] mb-1">Min Qty</label>
          <input
            type="number"
            min={1}
            value={minQty}
            onChange={(e) => setMinQty(e.target.value)}
            className="w-full px-3 py-1.5 text-sm font-mono bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs text-[#4E6275] mb-1">Unit Description</label>
        <input
          type="text"
          maxLength={60}
          value={unitLabel}
          onChange={(e) => setUnitLabel(e.target.value)}
          className="w-full px-3 py-1.5 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg"
        />
      </div>

      <button
        type="button"
        disabled={saving}
        onClick={async () => {
          setSaving(true);
          try {
            await onSave({
              ...product,
              unitPrice: Math.max(0, Math.round(Number(unitPrice) || 0)),
              minQty: Math.max(1, Math.round(Number(minQty) || 1)),
              unitLabel: unitLabel.trim() || product.unitLabel,
              available,
            });
          } finally {
            setSaving(false);
          }
        }}
        className="px-4 py-2 text-xs font-medium text-white bg-[#0B5E8E] rounded-lg hover:bg-[#084970] cursor-pointer disabled:opacity-50"
      >
        {saving ? 'Updating...' : 'Save Rate'}
      </button>
    </div>
  );
}
