import { crearVideo, idDeYouTube } from './youtube.js';
import { leer } from './enlace.js';

// ---------- Tu canción ----------
// Pega aquí el enlace de YouTube:
const YOUTUBE = 'https://youtu.be/WetZF8W51o0?si=HdHsXN7ElnieGOFb';           // ejemplo: 'https://youtu.be/XXXXXXXXXXX'
// Qué parte de la canción suena, como 'minuto:segundo'. Vacío = desde el principio / hasta el final.
const INICIO = '0:38';            // ejemplo: '1:05'
const FIN = '1:04';               // ejemplo: '2:30'
// Ritmo de la canción: con esto se mueve la pareja.
const BPM = 128;              // pulsos por minuto
const DESFASE = 0;            // segundos hasta el primer pulso
// --------------------------------

const datos = leer(location.hash);
const videoId = idDeYouTube(datos.yt || YOUTUBE);
// '1:05' o '65' -> 65 segundos
const aSegundos = (texto) => {
  const total = texto.split(':').reduce((suma, parte) => suma * 60 + Number(parte), 0);
  return total > 0 ? total : 0;
};
// Si el enlace trae otra canción, los tiempos de arriba no le corresponden.
const otra = Boolean(datos.yt);
const inicioTema = aSegundos(otra ? datos.inicio : INICIO);
let finTema = aSegundos(otra ? datos.fin : FIN);
if (finTema <= inicioTema) finTema = 0;

const PULSO = 60 / 126;       // ritmo de la bachata de respaldo

// Bachata original generada en el navegador: Am - F - C - G
const ACORDES = [
  { bajo: 110.0, notas: [440.0, 523.25, 659.25, 880.0] },
  { bajo: 87.31, notas: [440.0, 523.25, 698.46, 880.0] },
  { bajo: 130.81, notas: [392.0, 523.25, 659.25, 783.99] },
  { bajo: 98.0, notas: [392.0, 493.88, 587.33, 783.99] },
];
const ARPEGIO = [0, 2, 1, 2, 3, 2, 1, 2]; // corcheas de un compás

let ctx, salida, ruido, reloj;
let siguiente = 0; // próxima corchea a programar
let inicio = 0;

function tono(t, freq, dur, vol, tipo = 'triangle') {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = tipo;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(salida);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function golpe(t, freq, dur, vol) {
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  s.buffer = ruido;
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 1.2;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(salida);
  s.start(t);
  s.stop(t + dur);
}

function corchea(n, t) {
  const enCompas = n % 8;
  const acorde = ACORDES[Math.floor(n / 8) % ACORDES.length];
  const nota = acorde.notas[ARPEGIO[enCompas]];

  tono(t, nota, 0.34, 0.11);                       // requinto
  tono(t, nota * 2.003, 0.18, 0.025, 'square');    // brillo de cuerda
  golpe(t, 6500, enCompas % 2 ? 0.05 : 0.09, enCompas % 2 ? 0.12 : 0.2); // güira

  if (enCompas === 0) tono(t, acorde.bajo, 0.55, 0.3, 'sine');
  if (enCompas === 3) tono(t, acorde.bajo * 1.5, 0.3, 0.2, 'sine');
  if (enCompas === 4) tono(t, acorde.bajo, 0.45, 0.28, 'sine');
  if (enCompas === 6) tono(t, acorde.bajo * 1.5, 0.4, 0.26, 'sine'); // cuarto pulso

  if (enCompas === 6 || enCompas === 7) tono(t, 190, 0.16, 0.28, 'sine'); // bongó grave
  else if (enCompas % 2 === 0) tono(t, 370, 0.07, 0.14, 'sine');          // bongó agudo
}

function programar() {
  while (inicio + siguiente * (PULSO / 2) < ctx.currentTime + 0.25) {
    corchea(siguiente, inicio + siguiente * (PULSO / 2));
    siguiente++;
  }
}

async function tocarSinte() {
  if (!ctx) {
    ctx = new AudioContext();
    salida = ctx.createGain();
    salida.gain.value = 0.6;
    salida.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    ruido = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    inicio = ctx.currentTime + 0.1;
  }
  await ctx.resume();
  clearInterval(reloj);
  programar();
  reloj = setInterval(programar, 50);
}

// ---------- Controles ----------
let video = null;
let pedida = false;           // ya dijeron que sí
let avisos = { sonando() {}, mensaje() {}, ampliar() {}, sinVideo() {} };

export const usaVideo = videoId !== null;

export function conectar(nuevos, elemento) {
  avisos = nuevos;
  if (!videoId) return;
  video = crearVideo(videoId, elemento, { inicio: inicioTema, fin: finTema }, {
    sonando: (si) => {
      if (si) { avisos.mensaje(''); avisos.ampliar(false); }
      avisos.sonando(si);
    },
    bloqueado: () => {
      avisos.ampliar(true);
      avisos.mensaje('Toca ▶ en el video para empezar a bailar');
    },
    fallo: () => {
      video.detener();
      video = null;
      avisos.sinVideo();
      avisos.mensaje('Ese video no se puede reproducir aquí. Puse la bachata de respaldo.');
      if (pedida) tocar();
    },
  });
}

export async function tocar() {
  pedida = true;
  if (video) return video.tocar();
  await tocarSinte();
  avisos.sonando(true);
}

export function pausar() {
  video?.pausar();
  if (ctx) { clearInterval(reloj); ctx.suspend(); }
  avisos.sonando(false);
}

// Al volver a la carta: que nada arranque solo.
export function detener() {
  pedida = false;
  video?.detener();
  pausar();
}

const segundos = () => (video?.tiempo() ?? null);

// Pulsos de la música: es lo que mueve a la pareja.
export function pulsoActual() {
  const t = segundos();
  if (t === null) return ctx ? Math.max(0, (ctx.currentTime - inicio) / PULSO) : 0;
  const p = (t - DESFASE) / (60 / Math.min(Math.max(BPM, 60), 220));
  return p < 0 ? ((p % 32) + 32) % 32 : p; // 32 = frase completa con vuelta
}
