import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregar, salvar, validar, CHAVE } from '../js/memoria.js';

const falso = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };

test('salva e recupera a localização da pessoa', () => {
  const a = falso();
  assert.ok(salvar(a, { lat: -23.56, lon: -46.65, fonte: 'gps', lugar: 'Av. Paulista', quando: 1, tamanho: 3, satelite: true }));
  assert.deepEqual(carregar(a), { lat: -23.56, lon: -46.65, fonte: 'gps', lugar: 'Av. Paulista', quando: 1, tamanho: 3, satelite: true });
});

test('trocar o tamanho não altera a localização salva', () => {
  const a = falso();
  salvar(a, { lat: 10, lon: 20, fonte: 'gps', tamanho: 0 });
  const e = carregar(a);
  salvar(a, { ...e, tamanho: 2 });
  const depois = carregar(a);
  assert.equal(depois.lat, 10);
  assert.equal(depois.lon, 20);
  assert.equal(depois.fonte, 'gps');
  assert.equal(depois.tamanho, 2);
});

test('dados corrompidos são ignorados', () => {
  const a = falso();
  a.setItem(CHAVE, '{quebrado');
  assert.equal(carregar(a), null);
  a.setItem(CHAVE, JSON.stringify({ lat: 200, lon: 0 }));
  assert.equal(carregar(a), null);
  assert.equal(validar({ lat: 'x', lon: 1 }), null);
});

test('armazenamento indisponível não quebra a página', () => {
  const quebrado = { getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('cheio'); } };
  assert.equal(carregar(quebrado), null);
  assert.equal(salvar(quebrado, { lat: 1, lon: 1 }), false);
});

test('fonte desconhecida vira "inicial"', () => {
  assert.equal(validar({ lat: 1, lon: 1, fonte: 'hack' }).fonte, 'inicial');
});
