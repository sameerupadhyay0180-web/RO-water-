import type { Order, OrderItem, PaymentMode } from '../types';
import { formatINR } from './billing';

export function normalizeWhatsAppPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export interface WhatsAppBookingPayload {
  plantName: string;
  orderCode?: string;
  shopName: string;
  mobile: string;
  deliveryLocation: string;
  areaZone?: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  appliedOfferTitle?: string;
  deliveryFee: number;
  totalAmount: number;
  paymentMode: PaymentMode;
  previousPendingBill?: number;
  notes?: string;
}

export function buildWhatsAppBookingMessage(
  payload: WhatsAppBookingPayload
): string {
  const lines: string[] = [];
  lines.push(`*${payload.plantName} — Water Order Booking*`);
  if (payload.orderCode) {
    lines.push(`Order ID: ${payload.orderCode}`);
  }
  lines.push('');
  lines.push(`Shop / Hotel: ${payload.shopName || 'Not provided'}`);
  lines.push(`Mobile: ${payload.mobile || 'Not provided'}`);
  lines.push(
    `Delivery Location: ${payload.deliveryLocation || 'Not provided'}${
      payload.areaZone ? ` (${payload.areaZone})` : ''
    }`
  );
  lines.push('');
  lines.push('*Order Items:*');
  for (const item of payload.items) {
    const labelSuffix = item.customLabelText
      ? ` [Custom Label: "${item.customLabelText}"]`
      : '';
    lines.push(
      `- ${item.name} x ${item.qty} @ ${formatINR(item.unitPrice)} = ${formatINR(
        item.lineTotal
      )}${labelSuffix}`
    );
  }
  lines.push('');
  lines.push(`Subtotal: ${formatINR(payload.subtotal)}`);
  if (payload.discountAmount > 0) {
    const offerNote = payload.appliedOfferTitle
      ? ` (${payload.appliedOfferTitle})`
      : '';
    lines.push(`Offer Discount: -${formatINR(payload.discountAmount)}${offerNote}`);
  }
  lines.push(
    `Delivery Fee: ${
      payload.deliveryFee > 0 ? formatINR(payload.deliveryFee) : 'FREE'
    }`
  );
  lines.push(`*Total Order Bill: ${formatINR(payload.totalAmount)}*`);
  lines.push(
    `Payment Mode: ${
      payload.paymentMode === 'khata_pending'
        ? 'Monthly Khata / Pending Bill'
        : 'Cash / UPI on Delivery'
    }`
  );
  if (payload.previousPendingBill && payload.previousPendingBill > 0) {
    lines.push(
      `Previous Pending Bill: ${formatINR(payload.previousPendingBill)}`
    );
    lines.push(
      `Combined Due Balance: ${formatINR(
        payload.previousPendingBill + payload.totalAmount
      )}`
    );
  }
  if (payload.notes && payload.notes.trim()) {
    lines.push('');
    lines.push(`Note: ${payload.notes.trim()}`);
  }
  lines.push('');
  lines.push('Please confirm delivery timing. Thank you.');
  return lines.join('\n');
}

export function buildWhatsAppOrderSummaryMessage(
  plantName: string,
  order: Order
): string {
  return buildWhatsAppBookingMessage({
    plantName,
    orderCode: order.orderCode,
    shopName: order.shopName,
    mobile: order.mobile,
    deliveryLocation: order.deliveryLocation,
    areaZone: order.areaZone,
    items: order.items,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount,
    appliedOfferTitle: order.appliedOfferTitle,
    deliveryFee: order.deliveryFee,
    totalAmount: order.totalAmount,
    paymentMode: order.paymentMode,
    notes: order.notes,
  });
}

export function buildWhatsAppStatementMessage(params: {
  plantName: string;
  shopName: string;
  mobile: string;
  pendingBill: number;
  totalSupply: number;
  totalPaid: number;
  totalOrders: number;
}): string {
  return [
    `*${params.plantName} — Account Billing Summary*`,
    '',
    `Shop / Hotel: ${params.shopName}`,
    `Mobile: ${params.mobile}`,
    `Total Orders: ${params.totalOrders}`,
    `Total Supply Billed: ${formatINR(params.totalSupply)}`,
    `Total Paid: ${formatINR(params.totalPaid)}`,
    `*Pending Bill Balance: ${formatINR(params.pendingBill)}*`,
    '',
    'Kindly share payment confirmation or updated ledger statement.',
  ].join('\n');
}

export function createWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeWhatsAppPhone(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
