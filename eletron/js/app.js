// Liga o mapa (MapLibre GL, carregado antes como global `maplibregl`) à interface.
// Afastado, o mapa é um globo; ao aproximar, vira mapa de ruas.
import { camadasRotulos, coresRotulos } from './rotulos.js';
import { URL_ESTILO_BASE, montarEstilo, estiloReserva, camadasBase } from './estilo.js';
import { TAMANHOS, ATOMOS, CATEGORIAS, MAPAS, INICIO, MEIA_VOLTA_KM } from './config.js';
import { distanciaKm, circuloGeodesico, normalizaLon, raioAnelKm } from './geo.js';
import { distancia, fraseAnel, escapa } from './textos.js';
import { lerMarcos, lerCidades, marcosNoAnel, cidadeNoAnel, buscarMarcos, tolerancia } from './lugares.js';
import { buscarEndereco, nomeDoLugar } from './busca.js';
import { carregar, salvar } from './memoria.js';

const $ = (id) => document.getElementById(id);
const ZOOM_RUA_KM = 2.5; // anéis até este raio são enquadrados primeiro
const largo = () => innerWidth > 760;

// ---------- estado ----------
// A localização vem da memória e só muda por ação manual (arrastar, buscar, "Minha localização").
const estado = { lat: INICIO.lat, lon: INICIO.lon, fonte: 'inicial', lugar: '', quando: 0, tamanho: 0, satelite: false, foco: null };
Object.assign(estado, carregar(localStorage) || {});
if (!TAMANHOS[estado.tamanho]) estado.tamanho = 0;
const guardar = () => salvar(localStorage, estado);
const centro = () => ({ lat: estado.lat, lon: estado.lon });

let marcos = [], cidades = [];

/** Anéis do tamanho atual, do mais interno ao mais externo. */
function aneis() {
  const t = TAMANHOS[estado.tamanho];
  return ATOMOS[t.atomo].map(([id, nome, cor, raioA]) => ({ id, nome, cor, km: raioAnelKm(raioA, t.diametro) }));
}
const cabeNaTerra = (a) => a.km < MEIA_VOLTA_KM * 0.98;

// ---------- curiosidade e introdução ----------
// A curiosidade fica no painel até a pessoa fechar ou trocar de tamanho.
let fatoFechado = false;
$('fechar-fato').addEventListener('click', () => { fatoFechado = true; $('fato').hidden = true; });

// A introdução aparece na primeira visita; o botão ? reabre.
const CHAVE_INTRO = 'eletron-intro-visto';
function mostrarIntro(sim) {
  $('intro').hidden = !sim;
  if (sim) $('fechar-intro').focus();
}
$('fechar-intro').addEventListener('click', () => {
  mostrarIntro(false);
  try { localStorage.setItem(CHAVE_INTRO, '1'); } catch { /* navegação privada */ }
});
$('abrir-intro').addEventListener('click', () => mostrarIntro(true));
$('intro').addEventListener('keydown', (e) => { if (e.key === 'Escape') $('fechar-intro').click(); });
let introVisto = false;
try { introVisto = localStorage.getItem(CHAVE_INTRO) === '1'; } catch { /* sem armazenamento */ }
mostrarIntro(!introVisto);

// ---------- avisos ----------
let avisoTimer;
function avisar(texto, ms = 4500) {
  $('aviso').textContent = texto;
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => { $('aviso').textContent = ''; }, ms);
}

// ---------- mapa ----------
/** Busca o estilo-base (ruas, quadras, prédios); se falhar, o mapa abre só com satélite. */
async function carregarEstilo() {
  try {
    const r = await fetch(URL_ESTILO_BASE, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`estilo: ${r.status}`);
    return montarEstilo(await r.json(), MAPAS.satelite());
  } catch (erro) {
    console.warn('Mapa-base indisponível, usando satélite:', erro.message);
    return estiloReserva(MAPAS.satelite());
  }
}
const estilo = await carregarEstilo();
const idsBase = camadasBase(estilo);
const temBase = idsBase.length > 0;
const mapa = new maplibregl.Map({
  container: 'mapa',
  center: [estado.lon, estado.lat],
  zoom: 14,
  maxZoom: 19.5,
  attributionControl: { compact: true },
  style: estilo,
});
if (location.hostname === 'localhost') window.mapaEletron = mapa; // para testes locais
mapa.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-left');

