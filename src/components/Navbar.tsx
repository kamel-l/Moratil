import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  Cloud,
  CloudOff,
  Flame,
  GraduationCap,
  HardDrive,
  House,
  Loader2,
  LogIn,
  LogOut,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { AppTab, Riwaya, UserStats } from '../types/quran';
import type { ProgressSyncStatus } from '../services/storageService';
import { cn } from '../utils/cn';

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof House }[] = [
  { id: 'home', label: 'الرئيسية', icon: House },
  { id: 'memorize', label: 'وضع الحفظ', icon: GraduationCap },
  { id: 'revision', label: 'خطط المراجعة والتثبيت', icon: CalendarClock },
  { id: 'stats', label: 'إحصائيات الأداء', icon: BarChart3 },
];

interface NavbarProps {
  userEmail: string | null;
  onSignOut: () => void;
  onOpenLogin: () => void;
  currentTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  stats: UserStats;
  forgottenVersesCount: number;
  onOpenForgottenVerses: () => void;
  onOpenRewards: () => void;
  onToggleAudioPlayer: () => void;
  isAudioPlaying: boolean;
  syncStatus: ProgressSyncStatus;
  syncErrorMessage: string | null;
  onRetrySync: () => void;
  riwaya: Riwaya;
  onRiwayaChange: (riwaya: Riwaya) => void;
}

const SYNC_LABELS: Record<ProgressSyncStatus, string> = {
  local: 'محفوظ على الجهاز',
  syncing: 'جارٍ المزامنة',
  synced: 'محفوظ في السحابة',
  error: 'تعذرت المزامنة',
};

/** Compact stat chips. Rendered on desktop inside the top row and on mobile in their own row. */
function ForgottenChip({ count, onClick }: { count: number; onClick: () => void }) {
  if (count <= 0) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex shrink-0 items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-1.5 py-1.5 text-xs font-medium text-amber-800 transition-all hover:border-amber-400 hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 sm:gap-1.5 sm:px-2.5 cursor-pointer"
      title="تنبيه: آيات تحتاج لمراجعة وتثبيت"
    >
      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 transition-transform group-hover:scale-110" />
      <span className="hidden md:inline">آيات تحتاج تثبيت:</span>
      <span className="rounded-full border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-900">
        {count.toLocaleString('ar-EG')}
      </span>
    </button>
  );
}

function StreakChip({ days }: { days: number }) {
  return (
    <div
      className="flex shrink-0 items-center gap-1 rounded-xl border border-stone-200 bg-white px-2 py-1.5 text-xs font-semibold text-stone-800 sm:gap-1.5 sm:px-3"
      title="أيام الالتزام المتتالية بالحفظ والمراجعة"
    >
      <Flame className="h-4 w-4 shrink-0 fill-amber-500 text-amber-500" />
      <span>{days.toLocaleString('ar-EG')}</span>
      <span className="hidden font-normal text-stone-500 sm:inline">أيام</span>
    </div>
  );
}

function PointsChip({ points, onClick }: { points: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-gold-300 bg-gold-50 px-2 py-1.5 text-xs font-semibold text-gold-800 transition-colors hover:border-gold-400 hover:bg-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 sm:gap-1.5 sm:px-3"
      title="رصيد الحسنات ونقاط الإتقان - انقر لعرض الأوسمة"
    >
      <Sparkles className="h-4 w-4 shrink-0 text-gold-600" />
      <span>{points.toLocaleString('ar-EG')}</span>
      <span className="hidden font-normal text-gold-700/80 sm:inline">حسنة</span>
    </button>
  );
}

