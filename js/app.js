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

/* ---------- Tiempos: cuánto lleva cada talla afuera ---------- */
const PLAZO = 5; // días de ejemplo: después de esto una talla se marca como lenta
const DIA = 864e5;
const hoy0 = () => new Date(new Date().toDateString()).getTime();
const diasDesde = (ms) => Math.max(0, Math.round((hoy0() - new Date(new Date(ms).toDateString()).getTime()) / DIA));
function envioDe(cId, talla) {
  const m = S.movimientos.filter(x => x.corteId === cId && x.talla === talla && x.tipo === 'envio').sort((p, q) => q.fecha - p.fecha)[0];
  return m ? m.fecha : null;
}
function diasAfuera(c, talla) {
  const x = c.tallas[talla];
  if (x.etapa !== 'satelite') return null;
  const f = envioDe(c.id, talla);
  return f ? diasDesde(f) : null;
}
const fmtDias = (d) => d === 0 ? 'desde hoy' : d === 1 ? '1 día' : `${d} días`;
const hace = (ms) => { const d = diasDesde(ms); return d === 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`; };
const hoyLargo = () => { const t = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }); return t.charAt(0).toUpperCase() + t.slice(1); };
const listaY = (xs) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1];

/* ---------- Tira de tallas: la firma visual ---------- */
function tira(c, opts = {}) {
  const R = ref(c.refId);
  const tallas = R.tallas.filter(t => c.tallas[t]);
  return `<ol class="tira${opts.grande ? ' tira--grande' : ''}" aria-label="Tallas de ${esc(R.nombre)}">` + tallas.map(t => {
    const x = c.tallas[t];
    const avance = x.etapa === 'satelite' && x.enviadas ? Math.round((x.entregadas / x.enviadas) * 100) : null;
    const quien = x.satId ? lugar(x.etapa === 'tintoreria' ? 'tintoreria' : x.satId)?.nombre : '';
    const d = diasAfuera(c, t);
    const lenta = d !== null && d > PLAZO;
    const pie = x.etapa === 'bodega' ? 'Sin asignar' : x.etapa === 'terminado' ? 'Lista' : esc(quien);
    const dias = d !== null ? `<span class="tag__dias">${d === 0 ? 'hoy' : d + ' d'}</span>` : '';
    return `<li class="tag tag--${x.etapa}${lenta ? ' tag--lenta' : ''}" title="Talla ${esc(t)}: ${ETAPAS[x.etapa].label}${quien ? ' · ' + esc(quien) : ''}${d !== null ? ' · ' + fmtDias(d) + ' afuera' : ''}">
      <span class="tag__talla">${esc(t)}</span>
      <span class="tag__quien">${pie}</span>${dias}
      ${avance !== null ? `<span class="tag__avance" style="--p:${avance}%"></span>` : ''}
    </li>`;
  }).join('') + '</ol>';
}

const LEYENDA = `<ul class="leyenda" aria-label="Qué significa cada color">
  ${['bodega', 'satelite', 'armado', 'tintoreria', 'terminado'].map(e => `<li><span class="punto punto--${e}"></span>${ETAPAS[e].corto}</li>`).join('')}
  <li><span class="punto punto--lenta"></span>Más de ${PLAZO} días afuera</li>
</ul>`;

/* ---------- Lo que necesita atención hoy ---------- */
function pendientes() {
  const out = [];
  (S.alertas || []).forEach((a, i) => {
    if (a.resuelta) return;
    const c = S.cortes.find(k => k.id === a.corteId);
    out.push({ peso: 0, tipo: 'problema', titulo: `${sat(a.satId)?.nombre}: ${a.tipo.toLowerCase()}`, texto: `${ref(c?.refId)?.nombre || ''} talla ${a.talla}${a.nota ? ' · “' + a.nota + '”' : ''}`, accion: `<button class="btn btn--quieto btn--chico" data-accion="resolver-alerta" data-i="${i}">Resuelto</button>` });
  });
  S.cortes.forEach(c => {
    const R = ref(c.refId);
    const sinAsignar = R.tallas.filter(t => c.tallas[t]?.etapa === 'bodega');
    Object.entries(c.tallas).forEach(([t, x]) => {
      if (x.etapa !== 'satelite') return;
      const d = diasAfuera(c, t), s = sat(x.satId);
      if (!x.recibido && d !== null && d >= 1) out.push({ peso: 1, tipo: 'confirmar', titulo: `${s?.nombre} no ha confirmado que recibió`, texto: `${R.nombre} talla ${t} · ${x.enviadas} piezas enviadas ${hace(envioDe(c.id, t))}`, accion: `<a class="btn btn--quieto btn--chico" href="#corte-${c.id}">Ver</a>` });
      else if (d !== null && d > PLAZO) out.push({ peso: 2, tipo: 'lenta', titulo: `${s?.nombre} lleva ${fmtDias(d)} con la talla ${t}`, texto: `${R.nombre} · entregó ${x.entregadas} de ${x.enviadas}`, accion: `<a class="btn btn--quieto btn--chico" href="#corte-${c.id}">Ver</a>` });
    });
    if (sinAsignar.length && diasDesde(c.fecha) >= 1) out.push({ peso: 3, tipo: 'asignar', titulo: `${R.nombre}: ${sinAsignar.length === 1 ? 'una talla' : sinAsignar.length + ' tallas'} sin asignar`, texto: `Talla${sinAsignar.length > 1 ? 's' : ''} ${listaY(sinAsignar)} · cortado ${hace(c.fecha)}`, accion: `<a class="btn btn--quieto btn--chico" href="#corte-${c.id}">Asignar</a>` });
    Object.entries(c.tallas).forEach(([t, x]) => {
      if (x.etapa === 'armado') out.push({ peso: 4, tipo: 'armado', titulo: `${R.nombre} talla ${t} lista para tintorería`, texto: `${x.entregadas} prendas armadas en bodega`, accion: `<a class="btn btn--quieto btn--chico" href="#corte-${c.id}">Ver</a>` });
    });
  });
  return out.sort((p, q) => p.peso - q.peso);
}

function cifras() {
  let enMano = 0, afuera = 0, sinAsignar = 0, tinto = 0, listas = 0, total = 0;
  S.cortes.forEach(c => Object.values(c.tallas).forEach(x => {
    total++;
    if (x.etapa === 'satelite') { afuera++; enMano += x.enviadas - x.entregadas; }
    else if (x.etapa === 'bodega') sinAsignar++;
    else if (x.etapa === 'tintoreria' || x.etapa === 'armado') tinto++;
    else if (x.etapa === 'terminado') listas++;
  }));
  return { enMano, afuera, sinAsignar, tinto, listas, total };
}

/* ---------- Vistas ---------- */
function vistaCortes() {
  const activos = S.cortes.filter(c => Object.values(c.tallas).some(t => t.etapa !== 'terminado'));
  const listos = S.cortes.filter(c => !activos.includes(c));
  const k = cifras(), aten = pendientes();
  const usados = S.satelites.map(s => ({ s, tiene: tallasDe(s.id) })).map(o => ({ ...o, piezas: o.tiene.reduce((a, x) => a + (x.t.enviadas - x.t.entregadas), 0) }));
  const maxP = Math.max(1, ...usados.map(o => o.piezas));

  return `
  <header class="cabeza">
    <div><p class="cabeza__fecha">${hoyLargo()}</p><h1>Producción en curso</h1></div>
    <p class="cabeza__demo">Datos de ejemplo</p>
  </header>
  <section class="cifras" aria-label="Resumen">
    <div class="cifra cifra--fuerte"><b>${k.enMano}</b><span>prendas en manos de satélites</span></div>
    <div class="cifra"><b>${k.afuera}</b><span>tallas en confección</span></div>
    <div class="cifra"><b>${k.sinAsignar}</b><span>tallas cortadas sin asignar</span></div>
    <div class="cifra"><b>${k.tinto}</b><span>en tintorería o por teñir</span></div>
    <div class="cifra"><b>${k.listas}<small>/${k.total}</small></b><span>tallas terminadas</span></div>
  </section>
  <div class="tablero">
    <section class="panel panel--atencion" aria-labelledby="t-aten">
      <h2 id="t-aten">Necesita atención <span class="conteo">${aten.length}</span></h2>
      ${aten.length ? `<ul class="atencion">${aten.slice(0, 4).map(aviso).join('')}</ul>
        ${aten.length > 4 ? `<details class="mas"><summary>Ver ${aten.length - 4} más</summary><ul class="atencion">${aten.slice(4).map(aviso).join('')}</ul></details>` : ''}`
        : '<p class="vacio-chico">Todo al día. Nada pendiente.</p>'}
    </section>
    <section class="tablero__cortes" aria-labelledby="t-cortes">
      <div class="seccion"><h2 id="t-cortes">Cortes</h2>${LEYENDA}</div>
      <ul class="cortes">
        ${activos.map(c => tarjetaCorte(c)).join('') || `<li class="vacio"><p>No hay cortes en curso.</p><a class="btn btn--primario" href="#nuevo">Registrar un corte</a></li>`}
      </ul>
      ${listos.length ? `<h2 class="h2">Terminados</h2><ul class="cortes cortes--listos">${listos.map(c => tarjetaCorte(c)).join('')}</ul>` : ''}
    </section>
    <section class="panel panel--talleres" aria-labelledby="t-talleres">
      <h2 id="t-talleres">Talleres hoy</h2>
      <ul class="carga">${usados.sort((p, q) => q.piezas - p.piezas).map(({ s, tiene, piezas }) => `<li><a href="#satelite-${s.id}">
        <span class="carga__nombre"><strong>${esc(s.nombre)}</strong><small>${esc(s.barrio)}</small></span>
        <span class="carga__n">${piezas ? `<b>${piezas}</b> piezas` : 'Libre'}</span>
        <span class="carga__barra"><i style="width:${(piezas / maxP) * 100}%"></i></span>
        <span class="carga__tallas">${tiene.length ? tiene.map(x => `${esc(ref(x.c.refId).nombre)} ${esc(x.talla)}`).join(' · ') : 'Puede recibir trabajo'}</span>
      </a></li>`).join('')}</ul>
    </section>
  </div>
  <p class="nota-demo">Prototipo con datos de ejemplo. Los cambios se guardan solo en este navegador. <button class="enlace" data-accion="reiniciar">Volver a los datos de ejemplo</button></p>`;
}

function aviso(a) {
  return `<li class="aviso aviso--${a.tipo}">
    <span class="aviso__marca" aria-hidden="true"></span>
    <div class="aviso__texto"><strong>${esc(a.titulo)}</strong><span>${esc(a.texto)}</span></div>${a.accion}</li>`;
}

function barraEtapas(c) {
  const r = resumenCorte(c), n = Object.keys(c.tallas).length;
  return `<span class="etapas" aria-hidden="true">${['terminado', 'tintoreria', 'armado', 'satelite', 'bodega'].filter(e => r[e]).map(e => `<i class="etapas__${e}" style="flex:${r[e]}"></i>`).join('')}</span>`;
}

function siguientePaso(c) {
  const R = ref(c.refId), en = (e) => R.tallas.filter(t => c.tallas[t]?.etapa === e);
  const b = en('bodega'), a = en('armado'), s = en('satelite');
  if (b.length) return `Siguiente: asignar ${b.length === 1 ? 'la talla' : 'las tallas'} ${listaY(b)}`;
  if (a.length) return `Siguiente: enviar a tintorería ${a.length === 1 ? 'la talla' : 'las tallas'} ${listaY(a)}`;
  if (s.length) return `Esperando ${s.length === 1 ? 'una talla' : s.length + ' tallas'} de los satélites`;
  if (en('tintoreria').length) return 'Esperando la tintorería';
  return 'Corte terminado';
}

function tarjetaCorte(c) {
  const R = ref(c.refId), r = resumenCorte(c), n = Object.keys(c.tallas).length;
  return `<li><a class="corte" href="#corte-${c.id}">
    <div class="corte__cabeza">
      <div class="corte__nombre"><h3>${esc(R.nombre)}</h3><p>${esc(R.tipo)} · ${esc(c.color)} · ${c.porTalla} por talla · cortado ${hace(c.fecha)}</p></div>
      <div class="corte__avance"><span><b>${r.terminado}</b> de ${n} terminadas</span>${barraEtapas(c)}</div>
    </div>
    ${tira(c)}
    <p class="corte__siguiente">${esc(siguientePaso(c))}</p>
  </a></li>`;
}

function vistaCorte(id) {
  const c = S.cortes.find(x => x.id === id);
  if (!c) return noEncontrado();
  const R = ref(c.refId), r = resumenCorte(c), n = Object.keys(c.tallas).length;
  const movs = S.movimientos.filter(m => m.corteId === id).sort((a, b) => b.fecha - a.fecha);
  return `
  <a class="volver" href="#cortes">${icon('atras', 18)}Producción</a>
  <header class="cabeza cabeza--corte">
    <div><p class="cabeza__fecha">${esc(R.tipo)} · ${esc(c.color)} · cortado ${hace(c.fecha)}</p><h1>${esc(R.nombre)}</h1></div>
    <div class="corte__avance corte__avance--grande"><span><b>${r.terminado}</b> de ${n} tallas terminadas · ${c.porTalla} piezas por talla</span>${barraEtapas(c)}</div>
  </header>
  <div class="hoja">
    ${tira(c, { grande: true })}
    ${LEYENDA}
  </div>
  <div class="detalle">
    <section><h2 class="h2">Talla por talla</h2>
      <ul class="filas">${R.tallas.filter(t => c.tallas[t]).map(t => filaTalla(c, R, t)).join('')}</ul>
    </section>
    <section><h2 class="h2">Movimientos</h2>
      <ol class="historial">
        ${movs.map(m => `<li><span class="historial__fecha">${fmtFecha(m.fecha)}</span><span>${textoMov(m)}</span></li>`).join('') || '<li class="vacio-chico">Todavía no hay movimientos. Empieza enviando una talla a un satélite.</li>'}
      </ol>
    </section>
  </div>`;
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
  const d = diasAfuera(c, t);
  let detalle = ETAPAS[x.etapa].label, acciones = '';
  if (x.etapa === 'bodega') {
    detalle = `${c.porTalla} piezas cortadas, esperando satélite`;
    acciones = `<button class="btn btn--quieto btn--chico" data-accion="enviar" data-c="${c.id}" data-t="${esc(t)}">Enviar a satélite</button>`;
  } else if (x.etapa === 'satelite') {
    const falta = x.enviadas - x.entregadas;
    detalle = `${esc(s?.nombre)} · ${esc(s?.barrio)} · ${x.recibido ? 'confirmó recibido' : '<span class="pendiente">sin confirmar recibido</span>'} · entregó ${x.entregadas} de ${x.enviadas}`;
    if (d !== null) detalle += ` · <span class="${d > PLAZO ? 'pendiente' : ''}">${fmtDias(d)} afuera</span>`;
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
    <span class="fila__talla tag--${x.etapa}${d !== null && d > PLAZO ? ' tag--lenta' : ''}">${esc(t)}</span>
    <div class="fila__info"><strong>${ETAPAS[x.etapa].corto}</strong><span>${detalle}</span></div>
    <div class="fila__acciones">${acciones}</div>
  </li>`;
}

