import { Check, Droplets, Minus, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Offer, Product } from '../types';
import { formatINR } from '../utils/billing';

interface ProductCardProps {
  product: Product;
  cartQty: number;
  customLabelText: string;
  activeOffer?: Offer;
  plantAcceptingOrders: boolean;
  onAddOrUpdate: (productId: string, qty: number, customLabelText: string) => void;
}

const CATEGORY_LABELS: Record<Product['category'], string> = {
  pouches: 'Daily Pouches',
  bottles: 'Packaged Bottles',
  jars: '20L Dispenser Jar',
  custom: 'Hospitality Branding',
};

export function ProductCard({
  product,
  cartQty,
  customLabelText,
  activeOffer,
  plantAcceptingOrders,
  onAddOrUpdate,
}: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [draftQty, setDraftQty] = useState<number>(
    cartQty > 0 ? cartQty : product.minQty
  );
  const [draftLabel, setDraftLabel] = useState<string>(customLabelText);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    setDraftLabel(customLabelText);
  }, [customLabelText]);

  useEffect(() => {
    if (cartQty > 0) {
      setDraftQty(cartQty);
    }
  }, [cartQty]);

  const isDisabled = !product.available || !plantAcceptingOrders;

  const handleStep = (delta: number) => {
    const next = Math.max(product.minQty, Math.min(10000, draftQty + delta));
    setDraftQty(next);
  };

  const handleAdd = () => {
    if (isDisabled) return;
    const finalQty = Math.max(product.minQty, Math.min(10000, draftQty));
    onAddOrUpdate(product.id, finalQty, product.supportsCustomLabel ? draftLabel : '');
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  return (
    <article className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#BFD0DE]">
      {/* 4:3 Studio Product Photography with CSS Fallback */}
      <div className="relative aspect-[4/3] bg-[#EEF2F6] overflow-hidden">
        {!imgFailed && product.imagePath ? (
          <img
            src={product.imagePath}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#E6EFF6] to-[#CFDCE8] flex flex-col items-center justify-center p-6 text-center">
            <Droplets className="w-10 h-10 text-[#0B5E8E]/70" />
            <span className="mt-2 text-sm font-medium text-[#2A4259]">
              {product.name}
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs text-[#4E6275]">
          <span>{CATEGORY_LABELS[product.category]}</span>
          {!product.available ? (
            <span className="font-medium text-[#B45309]">Out of stock</span>
          ) : product.minQty > 1 ? (
            <span className="font-medium text-[#5B7083]">Min {product.minQty} units</span>
          ) : null}
        </div>

        <h3 className="mt-1.5 text-lg font-semibold text-[#0F1D2B] leading-snug">
          {product.name}
        </h3>

        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-mono tabular-nums text-xl font-semibold text-[#0F1D2B]">
            {formatINR(product.unitPrice)}
          </span>
          <span className="text-xs text-[#4E6275]">{product.unitLabel}</span>
        </div>

        <p className="mt-2.5 text-sm text-[#4E6275] leading-relaxed">
          {product.description}
        </p>

        {activeOffer && (
          <p className="mt-2 text-xs font-medium text-[#0B5E8E]">
            Offer: {activeOffer.description}
          </p>
        )}

        {product.supportsCustomLabel && (
          <div className="mt-3.5">
            <label
              htmlFor={`label-${product.id}`}
              className="block text-xs font-medium text-[#334659] mb-1"
            >
              Hotel or shop name for bottle label
            </label>
            <input
              id={`label-${product.id}`}
              type="text"
              maxLength={80}
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
              placeholder="e.g. Kailash Regency Hotel"
              disabled={isDisabled}
              className="w-full px-3 py-2 text-sm text-[#0F1D2B] bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5E8E]/30 focus:border-[#0B5E8E] disabled:opacity-60"
            />
          </div>
        )}

        <div className="mt-auto pt-4 flex items-center gap-2.5">
          <div className="inline-flex items-center border border-[#CFD9E3] rounded-lg bg-[#F7F9FB] shrink-0">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              disabled={isDisabled || draftQty <= product.minQty}
              aria-label={`Decrease quantity for ${product.name}`}
              className="w-8 h-10 flex items-center justify-center text-[#334659] hover:text-[#0F1D2B] disabled:opacity-40 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <input
              type="number"
              min={product.minQty}
              max={10000}
              aria-label={`Quantity for ${product.name}`}
              value={draftQty}
              onChange={(e) => {
                const parsed = parseInt(e.target.value, 10);
                if (!Number.isNaN(parsed)) {
                  setDraftQty(Math.max(product.minQty, Math.min(10000, parsed)));
                }
              }}
              disabled={isDisabled}
              className="w-10 h-10 text-center font-mono tabular-nums text-sm font-medium text-[#0F1D2B] bg-transparent focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleStep(1)}
              disabled={isDisabled}
              aria-label={`Increase quantity for ${product.name}`}
              className="w-8 h-10 flex items-center justify-center text-[#334659] hover:text-[#0F1D2B] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            disabled={isDisabled}
            className={`flex-1 h-10 px-3 text-sm font-medium rounded-lg transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              justAdded
                ? 'bg-[#15803D] text-white'
                : 'bg-[#0B5E8E] text-white hover:bg-[#084970]'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-4 h-4" />
                Added
              </>
            ) : cartQty > 0 ? (
              `Update (${cartQty})`
            ) : (
              'Add to Order'
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
