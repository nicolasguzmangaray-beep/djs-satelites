# BRIEF · DJS Satélites (prototipo)

## Qué es y para quién
Una app web instalable en el celular para **DJS (Confecciones DJS / DJS New World)**, que hace ropa sobre todo infantil (chaquetas, parkas, blazer, jeans) y algunas beisboleras de adulto. DJS corta la tela en su bodega y manda cada talla a un **satélite**: un taller externo de confección (Luz, Camila, Estela, Blanca…). La usan la oficina de DJS y los propios satélites. Pueden ser personas mayores o jóvenes: tiene que ser muy fácil.

## Objetivo y acción principal
Saber en todo momento **qué talla de qué referencia tiene cada satélite y en qué va**. Acción principal de la oficina: registrar una orden de corte y enviar cada talla a un satélite. Acción principal del satélite: confirmar "Ya recibí" y "Ya entregué" con la cantidad.

## Tipo y funciones imprescindibles
Software con usuarios (por ahora prototipo sin servidor).
- Órdenes de corte: referencia, color, piezas por talla, tallas (ej. Extream, 57 por talla).
- Cada talla pasa por: cortada en bodega → en satélite → (solo jean) armada → tintorería → terminada.
- Un satélite puede tener 2 o 3 tallas y varias referencias al tiempo.
- Vista del satélite que abre una **ficha NFC fija** (un token por satélite que nunca se reprograma) con QR de respaldo y PIN de 4 números.
- Avisos de problemas desde el satélite (piezas de menos, dañadas, falta material).
- Mapa de Bogotá con la bodega y los satélites.

## Lo que ya existe y lo que falta
- Existe: catálogo DJS en Canva (referencias, tallas, colores), logo, WhatsApp y redes.
- Falta de DJS: lista real de satélites y barrios, quiénes usan la app en la oficina, si se reparte también por color, si se paga por pieza, cómo lo controlan hoy. Ver `/mnt/project-files/djs/preguntas-para-djs.md` (en el proyecto).

## Referencias y sensación
Sobria, clara y confiable, con la identidad de DJS (azul y rojo del logo). La firma visual: la **tira de tallas**, cada talla como una marquilla colgante pintada según dónde está.

## Fuera de alcance (prototipo)
Cuentas reales, servidor, pagos a satélites, notificaciones por WhatsApp, inventario de tiendas.

## Cómo sabremos que quedó bien
- Un satélite confirma una entrega en 3 toques o menos.
- La oficina ve dónde está cada talla en menos de 5 segundos.
- Funciona en celular (390 px) y computador (1440 px), sin errores de consola, LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1.

**Fricción principal:** hoy no se sabe con certeza qué tiene cada satélite ni cuánto falta, y se averigua llamando.
**Idea que lo diferencia:** una ficha NFC fija por taller + la tira de tallas que muestra todo el corte de un vistazo.
**Línea de servicio AHN:** Herramienta a la medida. **Componentes:** web (app instalable), inicio de sesión, datos, NFC.
