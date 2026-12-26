import { LogOut, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PlantConfig, UserProfile } from '../types';
import { validateProfileInput } from '../utils/validation';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  userEmail: string;
  userDisplayName: string;
  profile: UserProfile | null;
  config: PlantConfig;
  requiredSetup?: boolean;
  onSave: (input: {
    shopName: string;
    mobile: string;
    deliveryLocation: string;
    areaZone: string;
  }) => Promise<void>;
  onSignOut: () => void;
}

export function ProfileModal({
  open,
  onClose,
  userEmail,
  userDisplayName,
  profile,
  config,
  requiredSetup = false,
  onSave,
  onSignOut,
}: ProfileModalProps) {
  const [shopName, setShopName] = useState(profile?.shopName ?? userDisplayName);
  const [mobile, setMobile] = useState(profile?.mobile ?? '');
  const [deliveryLocation, setDeliveryLocation] = useState(
    profile?.deliveryLocation ?? ''
  );
  const [areaZone, setAreaZone] = useState(
    profile?.areaZone ?? config.serviceableAreas[0] ?? ''
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setShopName(profile?.shopName || userDisplayName || '');
      setMobile(profile?.mobile || '');
      setDeliveryLocation(profile?.deliveryLocation || '');
      setAreaZone(profile?.areaZone || config.serviceableAreas[0] || '');
      setError(null);
    }
  }, [open, profile, userDisplayName, config.serviceableAreas]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateProfileInput({
      shopName,
      mobile,
      deliveryLocation,
    });
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        shopName: shopName.trim(),
        mobile: mobile.trim(),
        deliveryLocation: deliveryLocation.trim(),
        areaZone: areaZone.trim() || config.serviceableAreas[0] || 'Local Area',
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save details. Please retry.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1D2B]/45 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Saved shop and delivery details"
    >
      <div className="w-full max-w-md bg-white border border-[#DCE4EC] rounded-xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DCE4EC] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#0F1D2B]">
              {requiredSetup ? 'Complete Shop Profile' : 'Saved Shop Profile'}
            </h2>
            <p className="text-xs text-[#4E6275] truncate max-w-[280px]">
              {userEmail}
            </p>
          </div>
          {!requiredSetup && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile dialog"
              className="w-9 h-9 flex items-center justify-center rounded-lg text-[#4E6275] hover:bg-[#EEF3F7] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label
              htmlFor="profile-shop"
              className="block text-xs font-medium text-[#334659] mb-1"
            >
              Shop / Hotel / Customer Name
            </label>
            <input
              id="profile-shop"
              type="text"
              required
              maxLength={100}
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="e.g. Kailash Sweet House"
              className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5E8E]/30 focus:border-[#0B5E8E]"
            />
          </div>

          <div>
            <label
              htmlFor="profile-mobile"
              className="block text-xs font-medium text-[#334659] mb-1"
            >
              Mobile Number (WhatsApp preferred)
            </label>
            <input
              id="profile-mobile"
              type="tel"
              required
              maxLength={16}
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full px-3 py-2 text-sm font-mono bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5E8E]/30 focus:border-[#0B5E8E]"
            />
          </div>

          <div>
            <label
              htmlFor="profile-area"
              className="block text-xs font-medium text-[#334659] mb-1"
            >
              Delivery Area Zone ({config.deliveryRadius})
            </label>
            <select
              id="profile-area"
              value={areaZone}
              onChange={(e) => setAreaZone(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5E8E]/30 focus:border-[#0B5E8E]"
            >
              {config.serviceableAreas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
              <option value="Other (within 5–10 km)">Other (within 5–10 km)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="profile-location"
              className="block text-xs font-medium text-[#334659] mb-1"
            >
              Full Delivery Address / Landmark
            </label>
            <textarea
              id="profile-location"
              required
              rows={2}
              maxLength={240}
              value={deliveryLocation}
              onChange={(e) => setDeliveryLocation(e.target.value)}
              placeholder="Shop no., street, landmark for daily supply van"
              className="w-full px-3 py-2 text-sm bg-[#F7F9FB] border border-[#CFD9E3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5E8E]/30 focus:border-[#0B5E8E]"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#B91C1C]">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#4E6275] hover:text-[#B91C1C] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#0B5E8E] rounded-lg hover:bg-[#084970] transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Details'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
