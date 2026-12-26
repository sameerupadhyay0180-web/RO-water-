import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { AppView } from '../types';

interface HeaderProps {
  plantName: string;
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  isSignedIn: boolean;
  isAdmin: boolean;
  accountLabel: string;
  onAccountClick: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'catalog', label: 'Catalog' },
  { id: 'ledger', label: 'Ledger' },
  { id: 'delivery', label: 'Delivery' },
  { id: 'admin', label: 'Admin' },
];

export function Header({
  plantName,
  activeView,
  onNavigate,
  isSignedIn,
  isAdmin,
  accountLabel,
  onAccountClick,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNavItems = NAV_ITEMS.filter((item) =>
    item.id === 'admin' ? isAdmin || activeView === 'admin' || !isSignedIn : true
  );

  const handleSelect = (view: AppView) => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#DCE4EC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('catalog')}
          className="text-xl font-bold tracking-tight text-[#0F1D2B] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5E8E] rounded-sm"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {plantName}
        </button>

        {/* Zone 2: 4 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {visibleNavItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5E8E] rounded-sm ${
                  isActive
                    ? 'text-[#0B5E8E]'
                    : 'text-[#4E6275] hover:text-[#0F1D2B]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#0B5E8E]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onAccountClick}
            className="hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-[#0B5E8E] rounded-lg hover:bg-[#084970] transition-colors whitespace-nowrap shrink-0 max-w-[180px] truncate cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5E8E] focus-visible:ring-offset-2"
          >
            {isSignedIn ? accountLabel : 'Sign In'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#0F1D2B] hover:bg-[#EEF3F7] rounded-lg transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden bg-white border-t border-[#DCE4EC] px-4 py-3 space-y-1"
        >
          {visibleNavItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#EEF5FA] text-[#0B5E8E]'
                    : 'text-[#334659] hover:bg-[#F3F6F9]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-[#EEF2F6]">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onAccountClick();
              }}
              className="w-full px-4 py-2.5 text-sm font-medium text-white bg-[#0B5E8E] rounded-lg hover:bg-[#084970] transition-colors cursor-pointer"
            >
              {isSignedIn ? accountLabel : 'Sign In with Google'}
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
