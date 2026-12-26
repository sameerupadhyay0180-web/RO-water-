import { MessageCircle, RotateCcw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Order, OrderStatus, PaymentStatus, PlantConfig, UserProfile } from '../types';
import { computeLedgerSummary, formatINR } from '../utils/billing';
import {
  buildWhatsAppOrderSummaryMessage,
  buildWhatsAppStatementMessage,
  createWhatsAppUrl,
} from '../utils/whatsapp';

interface CustomerLedgerViewProps {
  isSignedIn: boolean;
  loading: boolean;
  profile: UserProfile | null;
  orders: Order[];
  config: PlantConfig;
  onSignIn: () => void;
  onEditProfile: () => void;
  onReorder: (order: Order) => void;
  onCancelOrder: (orderId: string) => Promise<void>;
  onGoToCatalog: () => void;
}

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Unpaid',
  partial: 'Partial',
  paid: 'Paid',
};

function formatDate(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    const date = (ts as { toDate: () => Date }).toDate();
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  if (ts instanceof Date) {
    return ts.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  return '—';
}

export function CustomerLedgerView({
  isSignedIn,
  loading,
  profile,
  orders,
  config,
  onSignIn,
  onEditProfile,
  onReorder,
  onCancelOrder,
  onGoToCatalog,
}: CustomerLedgerViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentStatus>('all');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const summary = useMemo(() => computeLedgerSummary(orders), [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.orderStatus !== statusFilter) return false;
      if (paymentFilter !== 'all' && order.paymentStatus !== paymentFilter) return false;
      if (!q) return true;
      const itemsText = order.items.map((item) => item.name).join(' ').toLowerCase();
      return (
        order.orderCode.toLowerCase().includes(q) ||
        itemsText.includes(q) ||
        order.deliveryLocation.toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter, paymentFilter]);

  if (!isSignedIn) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-8 sm:p-10 text-center">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#0F1D2B]">
            Pending Bill &amp; Total Supply Ledger
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#4E6275] max-w-xl mx-auto leading-relaxed">
            Sign in with your Google account to save your shop name, mobile number, and delivery location, track every supply order, and view your live pending bill balance.
          </p>
          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={onSignIn}
              className="px-6 py-2.5 text-sm font-medium text-white bg-[#0B5E8E] rounded-lg hover:bg-[#084970] transition-colors cursor-pointer"
            >
              Sign In with Google
            </button>
            <button
              type="button"
              onClick={onGoToCatalog}
              className="px-5 py-2.5 text-sm font-medium text-[#0F1D2B] border border-[#CFD9E3] rounded-lg hover:bg-[#F7F9FB] transition-colors cursor-pointer"
            >
              Continue to Catalog
            </button>
          </div>
        </div>
      </section>
    );
  }

  const latestActiveOrder = orders.find((o) => o.orderStatus !== 'cancelled');
  const statementUrl = createWhatsAppUrl(
    config.whatsappNumber,
    buildWhatsAppStatementMessage({
      plantName: config.plantName,
      shopName: profile?.shopName || 'Customer',
      mobile: profile?.mobile || 'Not provided',
      pendingBill: summary.pendingBill,
      totalSupply: summary.totalSupplyBilled,
      totalPaid: summary.totalPaid,
      totalOrders: summary.totalOrders,
    })
  );

  const handleCancel = async (orderId: string) => {
    setBusyOrderId(orderId);
    try {
      await onCancelOrder(orderId);
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#DCE4EC] pb-6">
        <div>
          <p className="text-xs font-medium text-[#4E6275]">
            {profile?.shopName || 'Customer Account'}
            {profile?.areaZone ? ` · ${profile.areaZone}` : ''}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold text-[#0F1D2B]">
            Pending Bill &amp; Total Supply
          </h1>
          <p className="mt-1 text-sm text-[#4E6275]">
            {profile?.deliveryLocation
              ? `${profile.deliveryLocation} · ${profile.mobile}`
              : 'Save your shop name, mobile number, and delivery location for faster booking.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onEditProfile}
            className="px-4 py-2 text-sm font-medium text-[#0F1D2B] bg-white border border-[#CFD9E3] rounded-lg hover:bg-[#F7F9FB] transition-colors cursor-pointer"
          >
            Edit Shop Details
          </button>
          {latestActiveOrder && (
            <button
              type="button"
              onClick={() => onReorder(latestActiveOrder)}
              className="px-4 py-2 text-sm font-medium text-[#0B5E8E] bg-[#EEF5FA] rounded-lg hover:bg-[#DCEAF5] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Repeat Last Order
            </button>
          )}
          <a
            href={statementUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 text-sm font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors inline-flex items-center gap-1.5"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp Statement
          </a>
        </div>
      </div>

      {/* 4-column tabular KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs font-medium text-[#4E6275]">Pending Bill</p>
          <p className="mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#B45309]">
            {formatINR(summary.pendingBill)}
          </p>
          <p className="mt-1 text-xs text-[#5B7083]">Outstanding balance due</p>
        </div>

        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs font-medium text-[#4E6275]">Total Supply Billed</p>
          <p className="mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F1D2B]">
            {formatINR(summary.totalSupplyBilled)}
          </p>
          <p className="mt-1 text-xs text-[#5B7083]">All confirmed &amp; active bills</p>
        </div>

        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs font-medium text-[#4E6275]">Amount Paid</p>
          <p className="mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#15803D]">
            {formatINR(summary.totalPaid)}
          </p>
          <p className="mt-1 text-xs text-[#5B7083]">Recorded by plant admin</p>
        </div>

        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs font-medium text-[#4E6275]">Total Orders</p>
          <p className="mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F1D2B]">
            {summary.totalOrders}
          </p>
          <p className="mt-1 text-xs text-[#5B7083]">
            {summary.activeOrders} active · {summary.deliveredOrders} delivered
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#5B7083] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, product, or address"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CFD9E3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5E8E]/30 focus:border-[#0B5E8E]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by order status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | OrderStatus)}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#CFD9E3] rounded-lg text-[#0F1D2B]"
          >
            <option value="all">All Order Status</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="out_for_delivery">Out for Delivery</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            aria-label="Filter by payment status"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as 'all' | PaymentStatus)}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#CFD9E3] rounded-lg text-[#0F1D2B]"
          >
            <option value="all">All Payments</option>
            <option value="unpaid">Unpaid</option>
            <option value="partial">Partial</option>
            <option value="paid">Paid</option>
          </select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-10 bg-[#EEF2F6] rounded animate-pulse" />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-base font-medium text-[#0F1D2B]">
              {orders.length === 0 ? 'No water orders yet' : 'No matching orders found'}
            </p>
            <p className="mt-1 text-sm text-[#4E6275]">
              {orders.length === 0
                ? 'Book your first supply order from the catalog to track delivery and pending bills here.'
                : 'Try clearing your search or status filter.'}
            </p>
            {orders.length === 0 && (
              <button
                type="button"
                onClick={onGoToCatalog}
                className="mt-5 px-5 py-2.5 text-sm font-medium text-white bg-[#0B5E8E] rounded-lg hover:bg-[#084970] cursor-pointer"
              >
                Order Water Now
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F9FB] border-b border-[#DCE4EC] text-xs font-semibold text-[#4E6275]">
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Balance</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EDF3] text-sm">
                {filteredOrders.map((order) => {
                  const balance =
                    order.orderStatus === 'cancelled'
                      ? 0
                      : Math.max(0, order.totalAmount - order.amountPaid);
                  const orderWaUrl = createWhatsAppUrl(
                    config.whatsappNumber,
                    buildWhatsAppOrderSummaryMessage(config.plantName, order)
                  );

                  return (
                    <tr key={order.id} className="hover:bg-[#F9FBFD]">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#0F1D2B] whitespace-nowrap">
                        {order.orderCode}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#4E6275] whitespace-nowrap">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#334659] min-w-[200px]">
                        {order.items
                          .map(
                            (item) =>
                              `${item.name} × ${item.qty}${
                                item.customLabelText ? ` (${item.customLabelText})` : ''
                              }`
                          )
                          .join(', ')}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <span
                          className={
                            order.orderStatus === 'delivered'
                              ? 'text-[#15803D] font-medium'
                              : order.orderStatus === 'cancelled'
                              ? 'text-[#64748B] font-medium'
                              : 'text-[#0B5E8E] font-medium'
                          }
                        >
                          {ORDER_STATUS_LABELS[order.orderStatus]}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <span
                          className={
                            order.paymentStatus === 'paid'
                              ? 'text-[#15803D] font-medium'
                              : order.paymentStatus === 'partial'
                              ? 'text-[#B45309] font-medium'
                              : 'text-[#B91C1C] font-medium'
                          }
                        >
                          {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#0F1D2B] whitespace-nowrap">
                        {formatINR(order.totalAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs font-semibold text-[#0F1D2B] whitespace-nowrap">
                        {formatINR(balance)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={orderWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Send order ${order.orderCode} on WhatsApp`}
                            className="text-xs font-medium text-[#15803D] hover:underline"
                          >
                            WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() => onReorder(order)}
                            className="text-xs font-medium text-[#0B5E8E] hover:underline cursor-pointer"
                          >
                            Reorder
                          </button>
                          {order.orderStatus === 'pending' && (
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() => handleCancel(order.id)}
                              className="text-xs font-medium text-[#B91C1C] hover:underline disabled:opacity-50 cursor-pointer"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
