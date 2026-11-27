import { describe, expect, it } from 'vitest';
import { alertasImediatos, atrasadosEm, gargalosPorEspaco, resumoDeClientes, rotuloDeVencimento, serieDeHoras, type CardDoPainel, type ClienteDoPainel } from './geral-metrics';

const card = (p: Partial<CardDoPainel>): CardDoPainel => ({ id: 'x', status: 'todo', space_id: null, due_date: '2026-11-10T12:00:00Z', completed_at: null, created_at: '2026-11-01T12:00:00Z', ...p });

describe('atrasadosEm', () => {
  const t = new Date('2026-11-20T12:00:00Z');
  it('conta o aberto vencido e ignora sem prazo, prazo futuro e criado depois', () => {
    expect(atrasadosEm([card({}), card({ due_date: null }), card({ due_date: '2026-11-25T00:00:00Z' }), card({ created_at: '2026-11-21T00:00:00Z' })], t)).toBe(1);
  });
  it('concluido depois do instante ainda contava; concluido antes, nao', () => {
    expect(atrasadosEm([card({ status: 'delivered', completed_at: '2026-11-22T00:00:00Z' })], t)).toBe(1);
    expect(atrasadosEm([card({ status: 'delivered', completed_at: '2026-11-15T00:00:00Z' })], t)).toBe(0);
    expect(atrasadosEm([card({ status: 'approved', completed_at: null })], t)).toBe(0);
  });
});

describe('serieDeHoras', () => {
  const inicio = new Date(2026, 10, 22, 0, 0);
  const fim = new Date(2026, 10, 28, 23, 59);
  it('devolve os 7 dias, inclusive os zerados, somando horas e pessoas', () => {
    const s = serieDeHoras(
      [
        { started_at: new Date(2026, 10, 23, 9).toISOString(), duration_seconds: 3600, is_running: false, user_id: 'a' },
        { started_at: new Date(2026, 10, 23, 22, 30).toISOString(), duration_seconds: 1800, is_running: false, user_id: 'b' },
        { started_at: new Date(2026, 10, 30, 9).toISOString(), duration_seconds: 3600, is_running: false, user_id: 'a' },
      ],
      inicio, fim, new Date(2026, 10, 27, 12),
    );
    expect(s).toHaveLength(7);
    expect(s[0]).toEqual({ dia: '2026-11-22', horas: 0, pessoas: 0 });
    expect(s[1]).toEqual({ dia: '2026-11-23', horas: 1.5, pessoas: 2 });
    expect(s.reduce((t, d) => t + d.horas, 0)).toBe(1.5);
  });
  it('cronometro em andamento conta ate agora', () => {
    const s = serieDeHoras([{ started_at: new Date(2026, 10, 27, 10).toISOString(), duration_seconds: null, is_running: true }], inicio, fim, new Date(2026, 10, 27, 12));
    expect(s[5].horas).toBe(2);
  });
});

describe('alertasImediatos', () => {
  it('ordem fixa, singular e plural, e some o que e zero', () => {
    const a = alertasImediatos({ vencemHoje: 3, criticos: 1, aprovacoesMinhas: 1, emRevisao: 5 });
    expect(a.map(x => x.title)).toEqual(['3 cards vencem hoje', '1 card crítico', '1 aprovação pendente']);
    expect(alertasImediatos({ vencemHoje: 0, criticos: 0, aprovacoesMinhas: 0, emRevisao: 0 })).toEqual([]);
  });
  it('sem aprovacao minha, mostra o que esta em revisao', () => {
    expect(alertasImediatos({ vencemHoje: 0, criticos: 0, aprovacoesMinhas: 0, emRevisao: 2 })[0].title).toBe('2 cards em revisão');
  });
});

describe('gargalosPorEspaco', () => {
  const espacos = [
    { id: 'a', name: 'Audiovisual' }, { id: 's', name: 'Social' }, { id: 'd', name: 'Designer' },
    { id: 'z', name: 'Arquivado', is_archived: true }, { id: 'o', name: 'Sistema', is_system: true },
  ];
  it('ordena por atraso, mantem os zerados, calcula a barra e a concentracao', () => {
    const r = gargalosPorEspaco(espacos, new Map([['a', 4], ['s', 2]]));
    expect(r.linhas.map(l => [l.nome, l.atrasados, l.pct])).toEqual([['Audiovisual', 4, 100], ['Social', 2, 50], ['Designer', 0, 0]]);
    expect(r.insight).toEqual({ nome: 'Audiovisual', pct: 67 });
  });
  it('sem atraso nao ha frase', () => {
    expect(gargalosPorEspaco(espacos, new Map()).insight).toBeNull();
  });
});

describe('resumoDeClientes', () => {
  const c = (id: string, score: number, estado: ClienteDoPainel['estado']): ClienteDoPainel => ({ id, nome: id, score, estado });
  it('conta, tira a media e destaca melhor, atencao e pior', () => {
    const r = resumoDeClientes([c('a', 80, 'healthy'), c('b', 90, 'healthy'), c('c', 52, 'attention'), c('d', 25, 'critical'), c('e', 40, 'loss')]);
    expect([r.saudaveis, r.atencao, r.criticos, r.media]).toEqual([2, 1, 2, 57]);
    expect(r.destaques.map(x => x.id)).toEqual(['b', 'c', 'd']);
  });
  it('sem uma categoria, completa com os menores scores sem repetir', () => {
    const r = resumoDeClientes([c('a', 25, 'critical'), c('b', 29, 'critical'), c('c', 90, 'healthy')]);
    expect(r.destaques.map(x => x.id)).toEqual(['c', 'a', 'b']);
    expect(resumoDeClientes([]).media).toBe(0);
  });
});

describe('rotuloDeVencimento', () => {
  it('hoje, singular e plural', () => {
    expect(rotuloDeVencimento(0)).toBe('Venceu hoje');
    expect(rotuloDeVencimento(1)).toBe('Venceu há 1 dia');
    expect(rotuloDeVencimento(7)).toBe('Venceu há 7 dias');
  });
});
