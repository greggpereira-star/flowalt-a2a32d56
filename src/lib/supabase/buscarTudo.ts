// A API devolve no maximo 1000 linhas por pedido. Para tabelas de vinculo, que crescem sem parar, busca em paginas.
const PAGINA = 1000;

export async function buscarTudo<T>(pagina: (de: number, ate: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const tudo: T[] = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await pagina(de, de + PAGINA - 1);
    if (error) throw error;
    const linhas = (data ?? []) as T[];
    tudo.push(...linhas);
    if (linhas.length < PAGINA) return tudo;
  }
}
