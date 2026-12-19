import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerMarcos, lerCidades, marcosNoAnel, cidadeNoAnel, buscarMarcos } from '../js/lugares.js';

const marcos = lerMarcos(JSON.parse(readFileSync(new URL('../dados/marcos.json', import.meta.url))));
const cidades = lerCidades(JSON.parse(readFileSync(new URL('../dados/cidades.json', import.meta.url))));
const SP = { lat: -23.5475, lon: -46.6361 };

test('dados dos marcos são válidos', () => {
  assert.ok(marcos.length > 200);
  const nomes = new Set();
  for (const m of marcos) {
    assert.ok(m.nome && m.nota, m.nome);
    assert.ok(Math.abs(m.lat) <= 90 && Math.abs(m.lon) <= 180, m.nome);
    assert.ok('ahsn'.includes(m.cat), m.nome);
    assert.ok(!nomes.has(m.nome), `duplicado: ${m.nome}`);
    nomes.add(m.nome);
  }
});

test('em São Paulo, no tamanho de elétron, o anel 1s passa pelo Castelo de Elmina', () => {
  const r = marcosNoAnel(SP, 5873, marcos);
  assert.equal(r[0].nome, 'Castelo de Elmina');
  assert.equal(r[0].direcao, 'nordeste');
});

test('o marco onde está o pin não conta como perto do anel', () => {
  const masp = marcos.find((m) => m.nome === 'MASP');
  assert.ok(!marcosNoAnel(masp, 0.057, marcos).some((m) => m.nome === 'MASP'));
});

test('cidade grande perto da borda do átomo de oxigênio (154 km)', () => {
  const c = cidadeNoAnel(SP, 154, cidades);
  assert.ok(c && c.nome, 'deveria achar uma cidade');
});

test('busca de marcos ignora acentos', () => {
  assert.equal(buscarMarcos('pao de acucar', marcos)[0].nome, 'Pão de Açúcar');
  assert.deepEqual(buscarMarcos('x', marcos), []);
});
