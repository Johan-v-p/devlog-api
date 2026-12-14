// =====================================================================
//  devlog · interfaz para devlog-api
//  Sin frameworks: HTML + CSS + JavaScript. Habla con la API por /api
//  (nginx la pasa al contenedor de FastAPI, así no hay problemas de CORS).
// =====================================================================
'use strict';

const API = '/api';
const $app = document.getElementById('app');
const $bocadillos = document.getElementById('bocadillos');

const estado = {
  token: null,
  usuario: null,       // id del usuario (sale del token)
  nombre: '',
  sesiones: [],        // solo las tuyas
  tecnologias: [],
  enlaces: [],         // horas por tecnología de tus sesiones
  todosEnlaces: [],    // de todos (para saber si una tecnología está en uso)
  metas: [],
  cargado: false,
  primeraVez: true,
};

// ---------- utilidades de DOM ----------
function h(etiqueta, atributos = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.setAttribute('style', v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const hijo of hijos.flat()) {
    if (hijo == null || hijo === false) continue;
    el.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
  }
  return el;
}
const vineta = (clase, titulo, ...hijos) =>
  h('section', { class: 'vineta ' + clase, 'aria-label': titulo }, h('h2', { class: 'narracion' }, titulo), ...hijos);

// ---------- números y fechas ----------
const num = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const horas = (x) => num.format(x) + ' h';
const DIAS_CORTOS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fechaLarga = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
const fechaMes = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' });

