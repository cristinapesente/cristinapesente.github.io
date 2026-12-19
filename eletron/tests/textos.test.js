import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distancia, fraseAnel, fraseCeu, escapa } from '../js/textos.js';

test('distância formatada em metros e quilômetros', () => {
  assert.equal(distancia(0.0567), '57 m');
  assert.equal(distancia(2.2), '2,2 km');
  assert.equal(distancia(48.3), '48 km');
  assert.equal(distancia(5873.4), '5.873 km');
});

test('frases mudam com a escala', () => {
  assert.equal(fraseAnel(0.057), 'Dentro da sua quadra!');
  assert.match(fraseAnel(0.272), /cabem ≈ 23 quadras/);
  assert.match(fraseAnel(21), /De carro/);
  assert.match(fraseAnel(5873), /volta na Terra/);
  assert.match(fraseAnel(40417), /Não cabe na Terra/);
});

test('céu: 40 mil km fica na altura dos satélites geoestacionários', () => {
  assert.match(fraseCeu(40417), /na altura dos satélites geoestacionários/);
  assert.match(fraseCeu(129200), /até a Lua/);
});

test('escapa caracteres de HTML', () => {
  assert.equal(escapa('<b>"Rua" & \'Cia\'</b>'), '&#60;b&#62;&#34;Rua&#34; &#38; &#39;Cia&#39;&#60;/b&#62;');
});
