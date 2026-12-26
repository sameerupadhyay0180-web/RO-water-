import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBill,
  computeLedgerSummary,
  derivePaymentStatus,
  formatINR,
} from './billing';
import {
  buildWhatsAppBookingMessage,
  createWhatsAppUrl,
  normalizeWhatsAppPhone,
} from './whatsapp';
import { validateProfileInput } from './validation';
import { DEFAULT_OFFERS, DEFAULT_PLANT_CONFIG, DEFAULT_PRODUCTS } from '../data/defaults';
import type { Order } from '../types';

test('calculateBill computes subtotal, bulk jar offer, and free delivery threshold', () => {
  const bill = calculateBill(
    [
      { productId: 'jars-20l', qty: 10, customLabelText: '' },
      { productId: 'bottles-1l', qty: 6, customLabelText: '' },
    ],
    DEFAULT_PRODUCTS,
    DEFAULT_OFFERS,
    DEFAULT_PLANT_CONFIG
  );

  // 10 * 35 = 350, 6 * 130 = 780 => subtotal 1130
  assert.equal(bill.subtotal, 1130);
  // Bulk jar offer gives Rs 50 flat off for >= 10 jars
  assert.equal(bill.discountAmount, 50);
  assert.equal(bill.appliedOfferTitle, 'Bulk 20L Jar Rate');
  // 1130 - 50 = 1080 >= 1000 threshold => FREE delivery
  assert.equal(bill.deliveryFee, 0);
  assert.equal(bill.totalAmount, 1080);
  assert.equal(bill.totalUnits, 16);
});

test('calculateBill applies delivery charge below threshold and preserves custom label text', () => {
  const bill = calculateBill(
    [
      {
        productId: 'custom-label-bottles',
        qty: 5,
        customLabelText: 'Hotel Kailash Grand',
      },
    ],
    DEFAULT_PRODUCTS,
    [],
    DEFAULT_PLANT_CONFIG
  );

  assert.equal(bill.subtotal, 825);
  assert.equal(bill.discountAmount, 0);
  assert.equal(bill.deliveryFee, 40);
  assert.equal(bill.totalAmount, 865);
  assert.equal(bill.items[0].customLabelText, 'Hotel Kailash Grand');
});

test('derivePaymentStatus correctly classifies unpaid, partial, and paid', () => {
  assert.equal(derivePaymentStatus(1000, 0), 'unpaid');
  assert.equal(derivePaymentStatus(1000, 400), 'partial');
  assert.equal(derivePaymentStatus(1000, 1000), 'paid');
  assert.equal(derivePaymentStatus(1000, 1200), 'paid');
});

test('computeLedgerSummary ignores cancelled orders in pending bill and total supply', () => {
  const orders: Order[] = [
    {
      id: '1',
      orderCode: 'AK-1',
      customerId: 'u1',
      customerEmail: 'a@example.com',
      shopName: 'Shop A',
      mobile: '9876543210',
      deliveryLocation: 'Main Road',
      areaZone: 'Main Market',
      items: [],
      subtotal: 500,
      discountAmount: 0,
      appliedOfferTitle: '',
      deliveryFee: 0,
      totalAmount: 500,
      amountPaid: 200,
      balanceDue: 300,
      paymentMode: 'khata_pending',
      paymentStatus: 'partial',
      orderStatus: 'delivered',
      notes: '',
      adminNotes: '',
    },
    {
      id: '2',
      orderCode: 'AK-2',
      customerId: 'u1',
      customerEmail: 'a@example.com',
      shopName: 'Shop A',
      mobile: '9876543210',
      deliveryLocation: 'Main Road',
      areaZone: 'Main Market',
      items: [],
      subtotal: 1000,
      discountAmount: 0,
      appliedOfferTitle: '',
      deliveryFee: 0,
      totalAmount: 1000,
      amountPaid: 0,
      balanceDue: 1000,
      paymentMode: 'cod_upi',
      paymentStatus: 'unpaid',
      orderStatus: 'cancelled',
      notes: '',
      adminNotes: '',
    },
  ];

  const summary = computeLedgerSummary(orders);
  assert.equal(summary.totalSupplyBilled, 500);
  assert.equal(summary.totalPaid, 200);
  assert.equal(summary.pendingBill, 300);
  assert.equal(summary.deliveredOrders, 1);
  assert.equal(summary.totalOrders, 2);
});

test('WhatsApp phone normalization and booking summary contain all required fields', () => {
  assert.equal(normalizeWhatsAppPhone('98765-43210'), '919876543210');
  assert.equal(normalizeWhatsAppPhone('+91 98765 43210'), '919876543210');

  const msg = buildWhatsAppBookingMessage({
    plantName: 'Amrit Kailash',
    orderCode: 'AK-261226-ABCD',
    shopName: 'Sharma Tea Stall',
    mobile: '9876543210',
    deliveryLocation: 'Near Bus Stand Gate 2',
    areaZone: 'Main Market & Bus Stand',
    items: [
      {
        productId: 'custom-label-bottles',
        name: 'Custom Hotel/Shop Label Bottles',
        unitLabel: 'Case of 12 bottles',
        qty: 5,
        unitPrice: 165,
        lineTotal: 825,
        customLabelText: 'Sharma Residency',
      },
    ],
    subtotal: 825,
    discountAmount: 0,
    deliveryFee: 40,
    totalAmount: 865,
    paymentMode: 'khata_pending',
    previousPendingBill: 300,
  });

  assert.match(msg, /AK-261226-ABCD/);
  assert.match(msg, /Sharma Tea Stall/);
  assert.match(msg, /Sharma Residency/);
  assert.match(msg, /₹865/);
  assert.match(msg, /Combined Due Balance: ₹1,165/);

  const url = createWhatsAppUrl('9876543210', msg);
  assert.ok(url.startsWith('https://wa.me/919876543210?text='));
  assert.equal(formatINR(1165), '₹1,165');
});

test('validateProfileInput rejects invalid phone and short shop names', () => {
  assert.ok(
    validateProfileInput({
      shopName: 'A',
      mobile: '9876543210',
      deliveryLocation: 'Near Market Chowk',
    })
  );
  assert.ok(
    validateProfileInput({
      shopName: 'Gupta General Store',
      mobile: '12345',
      deliveryLocation: 'Near Market Chowk',
    })
  );
  assert.equal(
    validateProfileInput({
      shopName: 'Gupta General Store',
      mobile: '9876543210',
      deliveryLocation: 'Near Market Chowk, Shop 4',
    }),
    null
  );
});
