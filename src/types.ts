export type ProductCategory = 'pouches' | 'bottles' | 'jars' | 'custom';

export type DiscountType = 'percent' | 'flat';

export type PaymentMode = 'cod_upi' | 'khata_pending';

export type PaymentStatus = 'unpaid' | 'partial' | 'paid';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export interface PlantConfig {
  plantName: string;
  ownerName: string;
  siteControllerName: string;
  whatsappNumber: string;
  contactPhone: string;
  deliveryRadius: string;
  operatingHours: string;
  plantAddress: string;
  experienceYears: number;
  isAcceptingOrders: boolean;
  pauseReason: string;
  announcementBanner: string;
  freeDeliveryThreshold: number;
  deliveryCharge: number;
  serviceableAreas: string[];
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  unitLabel: string;
  unitPrice: number;
  minQty: number;
  description: string;
  imagePath: string;
  available: boolean;
  supportsCustomLabel: boolean;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface Offer {
  id: string;
  title: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number;
  minQuantity: number;
  applicableProductId: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  shopName: string;
  mobile: string;
  deliveryLocation: string;
  areaZone: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  productId: string;
  name: string;
  unitLabel: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  customLabelText?: string;
}

export interface Order {
  id: string;
  orderCode: string;
  customerId: string;
  customerEmail: string;
  shopName: string;
  mobile: string;
  deliveryLocation: string;
  areaZone: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  appliedOfferTitle: string;
  deliveryFee: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  paymentMode: PaymentMode;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  notes: string;
  adminNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  qty: number;
  customLabelText: string;
}

export type AppView = 'catalog' | 'ledger' | 'delivery' | 'admin';