function vistaNuevo() {
  return `
  <a class="volver" href="#cortes">${icon('atras', 18)}Producción</a>
  <header class="cabeza"><div><p class="cabeza__fecha">Orden de corte</p><h1>Registrar un corte</h1></div></header>
  <div class="nuevo">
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
    </form>
    <aside class="nuevo__vista" aria-live="polite">
      <p class="nuevo__rotulo">Así queda el corte</p>
      <div id="vista-previa"></div>
      <p class="nuevo__ayuda">Después de guardarlo repartes cada talla a un satélite desde el corte.</p>
    </aside>
  </div>`;
}

function vistaSatelites() {
  const filas = S.satelites.map(s => {
    const tiene = tallasDe(s.id);
    const piezas = tiene.reduce((a, x) => a + (x.t.enviadas - x.t.entregadas), 0);
    const dias = tiene.map(x => diasAfuera(x.c, x.talla)).filter(d => d !== null);
    const masVieja = dias.length ? Math.max(...dias) : null;
    const sinConfirmar = tiene.filter(x => !x.t.recibido).length;
    return { s, tiene, piezas, masVieja, sinConfirmar, km: km(BODEGA, s) };
  });
  const maxP = Math.max(1, ...filas.map(f => f.piezas));
  return `
  <header class="cabeza"><div><p class="cabeza__fecha">${S.satelites.length} talleres externos · ubicaciones de ejemplo</p><h1>Satélites</h1></div></header>
  <div class="tabla-sat" role="table" aria-label="Satélites y lo que tienen">
    <div class="tabla-sat__cab" role="row"><span role="columnheader">Taller</span><span role="columnheader">Tiene ahora</span><span role="columnheader">Piezas en mano</span><span role="columnheader">La más antigua</span></div>
    ${filas.map(({ s, tiene, piezas, masVieja, sinConfirmar, km: k }) => `<a class="sat" role="row" href="#satelite-${s.id}">
      <span class="sat__quien" role="cell"><span class="sat__inicial">${esc(s.nombre[0])}</span><span><strong>${esc(s.nombre)}</strong><small>${esc(s.barrio)} · ${k} km de la bodega</small></span></span>
      <span class="sat__tiene" role="cell">${tiene.length ? tiene.map(x => `<span class="mini tag--satelite${(diasAfuera(x.c, x.talla) ?? 0) > PLAZO ? ' tag--lenta' : ''}"><b>${esc(x.talla)}</b>${esc(ref(x.c.refId).nombre)}</span>`).join('') : '<span class="sat__libre">Libre, puede recibir trabajo</span>'}${sinConfirmar ? `<span class="sat__aviso">${sinConfirmar} sin confirmar recibido</span>` : ''}</span>
      <span class="sat__piezas" role="cell"><b>${piezas}</b><span class="carga__barra"><i style="width:${(piezas / maxP) * 100}%"></i></span></span>
      <span class="sat__dias${masVieja !== null && masVieja > PLAZO ? ' sat__dias--lenta' : ''}" role="cell">${masVieja === null ? '—' : fmtDias(masVieja)}</span>
    </a>`).join('')}
  </div>`;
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
  const piezas = tiene.reduce((a, x) => a + (x.t.enviadas - x.t.entregadas), 0);
  return `
  <a class="volver" href="#satelites">${icon('atras', 18)}Satélites</a>
  <header class="cabeza"><div><p class="cabeza__fecha">Satélite · ${esc(s.barrio)} · ${km(BODEGA, s)} km de la bodega</p><h1>${esc(s.nombre)}</h1></div>
    <div class="cabeza__cifra"><b>${piezas}</b><span>piezas en mano</span></div></header>
  <div class="detalle">
    <section><h2 class="h2">Tiene ahora</h2>
      <ul class="filas">${tiene.map(x => { const d = diasAfuera(x.c, x.talla); return `<li class="fila">
          <span class="fila__talla tag--satelite${d !== null && d > PLAZO ? ' tag--lenta' : ''}">${esc(x.talla)}</span>
          <div class="fila__info"><strong>${esc(ref(x.c.refId).nombre)} · ${esc(x.c.color)}</strong><span>Entregó ${x.t.entregadas} de ${x.t.enviadas} · ${x.t.recibido ? 'confirmó recibido' : '<span class="pendiente">sin confirmar recibido</span>'}${d !== null ? ` · <span class="${d > PLAZO ? 'pendiente' : ''}">${fmtDias(d)} afuera</span>` : ''}</span></div>
          <div class="fila__acciones"><a class="btn btn--quieto btn--chico" href="#corte-${x.c.id}">Ver corte</a></div>
        </li>`; }).join('') || '<li class="vacio-chico">No tiene trabajo asignado. Envíale una talla desde un corte.</li>'}</ul>
    </section>
    <section><h2 class="h2">Ficha NFC</h2>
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
      </div>
    </section>
  </div>`;
}