const elementoPin = document.createElement('div');
elementoPin.className = 'pin';
elementoPin.innerHTML = '<div class="brilho"></div><div class="nucleo"></div><div class="etiqueta">você</div>';
elementoPin.title = 'Seu pin: arraste para mudar a sua localização';
const pin = new maplibregl.Marker({ element: elementoPin, draggable: true, opacityWhenCovered: 0 })
  .setLngLat([estado.lon, estado.lat]).addTo(mapa);

let rotulos = [];
const popup = new maplibregl.Popup({ closeButton: true, maxWidth: '260px' });

/** Desenho SVG de cada categoria de marco, usado como ícone no mapa. */
function iconeMarco(cat, grande) {
  const tam = grande ? 44 : 34;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tam * 2}" height="${tam * 2}" viewBox="-2 -2 28 28">
    <circle cx="12" cy="13" r="12" fill="#10222a"/><circle cx="11" cy="12" r="11" fill="${cat.cor}" stroke="#10222a" stroke-width="1.5"/>
    <g transform="translate(4.5 5.5) scale(.55)">${cat.svg}</g></svg>`;
  return new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = erro;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

async function prepararCamadas() {
  for (const [id, cat] of Object.entries(CATEGORIAS)) {
    mapa.addImage(`m-${id}`, await iconeMarco(cat, false), { pixelRatio: 2 });
    mapa.addImage(`m-${id}-perto`, await iconeMarco(cat, true), { pixelRatio: 2 });
  }
  mapa.addSource('aneis', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  mapa.addLayer({ id: 'aneis-fundo', type: 'fill', source: 'aneis', paint: { 'fill-color': ['get', 'cor'], 'fill-opacity': 0.08 } });
  mapa.addLayer({ id: 'aneis-contorno', type: 'line', source: 'aneis', paint: { 'line-color': '#10222a', 'line-width': ['case', ['get', 'foco'], 8, 6] } });
  mapa.addLayer({ id: 'aneis-linha', type: 'line', source: 'aneis', filter: ['!=', ['get', 'id'], 'borda'],
    paint: { 'line-color': ['get', 'cor'], 'line-width': ['case', ['get', 'foco'], 5, 3.5] } });
  mapa.addLayer({ id: 'aneis-borda', type: 'line', source: 'aneis', filter: ['==', ['get', 'id'], 'borda'],
    paint: { 'line-color': ['get', 'cor'], 'line-width': ['case', ['get', 'foco'], 5, 3.5], 'line-dasharray': [2, 1.5] } });
  mapa.addSource('marcos', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  mapa.addLayer({ id: 'marcos', type: 'symbol', source: 'marcos',
    layout: { 'icon-image': ['get', 'icone'], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': ['case', ['get', 'perto'], 1, 0] } });
  mapa.on('click', 'marcos', (e) => {
    const p = e.features[0].properties;
    popup.setLngLat(e.features[0].geometry.coordinates)
      .setHTML(`<b>${escapa(p.nome)}</b><br>${escapa(p.nota)}<br><small>${escapa(p.cat)} · ${distancia(p.d)} do seu pin</small>`)
      .addTo(mapa);
  });
  mapa.on('mouseenter', 'marcos', () => { mapa.getCanvas().style.cursor = 'pointer'; });
  mapa.on('mouseleave', 'marcos', () => { mapa.getCanvas().style.cursor = ''; });
  if (estado.satelite) aplicarSatelite();
}

function desenharAneis() {
  const lista = aneis();
  const features = [];
  rotulos.forEach((r) => r.remove());
  rotulos = [];
  lista.forEach((a, i) => {
    if (!cabeNaTerra(a)) return;
    const anel = circuloGeodesico(centro(), a.km).map(([lat, lon]) => [lon, lat]);
    features.push({ type: 'Feature', properties: { id: a.id, cor: a.cor, foco: estado.foco === i }, geometry: { type: 'Polygon', coordinates: [anel] } });
    const [lon, lat] = anel[Math.round(anel.length * (0.04 + i * 0.07))];
    const el = document.createElement('span');
    el.className = 'rotulo';
    el.style.background = a.cor;
    el.textContent = `${a.id} · ${distancia(a.km)}`;
    rotulos.push(new maplibregl.Marker({ element: el, anchor: 'left', offset: [6, 0], opacityWhenCovered: 0 }).setLngLat([lon, lat]).addTo(mapa));
  });
  mapa.getSource('aneis')?.setData({ type: 'FeatureCollection', features });
}

function desenharMarcos() {
  const lista = aneis();
  const features = marcos.map((m) => {
    const d = distanciaKm(centro(), m);
    const perto = d > 0.03 && lista.some((a) => Math.abs(d - a.km) <= tolerancia(a.km));
    const cat = CATEGORIAS[m.cat] ? m.cat : 'h';
    return { type: 'Feature', geometry: { type: 'Point', coordinates: [m.lon, m.lat] },
      properties: { nome: m.nome, nota: m.nota, cat: CATEGORIAS[cat].nome, d, perto, icone: `m-${cat}${perto ? '-perto' : ''}` } };
  });
  mapa.getSource('marcos')?.setData({ type: 'FeatureCollection', features });
}

/** Move a câmera para mostrar o anel em foco (ou o maior anel na escala da rua). Não mexe no pin. */
function enquadrar() {
  const lista = aneis();
  const visiveis = lista.filter(cabeNaTerra);
  const naRua = visiveis.filter((a) => a.km <= ZOOM_RUA_KM);
  const alvo = estado.foco != null ? lista[estado.foco] : (naRua.at(-1) || visiveis.at(-1));
  // Espaço livre para a barra do topo e, no computador, para o painel à direita.
  const topo = document.querySelector('.barra').getBoundingClientRect().bottom + 16;
  const painel = document.querySelector('.painel').offsetWidth + 40;
  const padding = largo() ? { top: topo, left: 70, right: painel, bottom: 60 } : { top: topo, left: 24, right: 24, bottom: 40 };
  if (!alvo || !cabeNaTerra(alvo) || alvo.km > 2500) {
    // Anéis enormes: mostra o globo inteiro girado para a pessoa.
    const zoom = !alvo || !cabeNaTerra(alvo) ? 0.9 : Math.max(0.9, Math.min(3, Math.log2(16000 / alvo.km) + 0.6));
    mapa.easeTo({ center: [estado.lon, estado.lat], zoom, pitch: 0, bearing: 0, padding, duration: 1600 });
    return;
  }
  const pts = circuloGeodesico(centro(), alvo.km, 36);
  const b = new maplibregl.LngLatBounds();
  pts.forEach(([lat, lon]) => b.extend([lon, lat]));
  mapa.fitBounds(b, { padding, maxZoom: 18, duration: 1400 });
}

// ---------- painel ----------
const ICONES = {
  e: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="14" fill="#ffc83d" opacity=".35"/><circle cx="20" cy="20" r="5" fill="#ff5a3c" stroke="#10222a" stroke-width="2"/></svg>',
  p: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="11" fill="#ff5a3c" stroke="#10222a" stroke-width="2"/><path d="M20 14v12M14 20h12" stroke="#fff" stroke-width="3"/></svg>',
  o: '<svg viewBox="0 0 40 40" aria-hidden="true">' + [[14, 14], [24, 13], [19, 20], [12, 24], [26, 23], [19, 28], [20, 9], [29, 18]]
    .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="6" fill="${i % 2 ? '#14b8a6' : '#ff5a3c'}" stroke="#10222a" stroke-width="1.5"/>`).join('') + '</svg>',
  u: '<svg viewBox="0 0 40 40" aria-hidden="true">' + Array.from({ length: 19 }, (_, i) => {
    const ang = i * 2.4, r = Math.sqrt(i) * 3.6;
    return `<circle cx="${(20 + r * Math.cos(ang)).toFixed(1)}" cy="${(20 + r * Math.sin(ang)).toFixed(1)}" r="4.2" fill="${i % 2 ? '#14b8a6' : '#ff5a3c'}" stroke="#10222a" stroke-width="1.2"/>`;
  }).join('') + '</svg>',
};

