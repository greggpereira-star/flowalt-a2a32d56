import React, { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { Lightbulb } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { getCardStatusLabel } from '@/lib/cards/cardStatusLabels';
import type { CardDoPainel, DiaDeHoras, EspacoDoPainel } from '@/lib/dashboard/geral-metrics';
import { Bloco, SELETOR } from './comuns';

const COR_STATUS: Record<string, string> = {
  delivered: '#16A34A', approved: '#10B981', backlog: '#64748B', todo: '#3B52E8', briefing: '#4F8DF7', review: '#A855F7', in_progress: '#F59E0B',
};

export function HorasPorDia({ serie, carregando, comPessoas = true }: { serie: DiaDeHoras[]; carregando: boolean; comPessoas?: boolean }) {
  const [escolhida, setMedida] = useState<'horas' | 'pessoas'>('horas');
  const medida = comPessoas ? escolhida : 'horas';
  const dados = useMemo(() => serie.map(d => ({ ...d, rotulo: format(parseISO(d.dia), serie.length > 8 ? 'd/MM' : 'EEEEEE', { locale: ptBR }) })), [serie]);
  const semDados = serie.every(d => d.horas === 0);
  return (
    <Bloco aria-labelledby="horas-por-dia">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 id="horas-por-dia" className="text-[15px] font-bold tracking-tight">Horas por Dia</h2>
          <p className="text-xs text-muted-foreground">Tempo registrado no período</p>
        </div>
        {comPessoas && (
          <select aria-label="Medida do gráfico" className={SELETOR} value={medida} onChange={e => setMedida(e.target.value as 'horas' | 'pessoas')}>
            <option value="horas">Horas</option>
            <option value="pessoas">Pessoas</option>
          </select>
        )}
      </header>
      {carregando ? <Skeleton className="mt-3 h-[138px]" /> : (
        <div className="relative mt-2">
          <ResponsiveContainer width="100%" height={138}>
            <BarChart data={dados} margin={{ top: 18, right: 4, bottom: 0, left: -18 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" className="stroke-border/60" />
              <XAxis dataKey="rotulo" tickLine={false} axisLine={false} fontSize={11} interval={serie.length > 16 ? 2 : 0} />
              <YAxis tickLine={false} axisLine={false} fontSize={11} allowDecimals={false} domain={[0, (max: number) => Math.max(4, Math.ceil(max))]} tickCount={5} tickFormatter={v => (medida === 'horas' ? `${v}h` : String(v))} />
              <Bar dataKey={medida} fill="hsl(var(--primary))" fillOpacity={0.6} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false}>
                {serie.length <= 10 && <LabelList dataKey={medida} position="top" fontSize={11} formatter={(v: number) => (medida === 'horas' ? `${v.toFixed(1)}h` : v)} />}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          {semDados && <p className="pointer-events-none absolute inset-x-0 top-1/3 text-center text-[13px] text-muted-foreground">Nenhuma hora registrada neste período.</p>}
        </div>
      )}
    </Bloco>
  );
}

export function DistribuicaoPorStatus({ cards, espacos, carregando }: { cards: CardDoPainel[]; espacos: EspacoDoPainel[]; carregando: boolean }) {
  const [espaco, setEspaco] = useState('');
  const { fatias, total } = useMemo(() => {
    const base = espaco ? cards.filter(c => c.space_id === espaco) : cards;
    const m = new Map<string, number>();
    base.forEach(c => m.set(c.status, (m.get(c.status) ?? 0) + 1));
    return { total: base.length, fatias: [...m.entries()].map(([status, n]) => ({ status, n, pct: base.length ? Math.round((n / base.length) * 100) : 0 })).sort((a, b) => b.n - a.n) };
  }, [cards, espaco]);
  const maior = fatias[0];

  return (
    <Bloco aria-labelledby="distribuicao-status">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 id="distribuicao-status" className="text-[15px] font-bold tracking-tight">Distribuição por Status</h2>
          <p className="text-xs text-muted-foreground">Cards agrupados por status</p>
        </div>
        <select aria-label="Espaço da distribuição" className={SELETOR} value={espaco} onChange={e => setEspaco(e.target.value)}>
          <option value="">Todos os espaços</option>
          {espacos.filter(e => !e.is_archived).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      </header>
      {carregando ? <Skeleton className="mt-3 h-[138px]" /> : total === 0 ? (
        <p className="flex h-[138px] items-center justify-center text-[13px] text-muted-foreground">Nenhum card neste espaço.</p>
      ) : (
        <div className="mt-2 flex flex-1 flex-wrap items-center gap-x-6 gap-y-3">
          <div className="relative h-[136px] w-[136px] shrink-0">
            <PieChart width={136} height={136}>
              <Pie data={fatias} dataKey="n" nameKey="status" innerRadius={44} outerRadius={65} paddingAngle={1} startAngle={90} endAngle={-270} isAnimationActive={false}>
                {fatias.map(f => <Cell key={f.status} fill={COR_STATUS[f.status] ?? '#94A3B8'} />)}
              </Pie>
            </PieChart>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-extrabold leading-none tabular-nums">{total}</span>
              <span className="text-xs text-muted-foreground">Total</span>
            </div>
          </div>
          <ul className="min-w-[200px] flex-1 space-y-0.5">
            {fatias.map(f => (
              <li key={f.status} className="flex items-center gap-2 text-xs">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: COR_STATUS[f.status] ?? '#94A3B8' }} aria-hidden />
                <span className="min-w-0 flex-1 truncate font-medium">{getCardStatusLabel(f.status)}</span>
                <span className="min-w-8 rounded-full bg-muted px-2 py-px text-center font-bold tabular-nums">{f.n}</span>
                <span className="w-9 text-right tabular-nums text-muted-foreground">{f.pct}%</span>
              </li>
            ))}
          </ul>
          {maior && (
            <div className="w-full rounded-xl border border-emerald-500/20 bg-emerald-500/[0.07] p-3 sm:w-[170px]">
              <p className="flex items-center gap-1.5 text-[13px] font-bold text-emerald-700 dark:text-emerald-400"><Lightbulb className="h-4 w-4" aria-hidden /> Insight</p>
              <p className="mt-1.5 text-xs leading-snug"><strong>{getCardStatusLabel(maior.status)}</strong> é o maior status, com {maior.pct}% dos cards.</p>
            </div>
          )}
        </div>
      )}
    </Bloco>
  );
}
