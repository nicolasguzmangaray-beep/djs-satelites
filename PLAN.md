# PLAN

## Fase 1 · Prototipo (esta rama)
HTML, CSS y JavaScript sin servidor. Los datos se guardan en el navegador (localStorage), con datos de ejemplo.
1. Cortes en curso con la tira de tallas. Prueba: captura 1440 y 390.
2. Detalle del corte talla por talla, con enviar a satélite, registrar entrega, tintorería y terminado, más historial y deshacer.
3. Registrar corte (referencias y tallas del catálogo DJS).
4. Satélites y ficha NFC (dirección fija, QR, PIN).
5. Vista del taller (lo que abre la ficha): PIN, Ya recibí, Ya entregué con contador, Tengo un problema.
6. Mapa de Bogotá (Leaflet + OpenStreetMap/CARTO, sin costo).
7. App instalable (manifest + service worker).

## Fase 2 · Versión real (cuando DJS confirme)
- Base de datos y cuentas: **Supabase**, a nombre de DJS (oficina con correo; satélites con su ficha + PIN).
- Hosting: Vercel o Netlify a nombre de DJS, con dominio propio.
- Fichas NFC NTAG213/215 grabadas una sola vez con `https://<dominio>/t/<código>`.
- Aviso por WhatsApp a la oficina cuando un satélite reporta un problema (opcional).
- Analítica, legales y política de tratamiento de datos (Ley 1581) porque se guardan datos de personas.