function textoLugares(a) {
  if (!cabeNaTerra(a)) return '';
  const ms = marcosNoAnel(centro(), a.km, marcos);
  if (ms.length) return ` Passa perto de ${ms.map((m) => `<strong>${escapa(m.nome)}</strong> (${m.direcao})`).join(' e ')}.`;
  const c = cidadeNoAnel(centro(), a.km, cidades);
  return c ? ` Passa perto de <strong>${escapa(c.nome)}</strong> (${c.direcao}).` : '';
}

const ROTULO_FONTE = { gps: 'Localização do aparelho', busca: 'Lugar buscado', arrasto: 'Pin ajustado à mão', inicial: 'Ponto de exemplo' };

function desenharPainel() {
  const t = TAMANHOS[estado.tamanho];
  $('tamanhos').innerHTML = TAMANHOS.map((s, i) =>
    `<button type="button" data-i="${i}" aria-pressed="${i === estado.tamanho}">${ICONES[s.id]}${s.nome}</button>`).join('');
  $('titulo-painel').textContent = `Você virou ${t.quem}!`;
  $('fato-texto').textContent = t.fato;
  $('fato').hidden = fatoFechado;
  const quando = estado.quando ? ` · salvo em ${new Date(estado.quando).toLocaleDateString('pt-BR')}` : '';
  $('onde').textContent = `${ROTULO_FONTE[estado.fonte]}${estado.lugar ? `: ${estado.lugar}` : ''}${quando}`;
  $('cartoes').innerHTML = aneis().map((a, i) =>
    `<button type="button" class="cartao" data-r="${i}" style="--c:${a.cor}" aria-pressed="${estado.foco === i}">
      <span class="nome">${escapa(a.nome)}</span><span class="km">${distancia(a.km)}</span>
      <span class="frase">${escapa(fraseAnel(a.km))}${textoLugares(a)}</span></button>`).join('');
  $('nota').textContent = t.nota;
  $('satelite').textContent = estado.satelite ? 'Mapa' : 'Satélite';
  $('satelite').hidden = !temBase;
}