function iso(d) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
function desdeIso(s) { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); }
function sumarDias(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function hoy() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
function lunesDe(d) { const x = new Date(d); const dia = (x.getDay() + 6) % 7; return sumarDias(x, -dia); }

// ---------- sesión de usuario (token) ----------
function leerToken(token) {
  try {
    let p = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    p += '='.repeat((4 - (p.length % 4)) % 4);
    return JSON.parse(atob(p));
  } catch { return null; }
}
function guardarSesion(token, nombre) {
  const datos = leerToken(token);
  if (!datos?.sub) throw new Error('El servidor devolvió un token sin usuario.');
  estado.token = token; estado.usuario = Number(datos.sub); estado.nombre = nombre || estado.nombre;
  try { localStorage.setItem('devlog.token', token); if (nombre) localStorage.setItem('devlog.nombre', nombre); } catch {}
}
function tokenVencido() {
  const d = estado.token && leerToken(estado.token);
  return !d || (d.exp && d.exp * 1000 < Date.now());
}
function salir(mensaje) {
  estado.token = null; estado.usuario = null; estado.cargado = false;
  try { localStorage.removeItem('devlog.token'); } catch {}
  if (mensaje) bocadillo(mensaje, true);
  location.hash = '#/entrar';
  pintar();
}

// ---------- API ----------
class Silencio extends Error {}
async function api(ruta, { metodo = 'GET', datos } = {}) {
  if (estado.token && tokenVencido()) { salir('Tu sesión venció. Entra de nuevo.'); throw new Silencio(); }
  const headers = {};
  if (datos !== undefined) headers['Content-Type'] = 'application/json';
  if (estado.token) headers.Authorization = 'Bearer ' + estado.token;
  let r;
  try {
    r = await fetch(API + ruta, { method: metodo, headers, body: datos !== undefined ? JSON.stringify(datos) : undefined });
  } catch {
    throw new Error('No hay conexión con el servidor. Revisa que valle_homelab esté encendido.');
  }
  const texto = await r.text();
  let cuerpo = null;
  try { cuerpo = texto ? JSON.parse(texto) : null; } catch { cuerpo = null; }
  if (r.status === 401 && estado.token) { salir('Tu sesión venció. Entra de nuevo.'); throw new Silencio(); }
  if (!r.ok) throw new Error(explicarError(r.status, cuerpo));
  return cuerpo;
}
const CAMPOS = {
  email: 'El correo', password: 'La contraseña', nombre: 'El nombre', horas_totales: 'Las horas',
  nivel_energia: 'La energía', fecha: 'La fecha', titulo: 'El título', objetivo_horas: 'La meta de horas',
  fecha_inicio: 'La fecha de inicio', fecha_fin: 'La fecha de fin', horas: 'Las horas por tecnología',
};
function explicarError(status, cuerpo) {
  const d = cuerpo?.detail;
  if (typeof d === 'string') return d.charAt(0).toUpperCase() + d.slice(1) + '.';
  if (Array.isArray(d) && d.length) {
    const e = d[0]; const campo = CAMPOS[e.loc?.[e.loc.length - 1]] || 'Un dato';
    return `${campo} no es válido: ${e.msg}.`;
  }
  if (status >= 500) return `El servidor falló (${status}). En el HP: cd ~/apps/devlog-api && docker compose logs api`;
  return `El servidor respondió ${status}.`;
}

// ---------- avisos en bocadillo ----------
function bocadillo(texto, grito = false) {
  const b = h('div', { class: 'bocadillo' + (grito ? ' grito' : '') }, texto);
  $bocadillos.append(b);
  setTimeout(() => b.remove(), grito ? 6000 : 3500);
}

// ---------- datos ----------
async function cargar() {
  const [sesiones, tecnologias, enlaces, metas] = await Promise.all([
    api('/sesiones/'), api('/tecnologias/'), api('/sesion_tecnologias/'), api('/metas_semanales/'),
  ]);
  estado.sesiones = sesiones.filter((s) => s.usuario_id === estado.usuario)
    .sort((a, b) => (b.fecha.localeCompare(a.fecha)) || (b.id - a.id));
  const mias = new Set(estado.sesiones.map((s) => s.id));
  estado.todosEnlaces = enlaces;
  estado.enlaces = enlaces.filter((e) => mias.has(e.sesion_id));
  estado.tecnologias = tecnologias.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  estado.metas = metas.filter((m) => m.usuario_id === estado.usuario)
    .sort((a, b) => Number(a.completada) - Number(b.completada) || b.fecha_inicio.localeCompare(a.fecha_inicio));
  estado.cargado = true;
}
const nombreTec = (id) => estado.tecnologias.find((t) => t.id === id)?.nombre ?? 'Sin nombre';
const enlacesDe = (sesionId) => estado.enlaces.filter((e) => e.sesion_id === sesionId);

// ---------- cálculos ----------
function horasPorDia() {
  const m = new Map();
  for (const s of estado.sesiones) m.set(s.fecha, (m.get(s.fecha) || 0) + s.horas_totales);
  return m;
}
function racha() {
  const dias = horasPorDia();
  let d = hoy();
  if (!dias.has(iso(d))) d = sumarDias(d, -1);   // si hoy aún no estudias, la racha sigue viva
  let n = 0;
  while (dias.has(iso(d))) { n++; d = sumarDias(d, -1); }
  return { n, hoy: dias.has(iso(hoy())) };
}
function horasEntre(inicio, fin) {
  return estado.sesiones.filter((s) => s.fecha >= inicio && s.fecha <= fin).reduce((t, s) => t + s.horas_totales, 0);
}
function metaActiva() {
  const h0 = iso(hoy());
  return estado.metas.find((m) => !m.completada && m.fecha_inicio <= h0 && m.fecha_fin >= h0);
}
function rankingTecnologias() {
  const m = new Map();
  for (const e of estado.enlaces) m.set(e.tecnologia_id, (m.get(e.tecnologia_id) || 0) + e.horas);
  return [...m.entries()].map(([id, hrs]) => ({ id, nombre: nombreTec(id), horas: hrs })).sort((a, b) => b.horas - a.horas);
}

// ---------- piezas visuales ----------
function energia(nivel) {
  return h('span', { class: 'energia', title: `Energía ${nivel} de 5`, 'aria-label': `Energía ${nivel} de 5` },
    [1, 2, 3, 4, 5].map((i) => h('i', { class: i <= nivel ? 'on' : '' })));
}
function columna(valor, maximo, etiqueta, esHoy, mostrarHoras = false) {
  const pct = maximo ? Math.round((valor / maximo) * 100) : 0;
  const texto = Array.isArray(etiqueta) ? etiqueta.filter((x) => typeof x === 'string').join(' ') : etiqueta;
  return h('div', { class: 'col' + (esHoy ? ' hoy' : ''), title: `${texto}: ${horas(valor)}` },
    mostrarHoras ? h('span', { class: 'horas' }, valor ? num.format(valor) : '') : null,
    h('div', { class: 'barra trama ' + (valor ? 'trama-densa' : 'vacia'), style: `height:${valor ? Math.max(pct, 6) : 2}%` }),
    h('span', { class: 'dia' }, etiqueta));
}
function barraProgreso(valor, total) {
  const pct = total ? Math.min(100, Math.round((valor / total) * 100)) : 0;
  return h('div', { class: 'progreso' + (pct >= 100 ? ' lleno' : ''), role: 'progressbar',
    'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) },
  h('span', { class: 'trama trama-densa', style: `width:${pct}%` }));
}

// ---------- pantalla de entrada ----------
function pantallaEntrada() {
  let modo = 'entrar';
  const contenedor = h('div');
  const dibujar = () => {
    const error = h('p', { class: 'error', hidden: true });
    const campos = modo === 'crear'
      ? [h('label', { class: 'campo' }, h('span', {}, 'Tu nombre'), h('input', { name: 'nombre', required: true, autocomplete: 'name' }))]
      : [];
    const form = h('form', { class: 'formulario', onsubmit: async (ev) => {
      ev.preventDefault();
      const f = new FormData(form); const boton = form.querySelector('button[type=submit]');
      boton.disabled = true; error.hidden = true;
      try {
        const email = f.get('email').trim(); const password = f.get('password');
        let nombre = localStorage.getItem('devlog.nombre') || '';
        if (modo === 'crear') {
          const u = await api('/usuarios/', { metodo: 'POST', datos: { nombre: f.get('nombre').trim(), email, password } });
          nombre = u.nombre;
        }
        const r = await api('/auth/login', { metodo: 'POST', datos: { email, password } });
        guardarSesion(r.token, nombre);
        if (!nombre) {   // tu nombre real, para saludarte
          try { nombre = (await api(`/usuarios/${estado.usuario}`)).nombre; } catch { nombre = email.split('@')[0]; }
          guardarSesion(r.token, nombre);
        }
        bocadillo(modo === 'crear' ? `¡Cuenta creada! Bienvenido, ${estado.nombre}.` : `Hola de nuevo, ${estado.nombre}.`);
        location.hash = '#/panel';
      } catch (e) {
        if (!(e instanceof Silencio)) { error.textContent = e.message; error.hidden = false; }
      } finally { boton.disabled = false; }
    } },
    ...campos,
    h('label', { class: 'campo' }, h('span', {}, 'Correo'), h('input', { name: 'email', type: 'email', required: true, autocomplete: 'email' })),
    h('label', { class: 'campo' }, h('span', {}, 'Contraseña'),
      h('input', { name: 'password', type: 'password', required: true, minlength: modo === 'crear' ? '8' : false,
        autocomplete: modo === 'crear' ? 'new-password' : 'current-password' })),
    error,
    h('button', { class: 'boton principal', type: 'submit' }, modo === 'crear' ? 'Crear cuenta' : 'Entrar'));
    const pestana = (id, texto) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(modo === id),
      onclick: () => { modo = id; dibujar(); } }, texto);
    contenedor.replaceChildren(h('div', { class: 'pestanas', role: 'tablist' }, pestana('entrar', 'Entrar'), pestana('crear', 'Crear cuenta')), form);
    setTimeout(() => form.querySelector('input')?.focus(), 0);
  };
  dibujar();
  return h('main', { class: 'entrada', id: 'contenido' },
    h('section', { class: 'vineta portada racha entra', 'aria-label': 'devlog' },
      h('h2', { class: 'narracion' }, location.hostname || 'devlog'),
      h('h1', { class: 'titulo impacto' }, 'dev', h('br'), 'log'),
      h('p', {}, 'Tu bitácora de estudio. Cada sesión cuenta para la racha.')),
    h('section', { class: 'vineta', 'aria-label': 'Entrar' }, h('h2', { class: 'narracion' }, 'Tu cuenta'), contenedor));
}

