import { REFERENCIAS, BODEGA, TINTORERIA, estadoInicial } from './data.js';

/* ---------- Estado (prototipo: se guarda en este navegador) ---------- */
const KEY = 'djs-satelites-v1';
let S = cargar();
let anterior = null;

function cargar() {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) {}
  return estadoInicial();
}
function guardar() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function cambiar(fn, aviso) {
  anterior = JSON.stringify(S);
  fn(S);
  guardar();
  render();
  if (aviso) toast(aviso, true);
}
function deshacer() {
  if (!anterior) return;
  S = JSON.parse(anterior); anterior = null; guardar(); render(); toast('Cambio deshecho');
}

/* ---------- Utilidades ---------- */
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ref = (id) => REFERENCIAS.find(r => r.id === id);
const sat = (id) => S.satelites.find(s => s.id === id);
const lugar = (id) => id === 'tintoreria' ? TINTORERIA : id === 'bodega' ? BODEGA : sat(id);
const fmtFecha = (ms) => {
  const d = new Date(ms), hoy = new Date();
  const dias = Math.round((new Date(hoy.toDateString()) - new Date(d.toDateString())) / 864e5);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
};
const icon = (name, size = 20) => `<svg class="i" width="${size}" height="${size}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;

const ETAPAS = {
  bodega: { label: 'Cortada, en bodega', corto: 'Sin asignar' },
  satelite: { label: 'En confección', corto: 'En satélite' },
  armado: { label: 'Armada, lista para tintorería', corto: 'Armada' },
  tintoreria: { label: 'En tintorería', corto: 'Tintorería' },
  terminado: { label: 'Terminada', corto: 'Terminada' }
};

function resumenCorte(c) {
  const r = { bodega: 0, satelite: 0, armado: 0, tintoreria: 0, terminado: 0 };
  Object.values(c.tallas).forEach(t => r[t.etapa]++);
  return r;
}

/* ---------- Tira de tallas: la firma visual ---------- */
function tira(c, opts = {}) {
  const R = ref(c.refId);
  const n = R.tallas.filter(t => c.tallas[t]).length;
  return `<ol class="tira${opts.grande ? ' tira--grande' : ''}" style="--n:${n}" aria-label="Tallas de ${esc(R.nombre)}">` + R.tallas.filter(t => c.tallas[t]).map(t => {
    const x = c.tallas[t];
    const avance = x.etapa === 'satelite' && x.enviadas ? Math.round((x.entregadas / x.enviadas) * 100) : null;
    const quien = x.satId ? lugar(x.etapa === 'tintoreria' ? 'tintoreria' : x.satId)?.nombre : '';
    return `<li class="tag tag--${x.etapa}" title="Talla ${esc(t)}: ${ETAPAS[x.etapa].label}${quien ? ' · ' + esc(quien) : ''}">
      <span class="tag__talla">${esc(t)}</span>
      ${opts.grande ? `<span class="tag__quien">${x.etapa === 'bodega' ? '—' : esc(quien)}</span>` : ''}
      ${avance !== null ? `<span class="tag__avance" style="--p:${avance}%"></span>` : ''}
    </li>`;
  }).join('') + '</ol>';
}

const LEYENDA = `<ul class="leyenda" aria-label="Qué significa cada color">
  ${['bodega', 'satelite', 'armado', 'tintoreria', 'terminado'].map(e => `<li><span class="punto punto--${e}"></span>${ETAPAS[e].corto}</li>`).join('')}
