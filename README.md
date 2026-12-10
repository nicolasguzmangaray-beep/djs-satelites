# DJS Satélites · prototipo

App web para controlar qué talla de cada orden de corte tiene cada taller satélite de DJS.

**Es un prototipo:** usa datos de ejemplo y guarda los cambios solo en el navegador.

## Probarla
Abre `index.html` con un servidor local, por ejemplo:

```
python3 -m http.server 8000
```

y entra a http://localhost:8000. La vista que vería un satélite al tocar su ficha NFC está en *Satélites › (nombre) › Abrir como…* (PIN de ejemplo: Luz 1111, Camila 2222, Estela 3333, Blanca 4444, Gloria 5555).

## Qué hay
- `index.html`, `css/app.css`, `js/app.js`: la app.
- `js/data.js`: referencias del catálogo DJS y datos de ejemplo.
- `vendor/`: Leaflet (mapa) y qrcode-generator (QR), incluidos para que funcione sin depender de otros servidores.
- `BRIEF.md` y `PLAN.md`: qué es y cómo sigue.
- `docs/capturas/`: capturas en computador y celular.