// ---------- cabecera ----------
const VISTAS = { panel: 'Panel', sesiones: 'Sesiones', metas: 'Metas', tecnologias: 'Tecnologías' };
function cabecera(vista) {
  const tema = document.documentElement.dataset.tema;
  return h('header', { class: 'cabecera' },
    h('a', { class: 'marca', href: '#/panel', 'aria-label': 'devlog, ir al panel' }, 'devlog'),
    h('span', { class: 'servidor' }, 'en ', h('b', {}, location.hostname || 'local')),
    h('nav', { class: 'nav', 'aria-label': 'Secciones' },
      Object.entries(VISTAS).map(([id, t]) => h('a', { href: '#/' + id, 'aria-current': vista === id ? 'page' : false }, t))),
    h('div', { class: 'acciones' },
      h('button', { class: 'boton fantasma chico', type: 'button', title: 'Cambiar entre tinta (oscuro) y papel (claro)',
        onclick: () => {
          const nuevo = tema === 'papel' ? 'tinta' : 'papel';
          document.documentElement.dataset.tema = nuevo;
          try { localStorage.setItem('devlog.tema', nuevo); } catch {}
          pintar();
        } }, tema === 'papel' ? 'Tinta' : 'Papel'),
      h('button', { class: 'boton fantasma chico', type: 'button', onclick: () => salir() }, 'Salir'),
      h('button', { class: 'boton principal', type: 'button', onclick: () => dialogoSesion() }, '+ Registrar sesión')));
}