</ul>`;

/* ---------- Vistas ---------- */
function vistaCortes() {
  const activos = S.cortes.filter(c => Object.values(c.tallas).some(t => t.etapa !== 'terminado'));
  const listos = S.cortes.filter(c => !activos.includes(c));
  const total = { bodega: 0, satelite: 0, tintoreria: 0 };
  activos.forEach(c => { const r = resumenCorte(c); total.bodega += r.bodega; total.satelite += r.satelite; total.tintoreria += r.tintoreria + r.armado; });
  const alertas = (S.alertas || []).filter(a => !a.resuelta);

  return `
  <header class="vista__cabeza">
    <h1>Cortes en curso</h1>
    <p class="sub">${total.satelite} tallas en satélites · ${total.tintoreria} en tintorería · ${total.bodega} sin asignar</p>
  </header>
  ${alertas.length ? `<section class="alertas" aria-label="Avisos de los satélites">
    ${alertas.map((a, i) => `<div class="alerta">${icon('alerta')}<div><strong>${esc(sat(a.satId)?.nombre)}: ${esc(a.tipo)}</strong><span>${esc(ref(S.cortes.find(c => c.id === a.corteId)?.refId)?.nombre || '')} talla ${esc(a.talla)}${a.nota ? ' · “' + esc(a.nota) + '”' : ''}</span></div>
      <button class="btn btn--quieto btn--chico" data-accion="resolver-alerta" data-i="${(S.alertas || []).indexOf(a)}">Resuelto</button></div>`).join('')}
  </section>` : ''}
  ${LEYENDA}
  <ul class="cortes">
    ${activos.map(c => tarjetaCorte(c)).join('') || `<li class="vacio"><p>No hay cortes en curso.</p><a class="btn btn--primario" href="#nuevo">Registrar un corte</a></li>`}
  </ul>
  ${listos.length ? `<h2 class="h2">Terminados</h2><ul class="cortes cortes--listos">${listos.map(c => tarjetaCorte(c)).join('')}</ul>` : ''}
  <p class="nota-demo">Prototipo con datos de ejemplo. Los cambios se guardan solo en este celular. <button class="enlace" data-accion="reiniciar">Volver a los datos de ejemplo</button></p>`;
}

function tarjetaCorte(c) {
  const R = ref(c.refId), r = resumenCorte(c), n = Object.keys(c.tallas).length;
  return `<li><a class="corte" href="#corte-${c.id}">
    <div class="corte__cabeza">
      <div><h3>${esc(R.nombre)}</h3><p>${esc(c.color)} · ${c.porTalla} por talla · cortado ${fmtFecha(c.fecha).toLowerCase()}</p></div>
      <span class="corte__cuenta"><span><b>${r.terminado}</b> de ${n}</span><small>terminadas</small></span>
    </div>
    ${tira(c)}
  </a></li>`;
}

function vistaCorte(id) {
  const c = S.cortes.find(x => x.id === id);
  if (!c) return noEncontrado();
  const R = ref(c.refId);
  const movs = S.movimientos.filter(m => m.corteId === id).sort((a, b) => b.fecha - a.fecha);
  return `
  <a class="volver" href="#cortes">${icon('atras', 18)}Cortes</a>
  <header class="vista__cabeza">
    <h1>${esc(R.nombre)}</h1>
    <p class="sub">${esc(R.tipo)} · ${esc(c.color)} · ${c.porTalla} piezas por talla · cortado ${fmtFecha(c.fecha).toLowerCase()}</p>
  </header>
  ${tira(c, { grande: true })}
  ${LEYENDA}
  <h2 class="h2">Talla por talla</h2>
  <ul class="filas">
    ${R.tallas.filter(t => c.tallas[t]).map(t => filaTalla(c, R, t)).join('')}
  </ul>
  <h2 class="h2">Movimientos</h2>
  <ol class="historial">
    ${movs.map(m => `<li><span class="historial__fecha">${fmtFecha(m.fecha)}</span><span>${textoMov(m)}</span></li>`).join('') || '<li class="vacio-chico">Todavía no hay movimientos. Empieza enviando una talla a un satélite.</li>'}
  </ol>`;
}

function textoMov(m) {
  const n = `<b>${m.cantidad}</b>`;
  if (m.tipo === 'envio') return `Talla ${esc(m.talla)}: ${n} piezas enviadas a ${esc(lugar(m.hacia)?.nombre)}`;
  if (m.tipo === 'recibido') return `Talla ${esc(m.talla)}: ${esc(lugar(m.desde)?.nombre)} confirmó que recibió ${n}`;
  if (m.tipo === 'entrega') return `Talla ${esc(m.talla)}: ${esc(lugar(m.desde)?.nombre)} entregó ${n} prendas armadas`;
  if (m.tipo === 'tintoreria') return `Talla ${esc(m.talla)}: ${n} prendas a tintorería`;
  if (m.tipo === 'vuelta') return `Talla ${esc(m.talla)}: volvieron ${n} de tintorería`;
  if (m.tipo === 'terminado') return `Talla ${esc(m.talla)}: marcada como terminada`;
  return '';
}

function filaTalla(c, R, t) {
  const x = c.tallas[t];
  const s = x.satId ? sat(x.satId) : null;
  let detalle = ETAPAS[x.etapa].label, acciones = '';
  if (x.etapa === 'bodega') {
    detalle = `${c.porTalla} piezas cortadas, esperando satélite`;
    acciones = `<button class="btn btn--quieto btn--chico" data-accion="enviar" data-c="${c.id}" data-t="${esc(t)}">Enviar a satélite</button>`;
  } else if (x.etapa === 'satelite') {
    const falta = x.enviadas - x.entregadas;
    detalle = `${esc(s?.nombre)} · ${esc(s?.barrio)} · ${x.recibido ? 'confirmó recibido' : '<span class="pendiente">sin confirmar recibido</span>'} · entregó ${x.entregadas} de ${x.enviadas}`;
    acciones = `<button class="btn btn--quieto btn--chico" data-accion="entrega" data-c="${c.id}" data-t="${esc(t)}" data-max="${falta}">Registrar entrega</button>`;
  } else if (x.etapa === 'armado') {
    detalle = `${x.entregadas} prendas armadas por ${esc(s?.nombre)}, en bodega`;
    acciones = `<button class="btn btn--quieto btn--chico" data-accion="tintoreria" data-c="${c.id}" data-t="${esc(t)}">Enviar a tintorería</button>
                <button class="btn btn--quieto btn--chico" data-accion="terminar" data-c="${c.id}" data-t="${esc(t)}">Terminada</button>`;
  } else if (x.etapa === 'tintoreria') {
    detalle = `${x.entregadas} prendas en tintorería · armadas por ${esc(s?.nombre)}`;
    acciones = `<button class="btn btn--quieto btn--chico" data-accion="vuelta" data-c="${c.id}" data-t="${esc(t)}">Volvió de tintorería</button>`;
  } else {
    detalle = `${x.entregadas} prendas listas · armadas por ${esc(s?.nombre)}`;
    if (x.entregadas < x.enviadas) detalle += ` · <span class="pendiente">faltaron ${x.enviadas - x.entregadas}</span>`;
  }
  return `<li class="fila">
    <span class="fila__talla tag--${x.etapa}">${esc(t)}</span>
    <div class="fila__info"><strong>${ETAPAS[x.etapa].corto}</strong><span>${detalle}</span></div>
    <div class="fila__acciones">${acciones}</div>
  </li>`;
}

function vistaNuevo() {
  return `
  <a class="volver" href="#cortes">${icon('atras', 18)}Cortes</a>
  <header class="vista__cabeza"><h1>Registrar un corte</h1><p class="sub">Lo que dice la orden de corte. Después repartes las tallas a los satélites.</p></header>
  <form class="form" id="form-corte" novalidate>
    <label class="campo"><span>Referencia</span>
      <select name="ref" required>${REFERENCIAS.map(r => `<option value="${r.id}">${esc(r.nombre)} · ${esc(r.tipo)}</option>`).join('')}</select>
    </label>
    <label class="campo"><span>Color</span><select name="color" id="sel-color"></select></label>
    <div class="campo"><label for="por-talla"><span>Piezas por talla</span></label>
      <div class="contador contador--form">
        <button type="button" class="contador__btn" data-paso="-1" aria-label="Una menos">${icon('menos', 24)}</button>
        <input id="por-talla" name="porTalla" type="number" inputmode="numeric" min="1" max="999" value="57" required>
        <button type="button" class="contador__btn" data-paso="1" aria-label="Una más">${icon('mas', 24)}</button>
      </div>
    </div>
    <fieldset class="campo"><legend>Tallas que se cortaron</legend><div class="chips" id="chips-tallas"></div></fieldset>
    <p class="error" id="error-corte" role="alert" hidden></p>
    <button class="btn btn--primario btn--grande" type="submit">Guardar corte</button>
  </form>`;
}

function vistaSatelites() {
  return `
  <header class="vista__cabeza"><h1>Satélites</h1><p class="sub">${S.satelites.length} talleres. Toca uno para ver lo que tiene y su ficha NFC.</p></header>
  <ul class="satelites">${S.satelites.map(s => {
    const tiene = tallasDe(s.id);
    const piezas = tiene.reduce((a, x) => a + (x.t.enviadas - x.t.entregadas), 0);
    return `<li><a class="sat" href="#satelite-${s.id}">
      <span class="sat__inicial">${esc(s.nombre[0])}</span>
      <div class="sat__info"><strong>${esc(s.nombre)}</strong><span>${esc(s.barrio)}</span>
        <span class="sat__tiene">${tiene.length ? tiene.map(x => `${esc(ref(x.c.refId).nombre)} ${esc(x.talla)}`).join(' · ') : 'Libre, sin trabajo asignado'}</span></div>
      <span class="sat__piezas"><b>${piezas}</b><small>piezas</small></span>
    </a></li>`;
  }).join('')}</ul>`;
}

function tallasDe(satId) {
  const out = [];
  S.cortes.forEach(c => Object.entries(c.tallas).forEach(([talla, t]) => { if (t.satId === satId && t.etapa === 'satelite') out.push({ c, talla, t }); }));
  return out;
}

function vistaSatelite(id) {
  const s = sat(id);
  if (!s) return noEncontrado();
  const tiene = tallasDe(id);
  const url = enlaceTaller(s);
  return `
  <a class="volver" href="#satelites">${icon('atras', 18)}Satélites</a>
  <header class="vista__cabeza"><h1>${esc(s.nombre)}</h1><p class="sub">Satélite · ${esc(s.barrio)}</p></header>
  <h2 class="h2">Tiene ahora</h2>
  <ul class="filas">${tiene.map(x => `<li class="fila">
      <span class="fila__talla tag--satelite">${esc(x.talla)}</span>
      <div class="fila__info"><strong>${esc(ref(x.c.refId).nombre)} · ${esc(x.c.color)}</strong><span>Entregó ${x.t.entregadas} de ${x.t.enviadas} · ${x.t.recibido ? 'confirmó recibido' : '<span class="pendiente">sin confirmar recibido</span>'}</span></div>
      <div class="fila__acciones"><a class="btn btn--quieto btn--chico" href="#corte-${x.c.id}">Ver corte</a></div>
    </li>`).join('') || '<li class="vacio-chico">No tiene trabajo asignado. Envíale una talla desde un corte.</li>'}</ul>
  <h2 class="h2">Ficha NFC</h2>
  <div class="ficha">
    <div class="ficha__qr" id="qr" data-url="${esc(url)}" aria-label="Código QR de respaldo"></div>
    <div class="ficha__texto">
      <p>Graba esta dirección <b>una sola vez</b> en la ficha NFC de ${esc(s.nombre)} y pega el QR al lado. Nunca hay que reprogramarla: la app muestra lo que tenga asignado ese día.</p>
      <code class="ficha__url">${esc(url)}</code>
      <p class="ficha__pin">PIN para su celular: <b>${esc(s.pin)}</b></p>
      <div class="ficha__acciones">
        <button class="btn btn--quieto btn--chico" data-accion="copiar" data-url="${esc(url)}">${icon('copiar', 18)}Copiar dirección</button>
        <a class="btn btn--primario btn--chico" href="#taller-${esc(s.token)}">Abrir como ${esc(s.nombre)}</a>
      </div>
    </div>
  </div>`;
}

function enlaceTaller(s) {
  const base = location.href.split('#')[0];
  return `${base}#taller-${s.token}`;
}

