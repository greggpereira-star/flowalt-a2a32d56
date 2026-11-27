import React from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AlertTriangle, CalendarCheck, CalendarDays, CheckCircle2, Clock, FileCheck2, Package } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import type { DashboardAgendaEvent, DashboardDelivery, OperationalAlert } from '@/lib/dashboard/dashboard-types';
import { cn } from '@/lib/utils';
import { Rodape } from './comuns';

export type EventoDeHoje = DashboardAgendaEvent & { categoria: string };

const titulo = 'mb-2 text-[13px] font-bold';

const SELO: Record<string, string> = {
  Hoje: 'bg-red-500/10 text-red-600',
  'Amanhã': 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
};

const ALERTA = {
  critical: { icone: Clock, cor: 'bg-red-500/10 text-red-600' },
  warning: { icone: AlertTriangle, cor: 'bg-red-500/10 text-red-600' },
  info: { icone: FileCheck2, cor: 'bg-amber-500/10 text-amber-600' },
  success: { icone: CheckCircle2, cor: 'bg-emerald-500/10 text-emerald-600' },
} as const;

/** Um unico painel com as quatro perguntas do dia: o que priorizar, o que esta marcado, o que vence e o que exige atencao. */
export function PainelDeHoje({ agora, prioridade, agenda, entregas, alertas, carregando, destinoAlertas }: {
  agora: Date;
  prioridade: OperationalAlert;
  agenda: EventoDeHoje[];
  entregas: DashboardDelivery[];
  alertas: OperationalAlert[];
  carregando: boolean;
  destinoAlertas: string;
}) {
  if (carregando) return <Skeleton className="h-[210px] rounded-2xl" />;
  const calmo = prioridade.severity === 'success';
  // Os proximos compromissos primeiro; se o dia ja passou, mostra os ultimos.
  const futuros = agenda.filter(e => new Date(e.startTime) >= agora);
  const mostrados = (futuros.length ? futuros : agenda.slice(-3)).slice(0, 3);

  return (
    <section aria-label="Foco de hoje" className="grid grid-cols-1 rounded-2xl border border-border/60 bg-card shadow-sm md:grid-cols-2 xl:grid-cols-[1.02fr_1fr_1.2fr_1.12fr] xl:divide-x xl:divide-border/60">
      <div className="flex min-w-0 flex-col px-3.5 py-3">
        <div className="flex items-start gap-3">
          <CalendarCheck className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden />
          <div>
            <h2 className="text-[15px] font-bold tracking-tight">Hoje, {format(agora, "d 'de' MMMM", { locale: ptBR })}</h2>
            <p className="text-xs text-muted-foreground">Seu foco para hoje</p>
          </div>
        </div>
        <div className={cn('mt-2.5 flex flex-1 flex-col rounded-xl border p-3', calmo ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-primary/20 bg-primary/[0.06]')}>
          <p className="flex items-center gap-2 text-[13px] font-bold">
            {calmo ? <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> : <CalendarCheck className="h-4 w-4 text-primary" aria-hidden />}
            {prioridade.title}
          </p>
          <p className="mt-2 text-[13px] leading-snug text-muted-foreground">{prioridade.description}</p>
          {prioridade.route && prioridade.actionLabel && (
            <div className="mt-auto flex items-end justify-between gap-2 pt-2">
              <Link to={prioridade.route} className="inline-flex h-9 items-center rounded-lg border border-border/70 bg-card px-3.5 text-[13px] font-semibold shadow-sm hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {prioridade.actionLabel}
              </Link>
              {!!prioridade.count && <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-red-500/10 px-2 text-xs font-bold text-red-600">{prioridade.count}</span>}
            </div>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-col px-3.5 py-3">
        <h3 className={titulo}>Agenda de Hoje</h3>
        {mostrados.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">Seu dia está livre neste momento.</p>
        ) : (
          <ol>
            {mostrados.map((e, i) => (
              <li key={e.id} className="flex gap-3">
                <time className="w-11 shrink-0 pt-0.5 text-xs font-semibold tabular-nums" dateTime={e.startTime}>{format(new Date(e.startTime), 'HH:mm')}</time>
                <span className="relative flex w-3 shrink-0 justify-center" aria-hidden>
                  {i < mostrados.length - 1 && <span className="absolute bottom-0 top-3 w-px bg-primary/30" />}
                  <span className={cn('mt-1.5 h-2.5 w-2.5 rounded-full border-2 border-primary', e.isNext ? 'bg-primary' : 'bg-card')} />
                </span>
                <span className="min-w-0 flex-1 pb-2">
                  <span className="block truncate text-[13px] font-semibold">{e.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {e.durationMinutes ? `${e.durationMinutes} min · ` : ''}{e.categoria}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}
        <Rodape to="/calendar">Ver agenda completa</Rodape>
      </div>

      <div className="flex min-w-0 flex-col px-3.5 py-3">
        <h3 className={titulo}>Próximas Entregas</h3>
        {entregas.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">Nenhuma entrega com prazo à frente.</p>
        ) : (
          <ul className="space-y-1.5">
            {entregas.map(d => (
              <li key={d.cardId}>
                <Link to={d.spaceId ? `/space/${d.spaceId}?card=${d.cardId}` : `/tasks?card=${d.cardId}`} className="flex items-center gap-2.5 rounded-xl border border-border/60 px-2.5 py-1 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Package className="h-4 w-4" aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold" title={d.title}>{d.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">Prazo: {format(new Date(d.dueDate), "d 'de' MMMM", { locale: ptBR })}</span>
                  </span>
                  <span className={cn('shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold', SELO[d.relativeLabel] ?? 'bg-muted text-muted-foreground')}>{d.relativeLabel}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Rodape to="/tasks">Ver todas entregas</Rodape>
      </div>

      <div className="flex min-w-0 flex-col px-3.5 py-3">
        <h3 className={titulo}>Alertas Imediatos</h3>
        {alertas.length === 0 ? (
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground"><CalendarDays className="h-4 w-4" aria-hidden /> Nada urgente neste momento.</p>
        ) : (
          <ul className="space-y-1.5">
            {alertas.map(a => {
              const { icone: Icone, cor } = ALERTA[a.severity];
              return (
                <li key={a.id}>
                  <Link to={a.route ?? '/tasks'} className="flex items-center gap-2.5 rounded-xl border border-border/60 px-2.5 py-1 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', cor)}><Icone className="h-4 w-4" aria-hidden /></span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold">{a.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{a.description}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <Rodape to={destinoAlertas}>Ver todos alertas</Rodape>
      </div>
    </section>
  );
}
