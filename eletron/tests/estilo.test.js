import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarEstilo, estiloReserva, camadasBase } from '../js/estilo.js';

const base = {
  version: 8,
  glyphs: 'https://x/fonts/{fontstack}/{range}.pbf',
  sprite: 'https://x/sprites/ofm',
  sources: { openmaptiles: { type: 'vector', url: 'https://x/planet' } },
  layers: [
    { id: 'background', type: 'background' },
    { id: 'road_minor', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation' },
    { id: 'building', type: 'fill', source: 'openmaptiles', 'source-layer': 'building' },
    { id: 'label_city', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place' },
  ],
};
const sat = { type: 'raster', tiles: ['https://s/{z}/{y}/{x}'], tileSize: 256 };

test('estilo usa globo e mantém ruas e prédios do base', () => {
  const e = montarEstilo(base, sat);
  assert.equal(e.projection.type, 'globe');
  const ids = e.layers.map((c) => c.id);
  assert.ok(ids.includes('road_minor') && ids.includes('building'));
  assert.equal(e.glyphs, base.glyphs);
  assert.ok(e.sources.openmaptiles && e.sources.satelite);
});

test('textos do base saem; entram os nomes em português, acima do satélite', () => {
  const e = montarEstilo(base, sat);
  const ids = e.layers.map((c) => c.id);
  assert.ok(!ids.includes('label_city'));
  const iSat = ids.indexOf('satelite');
  assert.ok(iSat > ids.indexOf('building'));
  assert.ok(ids.filter((id) => id.startsWith('rotulo-')).every((id) => ids.indexOf(id) > iSat));
});

test('camadasBase lista só o desenho do base', () => {
  assert.deepEqual(camadasBase(montarEstilo(base, sat)), ['background', 'road_minor', 'building']);
});

test('reserva mostra o satélite no globo', () => {
  const e = estiloReserva(sat);
  assert.equal(e.projection.type, 'globe');
  assert.equal(e.layers[0].id, 'satelite');
});
