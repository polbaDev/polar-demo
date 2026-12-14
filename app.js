import { crearDatosDeEjemplo, VERSION } from './datos.js';

// ---------- Datos (en localStorage) ----------
const CLAVE = 'polar-demo';
const DIA = 24 * 60 * 60 * 1000;

let datos = cargar();

function cargar() {
  try {
    const guardados = JSON.parse(localStorage.getItem(CLAVE));
    if (guardados && guardados.version === VERSION) return guardados;
  } catch { /* datos corruptos o sin acceso: se empieza de cero */ }
  const nuevos = crearDatosDeEjemplo();
  guardar(nuevos);
  return nuevos;
}

function guardar(d = datos) {
  try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch { /* modo privado: la demo funciona igual, sin guardar */ }
}

// ---------- Utilidades ----------
const formatoEuros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const euros = (n) => formatoEuros.format(n);
const decimal = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const redondear = (n) => Math.round(n * 100) / 100;
const producto = (id) => datos.productos.find((p) => p.id === id);
const tostadores = () => [...new Set(datos.productos.map((p) => p.tostador))];
const inicioDeHoy = () => { const h = new Date(); return new Date(h.getFullYear(), h.getMonth(), h.getDate()).getTime(); };

function vendidoDesde(desde) {
  const total = new Map();
  for (const v of datos.ventas) {
    if (v.fecha < desde) continue;
    for (const l of v.lineas) total.set(l.id, (total.get(l.id) || 0) + l.cantidad);
  }
  return total;
}