// ---------- vista: panel ----------
function vistaPanel() {
  const r = racha();
  const h0 = hoy();
  const lunes = lunesDe(h0);
  const porDia = horasPorDia();
  const semana = [...Array(7)].map((_, i) => sumarDias(lunes, i));
  const horasSemana = semana.reduce((t, d) => t + (porDia.get(iso(d)) || 0), 0);
  const maxSemana = Math.max(1, ...semana.map((d) => porDia.get(iso(d)) || 0));
  const ultimos = [...Array(14)].map((_, i) => sumarDias(h0, i - 13));
  const max14 = Math.max(1, ...ultimos.map((d) => porDia.get(iso(d)) || 0));
  const total = estado.sesiones.reduce((t, s) => t + s.horas_totales, 0);
  const media = estado.sesiones.length ? estado.sesiones.reduce((t, s) => t + s.nivel_energia, 0) / estado.sesiones.length : 0;
  const meta = metaActiva();
  const top = rankingTecnologias().slice(0, 5);
  const maxTop = top[0]?.horas || 1;

  const textoRacha = r.n === 0
    ? 'Registra una sesión hoy y empieza tu racha.'
    : r.hoy ? 'Hoy ya sumaste. Mañana sigue.' : 'Aún no estudias hoy: registra una sesión para no romperla.';

  const vRacha = h('section', { class: 'vineta racha c6 f2' + (estado.primeraVez ? ' entra' : ''), 'aria-label': 'Racha' },
    h('h2', { class: 'narracion' }, 'Racha'),
    h('div', { class: 'cifra-gigante' + (estado.primeraVez ? ' impacto' : '') }, String(r.n)),
    h('div', { class: 'unidad' }, r.n === 1 ? 'día seguido' : 'días seguidos'),
    h('p', {}, textoRacha));
  estado.primeraVez = false;

  const vSemana = vineta('c3', 'Esta semana',
    h('div', { class: 'cifra' }, num.format(horasSemana), h('small', {}, ' h')),
    h('div', { class: 'semana', 'aria-label': 'Horas por día de esta semana' },
      semana.map((d) => columna(porDia.get(iso(d)) || 0, maxSemana, DIAS_CORTOS[d.getDay()], iso(d) === iso(h0)))));

  let vMeta;
  if (meta) {
    const hechas = horasEntre(meta.fecha_inicio, meta.fecha_fin);
    vMeta = vineta('c3 meta', 'Meta de la semana',
      h('h3', {}, meta.titulo),
      barraProgreso(hechas, meta.objetivo_horas),
      h('div', { class: 'dato-sub' }, `${num.format(hechas)} de ${num.format(meta.objetivo_horas)} h`
        + (hechas >= meta.objetivo_horas ? '. ¡Superada! Márcala como lograda.' : '')));
  } else {
    vMeta = vineta('c3', 'Meta de la semana',
      h('div', { class: 'vacio' }, h('p', {}, 'No tienes una meta para estos días.'),
        h('button', { class: 'boton chico', type: 'button', onclick: () => dialogoMeta() }, 'Crear meta')));
  }

  const vTotal = vineta('c6', 'En total',
    h('div', { class: 'cifra' }, num.format(total), h('small', {}, ' h')),
    h('div', { class: 'dato-sub' }, `${estado.sesiones.length} ${estado.sesiones.length === 1 ? 'sesión' : 'sesiones'}`),
    estado.sesiones.length ? h('div', { class: 'dato-sub' }, 'Energía media ', energia(Math.round(media)), ' ', num.format(media)) : null);

  const vDias = vineta('c12', 'Últimos 14 días',
    h('div', { class: 'dias', 'aria-label': 'Horas por día de las últimas dos semanas' },
      ultimos.map((d) => columna(porDia.get(iso(d)) || 0, max14, [DIAS_CORTOS[d.getDay()], h('br'), String(d.getDate())], iso(d) === iso(h0), true))));

  const recientes = estado.sesiones.slice(0, 5);
  const vRecientes = vineta('c7', 'Sesiones recientes',
    recientes.length ? h('ul', { class: 'lista' }, recientes.map((s) => filaSesion(s, false)))
      : h('div', { class: 'vacio' }, h('p', {}, 'Aún no hay sesiones. Registra la primera y empieza a medir tu avance.'),
        h('button', { class: 'boton principal', type: 'button', onclick: () => dialogoSesion() }, '+ Registrar sesión')),
    recientes.length ? h('p', { style: 'margin-top:12px' }, h('a', { href: '#/sesiones' }, 'Ver todas las sesiones')) : null);

  const vTop = vineta('c5', 'Lo que más estudias',
    top.length ? h('ol', { class: 'ranking' }, top.map((t) => h('li', {},
      h('span', { class: 'nombre', title: t.nombre }, t.nombre),
      h('div', { class: 'barra trama trama-media', style: `width:${Math.max(4, Math.round((t.horas / maxTop) * 100))}%` }),
      h('span', { class: 'num' }, horas(t.horas)))))
      : h('div', { class: 'vacio' }, h('p', {}, 'Cuando registres sesiones con tecnologías, aquí verás cuáles estudias más.')));

  return h('div', { class: 'pagina' }, vRacha, vSemana, vMeta, vTotal, vDias, vRecientes, vTop);
}

function filaSesion(s, conBotones = true) {
  const d = desdeIso(s.fecha);
  const tecs = enlacesDe(s.id);
  return h('li', { class: 'sesion' },
    h('div', { class: 'fecha' }, `${d.getDate()} ${MESES[d.getMonth()]}`,
      h('small', {}, d.toLocaleDateString('es-CO', { weekday: 'long' }))),
    h('div', { class: 'h' }, horas(s.horas_totales)),
    h('div', {},
      energia(s.nivel_energia),
      s.notas ? h('div', { class: 'notas' }, s.notas) : null,
      tecs.length ? h('div', { class: 'etiquetas' }, tecs.map((e) => h('span', { class: 'etiqueta' }, `${nombreTec(e.tecnologia_id)} ${num.format(e.horas)} h`))) : null),
    conBotones ? h('div', { class: 'botones' },
      h('button', { class: 'boton fantasma chico', type: 'button', onclick: () => dialogoSesion(s), 'aria-label': `Editar la sesión del ${fechaLarga.format(d)}` }, 'Editar'),
      h('button', { class: 'boton fantasma chico', type: 'button', onclick: () => borrarSesion(s), 'aria-label': `Borrar la sesión del ${fechaLarga.format(d)}` }, 'Borrar'))
      : h('span'));
}

