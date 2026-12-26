export const PHONE_REGEX = /^[0-9+\-\s]{10,16}$/;
export const ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

export const FIELD_LIMITS = {
  plantName: 80,
  ownerName: 80,
  siteControllerName: 80,
  phone: 16,
  deliveryRadius: 40,
  operatingHours: 80,
  plantAddress: 200,
  bannerText: 180,
  productName: 80,
  unitLabel: 60,
  productDescription: 260,
  offerTitle: 80,
  offerDescription: 200,
  shopName: 100,
  deliveryLocation: 240,
  areaZone: 80,
  notes: 280,
  customLabelText: 80,
  maxAreas: 25,
  maxItemsPerOrder: 10,
} as const;

export function validateProfileInput(input: {
  shopName: string;
  mobile: string;
  deliveryLocation: string;
}): string | null {
  const shopName = input.shopName.trim();
  const mobile = input.mobile.trim();
  const deliveryLocation = input.deliveryLocation.trim();

  if (shopName.length < 2 || shopName.length > FIELD_LIMITS.shopName) {
    return 'Enter your shop, hotel, or customer name (2–100 characters).';
  }
  if (!PHONE_REGEX.test(mobile)) {
    return 'Enter a valid 10-digit mobile number.';
  }
  if (
    deliveryLocation.length < 4 ||
    deliveryLocation.length > FIELD_LIMITS.deliveryLocation
  ) {
    return 'Enter a full delivery address or landmark (4–240 characters).';
  }
  return null;
}

export function validatePhone(phone: string): boolean {
  return PHONE_REGEX.test(phone.trim());
}

export function sanitizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}
