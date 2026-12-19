// Marcos e cidades perto de cada anel (funções puras sobre listas de dados).
import { distanciaKm, rumo, direcao } from './geo.js';

const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Converte as linhas compactas dos JSON em objetos. */
export const lerMarcos = (linhas) => linhas.map(([nome, lat, lon, cat, nota]) => ({ nome, lat, lon, cat, nota }));
export const lerCidades = (linhas) => linhas.map(([nome, lat, lon, pop, pais]) => ({ nome, lat, lon, pop, pais }));

/** Tolerância (km) para considerar que um lugar está "na linha" do anel. */
export const tolerancia = (km) => Math.max(km * 0.15, 0.04);

/** Até `max` marcos mais próximos da linha do anel (ignora o que está no próprio pin). */
export function marcosNoAnel(centro, km, marcos, max = 2) {
  const tol = tolerancia(km);
  return marcos
    .map((m) => ({ m, d: distanciaKm(centro, m) }))
    .filter(({ d }) => d > 0.03 && Math.abs(d - km) <= tol)
    .sort((a, b) => Math.abs(a.d - km) - Math.abs(b.d - km))
    .slice(0, max)
    .map(({ m }) => ({ ...m, direcao: direcao(rumo(centro, m)) }));
}

/** A cidade mais populosa perto da linha de um anel grande (≥ 30 km). */
export function cidadeNoAnel(centro, km, cidades) {
  if (km < 30) return null;
  const tol = Math.max(km * 0.05, 2);
  let melhor = null;
  for (const c of cidades) {
    if (Math.abs(c.lat - centro.lat) * 111 > km * 1.1) continue; // filtro rápido por latitude
    const d = distanciaKm(centro, c);
    if (Math.abs(d - km) <= tol && (!melhor || c.pop > melhor.pop)) melhor = c;
  }
  return melhor && { ...melhor, direcao: direcao(rumo(centro, melhor)) };
}

/** Marcos cujo nome contém o texto (sem diferenciar acentos). */
export function buscarMarcos(texto, marcos, max = 4) {
  const q = semAcento(texto.trim());
  if (q.length < 2) return [];
  return marcos.filter((m) => semAcento(m.nome).includes(q)).slice(0, max);
}
