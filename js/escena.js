import * as THREE from 'three';
import { crearPareja } from './pareja.js';
import { animarCielo, celebrar } from './cielo.js';
import { leer } from './enlace.js';
import { MENSAJE_CARTA, FRASES } from './personaliza.js';
import { conectar, tocar, pausar, detener, pulsoActual, usaVideo } from './musica.js';

const $ = (id) => document.getElementById(id);

// ---------- Escena ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('escena'), antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;

const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(35, 1, 0.1, 60);

escena.add(new THREE.HemisphereLight(0xffe4f0, 0x2a1440, 1.5));
const foco = new THREE.DirectionalLight(0xfff0e0, 1.9);
foco.position.set(2, 5, 3);
foco.castShadow = true;
foco.shadow.mapSize.set(1024, 1024);
escena.add(foco);
const ocaso = new THREE.DirectionalLight(0xff8a4c, 1.3); // contraluz del atardecer
ocaso.position.set(-3, 1.2, -3);
escena.add(ocaso);
const luces = [0xff2f7d, 0x6b5cff].map((color, i) => {
  const l = new THREE.PointLight(color, 6, 8);
  l.position.set(i ? 2 : -2, 1.6, -1);
  escena.add(l);
  return l;
});

const pista = new THREE.Mesh(
  new THREE.CircleGeometry(1.7, 64),
  new THREE.MeshStandardMaterial({ color: 0x3b1d4f, roughness: 0.35, metalness: 0.2 }),
);
pista.rotation.x = -Math.PI / 2;
pista.receiveShadow = true;
escena.add(pista);

const aro = new THREE.Mesh(
  new THREE.TorusGeometry(1.7, 0.015, 8, 96),
  new THREE.MeshBasicMaterial({ color: 0xff6fa5 }),
);
aro.rotation.x = -Math.PI / 2;
escena.add(aro);

// Guirnalda de foquitos
const colores = [0xffd27a, 0xff6fa5, 0x8fd8ff];
const foquitos = [];
for (let i = 0; i <= 28; i++) {
  const u = i / 28;
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshBasicMaterial({ color: colores[i % 3] }));
  b.position.set((u - 0.5) * 6, 2.45 - Math.abs(Math.sin(u * Math.PI * 3)) * 0.22, -1.8);
  escena.add(b);
  foquitos.push(b);
}

// Corazones que suben
const forma = new THREE.Shape();
forma.moveTo(0, -0.5);
forma.bezierCurveTo(-0.9, 0.1, -0.45, 0.75, 0, 0.3);
forma.bezierCurveTo(0.45, 0.75, 0.9, 0.1, 0, -0.5);
const geoCorazon = new THREE.ShapeGeometry(forma);
const corazones = Array.from({ length: 16 }, (_, i) => {
  const c = new THREE.Mesh(geoCorazon, new THREE.MeshBasicMaterial({
    color: 0xff5c8a, transparent: true, side: THREE.DoubleSide, depthWrite: false,
  }));
  c.scale.setScalar(0.05 + Math.random() * 0.06);
  c.userData = { x: (Math.random() - 0.5) * 3.4, z: -0.4 - Math.random() * 1.2, fase: i / 16 };
  escena.add(c);
  return c;
});

const pareja = crearPareja();
escena.add(pareja.grupo);

$('tele').hidden = !usaVideo;

function ajustar() {
  const w = $('escena').clientWidth, h = $('escena').clientHeight;
  renderer.setSize(w, h, false);
  camara.aspect = w / h;
  // En pantallas angostas (celular) la cámara se aleja para que quepan los dos.
  const d = Math.max(4.3, 2.7 / camara.aspect);
  camara.position.set(0, 1.55, d);
  camara.lookAt(0, 1.02, 0);
  camara.updateProjectionMatrix();
}
addEventListener('resize', ajustar);
ajustar();

