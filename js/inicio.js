// Pantalla de inicio: arma el enlace de la carta con lo que se escribe en el formulario.
import { animarCielo } from './cielo.js';
import { idDeYouTube } from './youtube.js';
import { empaquetar } from './enlace.js';

const $ = (id) => document.getElementById(id);
const formulario = $('formulario');
const GUARDADO = 'carta-datos';

// Recuerda lo último que se escribió.
try {
  const antes = JSON.parse(localStorage.getItem(GUARDADO)) ?? {};
  for (const [nombre, valor] of Object.entries(antes)) {
    if (formulario.elements[nombre]) formulario.elements[nombre].value = valor;
  }
} catch {
  // Sin almacenamiento: el formulario empieza vacío.
}

// '1:05' o '65' -> 65. Devuelve null si no se entiende.
function aSegundos(texto) {
  if (!/^(\d+:)?(\d+:)?\d+$/.test(texto)) return null;
  return texto.split(':').reduce((suma, parte) => suma * 60 + Number(parte), 0);
}

function revisar({ para, yt, inicio, fin }) {
  if (!para) return 'Escribe para quién es la carta.';
  if (yt && !idDeYouTube(yt)) return 'Ese enlace no parece de YouTube. Copia el enlace del video.';
  if (!yt && (inicio || fin)) return 'Para elegir los tiempos, pega primero el enlace de tu canción.';
  if ((inicio && aSegundos(inicio) === null) || (fin && aSegundos(fin) === null)) {
    return 'Escribe los tiempos como minuto:segundo, por ejemplo 1:05.';
  }
  if (fin && aSegundos(fin) <= aSegundos(inicio || '0')) return 'El final debe ser después del inicio.';
  return '';
}

formulario.addEventListener('submit', (e) => {
  e.preventDefault();
  const datos = Object.fromEntries([...new FormData(formulario)].map(([k, v]) => [k, v.trim()]));
  const error = revisar(datos);
  $('error').textContent = error;
  $('error').hidden = !error;
  $('listo').hidden = Boolean(error);
  if (error) return;

  try {
    localStorage.setItem(GUARDADO, JSON.stringify(datos));
  } catch {
    // No pasa nada si no se puede guardar.
  }
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  // Publicada, la dirección no necesita el .html (ver vercel.json).
  const url = new URL(local ? 'c.html' : 'c', location.href);
  url.hash = empaquetar({
    ...datos,
    yt: idDeYouTube(datos.yt) ?? '',
    inicio: aSegundos(datos.inicio) || '',
    fin: aSegundos(datos.fin) || '',
  });
  $('enlace').value = url.href;
  $('ver').href = url.href;
  $('local').hidden = !local;
  $('copiar').textContent = '📋 Copiar';
  $('listo').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

// Si cambian algo, el enlace anterior ya no corresponde.
formulario.addEventListener('input', () => { $('listo').hidden = true; });

$('copiar').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('enlace').value);
    $('copiar').textContent = '✅ Copiado';
  } catch {
    $('enlace').select();
    $('copiar').textContent = 'Cópialo a mano';
  }
});

let anterior = 0;
requestAnimationFrame(function cuadro(ms) {
  animarCielo(Math.min(ms / 1000 - anterior, 0.1), false, 0);
  anterior = ms / 1000;
  requestAnimationFrame(cuadro);
});