function enlaceTaller(s) {
  const base = location.href.split('#')[0];
  return `${base}#taller-${s.token}`;
}

/* ---------- Plano propio: funciona sin internet y sin mapas de terceros ---------- */
function km(a, b) {
  const R = 6371, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return (2 * R * Math.asin(Math.sqrt(h))).toFixed(1).replace('.', ',');
}
function plano(W = 760, H = 560) {
  const padX = W < 600 ? 96 : 120, padY = W < 600 ? 60 : 70;
  const puntos = [BODEGA, TINTORERIA, ...S.satelites];
  const kx = 111.32 * Math.cos(BODEGA.lat * Math.PI / 180), ky = 110.57;
  const xy = (p) => ({ x: (p.lng - BODEGA.lng) * kx, y: -(p.lat - BODEGA.lat) * ky });
  const ps = puntos.map(xy);
  const minX = Math.min(...ps.map(p => p.x)), maxX = Math.max(...ps.map(p => p.x)), minY = Math.min(...ps.map(p => p.y)), maxY = Math.max(...ps.map(p => p.y));
  const esc0 = Math.min((W - 2 * padX) / (maxX - minX || 1), (H - 2 * padY) / (maxY - minY || 1));
  const cx = W / 2 - ((minX + maxX) / 2) * esc0, cy = H / 2 - ((minY + maxY) / 2) * esc0;
  const P = (p) => { const q = xy(p); return { x: cx + q.x * esc0, y: cy + q.y * esc0 }; };
  const b = P(BODEGA), t = P(TINTORERIA);
  const anillos = [5, 10, 15].map(r => `<circle cx="${b.x}" cy="${b.y}" r="${r * esc0}" class="plano__anillo"/><text x="${b.x + r * esc0 * 0.7071 + 4}" y="${b.y - r * esc0 * 0.7071 - 4}" class="plano__km">${r} km</text>`).join('');
  const enTinto = S.cortes.some(c => Object.values(c.tallas).some(x => x.etapa === 'tintoreria'));
  // etiquetas sin choques: se prueba a la derecha, izquierda, arriba y abajo de cada punto
  const ocupado = [{ x: b.x - 26, y: b.y - 26, w: 52, h: 52 }, { x: t.x - 12, y: t.y - 12, w: 24, h: 24 }];
  S.satelites.forEach(s => { const p = P(s); ocupado.push({ x: p.x - 14, y: p.y - 14, w: 28, h: 28 }); });
  const dentro = (r) => r.x >= 4 && r.y >= 4 && r.x + r.w <= W - 4 && r.y + r.h <= H - 4;
  const libre = (r) => dentro(r) && !ocupado.some(o => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y);
  const choque = (r) => { // cuánto estorba una etiqueta: lo que se sale del plano pesa más que lo que se cruza
    const fuera = r.w * r.h - Math.max(0, Math.min(r.x + r.w, W - 4) - Math.max(r.x, 4)) * Math.max(0, Math.min(r.y + r.h, H - 4) - Math.max(r.y, 4));
    return fuera * 10 + ocupado.reduce((n, o) => n + Math.max(0, Math.min(r.x + r.w, o.x + o.w) - Math.max(r.x, o.x)) * Math.max(0, Math.min(r.y + r.h, o.y + o.h) - Math.max(r.y, o.y)), 0);
  };
  const mejor = (ops) => ops.reduce((m, c) => (choque(c) < choque(m) ? c : m));
  const fijar = (p, txt, sep) => { // devuelve x, y y anclaje del texto en el primer lado libre
    const w = txt.length * 6.9, h = 18;
    const op = [{ x: p.x + sep, y: p.y - 9, a: 'start' }, { x: p.x - w / 2, y: p.y + sep, a: 'middle' }, { x: p.x - sep - w, y: p.y - 9, a: 'end' }, { x: p.x - w / 2, y: p.y - sep - h, a: 'middle' }];
    const o = op.find(c => libre({ x: c.x, y: c.y, w, h })) || mejor(op.map(c => ({ ...c, w, h })));
    ocupado.push({ x: o.x, y: o.y, w, h });
    return { x: o.a === 'start' ? o.x : o.a === 'end' ? o.x + w : o.x + w / 2, y: o.y + 13, a: o.a };
  };
  const eB = fijar(b, `Bodega · ${BODEGA.barrio}`, 30), eT = fijar(t, `Tintorería · ${TINTORERIA.barrio}`, 16);
  const puntosXY = S.satelites.map(s => P(s));
  const choca = (r) => !libre(r);
  const sats = S.satelites.map((s, i) => {
    const p = puntosXY[i], tiene = tallasDe(s.id), piezas = tiene.reduce((a, x) => a + (x.t.enviadas - x.t.entregadas), 0);
    const dato = W < 600 ? (tiene.length ? piezas + ' piezas' : 'libre') : `${s.barrio} · ${tiene.length ? piezas + ' piezas' : 'libre'}`;
    const w = Math.max(s.nombre.length * 9.5, dato.length * 6.6), h = 34;
    const lejos = p.x < b.x ? ['izq', 'arriba', 'abajo', 'der'] : ['der', 'arriba', 'abajo', 'izq'];
    const caja = { der: { x: p.x + 18, y: p.y - 18 }, izq: { x: p.x - 18 - w, y: p.y - 18 }, arriba: { x: p.x - w / 2, y: p.y - 22 - h }, abajo: { x: p.x - w / 2, y: p.y + 20 } };
    const lado = lejos.find(k => !choca({ ...caja[k], w, h })) || mejor(lejos.map(k => ({ ...caja[k], w, h, k }))).k;
    const r = { ...caja[lado], w, h }; ocupado.push(r);
    const anc = lado === 'izq' ? 'end' : lado === 'der' ? 'start' : 'middle';
    const tx = lado === 'izq' ? r.x + w : lado === 'der' ? r.x : r.x + w / 2;
    return `<g class="plano__sat${tiene.length ? ' plano__sat--activo' : ''}">
      <line x1="${b.x}" y1="${b.y}" x2="${p.x}" y2="${p.y}" class="plano__ruta"/>
      <a href="#satelite-${s.id}"><circle cx="${p.x}" cy="${p.y}" r="${tiene.length ? 9 + Math.min(10, piezas / 15) : 8}" class="plano__punto"/>
      <text x="${tx}" y="${r.y + 14}" text-anchor="${anc}" class="plano__nombre">${esc(s.nombre)}</text>
      <text x="${tx}" y="${r.y + 31}" text-anchor="${anc}" class="plano__dato">${esc(dato)}</text></a>
    </g>`;
  }).join('');
  return `<svg class="plano" viewBox="0 0 ${W} ${H}" role="img" aria-label="Plano de Bogotá con la bodega, la tintorería y los satélites">
    <defs><pattern id="cuadricula" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" class="plano__grano"/></pattern></defs>
    <rect width="${W}" height="${H}" fill="url(#cuadricula)"/>
    ${anillos}
    <line x1="${b.x}" y1="${b.y}" x2="${t.x}" y2="${t.y}" class="plano__ruta plano__ruta--tinto${enTinto ? ' es-activa' : ''}"/>
    ${sats}
    <g class="plano__tinto"><rect x="${t.x - 9}" y="${t.y - 9}" width="18" height="18" rx="3" transform="rotate(45 ${t.x} ${t.y})"/><text x="${eT.x}" y="${eT.y}" text-anchor="${eT.a}" class="plano__dato">Tintorería · ${esc(TINTORERIA.barrio)}</text></g>
    <g class="plano__bodega"><rect x="${b.x - 22}" y="${b.y - 22}" width="44" height="44" rx="8"/><text x="${b.x}" y="${b.y + 5}" text-anchor="middle">DJS</text><text x="${eB.x}" y="${eB.y}" text-anchor="${eB.a}" class="plano__dato plano__dato--fuerte">Bodega · ${esc(BODEGA.barrio)}</text></g>
    <g class="plano__norte" transform="translate(${W - 40} 40)"><path d="M0 -16 L7 8 L0 3 L-7 8 Z"/><text y="26" text-anchor="middle">N</text></g>
  </svg>`;
}