function vistaMapa() {
  return `
  <header class="vista__cabeza"><h1>Mapa de satélites</h1><p class="sub">La bodega al centro y cada taller con lo que tiene. Ubicaciones de ejemplo por barrio.</p></header>
  <div class="mapa-wrap"><div id="mapa" class="mapa" role="region" aria-label="Mapa de Bogotá con los satélites"></div></div>
  <ul class="mapa-lista">${S.satelites.map(s => { const n = tallasDe(s.id).length; return `<li><a href="#satelite-${s.id}"><span class="punto ${n ? 'punto--satelite' : 'punto--bodega'}"></span>${esc(s.nombre)} <small>${esc(s.barrio)} · ${n ? n + (n === 1 ? ' talla' : ' tallas') : 'libre'}</small></a></li>`; }).join('')}</ul>`;
}

/* ---------- Vista del satélite (lo que abre la ficha NFC) ---------- */
let pinOk = {};
function vistaTaller(token) {
  const s = S.satelites.find(x => x.token === token);
  if (!s) return `<div class="taller"><h1>Esta ficha no está registrada</h1><p>Pídele a la oficina de DJS que la active.</p></div>`;
  if (!pinOk[s.id] && !sessionGet('pin-' + s.id)) {
    return `<div class="taller taller--pin">
      <p class="taller__marca">DJS</p>
      <h1>Hola, ${esc(s.nombre)}</h1>
      <p class="taller__sub">Escribe tu PIN de 4 números. Solo te lo pide la primera vez en este celular.</p>
      <form id="form-pin" class="pin" data-sat="${s.id}">
        <input name="pin" inputmode="numeric" autocomplete="one-time-code" maxlength="4" pattern="[0-9]{4}" aria-label="PIN de 4 números" required>
        <p class="error" id="error-pin" role="alert" hidden>Ese PIN no es. Revisa con la oficina.</p>
        <button class="btn btn--primario btn--enorme" type="submit">Entrar</button>
      </form>
      <p class="nota-demo">En este prototipo el PIN de ${esc(s.nombre)} es ${esc(s.pin)}.</p>
    </div>`;
  }
  const tiene = tallasDe(s.id);
  return `<div class="taller">
    <p class="taller__marca">DJS</p>
    <h1>Hola, ${esc(s.nombre)}</h1>
    <p class="taller__sub">${tiene.length ? 'Esto es lo que tienes en tu taller.' : 'Ahora no tienes trabajo de DJS. Cuando te envíen un corte, aparece aquí.'}</p>
    ${tiene.map(x => tarjetaTaller(s, x)).join('')}
  </div>`;
}

