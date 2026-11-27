import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AlertTriangle, Briefcase, ChevronRight, Folder, LayoutDashboard, Palette, Share2, Target, UserPlus, Video, type LucideIcon } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useClientsHealth } from '@/hooks/useClientsHealth';
import { supabase } from '@/integrations/supabase/client';
import { getCardStatusLabel } from '@/lib/cards/cardStatusLabels';
import type { OverdueCard } from '@/lib/dashboard/dashboard-types';
import { gargalosPorEspaco, resumoDeClientes, rotuloDeVencimento, type ClienteDoPainel, type EspacoDoPainel, type EstadoDoCliente } from '@/lib/dashboard/geral-metrics';
import { cn } from '@/lib/utils';
import { Bloco, Rodape } from './comuns';

function Cabeca({ id, children, para, rotulo = 'Ver todos' }: { id: string; children: React.ReactNode; para?: string; rotulo?: string }) {
  return (
    <header className="mb-2 flex items-start justify-between gap-3">
      <div id={id} className="min-w-0">{children}</div>
      {para && (
        <Link to={para} className="inline-flex shrink-0 items-center gap-0.5 rounded-md text-[13px] font-semibold hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {rotulo} <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
    </header>
  );
}

const ESTADO: Record<EstadoDoCliente, { rotulo: string; texto: string; ponto: string }> = {
  healthy: { rotulo: 'Saudável', texto: 'text-emerald-600', ponto: 'bg-emerald-500' },
  attention: { rotulo: 'Atenção', texto: 'text-amber-600', ponto: 'bg-amber-500' },
  critical: { rotulo: 'Crítico', texto: 'text-red-600', ponto: 'bg-red-500' },
  loss: { rotulo: 'Prejuízo', texto: 'text-red-700', ponto: 'bg-red-700' },
};

function Anel({ valor }: { valor: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const cor = valor >= 70 ? '#16A34A' : valor >= 40 ? '#F97316' : '#DC2626';
  return (
    <svg viewBox="0 0 76 76" className="h-[76px] w-[76px] shrink-0" role="img" aria-label={`Score médio ${valor} de 100`}>
      <circle cx="38" cy="38" r={r} fill="none" strokeWidth="6" className="stroke-muted" />
      <circle cx="38" cy="38" r={r} fill="none" strokeWidth="6" stroke={cor} strokeLinecap="round" strokeDasharray={`${(Math.max(0, Math.min(100, valor)) / 100) * c} ${c}`} transform="rotate(-90 38 38)" />
      <text x="38" y="44" textAnchor="middle" fontSize="19" fontWeight="800" fill={cor}>{valor}</text>
    </svg>
  );
}

/** Semaforo dos clientes ativos. So renderiza para quem ve financeiro (o score sai de receita, custo e margem). */
export function SaudeDosClientes() {
  const { currentWorkspace } = useWorkspace();
  const { data: saude, isLoading: a } = useClientsHealth();
  const { data: ativos, isLoading: b } = useQuery({
    queryKey: ['dashboard-client-health', currentWorkspace?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('client_cards').select('id, name, color, logo_url, status').eq('workspace_id', currentWorkspace!.id).eq('status', 'active');
      if (error) throw error;
      return data;
    },
    enabled: !!currentWorkspace?.id,
  });
  const clientes: ClienteDoPainel[] = (ativos ?? []).map(c => {
    const h = saude?.get(c.id);
    return { id: c.id, nome: c.name, cor: c.color, logo: c.logo_url, score: Math.round(h?.healthScore ?? 0), estado: (h?.financialState ?? 'critical') as EstadoDoCliente };
  });
  const r = resumoDeClientes(clientes);

  return (
    <Bloco aria-labelledby="saude-clientes">
      <Cabeca id="saude-clientes" para="/clients"><h2 className="text-[15px] font-bold tracking-tight">Saúde dos Clientes</h2></Cabeca>
      {a || b ? <Skeleton className="h-[176px]" /> : clientes.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-muted-foreground">Nenhum cliente ativo.</p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {([['Saudáveis', r.saudaveis, 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'], ['Atenção', r.atencao, 'bg-amber-500/10 text-amber-700 dark:text-amber-400'], ['Críticos', r.criticos, 'bg-red-500/10 text-red-600']] as const).map(([nome, n, cor]) => (
              <div key={nome} className={cn('rounded-lg py-1.5 text-center', cor)}>
                <p className="text-lg font-extrabold leading-tight tabular-nums">{n}</p>
                <p className="text-[11px] text-foreground/70">{nome}</p>
              </div>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-muted/40 px-3 py-2">
            <Anel valor={r.media} />
            <div className="shrink-0">
              <p className="text-[13px] font-bold">Score Médio</p>
              <p className="text-xs text-muted-foreground">{clientes.length} {clientes.length === 1 ? 'cliente ativo' : 'clientes ativos'}</p>
            </div>
            <ul className="min-w-[190px] flex-1 space-y-1.5">
              {r.destaques.map(c => (
                <li key={c.id}>
                  <Link to={`/clients/${c.id}`} className="flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <Avatar className="h-7 w-7 shrink-0">
                      {c.logo && <AvatarImage src={c.logo} alt="" />}
                      <AvatarFallback className="text-[11px] font-bold text-white" style={{ backgroundColor: c.cor ?? '#6366F1' }}>{c.nome.slice(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold">{c.nome}</span>
                      <span className="block text-[11px] text-muted-foreground">Score: {c.score}</span>
                    </span>
                    <span className={cn('flex shrink-0 items-center gap-1.5 text-[11px] font-semibold', ESTADO[c.estado].texto)}>
                      {ESTADO[c.estado].rotulo} <span className={cn('h-2 w-2 rounded-full', ESTADO[c.estado].ponto)} aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      <Rodape to="/clients">Ver análise completa</Rodape>
    </Bloco>
  );
}

export function CardsAtrasados({ cards, espacoDoCard, carregando }: { cards: OverdueCard[]; espacoDoCard: Map<string, string | null>; carregando: boolean }) {
  return (
    <Bloco aria-labelledby="cards-atrasados">
      <Cabeca id="cards-atrasados" para="/tasks?filter=overdue">
        <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-tight text-red-600"><AlertTriangle className="h-4 w-4" aria-hidden /> Cards Atrasados</h2>
      </Cabeca>
      {carregando ? <Skeleton className="h-[200px]" /> : cards.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-muted-foreground">Nenhum card atrasado.</p>
      ) : (
        <ul className="divide-y divide-border/60 rounded-xl border border-border/60">
          {cards.slice(0, 5).map(c => {
            const espaco = espacoDoCard.get(c.cardId);
            return (
              <li key={c.cardId}>
                <Link to={espaco ? `/space/${espaco}?card=${c.cardId}` : `/tasks?card=${c.cardId}`} className="flex items-center gap-3 px-3 py-1 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold leading-tight" title={c.title}>{c.title}</span>
                    <span className="block truncate text-xs text-muted-foreground"><span className="text-red-600">{rotuloDeVencimento(c.overdueDays)}</span> · {format(new Date(c.dueDate), "d 'de' MMMM", { locale: ptBR })}</span>
                  </span>
                  <span className="shrink-0 rounded-md bg-red-500/10 px-2 py-0.5 text-[11px] font-bold text-red-600">{getCardStatusLabel(c.status)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Rodape to="/tasks?filter=overdue">Ver todos atrasados{cards.length > 5 ? ` (${cards.length})` : ''}</Rodape>
    </Bloco>
  );
}

const ICONES: Record<string, LucideIcon> = {
  briefcase: Briefcase, video: Video, 'layout-dashboard': LayoutDashboard, palette: Palette, target: Target, 'user-plus': UserPlus, 'share-2': Share2,
};

export function GargalosPorEspaco({ espacos, atrasados, carregando, verTodos }: { espacos: EspacoDoPainel[]; atrasados: Map<string, number>; carregando: boolean; verTodos?: string }) {
  const { linhas, insight } = gargalosPorEspaco(espacos, atrasados);
  const corDaPosicao = (i: number) => (i === 0 ? 'bg-red-500' : i === 1 ? 'bg-orange-500' : 'bg-amber-400');
  const seloDaPosicao = (i: number, n: number) => (n === 0 ? 'bg-muted text-muted-foreground' : i === 0 ? 'bg-red-500/10 text-red-600' : i === 1 ? 'bg-orange-500/10 text-orange-600' : 'bg-amber-500/10 text-amber-700');
  return (
    <Bloco aria-labelledby="gargalos-espaco">
      <Cabeca id="gargalos-espaco" para={verTodos}>
        <h2 className="text-[15px] font-bold tracking-tight">Gargalos por Espaço</h2>
        <p className="text-xs text-muted-foreground">Espaços com mais cards atrasados</p>
      </Cabeca>
      {carregando ? <Skeleton className="h-[170px]" /> : (
        <ul className="space-y-1">
          {linhas.map((l, i) => {
            const Icone = ICONES[l.icone ?? ''] ?? Folder;
            return (
              <li key={l.id}>
                <Link to={`/space/${l.id}`} className="flex items-center gap-2.5 rounded-md py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Icone className="h-4 w-4 shrink-0" style={{ color: l.cor ?? undefined }} aria-hidden />
                  <span className="w-[38%] shrink-0 truncate text-[13px] font-medium">{l.nome}</span>
                  <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <span className={cn('block h-full rounded-full', corDaPosicao(i))} style={{ width: `${l.pct}%` }} />
                  </span>
                  <span className={cn('flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums', seloDaPosicao(i, l.atrasados))}>{l.atrasados}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {!carregando && (
        <p className="mt-auto rounded-xl bg-primary/[0.06] px-3 py-2 text-xs">
          {insight ? <><strong className="text-primary">{insight.nome}</strong> concentra {insight.pct}% dos atrasos.</> : 'Nenhum espaço com atraso agora.'}
        </p>
      )}
    </Bloco>
  );
}