// ---------- Animación ----------
let bailando = false;
let activo = 0;
let anterior = 0;
const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(t - anterior, 0.1);
  anterior = t;
  const pulso = pulsoActual();
  activo = THREE.MathUtils.clamp(activo + (bailando ? dt : -dt) * 1.4, 0, 1);
  pareja.animar(pulso, activo, t);
  animarCielo(dt, bailando, pulso);

  const latido = activo * Math.pow(1 - (pulso % 1), 3);
  luces.forEach((l, i) => { l.intensity = 5 + latido * 9 * (Math.floor(pulso) % 2 === i ? 1 : 0.3); });
  foquitos.forEach((b, i) => b.scale.setScalar(1 + ((Math.floor(pulso) + i) % 3 === 0 ? latido * 0.9 : 0)));
  corazones.forEach((c) => {
    const u = (c.userData.fase + (calma ? 0 : t * 0.07)) % 1;
    c.position.set(c.userData.x + Math.sin(u * 9) * 0.1, u * 2.6, c.userData.z);
    c.material.opacity = activo * Math.sin(u * Math.PI) * 0.85;
  });

  renderer.render(escena, camara);
});

// ---------- Carta ----------
// Los nombres llegan en el enlace que arma el formulario (ver enlace.js).
const datos = leer(location.hash);
const para = datos.para || 'mi amor';
const de = datos.de;
const conMayuscula = para.charAt(0).toUpperCase() + para.slice(1);
$('para').textContent = `${conMayuscula}, tienes una carta`;
$('saludo').textContent = `${conMayuscula}:`;
$('mensaje').textContent = MENSAJE_CARTA;
$('firma').textContent = de ? `Con todo mi amor, ${de} 💕` : 'Con todo mi amor 💕';
$('teamo').textContent = `Te amo, ${para} ❤`;

// Frases románticas mientras bailan
let numFrase = 0;
$('frase').textContent = FRASES[0];
setInterval(() => {
  if (!bailando) return;
  numFrase = (numFrase + 1) % FRASES.length;
  $('frase').textContent = FRASES[numFrase];
  $('frase').animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 900);
}, 5000);

$('sobre').addEventListener('click', () => {
  $('sobre').classList.add('abierto');
  setTimeout(() => {
    $('sobre-zona').hidden = true;
    $('papel').hidden = false;
    $('si').focus();
  }, 600);
});

// El botón "No" se escapa y el "Sí" crece.
let intentos = 0;
function escapar() {
  intentos++;
  const lado = intentos % 2 ? 1 : -1;
  $('no').style.transform = `translate(${lado * (20 + Math.random() * 50)}px, ${30 - Math.random() * 90}px)`;
  $('si').style.transform = `scale(${Math.min(1 + intentos * 0.12, 1.7)})`;
  $('no').textContent = ['¿En serio?', 'Anda…', 'Porfa 🥺', 'Ni modo, di sí'][Math.min(intentos - 1, 3)];
}
$('no').addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') escapar(); });
$('no').addEventListener('click', escapar);

conectar({
  sonando(si) {
    bailando = si;
    $('pausa').textContent = si ? '⏸ Pausa' : '▶ Seguir';
  },
  mensaje(texto) {
    $('aviso').textContent = texto;
    $('aviso').hidden = !texto;
  },
  ampliar(si) {
    $('tele').classList.toggle('grande', si);
  },
  sinVideo() {
    $('tele').hidden = true;
  },
}, 'reproductor');

async function empezar() {
  $('carta').classList.add('fuera');
  $('controles').hidden = false;
  $('amor').hidden = false;
  $('pausa').textContent = '▶ Seguir';
  try {
    await tocar();
  } catch (error) {
    console.error('No se pudo reproducir la música', error);
  }
}
$('si').addEventListener('click', () => { celebrar(); empezar(); });

$('pausa').addEventListener('click', () => {
  if (bailando) {
    pausar();
  } else {
    empezar();
  }
});

$('repetir').addEventListener('click', () => {
  detener();
  $('aviso').hidden = true;
  intentos = 0;
  $('no').textContent = 'No';
  $('no').style.transform = $('si').style.transform = '';
  $('sobre').classList.remove('abierto');
  $('sobre-zona').hidden = false;
  $('papel').hidden = true;
  $('controles').hidden = true;
  $('amor').hidden = true;
  $('carta').classList.remove('fuera');
});
