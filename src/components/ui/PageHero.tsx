import type { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface PageHeroProps {
  eyebrow?: string;
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/** Parchment banner used at the top of the main screens. */
export function PageHero({
  eyebrow,
  title,
  description,
  icon,
  actions,
  className,
}: PageHeroProps) {
  return (
    <section
      className={cn(
        'bg-brand-gradient relative overflow-hidden rounded-3xl border border-gold-300/70 px-6 py-8 text-stone-800 shadow-[0_22px_50px_-34px_rgba(80,55,20,0.45)] sm:px-9 sm:py-10',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-12 -top-16 h-56 w-56 rounded-full border border-gold-500/25"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-5 -top-9 h-40 w-40 rounded-full border border-gold-500/20"
      />
      <div className="relative z-10 max-w-2xl space-y-4">
        {eyebrow && (
          <span className="inline-flex items-center gap-2 rounded-full border border-gold-300 bg-white/70 px-3 py-1 text-xs font-semibold text-gold-800">
            {icon ?? <Sparkles className="h-4 w-4" />}
            {eyebrow}
          </span>
        )}
        <h1 className="font-serif text-3xl font-bold leading-tight text-jade-950 sm:text-4xl">
          {title}
        </h1>
        {description && (
          <p className="max-w-xl text-sm leading-7 text-stone-600">{description}</p>
        )}
        {actions && <div className="flex flex-wrap gap-3 pt-1">{actions}</div>}
      </div>
    </section>
  );
}
