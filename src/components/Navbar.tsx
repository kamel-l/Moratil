import React from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  Cloud,
  CloudOff,
  GraduationCap,
  HardDrive,
  House,
  Loader2,
} from 'lucide-react';
import type { AppTab } from '../types/quran';
import type { ProgressSyncStatus } from '../services/storageService';
import { cn } from '../utils/cn';

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof House }[] = [
  { id: 'home', label: 'الرئيسية', icon: House },
  { id: 'quran', label: 'المصحف', icon: BookOpen },
  { id: 'memorize', label: 'وضع الحفظ', icon: GraduationCap },
  { id: 'revision', label: 'خطط المراجعة والتثبيت', icon: CalendarClock },
  { id: 'stats', label: 'إحصائيات الأداء', icon: BarChart3 },
];

interface NavbarProps {
  currentTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  syncStatus: ProgressSyncStatus;
  syncErrorMessage: string | null;
  onRetrySync: () => void;
}

const SYNC_LABELS: Record<ProgressSyncStatus, string> = {
  local: 'محفوظ على الجهاز',
  syncing: 'جارٍ المزامنة',
  synced: 'محفوظ في السحابة',
  error: 'تعذرت المزامنة',
};

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  syncStatus,
  syncErrorMessage,
  onRetrySync,
}) => {
  const SyncIcon =
    syncStatus === 'syncing'
      ? Loader2
      : syncStatus === 'error'
        ? CloudOff
        : syncStatus === 'local'
          ? HardDrive
          : Cloud;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-jade-950/85 shadow-[0_8px_24px_rgba(0,0,0,0.35)] backdrop-blur-xl text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* شارة المزامنة على الشاشات الكبيرة فقط؛ الهاتف يعرض التبويبات وحدها */}
        <div className="no-scrollbar hidden items-center gap-2 overflow-x-auto py-2 md:flex">
          <button
            type="button"
            onClick={syncStatus === 'error' ? onRetrySync : undefined}
            disabled={syncStatus !== 'error'}
            title={
              syncStatus === 'error'
                ? `${syncErrorMessage ?? SYNC_LABELS.error} — انقر لإعادة المحاولة`
                : SYNC_LABELS[syncStatus]
            }
            className={cn(
              'flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400',
              syncStatus === 'error'
                ? 'cursor-pointer border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                : 'border-white/10 bg-white/5 text-jade-100/70',
            )}
          >
            <SyncIcon
              className={cn('h-3.5 w-3.5 shrink-0', syncStatus === 'syncing' && 'animate-spin')}
            />
            <span>{SYNC_LABELS[syncStatus]}</span>
          </button>
        </div>

        <nav
          aria-label="التنقل الرئيسي"
          className="no-scrollbar flex snap-x snap-mandatory items-center gap-1 overflow-x-auto py-2 md:border-t md:border-white/10"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'relative flex shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 sm:px-4 sm:text-sm cursor-pointer',
                  isActive
                    ? 'bg-gold-400 text-jade-950 font-bold shadow-sm shadow-gold-500/20 after:absolute after:bottom-1 after:left-1/2 after:h-0.5 after:w-5 after:-translate-x-1/2 after:rounded-full after:bg-jade-950'
                    : 'text-jade-100/75 hover:bg-white/10 hover:text-white',
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive ? 'text-jade-950' : 'text-jade-200/70',
                  )}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
