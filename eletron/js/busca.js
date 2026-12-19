// Cliente do Nominatim (OpenStreetMap) seguindo a política de uso:
// no máximo 1 requisição por segundo, sem autocompletar, com cache e tempo limite.
// https://operations.osmfoundation.org/policies/nominatim/

const BASE = 'https://nominatim.openstreetmap.org';
const INTERVALO_MS = 1100;
const TEMPO_LIMITE_MS = 8000;
const cache = new Map();
let fila = Promise.resolve();
let ultima = 0;

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** Faz um GET respeitando o intervalo mínimo entre chamadas. */
function pedir(caminho, params) {
  const url = `${BASE}/${caminho}?${new URLSearchParams({ format: 'jsonv2', 'accept-language': 'pt-BR', ...params })}`;
  if (cache.has(url)) return cache.get(url);
  const tarefa = (fila = fila.then(async () => {
    const falta = ultima + INTERVALO_MS - Date.now();
    if (falta > 0) await espera(falta);
    ultima = Date.now();
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), TEMPO_LIMITE_MS);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (!r.ok) throw new Error(`Nominatim respondeu ${r.status}`);
      return await r.json();
    } finally {
      clearTimeout(t);
    }
  }));
  // Não guarda falhas no cache e não deixa um erro travar a fila.
  fila = tarefa.catch(() => {});
  tarefa.catch(() => cache.delete(url));
  cache.set(url, tarefa);
  return tarefa;
}

/** Busca endereços. Retorna [{nome, detalhe, lat, lon}]. */
export async function buscarEndereco(texto) {
  const lista = await pedir('search', { q: texto, limit: '5' });
  return lista.map((x) => {
    const partes = String(x.display_name).split(',').map((s) => s.trim());
    return { nome: partes.slice(0, 2).join(', '), detalhe: partes.slice(2, 5).join(', '), lat: +x.lat, lon: +x.lon };
  });
}

/** Nome curto do lugar (rua, número, bairro, cidade) para um ponto. */
export async function nomeDoLugar(lat, lon) {
  const j = await pedir('reverse', { lat: lat.toFixed(5), lon: lon.toFixed(5), zoom: '17' });
  const a = j.address || {};
  const rua = a.road || a.pedestrian || a.square;
  const partes = [rua && a.house_number ? `${rua}, ${a.house_number}` : rua, a.suburb || a.neighbourhood || a.city_district, a.city || a.town || a.village];
  return partes.filter(Boolean).slice(0, 3).join(' · ') || j.display_name || '';
}
