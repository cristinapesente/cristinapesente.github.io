// Liga o mapa (Leaflet, carregado antes como global `L`) à interface.
import { TAMANHOS, ATOMOS, CATEGORIAS, MAPAS, INICIO, MEIA_VOLTA_KM } from './config.js';
import { distanciaKm, circuloGeodesico, normalizaLon, raioAnelKm } from './geo.js';
import { distancia, fraseAnel, escapa } from './textos.js';
import { lerMarcos, lerCidades, marcosNoAnel, cidadeNoAnel, buscarMarcos, tolerancia } from './lugares.js';
import { buscarEndereco, nomeDoLugar } from './busca.js';

const $ = (id) => document.getElementById(id);
const CHAVE = 'eletron-ruas-v2';
const ZOOM_RUA_KM = 2.5; // anéis até este raio são enquadrados primeiro

// ---------- estado ----------
const estado = { lat: INICIO.lat, lon: INICIO.lon, tamanho: 0, lugar: '', foco: null };
try {
  const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
  if (salvo && Number.isFinite(salvo.lat) && Number.isFinite(salvo.lon)) Object.assign(estado, salvo, { foco: null });
  if (!TAMANHOS[estado.tamanho]) estado.tamanho = 0;
} catch { /* sem armazenamento: segue com o padrão */ }
const salvar = () => {
  try { localStorage.setItem(CHAVE, JSON.stringify({ lat: estado.lat, lon: estado.lon, tamanho: estado.tamanho, lugar: estado.lugar })); } catch { /* ignora */ }
};

let marcos = [], cidades = [];

/** Anéis do tamanho atual, do mais interno ao mais externo. */
function aneis() {
  const t = TAMANHOS[estado.tamanho];
  return ATOMOS[t.atomo].map(([id, nome, cor, raioA]) => ({ id, nome, cor, km: raioAnelKm(raioA, t.diametro) }));
}
const cabeNaTerra = (a) => a.km < MEIA_VOLTA_KM * 0.98;

// ---------- avisos ----------
let avisoTimer;
function avisar(texto, ms = 4500) {
  $('aviso').textContent = texto;
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => { $('aviso').textContent = ''; }, ms);
}

// ---------- mapa ----------
const escuro = matchMedia('(prefers-color-scheme: dark)').matches;
const mapa = L.map('mapa', { zoomControl: false, worldCopyJump: true }).setView([estado.lat, estado.lon], 15);
L.control.zoom({ position: 'bottomleft' }).addTo(mapa);
const camadaRuas = (({ url, opcoes }) => L.tileLayer(url, opcoes))(MAPAS.ruas(escuro)).addTo(mapa);
const camadaSatelite = (({ url, opcoes }) => L.tileLayer(url, opcoes))(MAPAS.satelite());
let satelite = false;

const pin = L.marker([estado.lat, estado.lon], {
  draggable: true, zIndexOffset: 1000, keyboard: true, title: 'Seu pin: arraste até a sua casa',
  icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="pin"><div class="brilho"></div><div class="nucleo"></div><div class="etiqueta">você</div></div>' }),
}).addTo(mapa);
const grupoAneis = L.layerGroup().addTo(mapa);
const grupoMarcos = L.layerGroup().addTo(mapa);

function desenharAneis(enquadrar) {
  grupoAneis.clearLayers();
  const lista = aneis();
  const centro = { lat: estado.lat, lon: estado.lon };
  lista.forEach((a, i) => {
    if (!cabeNaTerra(a)) return;
    const pontos = circuloGeodesico(centro, a.km);
    const destaque = estado.foco === i;
    L.polygon(pontos, { color: '#10222a', weight: destaque ? 7 : 5, opacity: 0.9, fill: false, interactive: false }).addTo(grupoAneis);
    L.polygon(pontos, { color: a.cor, weight: destaque ? 4.5 : 3, dashArray: a.id === 'borda' ? '10 8' : null,
      fillColor: a.cor, fillOpacity: 0.07, interactive: false }).addTo(grupoAneis);
    const rotulo = pontos[Math.round(pontos.length * (0.04 + i * 0.07))];
    L.marker(rotulo, { interactive: false, keyboard: false, icon: L.divIcon({ className: '', iconSize: [0, 0], iconAnchor: [-6, 12],
      html: `<span class="rotulo" style="background:${a.cor}">${escapa(a.id)} · ${distancia(a.km)}</span>` }) }).addTo(grupoAneis);
  });
  if (enquadrar) enquadrarMapa(lista, centro);
}