// ---------- vista: sesiones ----------
function vistaSesiones() {
  if (!estado.sesiones.length) {
    return h('div', { class: 'pagina' }, vineta('c12', 'Sesiones', h('div', { class: 'vacio' },
      h('p', {}, 'Aún no hay sesiones. Cada vez que estudies, regístrala con sus horas, tu energía y las tecnologías que usaste.'),
      h('button', { class: 'boton principal', type: 'button', onclick: () => dialogoSesion() }, '+ Registrar sesión'))));
  }
  const grupos = new Map();
  for (const s of estado.sesiones) {
    const clave = s.fecha.slice(0, 7);
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(s);
  }
  return h('div', { class: 'pagina' }, [...grupos.entries()].map(([mes, lista]) => {
    const titulo = fechaMes.format(desdeIso(mes + '-01'));
    const total = lista.reduce((t, s) => t + s.horas_totales, 0);
    return vineta('c12', titulo.charAt(0).toUpperCase() + titulo.slice(1),
      h('span', { class: 'esquina dato-sub' }, `${horas(total)} en ${lista.length} ${lista.length === 1 ? 'sesión' : 'sesiones'}`),
      h('ul', { class: 'lista' }, lista.map((s) => filaSesion(s))));
  }));
}

// ---------- vista: metas ----------
function vistaMetas() {
  const nueva = h('button', { class: 'boton principal', type: 'button', onclick: () => dialogoMeta() }, '+ Nueva meta');
  if (!estado.metas.length) {
    return h('div', { class: 'pagina' }, vineta('c12', 'Metas', h('div', { class: 'vacio' },
      h('p', {}, 'Una meta es un número de horas para un rango de días. El progreso se calcula solo con tus sesiones.'), nueva)));
  }
  return h('div', { class: 'pagina' },
    h('div', { class: 'c12', style: 'display:flex;justify-content:flex-end' }, nueva),
    estado.metas.map((m) => {
      const hechas = horasEntre(m.fecha_inicio, m.fecha_fin);
      const rango = `${fechaLarga.format(desdeIso(m.fecha_inicio))} a ${fechaLarga.format(desdeIso(m.fecha_fin))}`;
      return h('section', { class: 'vineta meta c4' + (m.completada ? ' lograda' : ''), 'aria-label': m.titulo },
        h('h2', { class: 'narracion' }, m.fecha_inicio > iso(hoy()) ? 'Próxima' : (m.fecha_fin < iso(hoy()) ? 'Terminó' : 'En curso')),
        m.completada ? h('div', { class: 'sello', 'aria-hidden': 'true' }, '¡Lograda!') : null,
        h('h3', {}, m.titulo),
        h('div', { class: 'rango' }, rango),
        barraProgreso(hechas, m.objetivo_horas),
        h('div', { class: 'dato-sub' }, `${num.format(hechas)} de ${num.format(m.objetivo_horas)} h`),
        m.descripcion ? h('p', { class: 'desc' }, m.descripcion) : null,
        h('div', { class: 'botones' },
          h('button', { class: 'boton chico', type: 'button', onclick: () => alternarMeta(m) }, m.completada ? 'Reabrir' : 'Marcar lograda'),
          h('button', { class: 'boton fantasma chico', type: 'button', onclick: () => dialogoMeta(m) }, 'Editar'),
          h('button', { class: 'boton fantasma chico', type: 'button', onclick: () => borrarMeta(m) }, 'Borrar')));
    }));
}

// ---------- vista: tecnologías ----------
function vistaTecnologias() {
  const uso = new Map();
  for (const e of estado.todosEnlaces) uso.set(e.tecnologia_id, (uso.get(e.tecnologia_id) || 0) + 1);
  const mias = new Map(rankingTecnologias().map((t) => [t.id, t.horas]));
  const entrada = h('input', { class: 'entrada-chica', name: 'nombre', placeholder: 'Ej.: FastAPI', maxlength: '100', 'aria-label': 'Nombre de la tecnología', required: true });
  const form = h('form', { class: 'en-linea', onsubmit: async (ev) => {
    ev.preventDefault();
    const nombre = entrada.value.trim(); if (!nombre) return;
    if (estado.tecnologias.some((t) => t.nombre.toLowerCase() === nombre.toLowerCase())) { bocadillo(`${nombre} ya está en la lista.`, true); return; }
    await accion(() => api('/tecnologias/', { metodo: 'POST', datos: { nombre } }), `${nombre} agregada.`);
  } }, entrada, h('button', { class: 'boton principal', type: 'submit' }, 'Agregar'));

  const filas = estado.tecnologias.map((t) => {
    const usos = uso.get(t.id) || 0;
    const nombre = h('span', { class: 'n' }, t.nombre);
    const li = h('li', { class: 'tec' },
      h('div', {}, nombre, h('div', { class: 'uso' }, mias.has(t.id) ? `${horas(mias.get(t.id))} tuyas` : 'Aún no la usas')),
      h('button', { class: 'boton fantasma chico', type: 'button', onclick: () => renombrar(li, t) }, 'Renombrar'),
      h('button', { class: 'boton fantasma chico', type: 'button', disabled: usos > 0,
        title: usos ? `Está en ${usos} ${usos === 1 ? 'sesión' : 'sesiones'}: quítala de ahí para poder borrarla` : false,
        onclick: () => borrarTecnologia(t) }, 'Borrar'));
    return li;
  });
  return h('div', { class: 'pagina' },
    vineta('c5 arriba', 'Nueva tecnología', form, h('p', { class: 'ayuda', style: 'margin-top:10px' }, 'El catálogo es compartido: lo ven todas las cuentas de este servidor.')),
    vineta('c7', `Catálogo (${estado.tecnologias.length})`,
      filas.length ? h('ul', { class: 'lista' }, filas) : h('div', { class: 'vacio' }, h('p', {}, 'Agrega las tecnologías que estudias: Python, FastAPI, Docker…'))));
}
function renombrar(li, t) {
  const input = h('input', { class: 'entrada-chica', value: t.nombre, maxlength: '100', 'aria-label': 'Nuevo nombre' });
  const form = h('form', { class: 'en-linea', style: 'grid-column:1/-1', onsubmit: async (ev) => {
    ev.preventDefault(); const nombre = input.value.trim(); if (!nombre || nombre === t.nombre) { pintar(); return; }
    await accion(() => api(`/tecnologias/${t.id}`, { metodo: 'PUT', datos: { nombre } }), 'Nombre cambiado.');
  } }, input, h('button', { class: 'boton chico principal', type: 'submit' }, 'Guardar'),
  h('button', { class: 'boton chico fantasma', type: 'button', onclick: () => pintar() }, 'Cancelar'));
  li.replaceChildren(form); input.focus(); input.select();
}