function atualizar({ camera = false } = {}) {
  desenharPainel();
  desenharAneis();
  desenharMarcos();
  if (camera) enquadrar();
  guardar();
}

// ---------- localização: só muda por ação manual ----------
let nomeTimer;
function definirLocalizacao(lat, lon, fonte, lugar = '') {
  estado.lat = lat;
  estado.lon = normalizaLon(lon);
  estado.fonte = fonte;
  estado.lugar = lugar;
  estado.quando = Date.now();
  estado.foco = null;
  pin.setLngLat([estado.lon, estado.lat]);
  atualizar({ camera: fonte !== 'arrasto' });
  if (!lugar) buscarNome();
}
function buscarNome() {
  clearTimeout(nomeTimer);
  const { lat, lon } = estado;
  nomeTimer = setTimeout(() => {
    nomeDoLugar(lat, lon)
      .then((nome) => { if (estado.lat === lat && estado.lon === lon) { estado.lugar = nome; desenharPainel(); guardar(); } })
      .catch(() => { /* o nome da rua é opcional */ });
  }, 900);
}

// O pin só sai do lugar quando é arrastado com um dedo (ou o mouse) por uma distância de verdade.
// Pinça com dois dedos aproxima o mapa, mesmo que um dos dedos comece em cima do pin.
let toques = 0;
let arrastoInvalido = false;
const contarToques = (e) => {
  toques = e.touches.length;
  if (toques > 1) arrastoInvalido = true;
};
for (const tipo of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
  mapa.getContainer().addEventListener(tipo, contarToques, { capture: true, passive: true });
}
const voltarPin = () => pin.setLngLat([estado.lon, estado.lat]);
pin.on('dragstart', () => { arrastoInvalido = toques > 1; });
pin.on('drag', () => { if (arrastoInvalido) voltarPin(); });
pin.on('dragend', () => {
  const salvo = mapa.project([estado.lon, estado.lat]);
  const agora = mapa.project(pin.getLngLat());
  const curto = Math.hypot(agora.x - salvo.x, agora.y - salvo.y) < 8;
  if (arrastoInvalido || curto) {
    arrastoInvalido = false;
    voltarPin();
    return;
  }
  const p = pin.getLngLat();
  definirLocalizacao(p.lat, p.lng, 'arrasto');
});
// No iPhone, a pinça sobre o mapa não deve ampliar a página inteira.
for (const tipo of ['gesturestart', 'gesturechange']) {
  mapa.getContainer().addEventListener(tipo, (e) => e.preventDefault());
}

$('minha-localizacao').addEventListener('click', () => {
  if (!('geolocation' in navigator)) { avisar('Este navegador não informa a localização.'); return; }
  avisar('Procurando você…', 10000);
  navigator.geolocation.getCurrentPosition(
    (p) => { definirLocalizacao(p.coords.latitude, p.coords.longitude, 'gps'); avisar(`Achei você! Precisão de ≈ ${distancia(p.coords.accuracy / 1000)}. Sua localização fica salva.`); },
    () => avisar('Não foi possível obter a localização. Busque o endereço ou arraste o pin.'),
    { enableHighAccuracy: true, timeout: 10000 });
});

