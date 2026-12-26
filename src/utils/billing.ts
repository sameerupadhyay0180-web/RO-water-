import type {
  CartItem,
  Offer,
  Order,
  OrderItem,
  PaymentStatus,
  PlantConfig,
  Product,
  UserProfile,
} from '../types';

export interface BillCalculation {
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  appliedOfferTitle: string;
  deliveryFee: number;
  totalAmount: number;
  totalUnits: number;
}

export interface LedgerSummary {
  totalSupplyBilled: number;
  totalPaid: number;
  pendingBill: number;
  totalOrders: number;
  activeOrders: number;
  deliveredOrders: number;
}

export interface CustomerAggregate {
  user: UserProfile;
  totalOrders: number;
  totalSupply: number;
  totalPaid: number;
  pendingBill: number;
  lastOrderCode: string;
}

function roundMoney(value: number): number {
  return Math.max(0, Math.round(value));
}

export function buildOrderItems(
  cartItems: CartItem[],
  products: Product[]
): OrderItem[] {
  const productMap = new Map(products.map((product) => [product.id, product]));
  const items: OrderItem[] = [];

  for (const cartItem of cartItems) {
    if (cartItem.qty <= 0) continue;
    const product = productMap.get(cartItem.productId);
    if (!product || !product.available) continue;

    const unitPrice = Math.max(0, Number(product.unitPrice) || 0);
    const qty = Math.min(10000, Math.max(1, Math.floor(cartItem.qty)));
    const trimmedLabel = product.supportsCustomLabel
      ? cartItem.customLabelText.trim().slice(0, 80)
      : '';

    const item: OrderItem = {
      productId: product.id,
      name: product.name,
      unitLabel: product.unitLabel,
      qty,
      unitPrice,
      lineTotal: roundMoney(qty * unitPrice),
    };

    if (trimmedLabel) {
      item.customLabelText = trimmedLabel;
    }
    items.push(item);
  }

  return items;
}

export function calculateOfferDiscount(
  items: OrderItem[],
  subtotal: number,
  offers: Offer[]
): { discountAmount: number; appliedOfferTitle: string } {
  if (subtotal <= 0 || items.length === 0) {
    return { discountAmount: 0, appliedOfferTitle: '' };
  }

  let bestDiscount = 0;
  let bestTitle = '';

  for (const offer of offers) {
    if (!offer.active || offer.discountValue <= 0) continue;

    const scopedItems =
      offer.applicableProductId === 'all'
        ? items
        : items.filter((item) => item.productId === offer.applicableProductId);

    if (scopedItems.length === 0) continue;

    const scopedAmount = scopedItems.reduce(
      (sum, item) => sum + item.lineTotal,
      0
    );
    const scopedQty = scopedItems.reduce((sum, item) => sum + item.qty, 0);

    if (subtotal < offer.minOrderAmount || scopedQty < offer.minQuantity) {
      continue;
    }

    const rawDiscount =
      offer.discountType === 'percent'
        ? (scopedAmount * Math.min(offer.discountValue, 90)) / 100
        : offer.discountValue;

    const cappedDiscount = Math.min(scopedAmount, roundMoney(rawDiscount));
    if (cappedDiscount > bestDiscount) {
      bestDiscount = cappedDiscount;
      bestTitle = offer.title;
    }
  }

  return {
    discountAmount: Math.min(subtotal, bestDiscount),
    appliedOfferTitle: bestTitle,
  };
}

export function calculateBill(
  cartItems: CartItem[],
  products: Product[],
  offers: Offer[],
  config: Pick<PlantConfig, 'freeDeliveryThreshold' | 'deliveryCharge'>
): BillCalculation {
  const items = buildOrderItems(cartItems, products);
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const totalUnits = items.reduce((sum, item) => sum + item.qty, 0);
  const { discountAmount, appliedOfferTitle } = calculateOfferDiscount(
    items,
    subtotal,
    offers
  );
  const netAfterDiscount = Math.max(0, subtotal - discountAmount);
  const deliveryFee =
    items.length === 0
      ? 0
      : config.freeDeliveryThreshold > 0 &&
          netAfterDiscount >= config.freeDeliveryThreshold
        ? 0
        : roundMoney(config.deliveryCharge);
  const totalAmount = roundMoney(netAfterDiscount + deliveryFee);

  return {
    items,
    subtotal: roundMoney(subtotal),
    discountAmount,
    appliedOfferTitle,
    deliveryFee,
    totalAmount,
    totalUnits,
  };
}

export function derivePaymentStatus(
  totalAmount: number,
  amountPaid: number
): PaymentStatus {
  const cleanTotal = roundMoney(totalAmount);
  const cleanPaid = Math.min(cleanTotal, roundMoney(amountPaid));
  if (cleanTotal === 0 || cleanPaid >= cleanTotal) {
    return 'paid';
  }
  if (cleanPaid > 0) {
    return 'partial';
  }
  return 'unpaid';
}

export function computeLedgerSummary(orders: Order[]): LedgerSummary {
  let totalSupplyBilled = 0;
  let totalPaid = 0;
  let pendingBill = 0;
  let activeOrders = 0;
  let deliveredOrders = 0;

  for (const order of orders) {
    if (order.orderStatus === 'cancelled') continue;
    totalSupplyBilled += roundMoney(order.totalAmount);
    totalPaid += roundMoney(order.amountPaid);
    pendingBill += Math.max(0, roundMoney(order.totalAmount - order.amountPaid));
    if (order.orderStatus === 'delivered') {
      deliveredOrders += 1;
    } else {
      activeOrders += 1;
    }
  }

  return {
    totalSupplyBilled,
    totalPaid,
    pendingBill,
    totalOrders: orders.length,
    activeOrders,
    deliveredOrders,
  };
}

export function aggregateCustomerStats(
  users: UserProfile[],
  orders: Order[]
): CustomerAggregate[] {
  const ordersByUid = new Map<string, Order[]>();
  for (const order of orders) {
    const existing = ordersByUid.get(order.customerId) ?? [];
    existing.push(order);
    ordersByUid.set(order.customerId, existing);
  }

  return users
    .map((user) => {
      const userOrders = ordersByUid.get(user.uid) ?? [];
      const summary = computeLedgerSummary(userOrders);
      return {
        user,
        totalOrders: summary.totalOrders,
        totalSupply: summary.totalSupplyBilled,
        totalPaid: summary.totalPaid,
        pendingBill: summary.pendingBill,
        lastOrderCode: userOrders[0]?.orderCode ?? '—',
      };
    })
    .sort((a, b) => b.pendingBill - a.pendingBill || b.totalSupply - a.totalSupply);
}

export function formatINR(amount: number): string {
  return `₹${roundMoney(amount).toLocaleString('en-IN')}`;
}

export function generateOrderCode(now: Date = new Date()): string {
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `AK-${yy}${mm}${dd}-${suffix}`;
}
