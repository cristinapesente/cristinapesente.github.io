// Guarda a localização da pessoa e as preferências no navegador.
// A localização só muda por ação manual: arrastar o pin, buscar um lugar ou usar "Minha localização".

export const CHAVE = 'eletron-local-v3';
const FONTES = new Set(['inicial', 'gps', 'busca', 'arrasto']);

/** Valida um objeto salvo; devolve null se estiver ausente ou corrompido. */
export function validar(dados) {
  if (!dados || typeof dados !== 'object') return null;
  const { lat, lon } = dados;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return {
    lat, lon,
    fonte: FONTES.has(dados.fonte) ? dados.fonte : 'inicial',
    lugar: typeof dados.lugar === 'string' ? dados.lugar.slice(0, 200) : '',
    quando: Number.isFinite(dados.quando) ? dados.quando : 0,
    tamanho: Number.isInteger(dados.tamanho) ? dados.tamanho : 0,
    satelite: dados.satelite === true,
  };
}

/** Lê o estado salvo (ou null). `armazenamento` é localStorage ou um substituto nos testes. */
export function carregar(armazenamento) {
  try {
    return validar(JSON.parse(armazenamento.getItem(CHAVE) || 'null'));
  } catch {
    return null;
  }
}

/** Salva o estado; falhas (modo privado, cota cheia) são ignoradas. */
export function salvar(armazenamento, estado) {
  const dados = validar(estado);
  if (!dados) return false;
  try {
    armazenamento.setItem(CHAVE, JSON.stringify(dados));
    return true;
  } catch {
    return false;
  }
}