// ---------- acciones ----------
async function accion(fn, exito) {
  try {
    await fn();
    await cargar();
    if (exito) bocadillo(exito);
    pintar();
    return true;
  } catch (e) {
    if (!(e instanceof Silencio)) bocadillo(e.message, true);
    return false;
  }
}
async function borrarSesion(s) {
  if (!(await confirmar(`¿Borrar la sesión del ${fechaLarga.format(desdeIso(s.fecha))} (${horas(s.horas_totales)})?`, 'Borrar sesión'))) return;
  await accion(async () => {
    for (const e of enlacesDe(s.id)) await api(`/sesion_tecnologias/${e.id}`, { metodo: 'DELETE' });
    await api(`/sesiones/${s.id}`, { metodo: 'DELETE' });
  }, 'Sesión borrada.');
}
async function borrarMeta(m) {
  if (!(await confirmar(`¿Borrar la meta «${m.titulo}»?`, 'Borrar meta'))) return;
  await accion(() => api(`/metas_semanales/${m.id}`, { metodo: 'DELETE' }), 'Meta borrada.');
}
async function alternarMeta(m) {
  await accion(() => api(`/metas_semanales/${m.id}`, { metodo: 'PUT', datos: { completada: !m.completada } }),
    m.completada ? 'Meta reabierta.' : '¡Meta lograda!');
}
async function borrarTecnologia(t) {
  if (!(await confirmar(`¿Borrar ${t.nombre} del catálogo?`, 'Borrar'))) return;
  await accion(() => api(`/tecnologias/${t.id}`, { metodo: 'DELETE' }), `${t.nombre} borrada.`);
}

// ---------- diálogos ----------
function abrirDialogo(titulo, contenido) {
  const d = h('dialog', { 'aria-label': titulo }, h('div', { class: 'dialogo' }, h('h2', { class: 'narracion' }, titulo), contenido));
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (ev) => { if (ev.target === d) d.close(); });
  d.showModal();
  return d;
}
function confirmar(texto, boton) {
  return new Promise((resolver) => {
    let respuesta = false;
    const d = abrirDialogo('Confirmar', h('div', { style: 'display:grid;gap:18px' }, h('p', {}, texto),
      h('div', { class: 'pie' },
        h('button', { class: 'boton fantasma', type: 'button', onclick: () => d.close() }, 'Cancelar'),
        h('button', { class: 'boton principal', type: 'button', onclick: () => { respuesta = true; d.close(); } }, boton))));
    d.addEventListener('close', () => resolver(respuesta));
  });
}