export const Navbar: React.FC<NavbarProps> = ({
  userEmail,
  onSignOut,
  onOpenLogin,
  currentTab,
  onSelectTab,
  stats,
  forgottenVersesCount,
  onOpenForgottenVerses,
  onOpenRewards,
  onToggleAudioPlayer,
  isAudioPlaying,
  syncStatus,
  syncErrorMessage,
  onRetrySync,
  riwaya,
  onRiwayaChange,
}) => {
  const SyncIcon =
    syncStatus === 'syncing'
      ? Loader2
      : syncStatus === 'error'
        ? CloudOff
        : syncStatus === 'local'
          ? HardDrive
          : Cloud;

  const syncChip = (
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
          ? 'cursor-pointer border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
          : 'border-stone-200 bg-white text-stone-600',
      )}
    >
      <SyncIcon
        className={cn('h-3.5 w-3.5 shrink-0', syncStatus === 'syncing' && 'animate-spin')}
      />
      <span>{SYNC_LABELS[syncStatus]}</span>
    </button>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-parchment-50/85 shadow-[0_8px_24px_-18px_rgba(90,62,24,0.5)] backdrop-blur-xl text-stone-800">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* الصف الأول: اسم التطبيق ومبدّل الرواية دائمًا ظاهران على كل الشاشات */}
        <div className="flex h-16 items-center justify-between gap-2 sm:h-20 sm:gap-4">
          <button
            type="button"
            className="flex shrink-0 items-center gap-2 rounded-xl text-right focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-400 sm:gap-3 cursor-pointer"
            onClick={() => onSelectTab('home')}
            aria-label="العودة إلى الرئيسية"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gold-400 font-display text-lg font-bold text-jade-950 shadow-lg shadow-gold-500/20 sm:h-11 sm:w-11 sm:text-2xl">
              مُ
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-bold tracking-tight text-jade-950 sm:text-xl">
                  مُرتِّل
                </span>
                <span className="hidden rounded-full border border-gold-300 bg-gold-50 px-2.5 py-0.5 text-[11px] font-semibold text-gold-800 sm:inline-flex">
                  القرآن الذكي
                </span>
              </div>
              <p className="hidden text-[11px] text-stone-500 sm:block">
                تحفيظ ومراجعة القرآن الكريم بالتصحيح الصوتي اللحظي
              </p>
            </div>
          </button>

          <div className="flex min-w-0 items-center gap-1 sm:gap-3">
            {/* الإحصائيات في الصف الأول على الشاشات الكبيرة فقط */}
            <div className="hidden items-center gap-1 md:flex md:gap-3">
              {syncChip}
              <ForgottenChip count={forgottenVersesCount} onClick={onOpenForgottenVerses} />
              <StreakChip days={stats.streakDays} />
              <PointsChip points={stats.points} onClick={onOpenRewards} />
            </div>

            {/* مبدّل الرواية — يبقى دائمًا في الصف الأول */}
            <div
              className="flex shrink-0 items-center rounded-xl border border-stone-200 bg-white p-0.5"
              title="اختيار الرواية: حفص عن عاصم أو ورش عن نافع"
              role="group"
              aria-label="اختيار الرواية"
            >
              <button
                type="button"
                onClick={() => onRiwayaChange('hafs')}
                aria-pressed={riwaya === 'hafs'}
                className={cn(
                  'rounded-lg px-1.5 py-1 text-[11px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-gold-400 cursor-pointer sm:px-2 sm:text-xs',
                  riwaya === 'hafs'
                    ? 'bg-gold-400 text-jade-950 shadow-xs'
                    : 'text-stone-500 hover:text-stone-900',
                )}
              >
                حفص
              </button>
              <button
                type="button"
                onClick={() => onRiwayaChange('warsh')}
                aria-pressed={riwaya === 'warsh'}
                className={cn(
                  'rounded-lg px-1.5 py-1 text-[11px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-gold-400 cursor-pointer sm:px-2 sm:text-xs',
                  riwaya === 'warsh'
                    ? 'bg-gold-400 text-jade-950 shadow-xs'
                    : 'text-stone-500 hover:text-stone-900',
                )}
              >
                ورش
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleAudioPlayer}
              className={cn(
                'flex shrink-0 items-center gap-1 rounded-xl border p-1.5 text-xs font-medium transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 sm:p-2 cursor-pointer',
                isAudioPlaying
                  ? 'border-gold-400 bg-gold-400 text-jade-950 font-bold shadow-sm'
                  : 'border-stone-200 bg-white text-stone-600 hover:border-gold-400 hover:bg-gold-50',
              )}
              title="مشغل تلاوات القراء"
              aria-pressed={isAudioPlaying}
            >
              <Volume2 className="h-4 w-4 shrink-0" />
              <span className="hidden lg:inline">{isAudioPlaying ? 'قارئ نشط' : 'التلاوة'}</span>
            </button>

            {userEmail ? (
              <button
                type="button"
                onClick={onSignOut}
                className="flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2 py-1.5 text-xs font-medium text-stone-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 cursor-pointer"
                title={`تسجيل الخروج من ${userEmail}`}
                aria-label="تسجيل الخروج"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">خروج</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2 py-1.5 text-xs font-medium text-stone-600 transition hover:border-gold-400 hover:bg-gold-50 hover:text-gold-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 cursor-pointer"
                title="تسجيل الدخول لمزامنة تقدمك بين أجهزتك"
                aria-label="تسجيل الدخول"
              >
                <LogIn className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">دخول</span>
              </button>
            )}
          </div>
        </div>

        {/* الصف الثاني: الإحصائيات على الهاتف فقط، حتى لا يُقصّ اسم التطبيق أو مبدّل الرواية */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-t border-stone-200 py-2 md:hidden">
          {syncChip}
          <ForgottenChip count={forgottenVersesCount} onClick={onOpenForgottenVerses} />
          <StreakChip days={stats.streakDays} />
          <PointsChip points={stats.points} onClick={onOpenRewards} />
        </div>

        <nav
          aria-label="التنقل الرئيسي"
          className="no-scrollbar flex snap-x snap-mandatory items-center gap-1 overflow-x-auto border-t border-stone-200 py-2"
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
                    : 'text-stone-600 hover:bg-gold-50 hover:text-gold-800',
                )}
              >
                <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-jade-950' : 'text-stone-400')} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
