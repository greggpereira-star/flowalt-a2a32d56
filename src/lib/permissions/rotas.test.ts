import { describe, expect, it } from 'vitest';
import { podeAcessar, ROTAS_DE_GESTAO } from './rotas';

const membro = { canViewCoordination: false, canViewCommercial: false, canViewFinancial: false };

describe('telas de gestao', () => {
  it('quem executa nao abre nenhuma', () => {
    Object.keys(ROTAS_DE_GESTAO).forEach(r => expect(podeAcessar(r, membro)).toBe(false));
  });
  it('as telas do time continuam abertas', () => {
    ['/', '/dashboard', '/tasks', '/gamification', '/time', '/clients', '/calendar'].forEach(r => expect(podeAcessar(r, membro)).toBe(true));
  });
  it('financeiro abre o financeiro e o comercial, nao a coordenacao', () => {
    const fin = { canViewCoordination: false, canViewCommercial: true, canViewFinancial: true };
    expect(podeAcessar('/financial', fin)).toBe(true);
    expect(podeAcessar('/altcontrol', fin)).toBe(true);
    expect(podeAcessar('/coordination', fin)).toBe(false);
  });
});