function vistaMapa() {
  const lista = S.satelites.map(s => ({ s, tiene: tallasDe(s.id) })).sort((p, q) => q.tiene.length - p.tiene.length);
  return `
  <header class="cabeza"><div><p class="cabeza__fecha">Plano esquemático · ubicaciones de ejemplo por barrio</p><h1>Mapa de satélites</h1></div>
    <button class="btn btn--quieto btn--chico" data-accion="calles" id="btn-calles">Ver con calles</button></header>
  <div class="mapa-grid">
    <div class="mapa-wrap"><div id="mapa" class="mapa">${matchMedia('(max-width: 820px)').matches ? plano(400, 520) : plano()}</div></div>
    <ul class="mapa-lista">${lista.map(({ s, tiene }) => { const piezas = tiene.reduce((a, x) => a + (x.t.enviadas - x.t.entregadas), 0); return `<li><a href="#satelite-${s.id}">
      <span class="punto ${tiene.length ? 'punto--satelite' : 'punto--bodega'}"></span>
      <span class="mapa-lista__txt"><strong>${esc(s.nombre)}</strong><small>${esc(s.barrio)} · ${km(BODEGA, s)} km</small></span>
      <span class="mapa-lista__n">${tiene.length ? `<b>${piezas}</b> piezas` : 'Libre'}</span></a></li>`; }).join('')}</ul>
  </div>`;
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
    previa();
  };
  const previa = () => {
    const R = ref(selRef.value), marcadas = [...f.querySelectorAll('[name=tallas]:checked')].map(i => i.value);
    const n = parseInt(f.porTalla.value, 10) || 0;
    const c = { id: 'previa', refId: R.id, color: selColor.value, porTalla: n, fecha: Date.now(), tallas: Object.fromEntries(marcadas.map(t => [t, { etapa: 'bodega', satId: null, enviadas: 0, entregadas: 0, recibido: false }])) };
    $('#vista-previa').innerHTML = `<div class="previa"><h3>${esc(R.nombre)}</h3><p>${esc(R.tipo)} · ${esc(selColor.value)}</p>${marcadas.length ? tira(c) : '<p class="vacio-chico">Marca al menos una talla.</p>'}<p class="previa__total"><b>${(n * marcadas.length).toLocaleString('es-CO')}</b> piezas en total · ${marcadas.length} ${marcadas.length === 1 ? 'talla' : 'tallas'} de ${n}</p></div>`;
  };
  selRef.addEventListener('change', pintar);
  f.addEventListener('change', previa);
  f.addEventListener('input', previa);
  f.addEventListener('click', (e) => { if (e.target.closest('[data-paso]')) setTimeout(previa, 0); });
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
  } catch (e) { return false; }
  if (!document.body.contains(el)) return false;
  el.innerHTML = ''; el.classList.add('mapa--calles');
  const L = window.L;
  mapa = L.map(el, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView([BODEGA.lat, BODEGA.lng], 12);
  let fallo = false;
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).on('tileerror', () => { // donde no se pueden traer las calles (sin internet o en una vista previa), vuelve el plano
    if (fallo) return; fallo = true; render(); toast('Aquí no se pueden cargar las calles. Se queda el plano.');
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
  return true;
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
  else if (accion === 'calles') { b.disabled = true; b.textContent = 'Cargando calles…'; pintarMapa().then(ok => { b.disabled = false; b.textContent = ok ? 'Ver plano' : 'Sin conexión: se queda el plano'; b.dataset.accion = ok ? 'plano' : 'calles'; }); }
  else if (accion === 'plano') render();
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