function dialogoSesion(s = null) {
  const existentes = s ? enlacesDe(s.id) : [];
  const error = h('p', { class: 'error', hidden: true });
  const filas = h('div', { class: 'tec-filas' });
  const opcionesTec = (seleccion) => [h('option', { value: '' }, 'Elige una tecnología'),
    ...estado.tecnologias.map((t) => h('option', { value: String(t.id), selected: t.id === seleccion }, t.nombre))];
  const agregarFila = (enlace = null) => {
    const fila = h('div', { class: 'tec-fila', dataset: { enlace: enlace ? String(enlace.id) : '' } },
      h('select', { class: 'entrada-chica', 'aria-label': 'Tecnología' }, opcionesTec(enlace?.tecnologia_id)),
      h('input', { class: 'entrada-chica', type: 'number', min: '0.25', max: '24', step: '0.25', value: enlace ? String(enlace.horas) : '', 'aria-label': 'Horas de esa tecnología', placeholder: 'h' }),
      h('button', { class: 'boton fantasma chico', type: 'button', 'aria-label': 'Quitar tecnología', onclick: () => fila.remove() }, '✗'));
    filas.append(fila);
  };
  existentes.forEach(agregarFila);
  const nuevaTec = h('input', { class: 'entrada-chica', placeholder: 'Otra tecnología (ej.: Docker)', maxlength: '100', 'aria-label': 'Nueva tecnología' });
  const energiaActual = s?.nivel_energia ?? 3;
  const form = h('form', { class: 'formulario', onsubmit: (ev) => guardarSesion2(ev) },
    h('div', { class: 'fila' },
      h('label', { class: 'campo' }, h('span', {}, 'Fecha'), h('input', { name: 'fecha', type: 'date', required: true, value: s?.fecha ?? iso(hoy()), max: iso(hoy()) })),
      h('label', { class: 'campo' }, h('span', {}, 'Horas'), h('input', { name: 'horas', type: 'number', required: true, min: '0.25', max: '24', step: '0.25', value: s ? String(s.horas_totales) : '', placeholder: 'Ej.: 1,5' }))),
    h('fieldset', { class: 'campo', style: 'border:0;padding:0;margin:0' },
      h('legend', { class: 'ayuda', style: 'margin-bottom:6px' }, 'Energía (1 agotado, 5 a tope)'),
      h('div', { class: 'selector-energia' }, [1, 2, 3, 4, 5].map((n) => h('label', {},
        h('input', { type: 'radio', name: 'energia', value: String(n), checked: n === energiaActual }), h('span', {}, String(n)))))),
    h('label', { class: 'campo' }, h('span', {}, 'Notas (opcional)'), h('textarea', { name: 'notas', placeholder: '¿Qué aprendiste? ¿Dónde te trabaste?' }, s?.notas ?? '')),
    h('div', { class: 'campo' }, h('span', {}, 'Tecnologías y horas de cada una'), filas,
      h('div', { class: 'en-linea' },
        h('button', { class: 'boton chico', type: 'button', onclick: () => agregarFila() }, '+ Tecnología'),
        nuevaTec,
        h('button', { class: 'boton chico fantasma', type: 'button', onclick: async () => {
          const nombre = nuevaTec.value.trim(); if (!nombre) return;
          try {
            const t = await api('/tecnologias/', { metodo: 'POST', datos: { nombre } });
            estado.tecnologias.push(t); estado.tecnologias.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
            filas.querySelectorAll('select').forEach((sel) => { const v = sel.value; sel.replaceChildren(...opcionesTec(Number(v) || null)); });
            agregarFila({ id: null, tecnologia_id: t.id, horas: '' });
            filas.lastElementChild.dataset.enlace = '';
            nuevaTec.value = '';
            bocadillo(`${t.nombre} agregada.`);
          } catch (e) { if (!(e instanceof Silencio)) bocadillo(e.message, true); }
        } }, 'Crear'))),
    error,
    h('div', { class: 'pie' },
      h('button', { class: 'boton fantasma', type: 'button', onclick: () => d.close() }, 'Cancelar'),
      h('button', { class: 'boton principal', type: 'submit' }, s ? 'Guardar cambios' : 'Registrar sesión')));

  async function guardarSesion2(ev) {
    ev.preventDefault();
    const f = new FormData(form);
    const datos = {
      fecha: f.get('fecha'), horas_totales: Number(f.get('horas')),
      nivel_energia: Number(f.get('energia')), notas: (f.get('notas') || '').trim() || null,
    };
    const tecs = [...filas.children].map((fila) => ({
      enlace: fila.dataset.enlace ? Number(fila.dataset.enlace) : null,
      tecnologia_id: Number(fila.querySelector('select').value) || null,
      horas: Number(fila.querySelector('input').value) || 0,
    })).filter((t) => t.tecnologia_id || t.horas);
    const mostrar = (m) => { error.textContent = m; error.hidden = false; };
    if (tecs.some((t) => !t.tecnologia_id)) return mostrar('Elige la tecnología en cada fila (o quita la fila).');
    if (tecs.some((t) => t.horas <= 0)) return mostrar('Pon las horas de cada tecnología.');
    const suma = tecs.reduce((t, x) => t + x.horas, 0);
    if (suma > datos.horas_totales + 0.001) return mostrar(`Las tecnologías suman ${horas(suma)}, más que la sesión (${horas(datos.horas_totales)}).`);
    if (new Set(tecs.map((t) => t.tecnologia_id)).size !== tecs.length) return mostrar('Una tecnología aparece dos veces: júntalas en una fila.');
    const boton = form.querySelector('button[type=submit]'); boton.disabled = true;
    const ok = await accion(async () => {
      let id = s?.id;
      if (s) await api(`/sesiones/${s.id}`, { metodo: 'PUT', datos });
      else id = (await api('/sesiones/', { metodo: 'POST', datos })).id;
      const quedan = new Set(tecs.filter((t) => t.enlace).map((t) => t.enlace));
      for (const e of existentes) if (!quedan.has(e.id)) await api(`/sesion_tecnologias/${e.id}`, { metodo: 'DELETE' });
      for (const t of tecs) {
        const previo = existentes.find((e) => e.id === t.enlace);
        if (previo && previo.tecnologia_id === t.tecnologia_id) {
          if (previo.horas !== t.horas) await api(`/sesion_tecnologias/${previo.id}`, { metodo: 'PUT', datos: { horas: t.horas } });
        } else {
          if (previo) await api(`/sesion_tecnologias/${previo.id}`, { metodo: 'DELETE' });
          await api('/sesion_tecnologias/', { metodo: 'POST', datos: { sesion_id: id, tecnologia_id: t.tecnologia_id, horas: t.horas } });
        }
      }
    }, s ? 'Sesión actualizada.' : '¡Sesión registrada! La racha sigue.');
    boton.disabled = false;
    if (ok) d.close();
  }
  const d = abrirDialogo(s ? 'Editar sesión' : 'Nueva sesión', form);
  form.querySelector('input[name=horas]').focus();
}

