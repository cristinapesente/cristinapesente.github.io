// Dados fixos do projeto: átomos, tamanhos, categorias de marcos e camadas do mapa.

/** Raio médio da Terra (km), metade da circunferência e circunferência. */
export const RAIO_TERRA_KM = 6371;
export const MEIA_VOLTA_KM = 20015;
export const VOLTA_KM = 40075;

/** Altura da pessoa (m) usada como escala. */
export const ALTURA_M = 1.7;

/**
 * Camadas de cada átomo: [id, nome, cor, raio mais provável em Å].
 * Oxigênio: cargas nucleares efetivas de Clementi e Raimondi (1963).
 * Urânio: estimativas aproximadas (camadas internas com contração relativística).
 */
export const ATOMOS = {
  oxigenio: [
    ['1s', 'Camada 1s', '#ff5a3c', 0.0691],
    ['2p', 'Camada 2p', '#14b8a6', 0.4755],
    ['2s', 'Camada 2s', '#6c8cff', 0.617],
    ['borda', 'Borda do átomo', '#ffc83d', 1.52],
  ],
  uranio: [
    ['K', 'Camada K (1s)', '#ff5a3c', 0.005],
    ['L', 'Camada L', '#14b8a6', 0.024],
    ['M', 'Camada M', '#6c8cff', 0.067],
    ['borda', 'Borda do átomo', '#ffc83d', 1.86],
  ],
};

/** Tamanhos que a pessoa pode escolher: diâmetro do objeto (m) e átomo usado. */
export const TAMANHOS = [
  { id: 'u', nome: 'Núcleo de urânio', diametro: 1.5e-14, atomo: 'uranio', quem: 'um núcleo de urânio',
    fato: 'O urânio tem 92 elétrons. Os mais internos ficam tão perto do núcleo que se movem a mais da metade da velocidade da luz.',
    nota: 'No urânio, as camadas K, L e M estão bem perto do núcleo; os elétrons de fora definem a borda do átomo.' },
  { id: 'o', nome: 'Núcleo de oxigênio', diametro: 5.4e-15, atomo: 'oxigenio', quem: 'um núcleo de oxigênio',
    fato: 'Cada respiração leva cerca de 10²² átomos de oxigênio para dentro dos seus pulmões.', nota: '' },
  { id: 'p', nome: 'Próton', diametro: 1.68e-15, atomo: 'oxigenio', quem: 'um próton',
    fato: 'Um próton é cerca de 1.836 vezes mais pesado que um elétron.', nota: '' },
  { id: 'e', nome: 'Elétron', diametro: 2e-18, atomo: 'oxigenio', quem: 'um elétron',
    fato: 'Ninguém mediu o tamanho do elétron: 2 × 10⁻¹⁸ m é só o limite máximo. Ele pode ser ainda menor!',
    nota: 'O tamanho do elétron é só um limite máximo; se for menor, os anéis ficam ainda mais longe.' },
];

/** Referências no céu para anéis que não cabem na superfície da Terra. */
export const CEU = [
  { km: 408, de: 'da Estação Espacial', ate: 'até a Estação Espacial' },
  { km: 20200, de: 'dos satélites GPS', ate: 'até os satélites GPS' },
  { km: 35786, de: 'dos satélites geoestacionários', ate: 'até os satélites geoestacionários' },
  { km: 384400, de: 'da Lua', ate: 'até a Lua' },
];

/** Categorias dos marcos: nome, cor do selo e desenho SVG (24×24). */
export const CATEGORIAS = {
  a: { nome: 'arquitetura', cor: '#ffc83d', svg: '<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6" fill="none" stroke="#10222a" stroke-width="2.2" stroke-linejoin="round"/>' },
  h: { nome: 'história', cor: '#ff9e7a', svg: '<path d="M4 20h16M5 9h14M6 9v11M10 9v11M14 9v11M18 9v11M3 9l9-5 9 5" fill="none" stroke="#10222a" stroke-width="2"/>' },
  s: { nome: 'ciência', cor: '#9fd0ff', svg: '<g fill="none" stroke="#10222a" stroke-width="1.8"><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/></g><circle cx="12" cy="12" r="2" fill="#10222a"/>' },
  n: { nome: 'natureza', cor: '#9be3a0', svg: '<path d="M2 20l7-12 4 6 3-4 6 10z" fill="none" stroke="#10222a" stroke-width="2" stroke-linejoin="round"/>' },
};

/** Fontes de mapa raster (todas gratuitas, com crédito exibido). */
const carto = (estilo) => ['a', 'b', 'c', 'd'].map((sub) => `https://${sub}.basemaps.cartocdn.com/rastertiles/${estilo}/{z}/{x}/{y}@2x.png`);
export const MAPAS = {
  ruas: (escuro) => ({ type: 'raster', tiles: carto(escuro ? 'dark_all' : 'voyager'), tileSize: 512, maxzoom: 20,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>' }),
  satelite: () => ({ type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
    tileSize: 256, maxzoom: 19, attribution: 'Imagens &copy; Esri, Maxar, Earthstar Geographics' }),
};

/** Ponto inicial: Avenida Paulista, São Paulo. */
export const INICIO = { lat: -23.5614, lon: -46.6559 };