function normalizar(texto) {
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function coincide(p, consulta) {
  const q = normalizar(consulta.trim());
  if (!q) return true;
  return [p.nombre, p.tostador, p.formato, p.codigo].some((campo) => normalizar(campo).includes(q));
}

function estado(p) {
  if (p.stock <= 0) return { clase: 'agotado', texto: 'Agotado' };
  if (p.stock <= p.minimo) return { clase: 'reponer', texto: 'Reponer' };
  return null;
}

let temporizador;
function avisar(texto) {
  const caja = document.getElementById('mensaje');
  caja.textContent = texto;
  caja.classList.add('visible');
  clearTimeout(temporizador);
  temporizador = setTimeout(() => caja.classList.remove('visible'), 4000);
}

const vista = document.getElementById('vista');

// ---------- Caja ----------
const caja = { ticket: [], pago: 'efectivo', entregado: '', busqueda: '', filtro: 'top' };

function renderCaja() {
  vista.innerHTML = `
    <div class="caja">
      <section class="caja__productos" aria-labelledby="t-caja">
        <h1 id="t-caja" class="titulo">Caja</h1>
        <label class="campo">
          <span class="campo__etiqueta">Buscar o escanear</span>
          <input id="buscar" type="search" placeholder="Nombre, tostador o código de barras" autocomplete="off" value="${esc(caja.busqueda)}">
        </label>
        <div class="filtros" role="group" aria-label="Qué productos mostrar">
          ${[['top', 'Más vendidos'], ...tostadores().map((t) => [t, t])]
            .map(([valor, texto]) => `<button type="button" class="filtro" data-filtro="${esc(valor)}" aria-pressed="${caja.filtro === valor}">${esc(texto)}</button>`).join('')}
        </div>
        <p class="pista" id="pista"></p>
        <ul class="rejilla" id="lista"></ul>
      </section>
      <aside class="ticket" aria-labelledby="t-ticket">
        <h2 id="t-ticket" class="ticket__titulo">Ticket</h2>
        <div id="ticket"></div>
      </aside>
    </div>`;
  renderLista();
  renderTicket();
}

function productosVisibles() {
  if (caja.busqueda.trim()) {
    return datos.productos.filter((p) => coincide(p, caja.busqueda));
  }
  if (caja.filtro === 'top') {
    const vendido = vendidoDesde(inicioDeHoy() - 30 * DIA);
    return [...datos.productos].sort((a, b) => (vendido.get(b.id) || 0) - (vendido.get(a.id) || 0)).slice(0, 8);
  }
  return datos.productos.filter((p) => p.tostador === caja.filtro);
}

function renderLista() {
  const lista = productosVisibles();
  const pista = document.getElementById('pista');
  if (caja.busqueda.trim()) {
    pista.textContent = lista.length
      ? `${lista.length} ${lista.length === 1 ? 'producto encontrado' : 'productos encontrados'}. Con el código de barras exacto y Intro se añade directamente.`
      : 'No hay ningún producto con ese nombre, tostador o código.';
  } else {
    pista.textContent = caja.filtro === 'top' ? 'Los más vendidos en los últimos 30 días.' : `Productos de ${caja.filtro}.`;
  }
  document.getElementById('lista').innerHTML = lista.map((p) => {
    const enTicket = caja.ticket.find((l) => l.id === p.id)?.cantidad || 0;
    const quedan = p.stock - enTicket;
    return `
      <li>
        <button type="button" class="producto" data-anadir="${p.id}" ${quedan <= 0 ? 'disabled' : ''}>
          <span class="producto__nombre">${esc(p.nombre)}</span>
          <span class="producto__formato">${esc(p.formato)}, ${esc(p.tostador)}</span>
          <span class="producto__pie">
            <span class="producto__precio">${euros(p.precio)}</span>
            <span class="producto__stock">${p.stock <= 0 ? 'Agotado' : `Quedan ${quedan}`}</span>
          </span>
        </button>
      </li>`;
  }).join('');
}

const totalTicket = () => redondear(caja.ticket.reduce((s, l) => s + producto(l.id).precio * l.cantidad, 0));

function renderTicket() {
  const cont = document.getElementById('ticket');
  if (!caja.ticket.length) {
    cont.innerHTML = '<p class="vacio">Toca un producto o escanea su código para empezar una venta.</p>';
    return;
  }
  const total = totalTicket();
  const entregado = caja.entregado === '' ? null : Number(String(caja.entregado).replace(',', '.'));
  const cambio = entregado !== null && !Number.isNaN(entregado) ? redondear(entregado - total) : null;
  const falta = caja.pago === 'efectivo' && (cambio === null || cambio < 0);

  cont.innerHTML = `
    <ul class="lineas">
      ${caja.ticket.map((l) => {
        const p = producto(l.id);
        return `
          <li class="linea">
            <div class="linea__texto">
              <span class="linea__nombre">${esc(p.nombre)}</span>
              <span class="linea__formato">${esc(p.formato)}, ${euros(p.precio)}</span>
            </div>
            <div class="cantidad" role="group" aria-label="Cantidad de ${esc(p.nombre)}">
              <button type="button" data-restar="${p.id}" aria-label="Quitar una">−</button>
              <span aria-live="polite">${l.cantidad}</span>
              <button type="button" data-anadir="${p.id}" aria-label="Añadir una" ${l.cantidad >= p.stock ? 'disabled' : ''}>+</button>
            </div>
            <span class="linea__importe">${euros(p.precio * l.cantidad)}</span>
          </li>`;
      }).join('')}
    </ul>
    <p class="total"><span>Total</span><span>${euros(total)}</span></p>

    <fieldset class="pago">
      <legend>Cómo paga</legend>
      ${[['efectivo', 'Efectivo'], ['tarjeta', 'Tarjeta'], ['bizum', 'Bizum']].map(([v, t]) => `
        <label class="pago__opcion">
          <input type="radio" name="pago" value="${v}" ${caja.pago === v ? 'checked' : ''}>
          <span>${t}</span>
        </label>`).join('')}
    </fieldset>

    ${caja.pago === 'efectivo' ? `
      <div class="efectivo">
        <label class="campo">
          <span class="campo__etiqueta">Te da</span>
          <input id="entregado" inputmode="decimal" placeholder="0,00" value="${esc(caja.entregado)}">
        </label>
        <div class="rapidos">
          <button type="button" data-entregado="${total.toFixed(2)}">Justo</button>
          ${[10, 20, 50].filter((b) => b >= total).map((b) => `<button type="button" data-entregado="${b}">${b} €</button>`).join('')}
        </div>
        <p class="cambio ${cambio !== null && cambio < 0 ? 'cambio--falta' : ''}">
          ${cambio === null ? 'Escribe cuánto te da o usa un botón.' : cambio < 0 ? `Faltan ${euros(-cambio)}` : `Cambio: <strong>${euros(cambio)}</strong>`}
        </p>
      </div>` : ''}

    <button type="button" class="boton boton--principal boton--ancho" id="cobrar" ${falta ? 'disabled' : ''}>Cobrar ${euros(total)}</button>
    <button type="button" class="boton boton--texto" id="vaciar">Vaciar ticket</button>`;
}

function anadirAlTicket(id) {
  const p = producto(id);
  const linea = caja.ticket.find((l) => l.id === id);
  const enTicket = linea?.cantidad || 0;
  if (enTicket >= p.stock) {
    avisar(`No quedan más unidades de ${p.nombre}, ${p.formato.toLowerCase()}.`);
    return;
  }
  if (linea) linea.cantidad++;
  else caja.ticket.push({ id, cantidad: 1 });
  renderLista();
  renderTicket();
}

function cobrar() {
  const total = totalTicket();
  const entregado = Number(String(caja.entregado).replace(',', '.'));
  datos.ventas.push({
    fecha: Date.now(),
    lineas: caja.ticket.map((l) => ({ id: l.id, cantidad: l.cantidad, precio: producto(l.id).precio })),
    pago: caja.pago,
  });
  for (const l of caja.ticket) producto(l.id).stock -= l.cantidad;
  guardar();
  const unidades = caja.ticket.reduce((s, l) => s + l.cantidad, 0);
  const cambio = caja.pago === 'efectivo' ? ` Cambio: ${euros(redondear(entregado - total))}.` : '';
  avisar(`Venta cobrada: ${euros(total)}.${cambio} Se han descontado ${unidades} ${unidades === 1 ? 'unidad' : 'unidades'} del stock.`);
  Object.assign(caja, { ticket: [], entregado: '', pago: 'efectivo', busqueda: '' });
  renderCaja();
  document.getElementById('buscar').focus();
}

// ---------- Inventario ----------
const inventario = { busqueda: '', tostador: '', soloReponer: false };

function renderInventario() {
  const vendido = vendidoDesde(inicioDeHoy() - 30 * DIA);
  const unidades = datos.productos.reduce((s, p) => s + Math.max(0, p.stock), 0);
  const valor = datos.productos.reduce((s, p) => s + Math.max(0, p.stock) * p.coste, 0);
  const aReponer = datos.productos.filter((p) => estado(p)).length;

  vista.innerHTML = `
    <section aria-labelledby="t-inv">
      <h1 id="t-inv" class="titulo">Inventario</h1>
      <dl class="resumen">
        <div><dt>Unidades en stock</dt><dd>${unidades}</dd></div>
        <div><dt>Valor del stock, a precio de coste</dt><dd>${euros(valor)}</dd></div>
        <div><dt>Productos por reponer</dt><dd>${aReponer} de ${datos.productos.length}</dd></div>
      </dl>
      <div class="controles">
        <label class="campo">
          <span class="campo__etiqueta">Buscar</span>
          <input id="inv-buscar" type="search" placeholder="Nombre o código" value="${esc(inventario.busqueda)}">
        </label>
        <label class="campo">
          <span class="campo__etiqueta">Tostador</span>
          <select id="inv-tostador">
            <option value="">Todos</option>
            ${tostadores().map((t) => `<option ${inventario.tostador === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
          </select>
        </label>
        <label class="casilla">
          <input type="checkbox" id="inv-reponer" ${inventario.soloReponer ? 'checked' : ''}>
          <span>Solo lo que hay que reponer</span>
        </label>
      </div>
      <div class="tabla-contenedor">
        <table class="tabla">
          <thead>
            <tr>
              <th scope="col">Producto</th>
              <th scope="col">Tostador</th>
              <th scope="col" class="num">Stock</th>
              <th scope="col" class="num">Mínimo</th>
              <th scope="col" class="num">Vendido en 30 días</th>
              <th scope="col" class="num">Valor</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody id="inv-filas"></tbody>
        </table>
      </div>
      <p class="pista">¿Falta stock? El <a href="#pedido">pedido sugerido</a> calcula cuánto pedir de cada producto.</p>
    </section>`;
  renderFilasInventario(vendido);
}

function renderFilasInventario(vendido = vendidoDesde(inicioDeHoy() - 30 * DIA)) {
  const filas = datos.productos
    .filter((p) => coincide(p, inventario.busqueda))
    .filter((p) => !inventario.tostador || p.tostador === inventario.tostador)
    .filter((p) => !inventario.soloReponer || estado(p));
  const cuerpo = document.getElementById('inv-filas');
  if (!filas.length) {
    cuerpo.innerHTML = '<tr><td colspan="7" class="vacio">Ningún producto cumple estos filtros.</td></tr>';
    return;
  }
  cuerpo.innerHTML = filas.map((p) => {
    const e = estado(p);
    return `
      <tr>
        <th scope="row"><span class="celda-nombre">${esc(p.nombre)}</span><span class="celda-sub">${esc(p.formato)}</span></th>
        <td>${esc(p.tostador)}</td>
        <td class="num">${p.stock}</td>
        <td class="num">${p.minimo}</td>
        <td class="num">${vendido.get(p.id) || 0}</td>
        <td class="num">${euros(Math.max(0, p.stock) * p.coste)}</td>
        <td>${e ? `<span class="etiqueta etiqueta--${e.clase}">${e.texto}</span>` : '<span class="celda-sub">Bien</span>'}</td>
      </tr>`;
  }).join('');
}

// ---------- Pedido sugerido ----------
const pedido = { dias: 7, periodo: 30, caja: 1, tostador: '', editado: {} };

function calcularPedido() {
  const ahora = Date.now();
  const desde = inicioDeHoy() - pedido.periodo * DIA;
  const vendido = vendidoDesde(desde);
  return datos.productos
    .filter((p) => !pedido.tostador || p.tostador === pedido.tostador)
    .map((p) => {
      const diasEnVenta = Math.max(1, Math.min(pedido.periodo, Math.ceil((ahora - p.alta) / DIA)));
      const ritmo = (vendido.get(p.id) || 0) / diasEnVenta;
      let sugerido = Math.ceil(ritmo * pedido.dias + p.minimo - p.stock);
      if (sugerido <= 0) sugerido = 0;
      else sugerido = Math.ceil(sugerido / pedido.caja) * pedido.caja;
      const cantidad = pedido.editado[p.id] ?? sugerido;
      return { p, ritmo, diasEnVenta, sugerido, cantidad };
    });
}

function opciones(valores, actual, texto) {
  return valores.map((v) => `<option value="${v}" ${v === actual ? 'selected' : ''}>${texto(v)}</option>`).join('');
}

function renderPedido() {
  vista.innerHTML = `
    <section aria-labelledby="t-ped">
      <h1 id="t-ped" class="titulo">Pedido sugerido</h1>
      <p class="intro">Cuánto pedir de cada producto según lo que vendes y el stock que te queda. Puedes cambiar las cantidades antes de copiar el pedido.</p>
      <div class="controles">
        <label class="campo">
          <span class="campo__etiqueta">Quiero stock para</span>
          <select id="ped-dias">${opciones([7, 14, 21, 30], pedido.dias, (v) => `${v} días`)}</select>
        </label>
        <label class="campo">
          <span class="campo__etiqueta">Ritmo de ventas de</span>
          <select id="ped-periodo">${opciones([7, 14, 30], pedido.periodo, (v) => `los últimos ${v} días`)}</select>
        </label>
        <label class="campo">
          <span class="campo__etiqueta">El tostador vende</span>
          <select id="ped-caja">${opciones([1, 3, 6], pedido.caja, (v) => (v === 1 ? 'por unidades' : `en cajas de ${v}`))}</select>
        </label>
        <label class="campo">
          <span class="campo__etiqueta">Tostador</span>
          <select id="ped-tostador">
            <option value="">Todos</option>
            ${tostadores().map((t) => `<option ${pedido.tostador === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="tabla-contenedor">
        <table class="tabla">
          <thead>
            <tr>
              <th scope="col">Producto</th>
              <th scope="col" class="num">Vende al día</th>
              <th scope="col" class="num">Stock</th>
              <th scope="col" class="num">Mínimo</th>
              <th scope="col" class="num">Pedir</th>
            </tr>
          </thead>
          <tbody id="ped-filas"></tbody>
        </table>
      </div>
      <div class="pedido-pie">
        <p id="ped-total" class="pedido-total"></p>
        <div class="pedido-acciones">
          <button type="button" class="boton" id="copiar">Copiar pedido</button>
          <button type="button" class="boton boton--principal" id="recibir">Recibir pedido</button>
        </div>
      </div>
      <details class="explicacion">
        <summary>Cómo se calcula</summary>
        <p>Para cada producto: lo que venderías en los días elegidos al ritmo actual, más el stock mínimo, menos lo que ya tienes. Si sale negativo no hace falta pedir. Si el tostador vende en cajas, se redondea hacia arriba a cajas completas.</p>
        <p>Si un producto lleva poco tiempo a la venta, el ritmo se calcula solo con los días que lleva, para no quedarse corto. En los datos de ejemplo, el Kenia AA lleva solo una semana a la venta.</p>
        <p>«Recibir pedido» suma las cantidades al stock, como cuando llega la mercancía.</p>
      </details>
    </section>`;
  renderFilasPedido();
}

function renderFilasPedido() {
  const filas = calcularPedido();
  document.getElementById('ped-filas').innerHTML = filas.map(({ p, ritmo, diasEnVenta, sugerido, cantidad }) => `
    <tr class="${cantidad > 0 ? '' : 'apagada'}">
      <th scope="row">
        <span class="celda-nombre">${esc(p.nombre)}</span>
        <span class="celda-sub">${esc(p.formato)}, ${esc(p.tostador)}${diasEnVenta < pedido.periodo ? `. A la venta desde hace ${diasEnVenta} días` : ''}</span>
      </th>
      <td class="num">${decimal.format(ritmo)}</td>
      <td class="num">${p.stock}</td>
      <td class="num">${p.minimo}</td>
      <td class="num">
        <input class="pedir" type="number" min="0" step="${pedido.caja}" value="${cantidad}" data-pedir="${p.id}"
          aria-label="Unidades a pedir de ${esc(p.nombre)}, ${esc(p.formato)}" ${cantidad !== sugerido ? 'data-editado' : ''}>
      </td>
    </tr>`).join('');
  actualizarTotalPedido(filas);
}

function actualizarTotalPedido(filas = calcularPedido()) {
  const conPedido = filas.filter((f) => f.cantidad > 0);
  const unidades = conPedido.reduce((s, f) => s + f.cantidad, 0);
  const coste = conPedido.reduce((s, f) => s + f.cantidad * f.p.coste, 0);
  document.getElementById('ped-total').innerHTML = unidades
    ? `<strong>${unidades} unidades</strong> de ${conPedido.length} productos. Coste estimado: <strong>${euros(coste)}</strong>`
    : 'Con estos ajustes no hace falta pedir nada.';
  document.getElementById('copiar').disabled = !unidades;
  document.getElementById('recibir').disabled = !unidades;
}

function textoPedido() {
  const lineas = calcularPedido().filter((f) => f.cantidad > 0);
  const porTostador = Map.groupBy ? Map.groupBy(lineas, (f) => f.p.tostador) : lineas.reduce((m, f) => m.set(f.p.tostador, [...(m.get(f.p.tostador) || []), f]), new Map());
  return [...porTostador].map(([t, fs]) => `${t}:\n${fs.map((f) => `- ${f.cantidad} × ${f.p.nombre}, ${f.p.formato.toLowerCase()}`).join('\n')}`).join('\n\n');
}

async function copiarPedido() {
  const texto = textoPedido();
  try {
    await navigator.clipboard.writeText(texto);
    avisar('Pedido copiado. Puedes pegarlo en un correo o un mensaje al tostador.');
  } catch {
    window.prompt('Copia el pedido:', texto);
  }
}

function recibirPedido() {
  const lineas = calcularPedido().filter((f) => f.cantidad > 0);
  for (const f of lineas) f.p.stock += f.cantidad;
  datos.compras.push({ fecha: Date.now(), lineas: lineas.map((f) => ({ id: f.p.id, cantidad: f.cantidad, coste: f.p.coste })) });
  guardar();
  const unidades = lineas.reduce((s, f) => s + f.cantidad, 0);
  pedido.editado = {};
  renderFilasPedido();
  avisar(`Pedido recibido: ${unidades} unidades sumadas al stock. Míralo en el inventario.`);
}

// ---------- Navegación ----------
const VISTAS = { caja: renderCaja, inventario: renderInventario, pedido: renderPedido };

function mostrar(primeraVez = false) {
  const nombre = location.hash.slice(1);
  const actual = VISTAS[nombre] ? nombre : 'caja';
  document.querySelectorAll('.pestanas a').forEach((a) => {
    if (a.dataset.vista === actual) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  VISTAS[actual]();
  if (!primeraVez) vista.focus({ preventScroll: true });
  if (actual === 'caja' && primeraVez && matchMedia('(min-width: 900px)').matches) document.getElementById('buscar').focus();
}

window.addEventListener('hashchange', () => mostrar());

// ---------- Eventos (delegados) ----------
vista.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.anadir) anadirAlTicket(b.dataset.anadir);
  else if (b.dataset.restar) {
    const linea = caja.ticket.find((l) => l.id === b.dataset.restar);
    linea.cantidad--;
    if (!linea.cantidad) caja.ticket = caja.ticket.filter((l) => l !== linea);
    renderLista(); renderTicket();
  } else if (b.dataset.filtro) {
    caja.filtro = b.dataset.filtro;
    caja.busqueda = '';
    renderCaja();
  } else if (b.dataset.entregado) {
    caja.entregado = String(b.dataset.entregado).replace('.', ',');
    renderTicket();
  } else if (b.id === 'cobrar') cobrar();
  else if (b.id === 'vaciar') { caja.ticket = []; caja.entregado = ''; renderLista(); renderTicket(); }
  else if (b.id === 'copiar') copiarPedido();
  else if (b.id === 'recibir') recibirPedido();
});

vista.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'buscar') { caja.busqueda = t.value; renderLista(); }
  else if (t.id === 'entregado') {
    caja.entregado = t.value;
    const pos = t.selectionStart;
    renderTicket();
    const nuevo = document.getElementById('entregado');
    nuevo.focus(); nuevo.setSelectionRange(pos, pos);
  } else if (t.id === 'inv-buscar') { inventario.busqueda = t.value; renderFilasInventario(); }
  else if (t.dataset.pedir) {
    const n = Math.max(0, Math.floor(Number(t.value) || 0));
    pedido.editado[t.dataset.pedir] = n;
    t.closest('tr').classList.toggle('apagada', n === 0);
    actualizarTotalPedido();
  }
});

