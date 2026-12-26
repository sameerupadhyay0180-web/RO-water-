import {
  Check,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  CartItem,
  Order,
  PaymentMode,
  PlantConfig,
  Product,
  UserProfile,
} from '../types';
import {
  calculateBill,
  formatINR,
  type BillCalculation,
} from '../utils/billing';
import { validateProfileInput } from '../utils/validation';
import {
  buildWhatsAppBookingMessage,
  createWhatsAppUrl,
} from '../utils/whatsapp';
import type { Offer } from '../types';

interface OrderDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  products: Product[];
  offers: Offer[];
  config: PlantConfig;
  profile: UserProfile | null;
  isSignedIn: boolean;
  previousPendingBill: number;
  lastSavedOrder: Order | null;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemoveItem: (productId: string) => void;
  onUpdateLabel: (productId: string, label: string) => void;
  onClearCart: () => void;
  onSubmitOrder: (payload: {
    shopName: string;
    mobile: string;
    deliveryLocation: string;
    areaZone: string;
    paymentMode: PaymentMode;
    notes: string;
    bill: BillCalculation;
  }) => Promise<Order | null>;
  onSignIn: () => void;
  onResetLastOrder: () => void;
}

export function OrderDrawer({
  open,
  onClose,
  cart,
  products,
  offers,
  config,
  profile,
  isSignedIn,
  previousPendingBill,
  lastSavedOrder,
  onUpdateQty,
  onRemoveItem,
  onUpdateLabel,
  onClearCart,
  onSubmitOrder,
  onSignIn,
  onResetLastOrder,
}: OrderDrawerProps) {
  const [shopName, setShopName] = useState(profile?.shopName ?? '');
  const [mobile, setMobile] = useState(profile?.mobile ?? '');
  const [deliveryLocation, setDeliveryLocation] = useState(
    profile?.deliveryLocation ?? ''
  );
  const [areaZone, setAreaZone] = useState(
    profile?.areaZone ?? config.serviceableAreas[0] ?? ''
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('cod_upi');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (profile) {
      setShopName(profile.shopName || '');
      setMobile(profile.mobile || '');
      setDeliveryLocation(profile.deliveryLocation || '');
      setAreaZone(profile.areaZone || config.serviceableAreas[0] || '');
    }
  }, [profile, config.serviceableAreas]);

  if (!open) return null;

  const bill = calculateBill(cart, products, offers, config);

  const whatsappMessage = lastSavedOrder
    ? buildWhatsAppBookingMessage({
        plantName: config.plantName,
        orderCode: lastSavedOrder.orderCode,
        shopName: lastSavedOrder.shopName,
        mobile: lastSavedOrder.mobile,
        deliveryLocation: lastSavedOrder.deliveryLocation,
        areaZone: lastSavedOrder.areaZone,
        items: lastSavedOrder.items,
        subtotal: lastSavedOrder.subtotal,
        discountAmount: lastSavedOrder.discountAmount,
        appliedOfferTitle: lastSavedOrder.appliedOfferTitle,
        deliveryFee: lastSavedOrder.deliveryFee,
        totalAmount: lastSavedOrder.totalAmount,
        paymentMode: lastSavedOrder.paymentMode,
        previousPendingBill,
        notes: lastSavedOrder.notes,
      })
    : buildWhatsAppBookingMessage({
        plantName: config.plantName,
        shopName: shopName.trim(),
        mobile: mobile.trim(),
        deliveryLocation: deliveryLocation.trim(),
        areaZone,
        items: bill.items,
        subtotal: bill.subtotal,
        discountAmount: bill.discountAmount,
        appliedOfferTitle: bill.appliedOfferTitle,
        deliveryFee: bill.deliveryFee,
        totalAmount: bill.totalAmount,
        paymentMode,
        previousPendingBill: isSignedIn ? previousPendingBill : 0,
        notes,
      });

  const whatsappUrl = createWhatsAppUrl(config.whatsappNumber, whatsappMessage);

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard might be blocked in sandboxed iframe
    }
  };

  const handleConfirm = async () => {
    setFormError(null);
    if (!config.isAcceptingOrders) {
      setFormError(
        config.pauseReason || 'The plant is temporarily paused and not accepting new bookings.'
      );
      return;
    }
    if (bill.items.length === 0) {
      setFormError('Add at least one water item before placing your order.');
      return;
    }
    const validationErr = validateProfileInput({
      shopName,
      mobile,
      deliveryLocation,
    });
    if (validationErr) {
      setFormError(validationErr);
      return;
    }
    if (!isSignedIn) {
      setFormError('Please sign in with Google to save this order to your live ledger, or send directly via WhatsApp below.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitOrder({
        shopName: shopName.trim(),
        mobile: mobile.trim(),
        deliveryLocation: deliveryLocation.trim(),
        areaZone,
        paymentMode,
        notes: notes.trim(),
        bill,
      });
      setNotes('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not save order. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F1D2B]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Order summary and checkout"
    >
      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative w-full max-w-lg bg-white h-full shadow-2xl flex flex-col border-l border-[#DCE4EC]">
        <div className="px-6 py-4 border-b border-[#DCE4EC] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#0F1D2B]">
              {lastSavedOrder ? `Order ${lastSavedOrder.orderCode} Saved` : 'Your Water Order'}
            </h2>
            <p className="text-xs text-[#4E6275]">
              {lastSavedOrder
                ? 'Send this booking summary directly to the plant on WhatsApp.'
                : `${bill.totalUnits} total units selected`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order drawer"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-[#4E6275] hover:bg-[#EEF3F7] hover:text-[#0F1D2B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {lastSavedOrder ? (
            <div className="space-y-5">
              <div className="bg-[#F0F7F4] border border-[#CBE4D5] rounded-xl p-4">
                <p className="text-sm font-semibold text-[#14532D]">
                  Order confirmed in your account ledger
                </p>
                <p className="mt-1 text-xs text-[#166534] leading-relaxed">
                  Order <span className="font-mono font-semibold">{lastSavedOrder.orderCode}</span> for{' '}
                  {lastSavedOrder.shopName} has been recorded as Pending ({formatINR(lastSavedOrder.totalAmount)}).
                </p>
              </div>

              <div className="border border-[#DCE4EC] rounded-xl p-4 space-y-2 text-sm">
                {lastSavedOrder.items.map((item) => (
                  <div key={item.productId} className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-[#0F1D2B]">
                        {item.name} × {item.qty}
                      </p>
                      {item.customLabelText && (
                        <p className="text-xs text-[#4E6275]">
                          Label: {item.customLabelText}
                        </p>
                      )}
                    </div>
                    <span className="font-mono tabular-nums text-[#0F1D2B]">
                      {formatINR(item.lineTotal)}
                    </span>
                  </div>
                ))}
                <div className="pt-2 mt-2 border-t border-[#E6EDF3] flex justify-between font-semibold">
                  <span>Total Bill</span>
                  <span className="font-mono tabular-nums">
                    {formatINR(lastSavedOrder.totalAmount)}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-11 px-5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Send on WhatsApp
                </a>

                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="w-full h-10 px-4 rounded-lg border border-[#CFD9E3] bg-white hover:bg-[#F7F9FB] text-sm font-medium text-[#0F1D2B] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4 text-[#15803D]" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Summary Copied' : 'Copy Booking Summary'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onResetLastOrder();
                    onClose();
                  }}
                  className="w-full h-10 px-4 rounded-lg text-sm font-medium text-[#0B5E8E] hover:bg-[#EEF5FA] transition-colors cursor-pointer"
                >
                  Place Another Order
                </button>
              </div>
            </div>
          ) : bill.items.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-base font-medium text-[#0F1D2B]">
                Your order tray is empty
              </p>
              <p className="mt-1.5 text-sm text-[#4E6275]">
                Select Water Pouches, 1L Bottles, 20L Jars, or Custom Label Bottles from the catalog.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 px-5 py-2.5 text-sm font-medium text-white bg-[#0B5E8E] rounded-lg hover:bg-[#084970] cursor-pointer"
              >
                Browse Water Catalog
              </button>
            </div>
          ) : (
            <>
              {/* Itemized List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#0F1D2B]">Items</h3>
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="text-xs text-[#4E6275] hover:text-[#B91C1C] cursor-pointer"
                  >
                    Clear all
                  </button>
                </div>

                {bill.items.map((item) => {
                  const product = products.find((p) => p.id === item.productId);
                  return (
                    <div
                      key={item.productId}
                      className="pb-3 border-b border-[#E6EDF3] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#0F1D2B]">
                            {item.name}
                          </p>
                          <p className="text-xs text-[#4E6275]">
                            {formatINR(item.unitPrice)} · {item.unitLabel}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-sm font-semibold text-[#0F1D2B] shrink-0">
                          {formatINR(item.lineTotal)}
                        </span>
                      </div>

                      {product?.supportsCustomLabel && (
                        <input
                          type="text"
                          maxLength={80}
                          value={item.customLabelText ?? ''}
                          onChange={(e) => onUpdateLabel(item.productId, e.target.value)}
                          placeholder="Custom hotel/shop label name"
                          aria-label={`Custom label name for ${item.name}`}
                          className="w-full px-3 py-1.5 text-xs text-[#0F1D2B] bg-[#F7F9FB] border border-[#CFD9E3] rounded-md focus:outline-none focus:border-[#0B5E8E]"
                        />
                      )}

                      <div className="flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#CFD9E3] rounded-md bg-[#F7F9FB]">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(
                                item.productId,
                                Math.max(product?.minQty ?? 1, item.qty - 1)
                              )
                            }
                            aria-label={`Decrease ${item.name}`}
                            className="w-8 h-8 flex items-center justify-center text-[#334659] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-10 text-center font-mono tabular-nums text-xs font-medium">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, item.qty + 1)}
                            aria-label={`Increase ${item.name}`}
                            className="w-8 h-8 flex items-center justify-center text-[#334659] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.productId)}
                          aria-label={`Remove ${item.name}`}
                          className="p-1.5 text-[#5B7083] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Delivery Details */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#0F1D2B]">
                  Delivery Details ({config.deliveryRadius} area)
                </h3>

                <div>
                  <label
                    htmlFor="order-shop-name"
                    className="block text-xs font-medium text-[#334659] mb-1"
                  >
                    Shop / Hotel / Customer Name
                  </label>
                  <input
                    id="order-shop-name"
                    type="text"
                    maxLength={100}
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g. Bharat General Store"
                    className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5E8E]/30 focus:border-[#0B5E8E]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="order-mobile"
                      className="block text-xs font-medium text-[#334659] mb-1"
                    >
                      Mobile Number
                    </label>
                    <input
                      id="order-mobile"
                      type="tel"
                      maxLength={16}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full px-3 py-2 text-sm font-mono bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5E8E]/30 focus:border-[#0B5E8E]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="order-zone"
                      className="block text-xs font-medium text-[#334659] mb-1"
                    >
                      Delivery Area
                    </label>
                    <select
                      id="order-zone"
                      value={areaZone}
                      onChange={(e) => setAreaZone(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5E8E]/30 focus:border-[#0B5E8E]"
                    >
                      {config.serviceableAreas.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                      <option value="Other (within 5–10 km)">
                        Other (within 5–10 km)
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="order-location"
                    className="block text-xs font-medium text-[#334659] mb-1"
                  >
                    Delivery Location &amp; Landmark
                  </label>
                  <input
                    id="order-location"
                    type="text"
                    maxLength={240}
                    value={deliveryLocation}
                    onChange={(e) => setDeliveryLocation(e.target.value)}
                    placeholder="Shop number, street, near landmark"
                    className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5E8E]/30 focus:border-[#0B5E8E]"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#334659] mb-1.5">
                    Payment Preference
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMode('cod_upi')}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        paymentMode === 'cod_upi'
                          ? 'bg-[#EEF5FA] border-[#0B5E8E] text-[#0B5E8E]'
                          : 'bg-white border-[#CFD9E3] text-[#4E6275]'
                      }`}
                    >
                      Cash / UPI on Delivery
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMode('khata_pending')}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        paymentMode === 'khata_pending'
                          ? 'bg-[#EEF5FA] border-[#0B5E8E] text-[#0B5E8E]'
                          : 'bg-white border-[#CFD9E3] text-[#4E6275]'
                      }`}
                    >
                      Monthly Khata / Bill
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="order-notes"
                    className="block text-xs font-medium text-[#334659] mb-1"
                  >
                    Delivery Timing / Instructions (optional)
                  </label>
                  <input
                    id="order-notes"
                    type="text"
                    maxLength={280}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Deliver before 10 AM"
                    className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5E8E]/30 focus:border-[#0B5E8E]"
                  />
                </div>
              </div>

              {/* Bill Summary */}
              <div className="bg-[#F7F9FB] border border-[#DCE4EC] rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#4E6275]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatINR(bill.subtotal)}</span>
                </div>
                {bill.discountAmount > 0 && (
                  <div className="flex justify-between text-[#15803D]">
                    <span>{bill.appliedOfferTitle || 'Offer Discount'}</span>
                    <span className="font-mono tabular-nums">
                      -{formatINR(bill.discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-[#4E6275]">
                  <span>Delivery ({config.deliveryRadius})</span>
                  <span className="font-mono tabular-nums">
                    {bill.deliveryFee > 0 ? formatINR(bill.deliveryFee) : 'FREE'}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#DCE4EC] flex justify-between text-base font-semibold text-[#0F1D2B]">
                  <span>Order Total</span>
                  <span className="font-mono tabular-nums">
                    {formatINR(bill.totalAmount)}
                  </span>
                </div>
                {isSignedIn && previousPendingBill > 0 && (
                  <div className="pt-1 flex justify-between text-xs text-[#92400E]">
                    <span>Existing Pending Bill</span>
                    <span className="font-mono tabular-nums">
                      {formatINR(previousPendingBill)}
                    </span>
                  </div>
                )}
              </div>

              {formError && (
                <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                  {formError}
                </p>
              )}
            </>
          )}
        </div>

        {/* Sticky Drawer Footer */}
        {!lastSavedOrder && bill.items.length > 0 && (
          <div className="px-6 py-4 border-t border-[#DCE4EC] bg-white space-y-2.5">
            {isSignedIn ? (
              <button
                type="button"
                onClick={handleConfirm}
                disabled={submitting || !config.isAcceptingOrders}
                className="w-full h-11 px-5 rounded-lg bg-[#0B5E8E] hover:bg-[#084970] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting
                  ? 'Saving Order...'
                  : `Confirm & Save Order · ${formatINR(bill.totalAmount)}`}
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="w-full h-11 px-5 rounded-lg bg-[#0B5E8E] hover:bg-[#084970] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                Sign In to Save Order &amp; Track Bill
              </button>
            )}

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-10 px-4 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Send on WhatsApp
            </a>
          </div>
        )}
      </aside>
    </div>
  );
}
