import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camadasRotulos, coresRotulos } from '../js/rotulos.js';

const porId = (tema) => Object.fromEntries(camadasRotulos(tema).map((c) => [c.id.replace('rotulo-', ''), c]));

test('nomes surgem em ordem: países, cidades, bairros, ruas, números', () => {
  const c = porId('claro');
  const ordem = ['pais', 'cidade', 'cidade-pequena', 'avenida', 'bairro', 'rua', 'numero'];
  for (let i = 1; i < ordem.length; i++) {
    assert.ok(c[ordem[i - 1]].minzoom <= c[ordem[i]].minzoom, `${ordem[i - 1]} antes de ${ordem[i]}`);
  }
  assert.ok(c.numero.minzoom >= 16, 'números só bem de perto');
});

test('cada camada aparece em alguma faixa de zoom e usa a fonte de rótulos', () => {
  for (const c of camadasRotulos()) {
    assert.ok(c.minzoom < c.maxzoom, c.id);
    assert.equal(c.source, 'openmaptiles');
    assert.ok(c.id.startsWith('rotulo-'));
  }
});

test('nomes preferem português', () => {
  const campo = porId('claro').cidade.layout['text-field'];
  assert.deepEqual(campo[1], ['get', 'name:pt']);
});

test('no satélite os nomes ficam claros com contorno escuro', () => {
  const sat = porId('satelite').cidade.paint;
  assert.equal(sat['text-color'], coresRotulos('satelite').texto);
  assert.match(sat['text-halo-color'], /^rgba\(8/);
});
