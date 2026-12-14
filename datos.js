// Datos de ejemplo de una tienda de café ficticia.
// Se generan siempre igual (semilla fija) y relativos a la fecha de hoy,
// para que el inventario y el pedido sugerido tengan números con sentido.

export const VERSION = 1;
const DIA = 24 * 60 * 60 * 1000;

// id, nombre, tostador, formato, precio, coste, stock mínimo, stock actual, ventas/día, en venta desde hace (días)
const CATALOGO = [
  ['etiopia-g250', 'Etiopía Yirgacheffe', 'Tueste Norte', 'Grano 250 g', 12.5, 6.9, 6, 9, 1.6],
  ['etiopia-m250', 'Etiopía Yirgacheffe', 'Tueste Norte', 'Molido 250 g', 12.5, 6.9, 4, 3, 0.9],
  ['colombia-g250', 'Colombia Huila', 'Tueste Norte', 'Grano 250 g', 10.9, 5.6, 6, 14, 1.8],
  ['colombia-g1k', 'Colombia Huila', 'Tueste Norte', 'Grano 1 kg', 36, 19.5, 2, 4, 0.35],
  ['brasil-m250', 'Brasil Cerrado', 'Casa Brava', 'Molido 250 g', 8.9, 4.3, 8, 5, 2.4],
  ['brasil-g1k', 'Brasil Cerrado', 'Casa Brava', 'Grano 1 kg', 29, 14.8, 3, 6, 0.5],
  ['mezcla-g250', 'Mezcla de la casa', 'Casa Brava', 'Grano 250 g', 9.5, 4.6, 8, 18, 2.1],
  ['mezcla-m250', 'Mezcla de la casa', 'Casa Brava', 'Molido 250 g', 9.5, 4.6, 8, 0, 2.6],
  ['guatemala-g250', 'Guatemala Antigua', 'Molí Vell', 'Grano 250 g', 11.9, 6.2, 4, 7, 1.1],
  ['kenia-g250', 'Kenia AA', 'Molí Vell', 'Grano 250 g', 14.5, 8.1, 3, 4, 1.3, 6],
  ['descafe-m250', 'Descafeinado Colombia', 'Molí Vell', 'Molido 250 g', 10.5, 5.4, 4, 11, 0.8],
  ['filtros-v60', 'Filtros de papel V60, 100 u.', 'Casa Brava', 'Accesorio', 6.5, 2.9, 5, 12, 0.6],
];

// Generador pseudoaleatorio con semilla (mulberry32)
function generador(semilla) {
  let a = semilla;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Cuántas unidades se venden un día, alrededor de la media (Poisson)
function unidadesDelDia(media, azar) {
  const l = Math.exp(-media);
  let k = 0;
  let p = 1;
  do { k++; p *= azar(); } while (p > l);
  return k - 1;
}

function codigoDeBarras(i) {
  const base = `843700${String(1000 + i * 37).padStart(6, '0')}`;
  const suma = [...base].reduce((s, d, idx) => s + Number(d) * (idx % 2 ? 3 : 1), 0);
  return base + ((10 - (suma % 10)) % 10);
}

export function crearDatosDeEjemplo(hoy = new Date()) {
  const azar = generador(20251107);
  const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();

  const productos = CATALOGO.map(([id, nombre, tostador, formato, precio, coste, minimo, stock, ritmo, nuevo], i) => ({
    id, nombre, tostador, formato, precio, coste, minimo, stock,
    codigo: codigoDeBarras(i),
    alta: inicioHoy - (nuevo ?? 120) * DIA,
    _ritmo: ritmo,
  }));

  // Historial de 30 días: por cada día, unidades por producto repartidas en tickets de 1 a 3 artículos
  const ventas = [];
  const pagos = ['efectivo', 'tarjeta', 'tarjeta', 'bizum'];
  for (let dias = 30; dias >= 1; dias--) {
    const dia = inicioHoy - dias * DIA;
    const unidades = [];
    for (const p of productos) {
      if (dia < p.alta) continue;
      const n = unidadesDelDia(p._ritmo, azar);
      for (let u = 0; u < n; u++) unidades.push(p);
    }
    unidades.sort(() => azar() - 0.5);
    let hora = 9.5;
    while (unidades.length) {
      const lote = unidades.splice(0, 1 + Math.floor(azar() * 3));
      const lineas = [];
      for (const p of lote) {
        const ya = lineas.find((l) => l.id === p.id);
        if (ya) ya.cantidad++;
        else lineas.push({ id: p.id, cantidad: 1, precio: p.precio });
      }
      hora = Math.min(20.5, hora + azar() * 0.9);
      ventas.push({
        fecha: dia + Math.round(hora * 60) * 60 * 1000,
        lineas,
        pago: pagos[Math.floor(azar() * pagos.length)],
      });
    }
  }

  productos.forEach((p) => delete p._ritmo);
  return { version: VERSION, productos, ventas, compras: [] };
}