// Trocar o tamanho ou o anel em foco mexe só na câmera, nunca na localização.
$('tamanhos').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]');
  if (!b) return;
  if (estado.tamanho !== +b.dataset.i) fatoFechado = false; // novo tamanho, nova curiosidade
  estado.tamanho = +b.dataset.i;
  estado.foco = null;
  atualizar({ camera: true });
});
$('cartoes').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-r]');
  if (!b) return;
  const i = +b.dataset.r;
  estado.foco = estado.foco === i ? null : i;
  atualizar({ camera: true });
});

function aplicarSatelite() {
  if (!temBase) return; // sem mapa-base, o satélite fica sempre ligado
  mapa.setLayoutProperty('satelite', 'visibility', estado.satelite ? 'visible' : 'none');
  for (const id of idsBase) mapa.setLayoutProperty(id, 'visibility', estado.satelite ? 'none' : 'visible');
  // Nomes continuam por cima do satélite, em branco com contorno escuro.
  const cores = coresRotulos(estado.satelite ? 'escuro' : 'claro');
  for (const camada of camadasRotulos()) {
    if (!mapa.getLayer(camada.id)) continue;
    mapa.setPaintProperty(camada.id, 'text-color', cores[camada.metadata.tipo]);
    mapa.setPaintProperty(camada.id, 'text-halo-color', cores.halo);
  }
}
$('satelite').addEventListener('click', () => {
  estado.satelite = !estado.satelite;
  if (mapa.getLayer('satelite')) aplicarSatelite();
  desenharPainel();
  guardar();
});

// ---------- busca ----------
// Marcos aparecem enquanto digita (dados locais). Endereços só ao enviar (regra do Nominatim).
let resultados = [];
function mostrarResultados(lista, vazio = '') {
  resultados = lista;
  $('resultados').innerHTML = lista.length
    ? lista.map((r, i) => `<button type="button" data-h="${i}">${escapa(r.nome)}<small>${escapa(r.detalhe)}</small></button>`).join('')
    : (vazio ? `<p>${escapa(vazio)}</p>` : '');
}
const comoResultado = (m, dica = '') => ({ nome: m.nome, detalhe: `${(CATEGORIAS[m.cat] || CATEGORIAS.h).nome}${dica}`, lat: m.lat, lon: m.lon });
$('busca').addEventListener('input', (e) => {
  mostrarResultados(buscarMarcos(e.target.value, marcos).map((m) => comoResultado(m, ' · aperte Enter para buscar endereços')));
});
$('form-busca').addEventListener('submit', async (e) => {
  e.preventDefault();
  const texto = $('busca').value.trim();
  if (texto.length < 3) return;
  mostrarResultados([], 'Buscando…');
  try {
    const enderecos = await buscarEndereco(texto);
    mostrarResultados([...buscarMarcos(texto, marcos, 2).map((m) => comoResultado(m)), ...enderecos],
      'Nada encontrado. Tente rua e cidade, por exemplo: Rua Augusta, São Paulo.');
  } catch {
    mostrarResultados([], 'A busca de endereços não respondeu. Tente de novo em instantes.');
  }
});
$('busca').addEventListener('keydown', (e) => { if (e.key === 'Escape') mostrarResultados([]); });
$('resultados').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-h]');
  if (!b) return;
  const r = resultados[+b.dataset.h];
  mostrarResultados([]);
  $('busca').value = '';
  definirLocalizacao(r.lat, r.lon, 'busca', r.nome);
});

// ---------- dados e início ----------
async function carregarJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}
const dados = Promise.allSettled([carregarJson('dados/marcos.json'), carregarJson('dados/cidades.json')]);
desenharPainel();
mapa.on('load', async () => {
  // No celular os créditos começam recolhidos (botão ⓘ), para não cobrir o mapa.
  if (!largo()) document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
  await prepararCamadas();
  const [m, c] = await dados;
  if (m.status === 'fulfilled') marcos = lerMarcos(m.value);
  else avisar('Os marcos não carregaram; os anéis continuam corretos.');
  if (c.status === 'fulfilled') cidades = lerCidades(c.value);
  atualizar({ camera: true });
  if (!estado.lugar && estado.fonte !== 'inicial') buscarNome();
  if (estado.fonte === 'gps') avisar('Usando a sua localização salva. Ela só muda quando você pedir.');
});
mapa.on('error', (e) => console.warn('Mapa:', e.error?.message || e));