function dialogoMeta(m = null) {
  const lunes = lunesDe(hoy());
  const error = h('p', { class: 'error', hidden: true });
  const form = h('form', { class: 'formulario', onsubmit: async (ev) => {
    ev.preventDefault();
    const f = new FormData(form);
    const datos = {
      titulo: f.get('titulo').trim(), descripcion: (f.get('descripcion') || '').trim() || null,
      objetivo_horas: Number(f.get('objetivo')), fecha_inicio: f.get('inicio'), fecha_fin: f.get('fin'),
    };
    if (datos.fecha_fin < datos.fecha_inicio) { error.textContent = 'La fecha de fin va después de la de inicio.'; error.hidden = false; return; }
    const boton = form.querySelector('button[type=submit]'); boton.disabled = true;
    const ok = await accion(() => m ? api(`/metas_semanales/${m.id}`, { metodo: 'PUT', datos })
      : api('/metas_semanales/', { metodo: 'POST', datos: { ...datos, completada: false } }), m ? 'Meta actualizada.' : 'Meta creada. ¡A por ella!');
    boton.disabled = false;
    if (ok) d.close();
  } },
  h('label', { class: 'campo' }, h('span', {}, 'Qué quieres lograr'), h('input', { name: 'titulo', required: true, maxlength: '150', value: m?.titulo ?? '', placeholder: 'Ej.: Terminar el Hito 2 de Vigía' })),
  h('label', { class: 'campo' }, h('span', {}, 'Horas que te propones'), h('input', { name: 'objetivo', type: 'number', min: '1', max: '168', step: '1', required: true, value: m ? String(m.objetivo_horas) : '10' })),
  h('div', { class: 'fila' },
    h('label', { class: 'campo' }, h('span', {}, 'Desde'), h('input', { name: 'inicio', type: 'date', required: true, value: m?.fecha_inicio ?? iso(lunes) })),
    h('label', { class: 'campo' }, h('span', {}, 'Hasta'), h('input', { name: 'fin', type: 'date', required: true, value: m?.fecha_fin ?? iso(sumarDias(lunes, 6)) }))),
  h('label', { class: 'campo' }, h('span', {}, 'Descripción (opcional)'), h('textarea', { name: 'descripcion' }, m?.descripcion ?? '')),
  error,
  h('div', { class: 'pie' },
    h('button', { class: 'boton fantasma', type: 'button', onclick: () => d.close() }, 'Cancelar'),
    h('button', { class: 'boton principal', type: 'submit' }, m ? 'Guardar cambios' : 'Crear meta')));
  const d = abrirDialogo(m ? 'Editar meta' : 'Nueva meta', form);
  form.querySelector('input[name=titulo]').focus();
}

// ---------- pintar según la ruta ----------
async function pintar() {
  const ruta = (location.hash.replace(/^#\/?/, '') || 'panel').split('/')[0];
  $app.setAttribute('aria-busy', 'false');
  if (!estado.token) { $app.replaceChildren(pantallaEntrada()); return; }
  const vista = VISTAS[ruta] ? ruta : 'panel';
  if (!estado.cargado) {
    $app.replaceChildren(cabecera(vista), h('main', { id: 'contenido' }, h('p', { class: 'cargando' }, 'Cargando tu bitácora…')));
    try { await cargar(); } catch (e) {
      if (e instanceof Silencio) return;
      $app.replaceChildren(cabecera(vista), h('main', { id: 'contenido' }, h('div', { class: 'pagina' },
        vineta('c12', 'Sin conexión', h('p', { class: 'error' }, e.message),
          h('p', { style: 'margin-top:14px' }, h('button', { class: 'boton', type: 'button', onclick: () => pintar() }, 'Intentar de nuevo'))))));
      return;
    }
  }
  const cuerpo = { panel: vistaPanel, sesiones: vistaSesiones, metas: vistaMetas, tecnologias: vistaTecnologias }[vista]();
  $app.replaceChildren(cabecera(vista), h('main', { id: 'contenido' }, cuerpo));
  document.title = `${VISTAS[vista]} | devlog`;
}

// ---------- inicio ----------
(function iniciar() {
  try {
    const t = localStorage.getItem('devlog.token');
    if (t) { estado.token = t; if (tokenVencido()) estado.token = null; else guardarSesion(t, localStorage.getItem('devlog.nombre') || ''); }
  } catch { /* sin almacenamiento: toca entrar cada vez */ }
  if (!estado.token && location.hash !== '#/entrar') location.hash = '#/entrar';
  window.addEventListener('hashchange', () => {
    if (estado.token && location.hash === '#/entrar') { location.hash = '#/panel'; return; }
    pintar();
  });
  pintar();
})();
