// Formatação de números e frases dos cartões (funções puras, testadas em tests/textos.test.js).
import { MEIA_VOLTA_KM, VOLTA_KM, CEU } from './config.js';
import { quadrasDentro } from './geo.js';

const fmt = (x, casas = 0) =>
  x.toLocaleString('pt-BR', { maximumFractionDigits: casas, minimumFractionDigits: casas });

/** "57 m", "2,2 km", "48 km", "5.873 km". */
export function distancia(km) {
  if (km < 1) return `${fmt(km * 1000)} m`;
  return `${fmt(km, km < 10 ? 1 : 0)} km`;
}

/** Escapa texto para inserir em HTML. Use sempre com dados externos. */
export const escapa = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Frase de comparação com o céu para anéis maiores que meia volta na Terra. */
export function fraseCeu(km) {
  let ref = CEU[0];
  for (const c of CEU) if (Math.abs(Math.log(km / c.km)) < Math.abs(Math.log(km / ref.km))) ref = c;
  const x = km / ref.km;
  if (x > 0.9 && x < 1.15) return `Não cabe na Terra! Para cima, ficaria na altura ${ref.de}.`;
  return `Não cabe na Terra! Para cima, ficaria a ≈ ${fmt(x, x < 10 ? 1 : 0)}× a distância ${ref.ate}.`;
}

/** Frase principal de um anel (sem os marcos). */
export function fraseAnel(km) {
  if (km > MEIA_VOLTA_KM) return fraseCeu(km);
  if (km < 0.1) return 'Dentro da sua quadra!';
  if (km < 0.15) return 'Na quadra ao lado.';
  if (km < 3) return `Dentro deste anel cabem ≈ ${fmt(quadrasDentro(km))} quadras de 100 m × 100 m. A pé, ≈ ${fmt((km / 5) * 60)} min até a linha.`;
  if (km < 60) return `De carro, ≈ ${fmt((km / 40) * 60)} min até a linha.`;
  return `≈ ${fmt((km / VOLTA_KM) * 100, km < 4000 ? 1 : 0)}% de uma volta na Terra.`;
}
