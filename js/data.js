// Datos de ejemplo del prototipo. Las referencias, tallas y colores salen del catálogo de DJS.
// Los satélites, barrios y cantidades son inventados para la demostración.

export const REFERENCIAS = [
  { id: 'extream', nombre: 'Extream', tipo: 'Chaqueta cuerina', tallas: ['2','4','6','8','10','12','14','16'], colores: ['Unicolor'], jean: false },
  { id: 'star', nombre: 'Star', tipo: 'Chaqueta cuerina', tallas: ['4','6','8','10','12','14','16'], colores: ['Negro'], jean: false },
  { id: 'piloto', nombre: 'Piloto', tipo: 'Chaqueta con capota', tallas: ['4','6','8','10','12','14','16'], colores: ['Café','Negro'], jean: false },
  { id: 'goodluck', nombre: 'Parka Good Luck', tipo: 'Parka', tallas: ['4','6','8','10','12','14','16'], colores: ['Verde','Blanco','Gris','Azul','Beige','Negro'], jean: false },
  { id: 'chamarra', nombre: 'Chamarra', tipo: 'Chaqueta ovejera', tallas: ['4','6','8','10','12','14','16'], colores: ['Café','Beige','Negro'], jean: false },
  { id: 'rombossr', nombre: 'Rombos SR', tipo: 'Chamarra acolchada', tallas: ['4','6','8','10','12','14','16'], colores: ['Azul','Verde','Negro'], jean: false },
  { id: 'rombosnino', nombre: 'Rombos Niño', tipo: 'Chaqueta acolchada', tallas: ['4','6','8','10','12','14','16','18'], colores: ['Negro','Azul','Verde','Vino tinto'], jean: false },
  { id: 'blazer', nombre: 'Blazer Dril', tipo: 'Blazer', tallas: ['2','4','6','8','10','12','14','16','18'], colores: ['Negro','Gris','Beige','Azul'], jean: false },
  { id: 'jeancargo', nombre: 'Jean Cargo', tipo: 'Chaqueta de jean', tallas: ['4','6','8','10','12','14','16'], colores: ['Azul claro','Azul','Gris oscuro'], jean: true },
  { id: 'zafora', nombre: 'Jean Cargo Zafora', tipo: 'Pantalón baggy', tallas: ['8','10','12','14','16','18'], colores: ['Azul claro','Azul medio','Gris'], jean: true },
  { id: 'beispano', nombre: 'Beisbolera Paño', tipo: 'Beisbolera adulto', tallas: ['S','M','L','XL','XXL'], colores: ['Azul','Negro','Gris claro','Gris oscuro'], jean: false },
  { id: 'beiscuero', nombre: 'Beisbolera Cuero', tipo: 'Beisbolera adulto', tallas: ['S','M','L','XL'], colores: ['Rojo','Azul'], jean: false }
];

export const BODEGA = { id: 'bodega', nombre: 'Bodega DJS', barrio: 'San Victorino', lat: 4.6031, lng: -74.0815 };

export const SATELITES_DEMO = [
  { id: 'luz', nombre: 'Luz', barrio: 'Las Margaritas', lat: 4.6262, lng: -74.1655, token: 'K7Q2', pin: '1111' },
  { id: 'camila', nombre: 'Camila', barrio: '20 de Julio', lat: 4.5722, lng: -74.0941, token: 'M3X8', pin: '2222' },
  { id: 'estela', nombre: 'Estela', barrio: 'Bosa Centro', lat: 4.6195, lng: -74.1905, token: 'P9D4', pin: '3333' },
  { id: 'blanca', nombre: 'Blanca', barrio: 'Suba Rincón', lat: 4.7262, lng: -74.0958, token: 'R5T1', pin: '4444' },
  { id: 'gloria', nombre: 'Gloria', barrio: 'Restrepo', lat: 4.5889, lng: -74.1031, token: 'W2H6', pin: '5555' }
];

export const TINTORERIA = { id: 'tintoreria', nombre: 'Tintorería', barrio: 'Puente Aranda', lat: 4.6161, lng: -74.1182 };

// Un día hace N días, a las 9 a. m.
const hace = (dias) => { const d = new Date(); d.setDate(d.getDate() - dias); d.setHours(9, 0, 0, 0); return d.getTime(); };

export function estadoInicial() {
  const t = (etapa, satId = null, enviadas = 0, entregadas = 0, recibido = false) => ({ etapa, satId, enviadas, entregadas, recibido });
  const cortes = [
    {
      id: 'c1', refId: 'extream', color: 'Unicolor', porTalla: 57, fecha: hace(6),
      tallas: {
        '2': t('bodega'), '4': t('satelite', 'luz', 57, 0, true), '6': t('satelite', 'estela', 57, 0, true), '8': t('satelite', 'estela', 57, 20, true),
        '10': t('satelite', 'camila', 57, 0, false), '12': t('terminado', 'blanca', 57, 57, true), '14': t('bodega'), '16': t('bodega')
      }
    },
    {
      id: 'c2', refId: 'zafora', color: 'Azul medio', porTalla: 40, fecha: hace(12),
      tallas: {
        '8': t('terminado', 'gloria', 40, 40, true), '10': t('tintoreria', 'gloria', 40, 40, true), '12': t('tintoreria', 'gloria', 40, 38, true),
        '14': t('satelite', 'luz', 40, 0, true), '16': t('satelite', 'camila', 40, 0, true), '18': t('bodega')
      }
    },
    {
      id: 'c3', refId: 'rombosnino', color: 'Vino tinto', porTalla: 35, fecha: hace(2),
      tallas: {
        '4': t('bodega'), '6': t('bodega'), '8': t('satelite', 'camila', 35, 0, true), '10': t('bodega'),
        '12': t('bodega'), '14': t('bodega'), '16': t('bodega'), '18': t('bodega')
      }
    }
  ];
  const movimientos = [
    { fecha: hace(6), corteId: 'c1', talla: '4', tipo: 'envio', hacia: 'luz', cantidad: 57 },
    { fecha: hace(6), corteId: 'c1', talla: '6', tipo: 'envio', hacia: 'estela', cantidad: 57 },
    { fecha: hace(6), corteId: 'c1', talla: '8', tipo: 'envio', hacia: 'estela', cantidad: 57 },
    { fecha: hace(5), corteId: 'c1', talla: '12', tipo: 'envio', hacia: 'blanca', cantidad: 57 },
    { fecha: hace(1), corteId: 'c1', talla: '12', tipo: 'entrega', desde: 'blanca', cantidad: 57 },
    { fecha: hace(1), corteId: 'c1', talla: '8', tipo: 'entrega', desde: 'estela', cantidad: 20 },
    { fecha: hace(0), corteId: 'c1', talla: '10', tipo: 'envio', hacia: 'camila', cantidad: 57 },
    { fecha: hace(3), corteId: 'c2', talla: '12', tipo: 'tintoreria', desde: 'gloria', cantidad: 38 },
    { fecha: hace(2), corteId: 'c3', talla: '8', tipo: 'envio', hacia: 'camila', cantidad: 35 }
  ];
  return { v: 1, cortes, satelites: SATELITES_DEMO.map(s => ({ ...s })), movimientos };
}
