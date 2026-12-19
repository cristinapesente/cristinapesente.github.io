// Funções puras de geografia e de escala (sem DOM), testadas em tests/geo.test.js.
import { RAIO_TERRA_KM, ALTURA_M } from './config.js';

const RAD = Math.PI / 180;
const DIRECOES = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];

/** Distância em km pela fórmula de haversine. */
export function distanciaKm(a, b) {
  const p1 = a.lat * RAD, p2 = b.lat * RAD;
  const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2;
  return 2 * RAIO_TERRA_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Rumo inicial de a para b, em graus (0 = norte, sentido horário). */
export function rumo(a, b) {
  const p1 = a.lat * RAD, p2 = b.lat * RAD, dl = (b.lon - a.lon) * RAD;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

/** Nome da direção (8 pontos) para um rumo em graus. */
export const direcao = (graus) => DIRECOES[Math.round(graus / 45) % 8];

/** Ponto a `km` de `centro` no rumo `graus` (círculo máximo). */
export function destino(centro, graus, km) {
  const p1 = centro.lat * RAD, l1 = centro.lon * RAD, d = km / RAIO_TERRA_KM, t = graus * RAD;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(t));
  const l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return { lat: p2 / RAD, lon: l2 / RAD };
}

/**
 * Círculo geodésico de raio `km` como lista de [lat, lon].
 * As longitudes ficam contínuas (sem saltos de 360°) para o desenho não se partir.
 */
export function circuloGeodesico(centro, km, pontos = 180) {
  const out = [];
  let anterior = null;
  for (let i = 0; i <= pontos; i++) {
    const p = destino(centro, (i / pontos) * 360, km);
    let lon = p.lon;
    if (anterior !== null) {
      while (lon - anterior > 180) lon -= 360;
      while (lon - anterior < -180) lon += 360;
    }
    anterior = lon;
    out.push([p.lat, lon]);
  }
  return out;
}

/** Normaliza a longitude para o intervalo [-180, 180). */
export const normalizaLon = (lon) => ((((lon + 180) % 360) + 360) % 360) - 180;

/**
 * Distância do anel (km) quando o objeto de `diametroM` é ampliado até a altura da pessoa.
 * raioA: raio do orbital em ångströms (1 Å = 1e-10 m).
 */
export const raioAnelKm = (raioA, diametroM) => (raioA * 1e-10 * (ALTURA_M / diametroM)) / 1000;

/** Quantas quadras de 100 m × 100 m cabem num círculo de raio `km`. */
export const quadrasDentro = (km) => Math.PI * (km * 1000) ** 2 / 10000;
