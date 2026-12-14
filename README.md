# Polar, demo

Versión reducida de [Polar](https://github.com/polbaDev/polar-vapes), la app que hice para llevar una tienda, adaptada a una tienda de café de ejemplo.

**[Probar la demo](https://polbadev.github.io/polar-demo/)**

## Qué incluye

- **Caja.** Buscas o escaneas un producto (con su código de barras y la tecla Intro), lo añades al ticket y eliges cómo paga el cliente: efectivo, tarjeta o Bizum. En efectivo calcula el cambio, con botones para el importe justo y los billetes habituales. Al cobrar, el stock baja.
- **Inventario.** Stock de cada producto, ventas de los últimos 30 días, valor del stock a precio de coste y avisos de lo que hay que reponer.
- **Pedido sugerido.** Para cada producto: lo que venderías en los días elegidos al ritmo actual, más el stock mínimo, menos lo que ya tienes. Se puede ajustar por días de stock, periodo de ventas, cajas y tostador, cambiar las cantidades a mano, copiar el pedido y darlo por recibido.

## Cómo está hecha

HTML, CSS y JavaScript, sin frameworks ni compilación. Los datos son inventados y se generan al abrir la página: doce productos de tres tostadores y 30 días de ventas. Todo lo que haces se guarda en el `localStorage` de tu navegador, y el botón «Reiniciar demo» vuelve a los datos de ejemplo.

La app completa usa Next.js, TypeScript, PostgreSQL y Docker, y además tiene compras con coste medio, catálogo público con reservas por WhatsApp y cuentas de usuario.

## Probarla en local

Los módulos de JavaScript necesitan un servidor, así que no basta con abrir el archivo:

```sh
python -m http.server 8000
```

y abre `http://localhost:8000`.
