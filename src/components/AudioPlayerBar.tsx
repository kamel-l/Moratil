import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ListMusic,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  UserCheck,
  X,
} from 'lucide-react';
import { Reciter, Riwaya, Surah } from '../types/quran';
import type { SurahMeta } from '../data/quranSurahsList';
import { POPULAR_RECITERS, getAyahAudioUrl, getAudioAyahNumber } from '../utils/audioReciters';
import { formatTime } from '../utils/arabicUtils';
import { cn } from '../utils/cn';

interface AudioPlayerBarProps {
  currentSurah: Surah;
  currentAyahNumber: number;
  selectedReciter: Reciter;
  onSelectReciter: (reciter: Reciter) => void;
  onClose: () => void;
  onAyahChange: (ayahNum: number) => void;
  /** سور الرواية الحالية لاختيار سورة جديدة للتلاوة. */
  allSurahs: readonly SurahMeta[];
  onSelectSurah: (surahNumber: number) => void;
  isOpen: boolean;
  riwaya?: Riwaya;
}

type RepeatMode = 1 | 3 | 5 | 99;
const REPEAT_MODES: RepeatMode[] = [1, 3, 5, 99];
const SPEEDS = [0.75, 1, 1.25];

const controlClass =
  'inline-flex items-center justify-center rounded-lg p-1 text-stone-500 transition-colors hover:text-gold-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 disabled:cursor-not-allowed disabled:opacity-30';

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  currentSurah,
  currentAyahNumber,
  selectedReciter,
  onSelectReciter,
  onClose,
  onAyahChange,
  allSurahs,
  onSelectSurah,
  isOpen,
  riwaya = 'hafs',
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>(1);
  const [repeatCounter, setRepeatCounter] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [showReciterPicker, setShowReciterPicker] = useState(false);
  const [showSurahPicker, setShowSurahPicker] = useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);

  // Stop playback when the player is closed.
  useEffect(() => {
    if (isOpen) return;
    audioRef.current?.pause();
    setIsPlaying(false);
  }, [isOpen]);

  // Keep the audio source in sync with the selected reciter, surah and ayah.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const ayah = currentSurah.ayahs[currentAyahNumber - 1];
    audio.src = getAyahAudioUrl(
      selectedReciter.id,
      currentSurah.number,
      getAudioAyahNumber(ayah ?? { numberInSurah: currentAyahNumber }, riwaya),
      riwaya,
    );
    setCurrentTime(0);
    setDuration(0);
    setRepeatCounter(0);
  }, [selectedReciter.id, currentSurah, currentAyahNumber, riwaya]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackSpeed;
  }, [playbackSpeed]);

  // Reflect the play/pause state onto the audio element.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!isPlaying) {
      audio.pause();
      return;
    }

    void audio.play().catch((error: unknown) => {
      console.warn('Audio playback was blocked:', error);
      setIsPlaying(false);
    });
  }, [isPlaying, selectedReciter.id, currentSurah.number, currentAyahNumber]);

  // Media element events.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
    };
  }, []);

  // Repeat handling and automatic progression to the next ayah.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => {
      if (repeatMode === 99 || repeatCounter + 1 < repeatMode) {
        setRepeatCounter((previous) => previous + 1);
        audio.currentTime = 0;
        void audio.play().catch((error: unknown) => {
          console.warn('Unable to repeat ayah:', error);
          setIsPlaying(false);
        });
        return;
      }

      setRepeatCounter(0);
      if (currentAyahNumber < currentSurah.ayahs.length) {
        onAyahChange(currentAyahNumber + 1);
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('ended', handleEnded);
    return () => audio.removeEventListener('ended', handleEnded);
  }, [repeatMode, repeatCounter, currentAyahNumber, currentSurah.ayahs.length, onAyahChange]);

  const togglePlay = useCallback(() => {
    setIsPlaying((playing) => !playing);
  }, []);

  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = Number(event.target.value);
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = value;
    setCurrentTime(value);
  };

  const cycleSpeed = () => {
    const currentIndex = SPEEDS.indexOf(playbackSpeed);
    setPlaybackSpeed(SPEEDS[(currentIndex + 1) % SPEEDS.length]);
  };

  const cycleRepeat = () => {
    const currentIndex = REPEAT_MODES.indexOf(repeatMode);
    setRepeatMode(REPEAT_MODES[(currentIndex + 1) % REPEAT_MODES.length]);
    setRepeatCounter(0);
  };

  const isRepeatActive = repeatMode > 1;

  return (
    <>
      <audio ref={audioRef} preload="metadata" className="hidden" />

      {isOpen && (
        <div
          className="fixed bottom-0 left-0 right-0 z-50 border-t border-stone-200 bg-parchment-50/95 p-3 text-stone-800 shadow-[0_-14px_40px_-24px_rgba(80,55,20,0.5)] backdrop-blur-md motion-safe:animate-[slide-up_180ms_ease-out] sm:p-4"
          role="region"
          aria-label="مشغل التلاوة"
        >
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 md:flex-row">
            <div className="flex w-full items-center justify-between gap-3 md:w-auto md:justify-start">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-gold-300 bg-gold-100 font-serif text-lg font-bold text-gold-700 shadow-inner">
                  قرآن
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowSurahPicker((open) => !open);
                        setShowReciterPicker(false);
                      }}
                      aria-expanded={showSurahPicker}
                      className="flex items-center gap-1.5 font-serif text-sm font-bold text-jade-950 transition-colors hover:text-gold-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
                    >
                      <ListMusic className="h-3.5 w-3.5" />
                      <span>
                        سورة {currentSurah.name} (آية {currentAyahNumber})
                      </span>
                      <ChevronDown
                        className={cn('h-3.5 w-3.5 transition-transform', showSurahPicker && 'rotate-180')}
                      />
                    </button>
                    {selectedReciter.hasTeacherStyle && (
                      <span className="rounded-md border border-gold-300 bg-gold-50 px-1.5 py-0.5 text-[10px] font-medium text-gold-700">
                        مصحف معلّم
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowReciterPicker((open) => !open);
                      setShowSurahPicker(false);
                    }}
                    aria-expanded={showReciterPicker}
                    className="flex items-center gap-1 text-xs text-stone-500 transition-colors hover:text-gold-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
                  >
                    <span>القارئ: {selectedReciter.name}</span>
                    <ChevronDown
                      className={cn('h-3.5 w-3.5 transition-transform', showReciterPicker && 'rotate-180')}
                    />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className={cn(controlClass, 'md:hidden')}
                aria-label="إغلاق المشغل"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex w-full flex-col items-center gap-1.5 md:max-w-md">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={cycleSpeed}
                  className="rounded-md px-2 py-1 text-[11px] font-bold text-stone-500 transition-colors hover:bg-gold-50 hover:text-gold-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
                  title="سرعة التلاوة"
                  aria-label={`سرعة التلاوة ${playbackSpeed}x`}
                >
                  {playbackSpeed}x
                </button>

                <button
                  type="button"
                  onClick={() => onAyahChange(Math.max(1, currentAyahNumber - 1))}
                  disabled={currentAyahNumber <= 1}
                  className={controlClass}
                  title="الآية السابقة"
                  aria-label="الآية السابقة"
                >
                  <SkipForward className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={togglePlay}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-gold-500 text-white shadow-lg transition-transform hover:bg-gold-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300 active:scale-95"
                  aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل التلاوة'}
                >
                  {isPlaying ? (
                    <Pause className="h-5 w-5" />
                  ) : (
                    <Play className="mr-0.5 h-5 w-5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onAyahChange(Math.min(currentSurah.ayahs.length, currentAyahNumber + 1))
                  }
                  disabled={currentAyahNumber >= currentSurah.ayahs.length}
                  className={controlClass}
                  title="الآية التالية"
                  aria-label="الآية التالية"
                >
                  <SkipBack className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={cycleRepeat}
                  className={cn(
                    'flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400',
                    isRepeatActive
                      ? 'border border-gold-300 bg-gold-100 text-gold-800'
                      : 'text-stone-500 hover:text-gold-700',
                  )}
                  title="تكرار الآية لتثبيت الحفظ"
                  aria-label={`تكرار الآية: ${repeatMode === 99 ? 'مستمر' : `${repeatMode} مرات`}`}
                >
                  <Repeat className="h-3.5 w-3.5" />
                  <span>{repeatMode === 99 ? '∞' : `${repeatMode}x`}</span>
                </button>
              </div>

              <div className="flex w-full items-center gap-2 text-[10px] text-stone-500">
                <span>{formatTime(currentTime)}</span>
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.1}
                  value={currentTime}
                  onChange={handleSeek}
                  aria-label="موضع التلاوة"
                  className="h-1 w-full cursor-pointer appearance-none rounded-lg bg-stone-200 accent-gold-500"
                />
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            <div className="hidden items-center gap-3 md:flex">
              <button
                type="button"
                onClick={onClose}
                className={cn(controlClass, 'p-2')}
                title="إغلاق المشغل"
                aria-label="إغلاق المشغل"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {showReciterPicker && (
            <div className="mx-auto mt-3 grid max-w-2xl grid-cols-1 gap-2 border-t border-stone-200 pt-3 text-xs sm:grid-cols-2">
              {POPULAR_RECITERS.map((reciter) => {
                const isCurrent = reciter.id === selectedReciter.id;
                return (
                  <button
                    key={reciter.id}
                    type="button"
                    onClick={() => {
                      onSelectReciter(reciter);
                      setShowReciterPicker(false);
                    }}
                    aria-pressed={isCurrent}
                    className={cn(
                      'flex items-center justify-between rounded-xl p-2.5 text-right transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400',
                      isCurrent
                        ? 'border border-gold-400 bg-gold-50 text-gold-800'
                        : 'bg-white text-stone-600 hover:bg-gold-50',
                    )}
                  >
                    <div>
                      <div className="font-bold text-jade-950">{reciter.name}</div>
                      <div className="text-[11px] text-stone-500">{reciter.description}</div>
                    </div>
                    {isCurrent && <UserCheck className="h-4 w-4 text-gold-600" />}
                  </button>
                );
              })}
            </div>
          )}

          {showSurahPicker && (
            <div className="mx-auto mt-3 max-w-3xl border-t border-stone-200 pt-3">
              <div className="max-h-52 overflow-y-auto pr-1">
                <div className="grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-3 md:grid-cols-4">
                  {allSurahs.map((surah) => {
                    const isCurrent = surah.number === currentSurah.number;
                    return (
                      <button
                        key={surah.number}
                        type="button"
                        onClick={() => {
                          onSelectSurah(surah.number);
                          setShowSurahPicker(false);
                        }}
                        aria-pressed={isCurrent}
                        className={cn(
                          'flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400',
                          isCurrent
                            ? 'border border-gold-400 bg-gold-50 text-gold-800'
                            : 'bg-white text-stone-600 hover:bg-gold-50',
                        )}
                      >
                        <span className="truncate">{surah.name}</span>
                        <span className="shrink-0 text-[10px] text-stone-400">
                          {surah.number.toLocaleString('ar-EG')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};
