// Monta o estilo do mapa: base vetorial do OpenFreeMap (ruas, quadras, prédios),
// satélite opcional, nomes em português por zoom (rotulos.js) e o globo ao afastar.
import { camadasRotulos } from './rotulos.js';

export const URL_ESTILO_BASE = 'https://tiles.openfreemap.org/styles/liberty';

const GLOBO = {
  projection: { type: 'globe' },
  sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0] },
};

/**
 * Recebe o estilo-base (JSON) e devolve o estilo da página.
 * Do base ficam só as camadas de desenho; os textos do base saem e entram os nossos.
 */
export function montarEstilo(base, satelite) {
  const desenho = base.layers
    .filter((c) => c.type !== 'symbol')
    .map((c) => ({ ...c, metadata: { ...(c.metadata || {}), base: true } }));
  return {
    version: 8,
    ...GLOBO,
    glyphs: base.glyphs,
    sprite: base.sprite,
    sources: { ...base.sources, satelite },
    layers: [
      ...desenho,
      { id: 'satelite', type: 'raster', source: 'satelite', layout: { visibility: 'none' } },
      ...camadasRotulos('claro'),
    ],
  };
}

/** Plano B, se o estilo-base não carregar: só o satélite. */
export function estiloReserva(satelite) {
  return {
    version: 8,
    ...GLOBO,
    sources: { satelite },
    layers: [{ id: 'satelite', type: 'raster', source: 'satelite' }],
  };
}

/** Ids das camadas do mapa-base, para esconder quando o satélite estiver ligado. */
export const camadasBase = (estilo) => estilo.layers.filter((c) => c.metadata?.base).map((c) => c.id);
