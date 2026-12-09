import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** يجد أول حاوية تمرير عمودية فعلية (محتواها أطول من ارتفاعها المرئي). */
function findVerticalScrollContainer(start: HTMLElement | null): HTMLElement | null {
  let node = start?.parentElement ?? null;
  while (node) {
    const style = window.getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

/** الحجم الأساسي لخط نص المصحف (يقابل 1.3rem). */
const MUSHAF_BASE_FONT_PX = 24;

export interface FitPageToHeightProps {
  children: () => React.ReactNode;
  className?: string;
  /** مسافة احتياطية تُخصم من الارتفاع المتاح حتى لا يُقتطع أسفل الصفحة (px). */
  reservePx?: number;
  /** أصغر حجم خط مسموح به عند ضبط الملاءمة (px). */
  minFontPx?: number;
  /** حاوية القياس الصريحة؛ تتجاوز الاكتشاف التلقائي لحاوية التمرير. */
  measureRef?: React.RefObject<HTMLElement | null>;
}

/**
 * يضبط حجم خط نص المصحف (ممثّلًا بالمتغيّر --mushaf-font) حتى يتّسع المحتوى
 * داخل ارتفاع الشاشة المرئي مع الحفاظ على العرض الكامل للشاشة.
 */
export const FitPageToHeight: React.FC<FitPageToHeightProps> = ({
  children,
  className,
  reservePx = 48,
  minFontPx = 11,
  measureRef,
}) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLElement | null>(null);
  const fontRef = useRef(MUSHAF_BASE_FONT_PX);
  const availableRef = useRef<number | null>(null);
  const [fontPx, setFontPx] = useState(MUSHAF_BASE_FONT_PX);

  const fit = useCallback(
    (force = false) => {
      const outer = outerRef.current;
      const inner = innerRef.current;
      if (!outer || !inner) return;

      // نثبّت حاوية القياس عند أول قياس لتجنّب تغيّر القياس أثناء التمرير.
      // في وضع الشاشة الكاملة تُمرَّر الحاوية صراحةً، وإلا نكتشف حاوية التمرير.
      if (measureRef?.current) {
        containerRef.current = measureRef.current;
      } else if (!containerRef.current) {
        containerRef.current = findVerticalScrollContainer(outer);
      }

      const available = Math.round(
        (containerRef.current?.clientHeight ?? window.innerHeight) - reservePx,
      );
      if (available <= 0) return;

      // لا نعيد الحساب إلا إذا تغيّر الارتفاع المتاح فعليًا (أو طُلب ذلك صراحةً)،
      // تجنّبًا لحلقة إعادة قياس لا نهائية.
      if (
        !force &&
        availableRef.current !== null &&
        Math.abs(available - availableRef.current) < 1
      ) {
        return;
      }
      availableRef.current = available;

      const apply = (px: number) => inner.style.setProperty('--mushaf-font', `${px}px`);

      let resolved = MUSHAF_BASE_FONT_PX;
      apply(MUSHAF_BASE_FONT_PX);
      if (inner.offsetHeight > available) {
        // بحث ثنائي عن أكبر حجم خط يتّسع داخل الارتفاع المتاح.
        let lo = minFontPx;
        let hi = MUSHAF_BASE_FONT_PX;
        for (let i = 0; i < 7; i += 1) {
          const mid = (lo + hi) / 2;
          apply(mid);
          if (inner.offsetHeight <= available) lo = mid;
          else hi = mid;
        }
        resolved = Math.round(lo * 10) / 10;
        apply(resolved);
      }

      if (Math.abs(resolved - fontRef.current) > 0.05) {
        fontRef.current = resolved;
        setFontPx(resolved);
      }
    },
    [minFontPx, reservePx, measureRef],
  );

  useLayoutEffect(() => {
    fit(true);
  }, [fit]);

  useEffect(() => {
    const outer = outerRef.current;
    if (measureRef?.current) {
      containerRef.current = measureRef.current;
    } else if (!containerRef.current) {
      containerRef.current = findVerticalScrollContainer(outer);
    }

    // نراقب حجم الحاوية فقط (تغيّر المساحة المتاحة)، دون مراقبة المحتوى،
    // حتى لا يؤدي تغيير حجم الخط نفسه إلى إعادة القياس في حلقة لا تنتهي.
    const observer = new ResizeObserver(() => fit());
    if (containerRef.current) observer.observe(containerRef.current);

    const onResize = () => fit();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    const raf = requestAnimationFrame(() => fit(true));
    const timeoutId = window.setTimeout(() => fit(true), 350);

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.ready
        .then(() => {
          if (!cancelled) fit(true);
        })
        .catch(() => undefined);
    }

    return () => {
      cancelled = true;
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      cancelAnimationFrame(raf);
      window.clearTimeout(timeoutId);
    };
  }, [fit, measureRef]);

  return (
    <div ref={outerRef} className={className} style={{ overflow: 'hidden' }}>
      <div ref={innerRef} style={{ '--mushaf-font': `${fontPx}px` } as React.CSSProperties}>
        {children()}
      </div>
    </div>
  );
};