vista.addEventListener('change', (e) => {
  const t = e.target;
  if (t.name === 'pago') { caja.pago = t.value; renderTicket(); }
  else if (t.id === 'inv-tostador') { inventario.tostador = t.value; renderFilasInventario(); }
  else if (t.id === 'inv-reponer') { inventario.soloReponer = t.checked; renderFilasInventario(); }
  else if (['ped-dias', 'ped-periodo', 'ped-caja', 'ped-tostador'].includes(t.id)) {
    const campo = { 'ped-dias': 'dias', 'ped-periodo': 'periodo', 'ped-caja': 'caja', 'ped-tostador': 'tostador' }[t.id];
    pedido[campo] = campo === 'tostador' ? t.value : Number(t.value);
    pedido.editado = {};
    renderFilasPedido();
  }
});

// Lector de códigos: escribe el código y pulsa Intro
vista.addEventListener('keydown', (e) => {
  if (e.target.id !== 'buscar' || e.key !== 'Enter') return;
  e.preventDefault();
  const q = caja.busqueda.trim();
  const exacto = datos.productos.find((p) => p.codigo === q);
  const encontrados = datos.productos.filter((p) => coincide(p, q));
  const elegido = exacto || (encontrados.length === 1 ? encontrados[0] : null);
  if (!elegido) {
    if (q) avisar('Hay varios productos o ninguno con esa búsqueda: toca el que quieras.');
    return;
  }
  caja.busqueda = '';
  e.target.value = '';
  anadirAlTicket(elegido.id);
});

document.getElementById('reiniciar').addEventListener('click', () => {
  if (!window.confirm('¿Volver a los datos de ejemplo? Se borrarán las ventas y los pedidos que hayas hecho en esta demo.')) return;
  datos = crearDatosDeEjemplo();
  guardar();
  Object.assign(caja, { ticket: [], entregado: '', pago: 'efectivo', busqueda: '', filtro: 'top' });
  Object.assign(inventario, { busqueda: '', tostador: '', soloReponer: false });
  pedido.editado = {};
  mostrar();
  avisar('Demo reiniciada con los datos de ejemplo.');
});

mostrar(true);
