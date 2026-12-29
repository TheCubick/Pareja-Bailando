import { crearVideo, idDeYouTube } from './youtube.js';

// ---------- Tu canción ----------
// Pega aquí el enlace de YouTube:
const YOUTUBE = 'https://youtu.be/WetZF8W51o0?si=HdHsXN7ElnieGOFb';           // ejemplo: 'https://youtu.be/XXXXXXXXXXX'
// ...o copia un mp3 en la carpeta y escribe su nombre:
const ARCHIVO = '';           // ejemplo: 'cancion.mp3'
// Qué parte de la canción suena, como 'minuto:segundo'. Vacío = desde el principio / hasta el final.
const INICIO = '';            // ejemplo: '1:05'
const FIN = '';               // ejemplo: '2:30'
// Ritmo de tu canción. Para calcularlo, abre la página con ?ajustar=1
const BPM = 128;              // pulsos por minuto
const DESFASE = 0;            // segundos hasta el primer pulso
// --------------------------------

const q = new URLSearchParams(location.search);
const numero = (nombre, normal) => {
  const v = parseFloat(q.get(nombre));
  return Number.isFinite(v) ? v : normal;
};
let bpm = Math.min(Math.max(numero('bpm', BPM), 60), 220);
let desfase = numero('desfase', DESFASE);
const videoId = idDeYouTube(q.get('yt') ?? YOUTUBE);
// '1:05' o '65' -> 65 segundos
const aSegundos = (texto) => {
  const total = texto.split(':').reduce((suma, parte) => suma * 60 + Number(parte), 0);
  return total > 0 ? total : 0;
};
const inicioTema = aSegundos(q.get('inicio') ?? INICIO);
let finTema = aSegundos(q.get('fin') ?? FIN);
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

let ctx, salida, ruido, audio, reloj;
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

function crearAudio() {
  const a = new Audio(ARCHIVO);
  const repetir = () => { a.currentTime = inicioTema; a.play(); };
  a.currentTime = inicioTema;
  a.addEventListener('ended', repetir);
  a.addEventListener('timeupdate', () => { if (finTema && a.currentTime >= finTema) repetir(); });
  return a;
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
  if (ARCHIVO && !videoId) {
    audio ??= crearAudio();
    await audio.play();
  } else {
    await tocarSinte();
  }
  avisos.sonando(true);
}

export function pausar() {
  video?.pausar();
  if (audio) audio.pause();
  if (ctx) { clearInterval(reloj); ctx.suspend(); }
  avisos.sonando(false);
}

// Al volver a la carta: que nada arranque solo.
export function detener() {
  pedida = false;
  video?.detener();
  pausar();
}

const segundos = () => (video ? video.tiempo() : audio?.currentTime ?? null);

// Pulsos de la música: es lo que mueve a la pareja.
export function pulsoActual() {
  const t = segundos();
  if (t === null) return ctx ? Math.max(0, (ctx.currentTime - inicio) / PULSO) : 0;
  const p = (t - desfase) / (60 / bpm);
  return p < 0 ? ((p % 32) + 32) % 32 : p; // 32 = frase completa con vuelta
}

// ---------- Marcar el ritmo (?ajustar=1) ----------
let toques = [];

export function marcar() {
  const t = segundos();
  if (t === null) return 'El ritmo se marca con tu canción puesta';
  if (toques.length && (t - toques.at(-1) > 2 || t <= toques.at(-1))) toques = [];
  toques.push(t);
  if (toques.length < 8) return `Sigue tocando… ${toques.length}/8`;

  // Recta de mínimos cuadrados: tiempo = primero + n * periodo
  const n = toques.length;
  const mx = (n - 1) / 2;
  const my = toques.reduce((a, b) => a + b, 0) / n;
  let arriba = 0, abajo = 0;
  toques.forEach((y, x) => { arriba += (x - mx) * (y - my); abajo += (x - mx) ** 2; });
  const periodo = arriba / abajo;
  bpm = Math.round(600 / periodo) / 10;
  const frase = 8 * (60 / bpm);
  desfase = Math.round(((((my - mx * periodo) % frase) + frase) % frase) * 100) / 100;
  return `Agrega al enlace: &bpm=${bpm}&desfase=${desfase}`;
}
