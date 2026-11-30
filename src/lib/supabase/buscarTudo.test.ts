import { describe, expect, it } from 'vitest';
import { buscarTudo } from './buscarTudo';

const fonte = (total: number) => (de: number, ate: number) =>
  Promise.resolve({ data: Array.from({ length: total }, (_, i) => i).slice(de, ate + 1), error: null });

describe('buscarTudo', () => {
  it('passa do limite de 1000 linhas sem perder nem repetir', async () => {
    const r = await buscarTudo<number>(fonte(2300));
    expect(r).toHaveLength(2300);
    expect(new Set(r).size).toBe(2300);
  });
  it('para quando a pagina vem incompleta, tambem no multiplo exato', async () => {
    expect(await buscarTudo<number>(fonte(1000))).toHaveLength(1000);
    expect(await buscarTudo<number>(fonte(0))).toHaveLength(0);
  });
  it('propaga o erro', async () => {
    await expect(buscarTudo(() => Promise.resolve({ data: null, error: new Error('x') }))).rejects.toThrow('x');
  });
});
