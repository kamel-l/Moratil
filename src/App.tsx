/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Navbar } from './components/Navbar';
import { LoginScreen } from './components/LoginScreen';
import { HomeDashboard } from './components/HomeDashboard';
import { Landing } from './components/Landing';
import { RewardsModal } from './components/RewardsModal';

const RevisionPlans = lazy(() =>
  import('./components/RevisionPlans').then((module) => ({ default: module.RevisionPlans })),
);
const StatsDashboard = lazy(() =>
  import('./components/StatsDashboard').then((module) => ({ default: module.StatsDashboard })),
);
const MemorizationMode = lazy(() =>
  import('./components/MemorizationMode').then((module) => ({ default: module.MemorizationMode })),
);
const QuranReader = lazy(() =>
  import('./components/QuranReader').then((module) => ({ default: module.QuranReader })),
);
const AudioPlayerBar = lazy(() =>
  import('./components/AudioPlayerBar').then((module) => ({ default: module.AudioPlayerBar })),
);

import {
  Surah,
  Reciter,
  UserStats,
  VerseMastery,
  RevisionPlan,
  AppTab,
  Riwaya,
} from './types/quran';
import { getSurahsForRiwaya } from './data/riwayat';
import { getSurahWithAyahs, PRELOADED_SURAHS } from './data/quranData';
import { POPULAR_RECITERS, getRecitersByRiwaya } from './utils/audioReciters';
import { supabase } from './services/supabase';
import {
  getUserStats,
  getVerseMasteryMap,
  getVersesNeedingReinforcement,
  getRevisionPlans,
  retryProgressSync,
  setStorageUserId,
  stopProgressSync,
  syncProgressFromCloud,
  getRiwaya,
  saveRiwaya,
  type ProgressSyncStatus,
} from './services/storageService';
import { scheduleDueReviewReminder } from './services/revisionReminderService';

/** Progress saved on the device without an account is namespaced under this id. */
const LOCAL_USER_ID = 'local-device';

/** مفتاح تذكّر تجاوز صفحة البداية بعد أول دخول للتطبيق. */
const LANDING_SEEN_KEY = 'quran:landing-seen';