function enquadrarMapa(lista, centro) {
  const visiveis = lista.filter(cabeNaTerra);
  const naRua = visiveis.filter((a) => a.km <= ZOOM_RUA_KM);
  const alvo = estado.foco != null ? lista[estado.foco] : (naRua.at(-1) || visiveis.at(-1));
  if (!alvo || !cabeNaTerra(alvo)) { mapa.setView([centro.lat, centro.lon], 3); return; }
  const limites = L.latLngBounds(circuloGeodesico(centro, alvo.km, 36));
  const largo = innerWidth > 760;
  mapa.fitBounds(limites, largo ? { paddingTopLeft: [40, 90], paddingBottomRight: [400, 40], maxZoom: 18 } : { padding: [30, 30], maxZoom: 18 });
}

function desenharMarcos() {
  grupoMarcos.clearLayers();
  const lista = aneis();
  const centro = { lat: estado.lat, lon: estado.lon };
  for (const m of marcos) {
    const d = distanciaKm(centro, m);
    const perto = d > 0.03 && lista.some((a) => Math.abs(d - a.km) <= tolerancia(a.km));
    const cat = CATEGORIAS[m.cat] || CATEGORIAS.h;
    L.marker([m.lat, m.lon], { title: m.nome, icon: L.divIcon({ className: '', iconSize: [30, 30], iconAnchor: [15, 15],
      html: `<div class="marco${perto ? ' perto' : ''}" style="background:${cat.cor}"><svg viewBox="0 0 24 24" aria-hidden="true">${cat.svg}</svg></div>` }) })
      .bindPopup(`<b>${escapa(m.nome)}</b><br>${escapa(m.nota)}<br><small>${cat.nome} · ${distancia(d)} do seu pin</small>`)
      .addTo(grupoMarcos);
  }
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

function textoLugares(a, centro) {
  if (!cabeNaTerra(a)) return '';
  const ms = marcosNoAnel(centro, a.km, marcos);
  if (ms.length) return ` Passa perto de ${ms.map((m) => `<strong>${escapa(m.nome)}</strong> (${m.direcao})`).join(' e ')}.`;
  const c = cidadeNoAnel(centro, a.km, cidades);
  return c ? ` Passa perto de <strong>${escapa(c.nome)}</strong> (${c.direcao}).` : '';
}

function desenharPainel() {
  const t = TAMANHOS[estado.tamanho];
  const centro = { lat: estado.lat, lon: estado.lon };
  $('tamanhos').innerHTML = TAMANHOS.map((s, i) =>
    `<button type="button" data-i="${i}" aria-pressed="${i === estado.tamanho}">${ICONES[s.id]}${s.nome}</button>`).join('');
  $('titulo-painel').textContent = `Você virou ${t.quem}!`;
  $('onde').textContent = estado.lugar ? `Pin em: ${estado.lugar}` : 'Arraste o pin até a sua casa.';
  $('cartoes').innerHTML = aneis().map((a, i) =>
    `<button type="button" class="cartao" data-r="${i}" style="--c:${a.cor}" aria-pressed="${estado.foco === i}">
      <span class="nome">${escapa(a.nome)}</span><span class="km">${distancia(a.km)}</span>
      <span class="frase">${escapa(fraseAnel(a.km))}${textoLugares(a, centro)}</span></button>`).join('');
  $('nota').textContent = t.nota;
}

function atualizar(enquadrar = false) {
  desenharPainel();
  desenharAneis(enquadrar);
  desenharMarcos();
  salvar();
}

// ---------- mover o pin ----------
let nomeTimer;
function mover(lat, lon, lugar = '', enquadrar = false) {
  estado.lat = lat;
  estado.lon = normalizaLon(lon);
  estado.lugar = lugar;
  pin.setLatLng([lat, lon]);
  atualizar(enquadrar);
  if (!lugar) {
    clearTimeout(nomeTimer);
    nomeTimer = setTimeout(() => {
      nomeDoLugar(estado.lat, estado.lon)
        .then((nome) => { estado.lugar = nome; $('onde').textContent = nome ? `Pin em: ${nome}` : ''; salvar(); })
        .catch(() => { /* o nome da rua é opcional */ });
    }, 900);
  }
}

pin.on('dragend', () => { const p = pin.getLatLng(); mover(p.lat, p.lng); });
mapa.on('click', (e) => mover(e.latlng.lat, e.latlng.lng));

$('tamanhos').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]');
  if (!b) return;
  estado.tamanho = +b.dataset.i;
  estado.foco = null;
  atualizar(true);
  avisar(TAMANHOS[estado.tamanho].fato);
});
$('cartoes').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-r]');
  if (!b) return;
  const i = +b.dataset.r;
  estado.foco = estado.foco === i ? null : i;
  atualizar(true);
});
$('satelite').addEventListener('click', () => {
  satelite = !satelite;
  mapa.removeLayer(satelite ? camadaRuas : camadaSatelite);
  (satelite ? camadaSatelite : camadaRuas).addTo(mapa);
  $('satelite').textContent = satelite ? 'Mapa' : 'Satélite';
});
$('minha-localizacao').addEventListener('click', () => {
  if (!('geolocation' in navigator)) { avisar('Este navegador não informa a localização.'); return; }
  avisar('Procurando você…');
  navigator.geolocation.getCurrentPosition(
    (p) => { mover(p.coords.latitude, p.coords.longitude, '', true); avisar(`Achei você! Precisão de ≈ ${distancia(p.coords.accuracy / 1000)}.`); },
    () => avisar('Não foi possível obter a localização. Busque o endereço ou arraste o pin.'),
    { enableHighAccuracy: true, timeout: 10000 });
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
$('busca').addEventListener('input', (e) => {
  const doMarco = buscarMarcos(e.target.value, marcos).map((m) => ({ nome: m.nome, detalhe: `${(CATEGORIAS[m.cat] || CATEGORIAS.h).nome} · aperte Enter para buscar endereços`, lat: m.lat, lon: m.lon }));
  mostrarResultados(doMarco);
});
$('form-busca').addEventListener('submit', async (e) => {
  e.preventDefault();
  const texto = $('busca').value.trim();
  if (texto.length < 3) return;
  mostrarResultados([], 'Buscando…');
  try {
    const enderecos = await buscarEndereco(texto);
    const doMarco = buscarMarcos(texto, marcos, 2).map((m) => ({ nome: m.nome, detalhe: (CATEGORIAS[m.cat] || CATEGORIAS.h).nome, lat: m.lat, lon: m.lon }));
    mostrarResultados([...doMarco, ...enderecos], 'Nada encontrado. Tente rua e cidade, por exemplo: Rua Augusta, São Paulo.');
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
  estado.foco = null;
  mover(r.lat, r.lon, r.nome, true);
});

// ---------- dados ----------
async function carregarJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}
atualizar(true);
Promise.allSettled([carregarJson('dados/marcos.json'), carregarJson('dados/cidades.json')]).then(([m, c]) => {
  if (m.status === 'fulfilled') marcos = lerMarcos(m.value);
  if (c.status === 'fulfilled') cidades = lerCidades(c.value);
  if (m.status !== 'fulfilled') avisar('Os marcos não carregaram; os anéis continuam corretos.');
  atualizar(false);
  if (!estado.lugar) mover(estado.lat, estado.lon);
});
