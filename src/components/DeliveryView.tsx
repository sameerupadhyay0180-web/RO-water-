import { Clock, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { PlantConfig } from '../types';
import { formatINR } from '../utils/billing';
import { createWhatsAppUrl } from '../utils/whatsapp';

interface DeliveryViewProps {
  config: PlantConfig;
  onGoToCatalog: () => void;
}

export function DeliveryView({ config, onGoToCatalog }: DeliveryViewProps) {
  const inquiryUrl = createWhatsAppUrl(
    config.whatsappNumber,
    `Hello ${config.plantName}, I would like to confirm water delivery availability in my area (${config.deliveryRadius}).`
  );

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="max-w-2xl">
        <p className="text-xs font-medium text-[#0B5E8E]">
          Local Coverage · {config.deliveryRadius} Radius
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-semibold text-[#0F1D2B] tracking-tight">
          Direct Plant Dispatch &amp; Daily Routes
        </h1>
        <p className="mt-3 text-base text-[#4E6275] leading-relaxed">
          With {config.experienceYears}+ years serving local shops, hotels, offices, and households, {config.plantName} delivers fresh packaged drinking water directly from the plant floor within a {config.deliveryRadius} radius.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Covered zones */}
        <div className="lg:col-span-7 bg-white border border-[#DCE4EC] rounded-xl p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E6EDF3]">
            <h2 className="text-lg font-semibold text-[#0F1D2B]">
              Serviceable Delivery Locations
            </h2>
            <span className="font-mono tabular-nums text-xs text-[#4E6275]">
              {config.serviceableAreas.length} zones
            </span>
          </div>

          {config.serviceableAreas.length === 0 ? (
            <p className="py-6 text-sm text-[#4E6275]">
              Contact the plant directly on WhatsApp to confirm delivery in your neighborhood.
            </p>
          ) : (
            <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm text-[#2A3F52]">
              {config.serviceableAreas.map((area, index) => (
                <li
                  key={area}
                  className="flex items-baseline gap-2.5 pb-2 border-b border-[#F1F5F8]"
                >
                  <span className="font-mono tabular-nums text-xs text-[#5B7083]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span>{area}</span>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-5 text-xs text-[#4E6275]">
            Free delivery on orders of {formatINR(config.freeDeliveryThreshold)} or above. Standard local delivery fee below threshold: {formatINR(config.deliveryCharge)}.
          </p>
        </div>

        {/* Plant info */}
        <div className="lg:col-span-5 bg-white border border-[#DCE4EC] rounded-xl p-6 sm:p-8 space-y-5">
          <h2 className="text-lg font-semibold text-[#0F1D2B]">
            Plant Operations &amp; Contact
          </h2>

          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#0B5E8E] mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-[#0F1D2B]">Plant Location</p>
                <p className="text-[#4E6275]">{config.plantAddress}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#0B5E8E] mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-[#0F1D2B]">Supply Hours</p>
                <p className="text-[#4E6275]">{config.operatingHours}</p>
                <p className="text-xs text-[#5B7083] mt-0.5">
                  Status: {config.isAcceptingOrders ? 'Open and taking orders' : `Paused — ${config.pauseReason || 'Temporarily closed'}`}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#0B5E8E] mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-[#0F1D2B]">Order Phone &amp; WhatsApp</p>
                <p className="font-mono text-[#4E6275]">{config.contactPhone}</p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E6EDF3] space-y-1 text-xs text-[#4E6275]">
            <p>
              Owner: <span className="font-medium text-[#0F1D2B]">{config.ownerName}</span>
            </p>
            <p>
              Site &amp; Operations Control:{' '}
              <span className="font-medium text-[#0F1D2B]">{config.siteControllerName}</span>
            </p>
            <p className="pt-1">
              For Custom Hotel/Shop Label Bottles, please share your branding name when ordering and allow 2–3 days for first-time label print setup.
            </p>
          </div>

          <div className="pt-2 flex flex-col gap-2.5">
            <a
              href={inquiryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-10 px-4 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Ask About Delivery on WhatsApp
            </a>
            <button
              type="button"
              onClick={onGoToCatalog}
              className="w-full h-10 px-4 rounded-lg bg-[#0B5E8E] hover:bg-[#084970] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Order from Catalog
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
