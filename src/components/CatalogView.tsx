import { ArrowRight, Droplets, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { HERO_IMAGE_PATH } from '../data/defaults';
import type { CartItem, Offer, PlantConfig, Product } from '../types';
import { formatINR } from '../utils/billing';
import { createWhatsAppUrl } from '../utils/whatsapp';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  config: PlantConfig;
  products: Product[];
  offers: Offer[];
  cart: CartItem[];
  onAddOrUpdate: (productId: string, qty: number, customLabelText: string) => void;
  onOpenOrderDrawer: () => void;
  onGoToLedger: () => void;
  onGoToDelivery: () => void;
}

export function CatalogView({
  config,
  products,
  offers,
  cart,
  onAddOrUpdate,
  onOpenOrderDrawer,
  onGoToLedger,
  onGoToDelivery,
}: CatalogViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const activeOffers = offers.filter((offer) => offer.active);
  const directWhatsAppUrl = createWhatsAppUrl(
    config.whatsappNumber,
    `Hello ${config.plantName}, I would like to book packaged water for delivery within ${config.deliveryRadius}.`
  );

  const sortedProducts = [...products].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="pb-16">
      {/* Slim optional notice / pause bar */}
      {(!config.isAcceptingOrders || config.announcementBanner) && (
        <div
          className={`border-b text-xs sm:text-sm ${
            !config.isAcceptingOrders
              ? 'bg-[#FEF3C7] border-[#FDE68A] text-[#78350F]'
              : 'bg-[#EEF5FA] border-[#D5E3EE] text-[#0F3D5E]'
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[36px] py-1.5 flex items-center justify-center text-center">
            {!config.isAcceptingOrders
              ? `Orders temporarily paused: ${
                  config.pauseReason || 'Plant maintenance in progress.'
                }`
              : config.announcementBanner}
          </div>
        </div>
      )}

      {/* Hero Split — balanced items-stretch 2-column layout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-14 sm:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Copy Column */}
          <div className="lg:col-span-5 flex flex-col justify-center py-2 lg:py-6">
            <p className="text-xs sm:text-sm font-medium text-[#0B5E8E]">
              {config.experienceYears}+ Years of Pure Supply · {config.deliveryRadius} Local Delivery
            </p>
            <h1
              className="mt-3 text-[#0F1D2B] font-semibold tracking-tight leading-[1.09]"
              style={{
                fontSize: 'clamp(2.05rem, 3.15vw, 2.95rem)',
                textWrap: 'balance',
              }}
            >
              Fresh Packaged Water, Delivered Direct from Our Plant.
            </h1>
            <p className="mt-4 text-base text-[#4E6275] leading-relaxed max-w-lg">
              Trusted daily water supply for local shops, hotels, events, and homes. Owned by{' '}
              <span className="font-medium text-[#0F1D2B]">{config.ownerName}</span> with site control by{' '}
              <span className="font-medium text-[#0F1D2B]">{config.siteControllerName}</span>.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <a
                href="#water-catalog"
                className="px-6 py-3 text-sm font-medium text-white bg-[#0B5E8E] rounded-lg hover:bg-[#084970] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                Order Water
                <ArrowRight className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={onGoToLedger}
                className="px-2 py-2 text-sm font-medium text-[#0F1D2B] hover:text-[#0B5E8E] underline underline-offset-4 decoration-[#BFD0DE] hover:decoration-[#0B5E8E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Check Pending Bill
              </button>
            </div>
          </div>

          {/* Right Media Column */}
          <div className="lg:col-span-7 relative min-h-[260px] sm:min-h-[360px] lg:min-h-[440px] rounded-2xl overflow-hidden bg-[#E5ECF2] border border-[#DCE4EC]">
            {!heroImgFailed ? (
              <img
                src={HERO_IMAGE_PATH}
                alt="Amrit Kailash packaged drinking water bottling line with 1L bottles and 20L jars"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover lg:h-full"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#DCEAF5] to-[#B7CFE2] flex flex-col items-center justify-center p-10 text-center">
                <Droplets className="w-12 h-12 text-[#0B5E8E]" />
                <p className="mt-3 text-lg font-semibold text-[#0F1D2B]">
                  {config.plantName} Water Plant
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Full-width 4-column heritage & live supply strip below hero split */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 border border-[#DCE4EC] rounded-xl bg-white divide-y lg:divide-y-0 lg:divide-x divide-[#DCE4EC]">
          <div className="p-5">
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F1D2B]">
              {config.experienceYears}+ Years
            </p>
            <p className="mt-1 text-xs text-[#4E6275]">Established local water plant</p>
          </div>
          <div className="p-5">
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F1D2B]">
              {config.deliveryRadius}
            </p>
            <p className="mt-1 text-xs text-[#4E6275]">Direct daily delivery area</p>
          </div>
          <div className="p-5">
            <p
              className={`text-xl font-semibold ${
                config.isAcceptingOrders ? 'text-[#15803D]' : 'text-[#B45309]'
              }`}
            >
              {config.isAcceptingOrders ? 'Open Today' : 'Orders Paused'}
            </p>
            <p className="mt-1 text-xs text-[#4E6275]">{config.operatingHours}</p>
          </div>
          <div className="p-5">
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F1D2B]">
              {formatINR(config.freeDeliveryThreshold)}
            </p>
            <p className="mt-1 text-xs text-[#4E6275]">Free delivery threshold</p>
          </div>
        </div>
      </section>

      {/* Product Catalog Grid */}
      <section
        id="water-catalog"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 sm:pb-16 scroll-mt-20"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE4EC]">
          <div>
            <p className="text-xs font-medium text-[#0B5E8E]">Live Plant Rate Card</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-semibold text-[#0F1D2B] tracking-tight">
              Order Packaged Drinking Water
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#4E6275]">
            <span>{sortedProducts.length} supply formats</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenOrderDrawer}
              className="font-medium text-[#0B5E8E] hover:underline cursor-pointer"
            >
              Open Order Summary ({cart.reduce((sum, item) => sum + item.qty, 0)} units)
            </button>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {sortedProducts.map((product) => {
            const existing = cart.find((item) => item.productId === product.id);
            const matchedOffer = activeOffers.find(
              (offer) => offer.applicableProductId === product.id
            );
            return (
              <ProductCard
                key={product.id}
                product={product}
                cartQty={existing?.qty ?? 0}
                customLabelText={existing?.customLabelText ?? ''}
                activeOffer={matchedOffer}
                plantAcceptingOrders={config.isAcceptingOrders}
                onAddOrUpdate={onAddOrUpdate}
              />
            );
          })}
        </div>

        {activeOffers.length > 0 && (
          <div className="mt-8 pt-5 border-t border-[#DCE4EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#4E6275]">
            <p>
              <span className="font-semibold text-[#0F1D2B]">Active offers:</span>{' '}
              {activeOffers
                .map((offer) => `${offer.title} (${offer.description})`)
                .join(' · ')}
            </p>
            <span className="text-xs whitespace-nowrap shrink-0">
              Applied automatically at checkout
            </span>
          </div>
        )}
      </section>

      {/* Concise Heritage & Direct WhatsApp Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-[#DCE4EC] rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <p className="text-xs font-medium text-[#0B5E8E]">
              Local Plant Assurance · {config.deliveryRadius} Zone
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#0F1D2B] tracking-tight">
              Simple Daily Booking &amp; Transparent Khata Billing
            </h2>
            <p className="text-sm sm:text-base text-[#4E6275] leading-relaxed max-w-2xl">
              Save your shop name, mobile number, and delivery location once. Place orders anytime for pouches, 1L bottles, 20L jars, or custom-labeled hospitality bottles, track your pending bill balance online, and send the full order summary straight to the plant on WhatsApp.
            </p>
          </div>
          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3">
            <a
              href={directWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-11 px-5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Send on WhatsApp
            </a>
            <button
              type="button"
              onClick={onGoToDelivery}
              className="w-full h-11 px-5 rounded-lg border border-[#CFD9E3] bg-[#F7F9FB] hover:bg-[#EEF3F7] text-[#0F1D2B] text-sm font-medium transition-colors cursor-pointer"
            >
              View {config.deliveryRadius} Delivery Areas
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