function hasSeenLanding(): boolean {
  try {
    return localStorage.getItem(LANDING_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
}

function markLandingSeen(): void {
  try {
    localStorage.setItem(LANDING_SEEN_KEY, 'true');
  } catch {
    // التخزين غير متاح: نكتفي بتجاوز الصفحة في هذه الجلسة.
  }
}

function getProgressSyncErrorMessage(error: unknown): string {
  console.error('[Sync] Full error:', error);
  const details =
    typeof error === 'object' && error !== null
      ? (error as { code?: unknown; message?: unknown; status?: unknown })
      : {};
  const code = typeof details.code === 'string' ? details.code : '';
  const message = typeof details.message === 'string' ? details.message.toLowerCase() : '';
  const status = details.status;

  if (message.includes('supabase is not configured')) {
    return 'إعدادات الاتصال بقاعدة البيانات غير مكتملة. راجع VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY ثم أعد بناء التطبيق.';
  }
  if (
    code === 'PGRST205' ||
    code === '42P01' ||
    ((message.includes('relation') || message.includes('table')) &&
      (message.includes('not found') || message.includes('does not exist')))
  ) {
    return 'مخطط المزامنة غير مكتمل في Supabase. نفّذ جميع ملفات الترحيل في مجلد supabase/migrations بالترتيب ثم أعد المحاولة.';
  }
  if (
    code === 'PGRST204' ||
    (message.includes('riwayah_code') &&
      (message.includes('column') || message.includes('schema cache')))
  ) {
    return 'قاعدة البيانات تفتقد دعم الروايات المطلوب للمزامنة. نفّذ supabase/migrations/20261104090000_riwayat.sql ثم أعد المحاولة.';
  }
  if (
    code === '42501' ||
    status === 401 ||
    status === 403 ||
    message.includes('row-level security') ||
    message.includes('permission denied')
  ) {
    return 'رفضت قاعدة البيانات الوصول إلى بيانات التقدم. تحقّق من سياسات RLS ومن تسجيل الدخول بالحساب نفسه على الجهازين.';
  }
  if (
    error instanceof TypeError ||
    message.includes('failed to fetch') ||
    message.includes('network') ||
    message.includes('timeout')
  ) {
    return 'تعذر الوصول إلى Supabase. تحقّق من اتصال الإنترنت وإعدادات عنوان المشروع ثم أعد المحاولة.';
  }
  return 'تعذر مزامنة التقدم مع Supabase. تحقّق من إعداد المشروع وقاعدة البيانات ثم أعد المحاولة.';
}

export default function App() {
  const [showLanding, setShowLanding] = useState<boolean>(() => !hasSeenLanding());
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showLogin, setShowLogin] = useState(false);

  useEffect(() => {
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionUserId(session?.user.id ?? null);
      setUserEmail(session?.user.email ?? null);
      setAuthError(null);
      if (session) setShowLogin(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      console.error('Unable to sign out:', error);
      window.alert('تعذر تسجيل الخروج. تحقق من اتصالك بالإنترنت وحاول مجددًا.');
    }
  };

  if (showLanding) {
    return (
      <AnimatePresence mode="wait">
        <motion.div
          key="landing"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        >
          <Landing
            onEnter={() => {
              markLandingSeen();
              setShowLanding(false);
            }}
          />
        </motion.div>
      </AnimatePresence>
    );
  }

  if (showLogin) {
    return <LoginScreen authError={authError} onBack={() => setShowLogin(false)} />;
  }

  const isCloud = Boolean(sessionUserId && supabase);
  const userId = sessionUserId ?? LOCAL_USER_ID;

  return (
    <AuthenticatedApp
      key={userId}
      userId={userId}
      userEmail={userEmail}
      isCloud={isCloud}
      onSignOut={handleSignOut}
      onOpenLogin={() => setShowLogin(true)}
    />
  );
}

function TabLoadingFallback() {
  return (
    <div
      className="flex flex-1 min-h-0 items-center justify-center gap-3 text-gold-300"
      role="status"
    >
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-gold-400 border-t-transparent" />
      جارٍ تحميل الصفحة...
    </div>
  );
}

interface AuthenticatedAppProps {
  userId: string;
  userEmail: string | null;
  isCloud: boolean;
  onSignOut: () => void;
  onOpenLogin: () => void;
}

function AuthenticatedApp({
  userId,
  userEmail,
  isCloud,
  onSignOut,
  onOpenLogin,
}: AuthenticatedAppProps) {
  const [syncStatus, setSyncStatus] = useState<ProgressSyncStatus>(isCloud ? 'syncing' : 'local');
  const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null);
  const [currentTab, setCurrentTab] = useState<AppTab>('home');
  const [selectedSurahNumber, setSelectedSurahNumber] = useState<number>(1);
  const [currentSurah, setCurrentSurah] = useState<Surah>(PRELOADED_SURAHS[1]);
  const [initialAyahNumber, setInitialAyahNumber] = useState<number>(1);

  const [riwaya, setRiwaya] = useState<Riwaya>(getRiwaya);

  const [selectedReciter, setSelectedReciter] = useState<Reciter>(() => {
    const pool = getRecitersByRiwaya(getRiwaya());
    return pool[0] ?? POPULAR_RECITERS[0];
  });

  const [stats, setStats] = useState<UserStats>(getUserStats());
  const [verseMasteryMap, setVerseMasteryMap] = useState<Record<string, VerseMastery>>(() =>
    getVerseMasteryMap(getRiwaya()),
  );
  const [forgottenVerses, setForgottenVerses] = useState<VerseMastery[]>(() =>
    getVersesNeedingReinforcement(getRiwaya()),
  );
  const [plans, setPlans] = useState<RevisionPlan[]>(getRevisionPlans());

  const [isRewardsModalOpen, setIsRewardsModalOpen] = useState(false);
  const [isAudioPlayerOpen, setIsAudioPlayerOpen] = useState(false);
  const [audioAyahNumber, setAudioAyahNumber] = useState(1);

  const audioPlayerWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;

    if (!isAudioPlayerOpen) {
      root.style.setProperty('--audio-player-offset', '0px');
      return () => root.style.setProperty('--audio-player-offset', '0px');
    }

    const measure = () => {
      const wrapper = audioPlayerWrapperRef.current;
      let height = 88;
      if (wrapper) {
        const fixedChild =
          wrapper.querySelector<HTMLElement>('[data-audio-player-bar]') ??
          wrapper.querySelector<HTMLElement>('.fixed');
        if (fixedChild) {
          height = fixedChild.offsetHeight || height;
        }
      }
      root.style.setProperty('--audio-player-offset', `${height}px`);
    };

    const raf = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      root.style.setProperty('--audio-player-offset', '0px');
    };
  }, [isAudioPlayerOpen]);

  useEffect(() => {
    const reciterRiwaya = selectedReciter.riwaya ?? 'hafs';
    if (reciterRiwaya === riwaya) return;

    const pool = getRecitersByRiwaya(riwaya);
    if (pool.length > 0 && pool[0].id !== selectedReciter.id) {
      setSelectedReciter(pool[0]);
    }
  }, [riwaya, selectedReciter.riwaya, selectedReciter.id]);

  useEffect(() => {
    let isMounted = true;
    getSurahWithAyahs(selectedSurahNumber, riwaya)
      .then((surahData) => {
        if (isMounted) {
          setCurrentSurah(surahData);
        }
      })
      .catch((error) => {
        console.warn('Unable to load surah:', error);
        // The Hafs preloaded surahs use a different verse count, so they can
        // never stand in for a Warsh surah: keep the last loaded text instead.
        if (isMounted && riwaya === 'hafs') {
          setCurrentSurah(PRELOADED_SURAHS[selectedSurahNumber] || PRELOADED_SURAHS[1]);
        }
      });
    return () => {
      isMounted = false;
    };
  }, [selectedSurahNumber, riwaya]);

  const refreshAllState = useCallback(() => {
    // `saveRiwaya` writes synchronously before the state update, so reading the
    // stored riwayah here keeps this callback stable across riwayah switches.
    const activeRiwaya = getRiwaya();
    setStats(getUserStats());
    setVerseMasteryMap(getVerseMasteryMap(activeRiwaya));
    setForgottenVerses(getVersesNeedingReinforcement(activeRiwaya));
    setPlans(getRevisionPlans());
  }, []);

  useEffect(() => {
    let isCurrentUser = true;

    if (!isCloud) {
      // No account: everything stays on the device and the app works offline.
      setStorageUserId(userId);
      setSyncStatus('local');
      setSyncErrorMessage(null);
      refreshAllState();
      return () => {
        isCurrentUser = false;
      };
    }

    void syncProgressFromCloud(userId, (status, error) => {
      if (isCurrentUser) {
        setSyncStatus(status);
        setSyncErrorMessage(status === 'error' ? getProgressSyncErrorMessage(error) : null);
      }
    })
      .then(refreshAllState)
      .catch((error: unknown) => {
        console.error('Unable to initialize progress synchronization:', error);
      });
    return () => {
      isCurrentUser = false;
      stopProgressSync();
    };
  }, [isCloud, refreshAllState, userId]);

  useEffect(() => {
    void scheduleDueReviewReminder()
      .then((result) => {
        if (result === 'permission-denied') {
          console.warn('Revision reminders are enabled but notification permission is denied.');
        }
      })
      .catch((error: unknown) => {
        console.error('Unable to refresh due-review notification:', error);
      });
  }, [verseMasteryMap]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let isMounted = true;
    let removeListener: (() => Promise<void>) | null = null;
    void LocalNotifications.addListener('localNotificationActionPerformed', () => {
      setCurrentTab('revision');
    })
      .then((listener) => {
        if (isMounted) removeListener = () => listener.remove();
        else void listener.remove();
      })
      .catch((error: unknown) => {
        console.error('Unable to register revision notification listener:', error);
      });
    return () => {
      isMounted = false;
      if (removeListener) {
        void removeListener().catch((error: unknown) => {
          console.warn('Unable to remove revision notification listener:', error);
        });
      }
    };
  }, []);

  const handleRetrySync = () => {
    void retryProgressSync().catch((error: unknown) => {
      console.error('Unable to retry progress synchronization:', error);
    });
  };

  const handleStartPracticingVerse = (surahNum: number, ayahNum: number) => {
    setSelectedSurahNumber(surahNum);
    setInitialAyahNumber(ayahNum);
    setAudioAyahNumber(ayahNum);
    setCurrentTab('memorize');
  };

  const handleSelectSurahForAudio = (surahNum: number) => {
    setSelectedSurahNumber(surahNum);
    setAudioAyahNumber(1);
  };

  const handleSelectTab = (tab: AppTab) => {
    if (tab === 'memorize') setIsAudioPlayerOpen(false);
    setCurrentTab(tab);
  };

  const handleRiwayaChange = useCallback(
    (next: Riwaya) => {
      if (next === riwaya) return;
      setRiwaya(next);
      saveRiwaya(next);

      const pool = getRecitersByRiwaya(next);
      if (pool.length > 0) {
        setSelectedReciter(pool[0]);
      }

      setIsAudioPlayerOpen(false);
    },
    [riwaya],
  );

  // Progress is stored per riwayah: switching must never surface the other
  // riwayah's verses in the dashboard or revision list.
  useEffect(() => {
    setVerseMasteryMap(getVerseMasteryMap(riwaya));
    setForgottenVerses(getVersesNeedingReinforcement(riwaya));
  }, [riwaya]);

  // Warsh has its own numbering (6,214 verses), so every list rendered by the
  // app must come from the active riwayah, never from the Hafs table.
  const surahsForRiwaya = useMemo(() => getSurahsForRiwaya(riwaya), [riwaya]);

  const safeSelectedReciter = useMemo<Reciter>(() => {
    const reciterRiwaya = selectedReciter.riwaya ?? 'hafs';
    if (reciterRiwaya === riwaya) return selectedReciter;
    const pool = getRecitersByRiwaya(riwaya);
    return pool[0] ?? selectedReciter;
  }, [selectedReciter, riwaya]);

  return (
    <div
      dir="rtl"
      className={`bg-jade-950 text-white font-sans selection:bg-gold-400/25 h-[100dvh] flex flex-col overflow-hidden ${
        riwaya === 'warsh' ? 'riwaya-warsh' : ''
      }`}
      style={{
        // التطبيق يعمل بنمط Edge-to-Edge: نُبقي الواجهة خارج شريط الحالة وشريط التنقل
        // حتى لا يبتلع النظام أحداث اللمس على العناصر العلوية والسفلية.
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <div className="shrink-0">
        <Navbar
          currentTab={currentTab}
          onSelectTab={handleSelectTab}
          syncStatus={syncStatus}
          syncErrorMessage={syncErrorMessage}
          onRetrySync={handleRetrySync}
        />
      </div>

      <Suspense fallback={<TabLoadingFallback />}>
        <main
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 w-full"
          style={{ paddingBottom: 'calc(var(--audio-player-offset, 0px) + 2rem)' }}
        >
          {currentTab === 'home' && (
            <HomeDashboard
              stats={stats}
              verseMasteryMap={verseMasteryMap}
              forgottenVersesCount={forgottenVerses.length}
              onOpenMemorization={() => setCurrentTab('memorize')}
              onResumeVerse={handleStartPracticingVerse}
              onOpenReview={() => setCurrentTab('revision')}
              onOpenStats={() => setCurrentTab('stats')}
              riwaya={riwaya}
              onRiwayaChange={handleRiwayaChange}
              userEmail={userEmail}
              onOpenLogin={onOpenLogin}
              onSignOut={onSignOut}
              isAudioPlayerOpen={isAudioPlayerOpen}
              onToggleAudioPlayer={() => setIsAudioPlayerOpen(!isAudioPlayerOpen)}
            />
          )}

          {currentTab === 'quran' && <QuranReader riwaya={riwaya} allSurahs={surahsForRiwaya} />}

          {currentTab === 'memorize' && (
            <MemorizationMode
              allSurahs={surahsForRiwaya}
              selectedReciter={safeSelectedReciter}
              onSelectReciter={setSelectedReciter}
              riwaya={riwaya}
              initialSurahNumber={selectedSurahNumber}
              initialAyahNumber={initialAyahNumber}
              onProgressRecorded={refreshAllState}
            />
          )}

          {currentTab === 'revision' && (
            <RevisionPlans
              plans={plans}
              forgottenVerses={forgottenVerses}
              riwaya={riwaya}
              onStartPracticingVerse={handleStartPracticingVerse}
              onRefreshPlans={refreshAllState}
            />
          )}

          {currentTab === 'stats' && (
            <StatsDashboard stats={stats} verseMasteryMap={verseMasteryMap} />
          )}
        </main>
      </Suspense>

      <Suspense fallback={null}>
        <div ref={audioPlayerWrapperRef}>
          <AudioPlayerBar
            currentSurah={currentSurah}
            currentAyahNumber={audioAyahNumber}
            selectedReciter={safeSelectedReciter}
            onSelectReciter={setSelectedReciter}
            onClose={() => setIsAudioPlayerOpen(false)}
            onAyahChange={(newAyah) => setAudioAyahNumber(newAyah)}
            isOpen={isAudioPlayerOpen}
            riwaya={riwaya}
            allSurahs={surahsForRiwaya}
            onSelectSurah={handleSelectSurahForAudio}
          />
        </div>
      </Suspense>

      {isRewardsModalOpen && (
        <RewardsModal stats={stats} onClose={() => setIsRewardsModalOpen(false)} />
      )}
    </div>
  );
}
