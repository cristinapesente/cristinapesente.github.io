// Nomes do mapa (países, cidades, bairros, ruas, números) que aparecem conforme o zoom.
// Usam a fonte vetorial `openmaptiles` do estilo-base (OpenFreeMap, esquema OpenMapTiles).

/** Nome em português quando existir; senão, em alfabeto latino; senão, o original. */
export const NOME = ['coalesce', ['get', 'name:pt'], ['get', 'name:latin'], ['get', 'name']];

const REGULAR = ['Noto Sans Regular'];
const NEGRITO = ['Noto Sans Bold'];
const ITALICO = ['Noto Sans Italic'];

/** Cores dos nomes: escuros sobre o mapa claro, brancos sobre satélite ou tema escuro. */
export function coresRotulos(tema) {
  return tema === 'claro'
    ? { texto: '#10222a', suave: '#4a5d66', agua: '#2a6f97', halo: 'rgba(255,255,255,.95)' }
    : { texto: '#ffffff', suave: '#e6edf0', agua: '#bfe3ff', halo: 'rgba(8,16,24,.9)' };
}

const lugar = (...classes) => ['match', ['get', 'class'], classes, true, false];

/**
 * Camadas em ordem de zoom: países → estados → cidades → vilas → bairros → ruas → números.
 * `tipo` diz a que cor cada camada usa (texto, suave ou agua).
 */
export function camadasRotulos(tema = 'claro') {
  const c = coresRotulos(tema);
  const camada = (id, tipo, minzoom, maxzoom, sourceLayer, filtro, layout) => ({
    id: `rotulo-${id}`, type: 'symbol', source: 'openmaptiles', 'source-layer': sourceLayer, minzoom, maxzoom,
    ...(filtro ? { filter: filtro } : {}),
    metadata: { tipo },
    layout: { 'text-field': NOME, 'text-font': REGULAR, 'text-max-width': 8, ...layout },
    paint: { 'text-color': c[tipo], 'text-halo-color': c.halo, 'text-halo-width': 1.6, 'text-halo-blur': 0.5 },
  });
  return [
    camada('agua', 'agua', 3, 24, 'water_name', ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false],
      { 'text-font': ITALICO, 'text-size': ['interpolate', ['linear'], ['zoom'], 3, 11, 10, 14] }),
    camada('numero', 'suave', 17, 24, 'housenumber', null,
      { 'text-field': ['get', 'housenumber'], 'text-size': 11 }),
    camada('rua', 'texto', 14, 24, 'transportation_name',
      ['match', ['get', 'class'], ['minor', 'service', 'track', 'path', 'pedestrian'], true, false],
      { 'symbol-placement': 'line', 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 11, 18, 14] }),
    camada('avenida', 'texto', 11, 24, 'transportation_name',
      ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'], true, false],
      { 'symbol-placement': 'line', 'text-font': NEGRITO, 'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10, 18, 15] }),
    camada('bairro', 'suave', 12, 24, 'place', lugar('suburb', 'quarter', 'neighbourhood'),
      { 'text-transform': 'uppercase', 'text-letter-spacing': 0.08, 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 16, 14] }),
    camada('vilarejo', 'texto', 10, 16, 'place', lugar('village', 'hamlet'),
      { 'text-size': ['interpolate', ['linear'], ['zoom'], 10, 11, 14, 14] }),
    camada('cidade-pequena', 'texto', 7, 15, 'place', lugar('town'),
      { 'text-size': ['interpolate', ['linear'], ['zoom'], 7, 11, 12, 16] }),
    camada('cidade', 'texto', 3, 14, 'place', lugar('city'),
      { 'text-font': NEGRITO, 'symbol-sort-key': ['get', 'rank'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 3, 11, 8, 15, 12, 20] }),
    camada('estado', 'suave', 4, 8, 'place', lugar('state'),
      { 'text-font': ITALICO, 'text-transform': 'uppercase', 'text-letter-spacing': 0.1, 'text-size': 11 }),
    camada('pais', 'texto', 1, 7, 'place', lugar('country'),
      { 'text-font': NEGRITO, 'symbol-sort-key': ['get', 'rank'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11, 6, 17] }),
  ];
}
