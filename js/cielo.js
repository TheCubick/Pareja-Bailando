// Fuegos artificiales sobre el mar. El anochecer en sí está dibujado en estilo.css.
const lienzo = document.getElementById('fuegos');
const g = lienzo.getContext('2d');

const HORIZONTE = 0.64; // igual que --horizonte en estilo.css
const COLORES = ['#ffd27a', '#ff6fa5', '#8fd8ff', '#c79bff', '#9dffb0', '#ff8a5c'];
const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;

let ancho = 0;
let alto = 0;
let cohetes = [];
let chispas = [];
let espera = 0.5;
let compas = -1;
let lanzados = 0;

function medir() {
  const escala = Math.min(devicePixelRatio, 1.5);
  ancho = innerWidth;
  alto = innerHeight;
  lienzo.width = ancho * escala;
  lienzo.height = alto * escala;
  g.setTransform(escala, 0, 0, escala, 0, 0);
}
addEventListener('resize', medir);
medir();

const azar = (a, b) => a + Math.random() * (b - a);

function lanzar(forma, x = azar(0.08, 0.92), y = azar(0.08, 0.38)) {
  lanzados++;
  const desde = alto * HORIZONTE;
  cohetes.push({
    x: ancho * x,
    y: desde,
    meta: alto * y,
    velocidad: (desde - alto * y) / azar(0.7, 1),
    color: COLORES[Math.floor(Math.random() * COLORES.length)],
    forma: forma ?? (lanzados % 4 === 0 ? 'corazon' : Math.random() < 0.3 ? 'aro' : 'esfera'),
  });
}

function explotar(c) {
  const n = 80;
  const fuerza = Math.min(ancho, alto) * azar(0.22, 0.32);
  const color = c.forma === 'corazon' ? '#ff4f8b' : c.color;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    let vx, vy;
    if (c.forma === 'corazon') {
      vx = (16 * Math.sin(t) ** 3) / 16;
      vy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16;
    } else {
      const r = c.forma === 'aro' ? 1 : Math.sqrt(Math.random());
      vx = Math.cos(t) * r;
      vy = Math.sin(t) * r;
    }
    const vida = azar(1.2, 1.8);
    chispas.push({ x: c.x, y: c.y, vx: vx * fuerza, vy: vy * fuerza, vida, total: vida, color });
  }
}

// Gran salva cuando dicen que sí.
export function celebrar() {
  lanzar('corazon', 0.5, 0.16);
  if (calma) return;
  [0.18, 0.82, 0.32, 0.68].forEach((x, i) => setTimeout(() => lanzar(undefined, x), 250 * (i + 1)));
}

function punto(x, y, radio, color, brillo) {
  const mar = alto * HORIZONTE;
  g.fillStyle = color;
  g.globalAlpha = brillo;
  g.fillRect(x - radio, y - radio, radio * 2, radio * 2);
  if (y >= mar) return;
  g.globalAlpha = brillo * 0.22; // reflejo en el agua
  g.fillRect(x - radio * 2 + Math.sin(y * 0.3) * 2, mar + (mar - y) * 0.45, radio * 4, radio);
}

export function animarCielo(dt, bailando, pulso) {
  // Bailando revientan al ritmo (cada 4 pulsos); si no, de vez en cuando.
  if (bailando && !calma) {
    const actual = Math.floor(pulso / 4);
    if (actual !== compas) {
      compas = actual;
      lanzar();
      if (actual % 4 === 3) lanzar();
    }
  } else if ((espera -= dt) <= 0) {
    espera = calma ? 6 : azar(1.5, 3);
    lanzar();
  }

  // Borra poco a poco lo anterior para dejar estelas.
  g.globalCompositeOperation = 'destination-out';
  g.globalAlpha = 1;
  g.fillStyle = `rgba(0,0,0,${1 - Math.exp(-12 * dt)})`;
  g.fillRect(0, 0, ancho, alto);
  g.globalCompositeOperation = 'lighter';

  cohetes = cohetes.filter((c) => {
    c.y -= c.velocidad * dt;
    if (c.y > c.meta) {
      punto(c.x, c.y, 1.3, '#ffe9c4', 0.9);
      return true;
    }
    explotar(c);
    return false;
  });

  const freno = Math.exp(-1.8 * dt);
  chispas = chispas.filter((p) => {
    p.vida -= dt;
    if (p.vida <= 0) return false;
    p.vx *= freno;
    p.vy = p.vy * freno + 30 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    punto(p.x, p.y, 1.6, p.color, Math.min(1, (p.vida / p.total) * 1.6));
    return true;
  });
  g.globalAlpha = 1;
}