function tarjetaTaller(s, x) {
  const R = ref(x.c.refId), falta = x.t.enviadas - x.t.entregadas;
  const k = `${x.c.id}|${x.talla}`;
  return `<section class="trabajo">
    <div class="trabajo__cabeza">
      <span class="trabajo__talla">${esc(x.talla)}</span>
      <div><h2>${esc(R.nombre)}</h2><p>${esc(x.c.color)} · talla ${esc(x.talla)}</p></div>
    </div>
    <p class="trabajo__cifras">${x.t.recibido ? 'Recibiste' : 'Te enviamos'} <b>${x.t.enviadas}</b> piezas · <b>${x.t.entregadas}</b> entregadas · faltan <b>${falta}</b></p>
    ${x.t.recibido ? `
      <div class="contador" data-k="${k}">
        <button type="button" class="contador__btn" data-paso="-1" aria-label="Una menos">${icon('menos', 28)}</button>
        <output class="contador__n" data-max="${falta}">${falta}</output>
        <button type="button" class="contador__btn" data-paso="1" aria-label="Una más">${icon('mas', 28)}</button>
      </div>
      <p class="contador__ayuda">¿Cuántas prendas entregas hoy?</p>
      <button class="btn btn--primario btn--enorme" data-accion="entregue" data-c="${x.c.id}" data-t="${esc(x.talla)}" data-s="${s.id}">${icon('check', 24)}Ya entregué</button>`
    : `<button class="btn btn--primario btn--enorme" data-accion="recibi" data-c="${x.c.id}" data-t="${esc(x.talla)}" data-s="${s.id}">${icon('check', 24)}Ya recibí las ${x.t.enviadas} piezas</button>`}
    <button class="btn btn--quieto btn--grande" data-accion="problema" data-c="${x.c.id}" data-t="${esc(x.talla)}" data-s="${s.id}">Tengo un problema</button>
  </section>`;
}

function sessionGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
function sessionSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }

function noEncontrado() {
  return `<header class="vista__cabeza"><h1>No encontramos esa página</h1><p class="sub">Puede que el corte se haya borrado.</p></header><a class="btn btn--primario" href="#cortes">Ir a los cortes</a>`;
}

/* ---------- Router ---------- */
let mapa = null;
function ruta() {
  const h = location.hash.slice(1) || 'cortes';
  const [nombre, ...resto] = h.split('-');
  return { nombre, id: resto.join('-') };
}

function render() {
  const { nombre, id } = ruta();
  const main = $('#vista');
  const esTaller = nombre === 'taller';
  document.body.classList.toggle('modo-taller', esTaller);
  if (mapa) { mapa.remove(); mapa = null; }
  const vistas = { cortes: vistaCortes, corte: () => vistaCorte(id), nuevo: vistaNuevo, satelites: vistaSatelites, satelite: () => vistaSatelite(id), mapa: vistaMapa, taller: () => vistaTaller(id) };
  main.innerHTML = (vistas[nombre] || noEncontrado)();
  const seccion = { cortes: 'cortes', corte: 'cortes', nuevo: 'nuevo', satelites: 'satelites', satelite: 'satelites', mapa: 'mapa' }[nombre];
  document.querySelectorAll('[data-nav]').forEach(a => a.toggleAttribute('aria-current', a.dataset.nav === seccion));
  if (a11yFoco) { main.focus({ preventScroll: true }); a11yFoco = false; }
  if (nombre === 'nuevo') prepararForm();
  if (nombre === 'satelite') pintarQR();
  if (nombre === 'mapa') pintarMapa();
  document.title = (esTaller ? 'DJS · Mi taller' : 'DJS Satélites');
}
let a11yFoco = false;
addEventListener('hashchange', () => { a11yFoco = true; anterior = null; $('#toast').hidden = true; scrollTo(0, 0); render(); });

