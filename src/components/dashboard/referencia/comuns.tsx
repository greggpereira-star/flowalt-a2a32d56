import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Moldura dos blocos da visao geral. */
export function Bloco({ className, children, ...p }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn('flex min-w-0 flex-col rounded-2xl border border-border/60 bg-card p-3.5 shadow-sm', className)} {...p}>
      {children}
    </section>
  );
}

/** Link de rodape com a seta no canto, como na referencia. */
export function Rodape({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="mt-auto flex min-h-8 items-center justify-between gap-2 rounded-md pt-1.5 text-[13px] font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span>{children}</span>
      <ArrowRight className="h-4 w-4" aria-hidden />
    </Link>
  );
}

export const SELETOR =
  'h-9 max-w-[12rem] rounded-lg border border-border/70 bg-card px-2.5 text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
