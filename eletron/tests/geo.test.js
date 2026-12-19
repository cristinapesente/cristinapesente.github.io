import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanciaKm, rumo, direcao, destino, circuloGeodesico, normalizaLon, raioAnelKm, quadrasDentro } from '../js/geo.js';

const SP = { lat: -23.5505, lon: -46.6333 };
const RIO = { lat: -22.9068, lon: -43.1729 };

test('distância São Paulo–Rio é de cerca de 360 km', () => {
  const d = distanciaKm(SP, RIO);
  assert.ok(d > 350 && d < 365, `obtido ${d}`);
});

test('distância de um ponto até ele mesmo é zero', () => {
  assert.equal(distanciaKm(SP, SP), 0);
});

test('o Rio fica a leste-nordeste de São Paulo', () => {
  const r = rumo(SP, RIO);
  assert.ok(r > 60 && r < 80, `obtido ${r}`);
  assert.equal(direcao(r), 'leste');
});

test('direção arredonda para os 8 pontos', () => {
  assert.equal(direcao(0), 'norte');
  assert.equal(direcao(359), 'norte');
  assert.equal(direcao(44), 'nordeste');
  assert.equal(direcao(225), 'sudoeste');
});

test('destino fica exatamente à distância pedida', () => {
  for (const km of [0.057, 2.2, 150, 5873]) {
    const p = destino(SP, 123, km);
    assert.ok(Math.abs(distanciaKm(SP, p) - km) < km * 1e-6 + 1e-9, `km=${km}`);
  }
});

test('círculo geodésico é fechado e equidistante', () => {
  const pts = circuloGeodesico(SP, 21, 72);
  assert.equal(pts.length, 73);
  assert.deepEqual(pts[0].map((x) => x.toFixed(9)), pts.at(-1).map((x) => x.toFixed(9)));
  for (const [lat, lon] of pts) assert.ok(Math.abs(distanciaKm(SP, { lat, lon }) - 21) < 1e-6);
});

test('círculo grande não tem saltos de longitude', () => {
  const pts = circuloGeodesico({ lat: 0, lon: 179 }, 5000);
  for (let i = 1; i < pts.length; i++) assert.ok(Math.abs(pts[i][1] - pts[i - 1][1]) < 180);
});

test('normalizaLon mantém a longitude entre -180 e 180', () => {
  assert.equal(normalizaLon(190), -170);
  assert.equal(normalizaLon(-190), 170);
  assert.equal(normalizaLon(45), 45);
});

test('escala: núcleo de urânio põe a camada K a cerca de 57 m', () => {
  const km = raioAnelKm(0.005, 1.5e-14);
  assert.ok(Math.abs(km - 0.0567) < 0.001, `obtido ${km}`);
});

test('escala: elétron põe a camada 1s do oxigênio a cerca de 5.873 km', () => {
  const km = raioAnelKm(0.0691, 2e-18);
  assert.ok(Math.abs(km - 5873.5) < 1, `obtido ${km}`);
});

test('quadras dentro de um anel de 272 m', () => {
  assert.equal(Math.round(quadrasDentro(0.272)), 23);
});