/* ---------- Formulario nuevo corte ---------- */
function prepararForm() {
  const f = $('#form-corte');
  const selRef = f.ref, selColor = $('#sel-color'), chips = $('#chips-tallas');
  const pintar = () => {
    const R = ref(selRef.value);
    selColor.innerHTML = R.colores.map(c => `<option>${esc(c)}</option>`).join('');
    chips.innerHTML = R.tallas.map(t => `<label class="chip"><input type="checkbox" name="tallas" value="${esc(t)}" checked><span>${esc(t)}</span></label>`).join('');
  };
  selRef.addEventListener('change', pintar);
  pintar();
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const porTalla = parseInt(f.porTalla.value, 10);
    const tallas = [...f.querySelectorAll('[name=tallas]:checked')].map(i => i.value);
    const err = $('#error-corte');
    if (!porTalla || porTalla < 1 || porTalla > 999) { err.textContent = 'Escribe cuántas piezas se cortaron por talla (de 1 a 999).'; err.hidden = false; f.porTalla.focus(); return; }
    if (!tallas.length) { err.textContent = 'Marca al menos una talla.'; err.hidden = false; return; }
    const id = 'c' + Date.now().toString(36);
    cambiar(st => {
      st.cortes.unshift({ id, refId: selRef.value, color: selColor.value, porTalla, fecha: Date.now(), tallas: Object.fromEntries(tallas.map(t => [t, { etapa: 'bodega', satId: null, enviadas: 0, entregadas: 0, recibido: false }])) });
    });
    location.hash = 'corte-' + id;
    setTimeout(() => toast(`Corte guardado: ${tallas.length} tallas de ${porTalla} piezas`), 0);
  });
}

