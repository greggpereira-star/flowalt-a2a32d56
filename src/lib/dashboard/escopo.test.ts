import { describe, expect, it } from 'vitest';
import { apontamentoNoEscopo, cardNoEscopo, espacosDoSetor, eventoNoEscopo, type Escopo } from './escopo';

const espacos = [{ id: 's', name: 'Social Media' }, { id: 'a', name: 'Audiovisual' }, { id: 'd', name: 'Designer' }];
const agora = new Date('2026-11-27T12:00:00Z');
const e = (modo: Escopo['modo']): Escopo => ({ modo, usuarioId: 'eu', meusCards: new Set(['c1']), espacos: new Set(['s']) });

describe('espacosDoSetor', () => {
  const cards = [
    { space_id: 's', created_at: '2026-11-20T00:00:00Z' },
    { space_id: 's', created_at: '2026-11-21T00:00:00Z' },
    { space_id: 'a', created_at: '2026-10-01T00:00:00Z' },
    { space_id: 'd', created_at: '2026-06-01T00:00:00Z' },
    { space_id: 'x', created_at: '2026-11-20T00:00:00Z' },
    { space_id: null, created_at: '2026-11-20T00:00:00Z' },
  ];
  it('usa os espacos com cards nos ultimos 90 dias, sem repetir e sem espaco que nao existe', () => {
    expect(espacosDoSetor(null, espacos, cards, agora).sort()).toEqual(['a', 's']);
  });
  it('o setor do cadastro manda quando bate com um espaco, ignorando maiusculas', () => {
    expect(espacosDoSetor(' designer ', espacos, cards, agora)).toEqual(['d']);
    expect(espacosDoSetor('Financeiro', espacos, cards, agora).sort()).toEqual(['a', 's']);
  });
  it('sem cards e sem setor, devolve vazio', () => {
    expect(espacosDoSetor('', espacos, [], agora)).toEqual([]);
  });
});

describe('recortes', () => {
  it('card: meu pelo vinculo; do setor pelo espaco', () => {
    expect(cardNoEscopo({ id: 'c1', space_id: 'a' }, e('minhas'))).toBe(true);
    expect(cardNoEscopo({ id: 'c2', space_id: 's' }, e('minhas'))).toBe(false);
    expect(cardNoEscopo({ id: 'c2', space_id: 's' }, e('setor'))).toBe(true);
    expect(cardNoEscopo({ id: 'c1', space_id: null }, e('setor'))).toBe(false);
  });
  it('horas: as minhas ou as de cards do setor', () => {
    const setor = new Set(['c2']);
    expect(apontamentoNoEscopo({ user_id: 'eu', card_id: null }, e('minhas'), setor)).toBe(true);
    expect(apontamentoNoEscopo({ user_id: 'outro', card_id: 'c2' }, e('minhas'), setor)).toBe(false);
    expect(apontamentoNoEscopo({ user_id: 'outro', card_id: 'c2' }, e('setor'), setor)).toBe(true);
    expect(apontamentoNoEscopo({ user_id: 'eu', card_id: null }, e('setor'), setor)).toBe(false);
  });
  it('agenda: participo, criei ou e geral; no setor entram os eventos do espaco', () => {
    expect(eventoNoEscopo({ space_id: 'a' }, ['eu'], e('minhas'))).toBe(true);
    expect(eventoNoEscopo({ created_by: 'eu', space_id: 'a' }, [], e('minhas'))).toBe(true);
    expect(eventoNoEscopo({ space_id: null }, [], e('minhas'))).toBe(true);
    expect(eventoNoEscopo({ space_id: null }, ['outro'], e('minhas'))).toBe(false);
    expect(eventoNoEscopo({ space_id: 's' }, ['outro'], e('minhas'))).toBe(false);
    expect(eventoNoEscopo({ space_id: 's' }, ['outro'], e('setor'))).toBe(true);
  });
});

describe('horas de quem nao tem cargo de gestao', () => {
  const setor: Escopo = { ...e('setor'), soMinhasHoras: true };
  const cardsDoSetor = new Set(['c2']);
  it('no recorte do setor, hora de colega nao entra', () => {
    expect(apontamentoNoEscopo({ user_id: 'colega', card_id: 'c2' }, setor, cardsDoSetor)).toBe(false);
    expect(apontamentoNoEscopo({ user_id: 'eu', card_id: 'c2' }, setor, cardsDoSetor)).toBe(true);
    expect(apontamentoNoEscopo({ user_id: 'eu', card_id: 'fora' }, setor, cardsDoSetor)).toBe(false);
  });
});
