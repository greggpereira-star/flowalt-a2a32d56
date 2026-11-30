import { describe, expect, it } from 'vitest';
import { agruparPorCard, filtrarCards, type CardFiltravel, type DadosDoFiltro } from './filtrarCards';

const card = (id: string, extra: Partial<CardFiltravel> = {}): CardFiltravel => ({ id, title: `Card ${id}`, status: 'todo', owner_id: null, ...extra });
const ids = (l: CardFiltravel[]) => l.map(c => c.id);
const dados: DadosDoFiltro = {
  responsaveis: agruparPorCard([{ card_id: 'a', pessoa: 'brendon' }, { card_id: 'a', pessoa: 'ana' }, { card_id: 'b', pessoa: 'ana' }]),
  itensDeChecklist: agruparPorCard([{ card_id: 'd', pessoa: 'brendon' }, { card_id: 'd', pessoa: null }]),
};
// quarta-feira, 25/11/2026, 12h no horario local
const agora = new Date(2026, 10, 25, 12);
const em = (dia: number, hora = 18) => new Date(2026, 10, dia, hora).toISOString();

describe('filtro por pessoa', () => {
  const cards = [card('a'), card('b'), card('c', { created_by: 'brendon' }), card('d'), card('e', { owner_id: 'brendon' })];

  it('responsavel vem de card_members mesmo com owner_id vazio (o erro de 30/11)', () => {
    expect(ids(filtrarCards(cards, { people: { assignee: ['brendon'] } }, dados))).toEqual(['a', 'e']);
  });
  it('"so o que e meu" salvo com os dois filtros mostra os cards em que a pessoa e responsavel', () => {
    expect(ids(filtrarCards(cards, { people: { assignee: ['brendon'], involved: ['brendon'] } }, dados))).toEqual(['a', 'e']);
  });
  it('envolvido inclui quem criou e quem tem item de checklist', () => {
    expect(ids(filtrarCards(cards, { people: { involved: ['brendon'] } }, dados))).toEqual(['a', 'c', 'd', 'e']);
  });
  it('enquanto os vinculos carregam, nao esvazia o quadro', () => {
    expect(filtrarCards(cards, { people: { assignee: ['brendon'] } }, {})).toHaveLength(5);
  });
});

describe('prazo e demais filtros', () => {
  const cards = [
    card('hoje', { due_date: em(25, 23) }),
    card('semana', { due_date: em(27) }),
    card('atrasado', { due_date: em(20) }),
    card('entregue', { due_date: em(20), status: 'delivered' }),
    card('longe', { due_date: new Date(2026, 11, 20).toISOString() }),
    card('sem'),
  ];
  it('hoje usa o dia local, inclusive tarde da noite', () => {
    expect(ids(filtrarCards(cards, { time: { due: 'today' } }, {}, agora))).toEqual(['hoje']);
  });
  it('esta semana (segunda a domingo) passou a valer', () => {
    expect(ids(filtrarCards(cards, { time: { due: 'week' } }, {}, agora))).toEqual(['hoje', 'semana']);
  });
  it('atrasado ignora entregue; sem data', () => {
    expect(ids(filtrarCards(cards, { time: { due: 'overdue' } }, {}, agora))).toEqual(['atrasado']);
    expect(ids(filtrarCards(cards, { time: { due: 'none' } }, {}, agora))).toEqual(['sem']);
  });
  it('bloqueados e sem checklist', () => {
    expect(ids(filtrarCards(cards, { status: { blocked_only: true } }, { bloqueados: new Set(['sem']) }))).toEqual(['sem']);
    expect(ids(filtrarCards(cards, { quality: { no_checklist: true } }, { comChecklist: new Set(['hoje', 'semana', 'atrasado', 'entregue', 'longe']) }))).toEqual(['sem']);
  });
  it('sem filtro devolve tudo', () => {
    expect(filtrarCards(cards, {})).toHaveLength(cards.length);
  });
});