/* ---------- QR y mapa (librerías externas, cargadas solo cuando se usan) ---------- */
function cargarScript(src) {
  return new Promise((ok, mal) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s);
  });
}
function cargarCSS(href) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l);
}
async function pintarQR() {
  const el = $('#qr'); if (!el) return;
  try {
    await cargarScript('vendor/qrcode.js');
    const qr = window.qrcode(0, 'M'); qr.addData(el.dataset.url); qr.make();
    el.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    const svg = el.querySelector('svg'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Código QR de la ficha');
    svg.querySelectorAll('path').forEach(p => p.setAttribute('fill', '#13254A'));
  } catch (e) { el.textContent = 'No se pudo dibujar el QR.'; }
}
async function pintarMapa() {
  const el = $('#mapa'); if (!el) return;
  try {
    cargarCSS('vendor/leaflet/leaflet.css');
    await cargarScript('vendor/leaflet/leaflet.js');
  } catch (e) { el.innerHTML = '<p class="mapa__error">El mapa necesita internet. La lista de abajo sigue funcionando.</p>'; return; }
  if (!document.body.contains(el)) return;
  const L = window.L;
  mapa = L.map(el, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView([BODEGA.lat, BODEGA.lng], 12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(mapa);
  const pin = (cls, txt) => L.divIcon({ className: '', html: `<span class="mpin ${cls}">${txt}</span>`, iconSize: [40, 40], iconAnchor: [20, 20] });
  const lineas = [];
  S.satelites.forEach(s => {
    const tiene = tallasDe(s.id);
    lineas.push(L.polyline([[BODEGA.lat, BODEGA.lng], [s.lat, s.lng]], { color: tiene.length ? '#13254A' : '#9AA3B5', weight: tiene.length ? 2 : 1, dashArray: tiene.length ? null : '4 6', opacity: .7 }).addTo(mapa));
    const html = `<strong>${esc(s.nombre)}</strong><br>${esc(s.barrio)}<br>${tiene.length ? tiene.map(x => `${esc(ref(x.c.refId).nombre)} talla ${esc(x.talla)}: ${x.t.enviadas - x.t.entregadas} piezas`).join('<br>') : 'Libre'}<br><a href="#satelite-${s.id}">Ver satélite</a>`;
    L.marker([s.lat, s.lng], { icon: pin(tiene.length ? 'mpin--activo' : 'mpin--libre', esc(s.nombre[0])), title: s.nombre }).addTo(mapa).bindPopup(html);
  });
  const enTinto = []; S.cortes.forEach(c => Object.entries(c.tallas).forEach(([t, x]) => { if (x.etapa === 'tintoreria') enTinto.push(`${esc(ref(c.refId).nombre)} talla ${esc(t)}`); }));
  L.polyline([[BODEGA.lat, BODEGA.lng], [TINTORERIA.lat, TINTORERIA.lng]], { color: '#B87A0E', weight: enTinto.length ? 2 : 1, opacity: .7 }).addTo(mapa);
  L.marker([TINTORERIA.lat, TINTORERIA.lng], { icon: pin('mpin--tinto', 'T'), title: 'Tintorería' }).addTo(mapa).bindPopup(`<strong>Tintorería</strong><br>${esc(TINTORERIA.barrio)}<br>${enTinto.join('<br>') || 'Sin prendas ahora'}`);
  L.marker([BODEGA.lat, BODEGA.lng], { icon: pin('mpin--bodega', 'DJS'), title: 'Bodega DJS', zIndexOffset: 1000 }).addTo(mapa).bindPopup(`<strong>Bodega DJS</strong><br>${esc(BODEGA.barrio)}`);
  const todos = [[BODEGA.lat, BODEGA.lng], [TINTORERIA.lat, TINTORERIA.lng], ...S.satelites.map(s => [s.lat, s.lng])];
  mapa.fitBounds(todos, { padding: [36, 36] });
}

/* ---------- Diálogo para enviar / registrar ---------- */
const dlg = () => $('#dialogo');
function abrirDialogo(html, onSubmit) {
  const d = dlg();
  d.innerHTML = `<form method="dialog" class="dialogo">${html}</form>`;
  const f = d.querySelector('form');
  f.addEventListener('submit', (e) => {
    const btn = e.submitter;
    if (btn && btn.value === 'cancelar') return;
    e.preventDefault();
    if (onSubmit(new FormData(f), f) !== false) d.close();
  });
  d.showModal();
}

function dialogoEnviar(cId, talla) {
  const c = S.cortes.find(x => x.id === cId), R = ref(c.refId);
  const libres = S.satelites.map(s => ({ s, n: tallasDe(s.id).length }));
  abrirDialogo(`
    <h2>Enviar talla ${esc(talla)} de ${esc(R.nombre)}</h2>
    <p class="sub">¿A qué satélite va?</p>
    <div class="opciones">${libres.map(({ s, n }, i) => `<label class="opcion"><input type="radio" name="sat" value="${s.id}" ${i === 0 ? 'checked' : ''}>
      <span class="sat__inicial">${esc(s.nombre[0])}</span><span><strong>${esc(s.nombre)}</strong><small>${esc(s.barrio)} · ${n ? 'tiene ' + n + (n === 1 ? ' talla' : ' tallas') : 'libre'}</small></span></label>`).join('')}</div>
    <label class="campo"><span>Piezas que salen</span><input name="n" type="number" inputmode="numeric" min="1" value="${c.porTalla}"></label>
    <div class="dialogo__acciones"><button class="btn btn--quieto" value="cancelar" formnovalidate>Cancelar</button><button class="btn btn--primario">Enviar</button></div>`,
    (fd) => {
      const satId = fd.get('sat'), n = parseInt(fd.get('n'), 10) || c.porTalla;
      cambiar(st => {
        const cc = st.cortes.find(x => x.id === cId);
        cc.tallas[talla] = { etapa: 'satelite', satId, enviadas: n, entregadas: 0, recibido: false };
        st.movimientos.push({ fecha: Date.now(), corteId: cId, talla, tipo: 'envio', hacia: satId, cantidad: n });
      }, `Talla ${talla} enviada a ${sat(satId).nombre}`);
    });
}

function dialogoEntrega(cId, talla, max) {
  abrirDialogo(`
    <h2>Registrar entrega · talla ${esc(talla)}</h2>
    <p class="sub">Úsalo cuando el satélite no tenga celular. Le faltan ${max} prendas por entregar.</p>
    <label class="campo"><span>Prendas que entregó</span><input name="n" type="number" inputmode="numeric" min="1" max="${max}" value="${max}"></label>
    <div class="dialogo__acciones"><button class="btn btn--quieto" value="cancelar" formnovalidate>Cancelar</button><button class="btn btn--primario">Registrar</button></div>`,
    (fd) => { const n = Math.min(max, Math.max(1, parseInt(fd.get('n'), 10) || 0)); registrarEntrega(cId, talla, n); });
}

function registrarEntrega(cId, talla, n) {
  const c0 = S.cortes.find(x => x.id === cId), nombre = sat(c0.tallas[talla].satId)?.nombre || '';
  const enTaller = ruta().nombre === 'taller';
  cambiar(st => {
    const c = st.cortes.find(x => x.id === cId), x = c.tallas[talla];
    x.entregadas += n; x.recibido = true;
    st.movimientos.push({ fecha: Date.now(), corteId: cId, talla, tipo: 'entrega', desde: x.satId, cantidad: n });
    if (x.entregadas >= x.enviadas) x.etapa = ref(c.refId).jean ? 'armado' : 'terminado';
  }, enTaller ? `Gracias, ${nombre}. Quedó registrada la entrega de ${n} prendas.` : `${nombre} entregó ${n} prendas de la talla ${talla}`);
}

function dialogoProblema(cId, talla, satId) {
  abrirDialogo(`
    <h2>¿Qué pasó?</h2>
    <div class="opciones">${['Me llegaron piezas de menos', 'Hay piezas dañadas', 'Me falta material (hilo, cierres, botones)', 'Otra cosa'].map((t, i) => `<label class="opcion opcion--texto"><input type="radio" name="tipo" value="${esc(t)}" ${i === 0 ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>
    <label class="campo"><span>Cuéntanos (opcional)</span><textarea name="nota" rows="2" maxlength="200"></textarea></label>
    <div class="dialogo__acciones"><button class="btn btn--quieto" value="cancelar" formnovalidate>Cancelar</button><button class="btn btn--primario">Avisar a la oficina</button></div>`,
    (fd) => {
      cambiar(st => { (st.alertas ||= []).push({ fecha: Date.now(), corteId: cId, talla, satId, tipo: fd.get('tipo'), nota: (fd.get('nota') || '').trim(), resuelta: false }); }, 'Tu aviso llegó a la oficina');
    });
}

/* ---------- Clics ---------- */
document.addEventListener('click', (e) => {
  const paso = e.target.closest('[data-paso]');
  if (paso) {
    const box = paso.closest('.contador');
    const out = box.querySelector('output, input');
    const max = parseInt(out.dataset.max || out.max || 999, 10);
    const v = Math.min(max, Math.max(1, (parseInt(out.value ?? out.textContent, 10) || 0) + parseInt(paso.dataset.paso, 10)));
    if (out.tagName === 'OUTPUT') out.textContent = v; else out.value = v;
    return;
  }
  const b = e.target.closest('[data-accion]');
  if (!b) return;
  const { accion, c, t } = b.dataset;
  if (accion === 'enviar') dialogoEnviar(c, t);
  else if (accion === 'entrega') dialogoEntrega(c, t, parseInt(b.dataset.max, 10));
  else if (accion === 'tintoreria') cambiar(st => { const x = st.cortes.find(k => k.id === c).tallas[t]; x.etapa = 'tintoreria'; st.movimientos.push({ fecha: Date.now(), corteId: c, talla: t, tipo: 'tintoreria', cantidad: x.entregadas }); }, `Talla ${t} enviada a tintorería`);
  else if (accion === 'vuelta') cambiar(st => { const x = st.cortes.find(k => k.id === c).tallas[t]; x.etapa = 'terminado'; st.movimientos.push({ fecha: Date.now(), corteId: c, talla: t, tipo: 'vuelta', cantidad: x.entregadas }); }, `Talla ${t} volvió de tintorería`);
  else if (accion === 'terminar') cambiar(st => { const x = st.cortes.find(k => k.id === c).tallas[t]; x.etapa = 'terminado'; st.movimientos.push({ fecha: Date.now(), corteId: c, talla: t, tipo: 'terminado', cantidad: x.entregadas }); }, `Talla ${t} terminada`);
  else if (accion === 'recibi') cambiar(st => { const x = st.cortes.find(k => k.id === c).tallas[t]; x.recibido = true; st.movimientos.push({ fecha: Date.now(), corteId: c, talla: t, tipo: 'recibido', desde: b.dataset.s, cantidad: x.enviadas }); }, 'Gracias, quedó confirmado');
  else if (accion === 'entregue') { const n = parseInt(b.closest('.trabajo').querySelector('.contador__n').textContent, 10); registrarEntrega(c, t, n); }
  else if (accion === 'problema') dialogoProblema(c, t, b.dataset.s);
  else if (accion === 'resolver-alerta') cambiar(st => { st.alertas[parseInt(b.dataset.i, 10)].resuelta = true; }, 'Aviso marcado como resuelto');
  else if (accion === 'copiar') { navigator.clipboard?.writeText(b.dataset.url).then(() => toast('Dirección copiada'), () => toast('No se pudo copiar. Selecciónala a mano.')); }
  else if (accion === 'reiniciar') { S = estadoInicial(); guardar(); render(); toast('Datos de ejemplo restaurados'); }
  else if (accion === 'deshacer') deshacer();
});

document.addEventListener('submit', (e) => {
  if (e.target.id !== 'form-pin') return;
  e.preventDefault();
  const f = e.target, s = sat(f.dataset.sat);
  if (f.pin.value === s.pin) { pinOk[s.id] = true; sessionSet('pin-' + s.id, '1'); render(); }
  else { $('#error-pin').hidden = false; f.pin.select(); }
});

/* ---------- Aviso con deshacer ---------- */
let toastT;
function toast(msg, conDeshacer = false) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${conDeshacer ? '<button class="enlace" data-accion="deshacer">Deshacer</button>' : ''}`;
  t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.hidden = true; }, 5000);
}

/* ---------- Arranque ---------- */
render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
