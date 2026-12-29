import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ARRIBA = V(0, 1, 0);
const suave = (t) => { t = THREE.MathUtils.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const mat = (color, rugosidad = 0.65) => new THREE.MeshStandardMaterial({ color, roughness: rugosidad });

// ---------- Piezas ----------
function malla(grupo, geo, material) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  grupo.add(m);
  return m;
}

// Un hueso es un cilindro que se estira entre dos puntos, con bolas en las puntas.
function hueso(grupo, r1, r2, material) {
  const tubo = malla(grupo, new THREE.CylinderGeometry(r2, r1, 1, 16, 1, true), material);
  const a = malla(grupo, new THREE.SphereGeometry(r1, 16, 12), material);
  const b = malla(grupo, new THREE.SphereGeometry(r2, 16, 12), material);
  return (p, q) => {
    const d = q.clone().sub(p);
    tubo.position.copy(p).addScaledVector(d, 0.5);
    tubo.scale.set(1, d.length(), 1);
    tubo.quaternion.setFromUnitVectors(ARRIBA, d.normalize());
    a.position.copy(p);
    b.position.copy(q);
  };
}

// Cinemática inversa de dos segmentos: dónde queda el codo o la rodilla.
function doblar(origen, destino, l1, l2, hacia) {
  const dir = destino.clone().sub(origen);
  const d = Math.min(dir.length(), l1 + l2 - 0.001);
  dir.normalize();
  const fin = origen.clone().addScaledVector(dir, d);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const lado = hacia.clone().addScaledVector(dir, -hacia.dot(dir)).normalize();
  return { medio: origen.clone().addScaledVector(dir, x).addScaledVector(lado, h), fin };
}

function crearMuneco(grupo, o) {
  const piel = mat(o.piel);
  const arriba = mat(o.arriba);
  const abajo = mat(o.abajo);
  const zapato = mat(o.zapato, 0.3);
  const pelo = mat(o.pelo, 0.8);

  const piernas = [0, 1].map(() => ({
    muslo: hueso(grupo, o.falda ? 0.043 : 0.078, o.falda ? 0.04 : 0.056, abajo),
    espinilla: hueso(grupo, 0.055, 0.035, o.falda ? piel : abajo),
    pie: hueso(grupo, 0.047, 0.04, zapato),
  }));
  const brazos = [0, 1].map(() => ({
    brazo: hueso(grupo, 0.048, 0.038, o.falda ? piel : arriba),
    antebrazo: hueso(grupo, 0.037, 0.026, piel),
    mano: malla(grupo, new THREE.SphereGeometry(0.038, 16, 12), piel),
  }));

  const cintura = hueso(grupo, o.falda ? 0.11 : 0.12, o.falda ? 0.085 : 0.11, o.falda ? arriba : abajo);
  const torso = hueso(grupo, o.falda ? 0.085 : 0.11, o.falda ? 0.12 : 0.155, arriba);
  const hombros = hueso(grupo, 0.062, 0.062, o.falda ? piel : arriba);
  const cuello = hueso(grupo, 0.042, 0.04, piel);

  const cabeza = new THREE.Group();
  grupo.add(cabeza);
  malla(cabeza, new THREE.SphereGeometry(0.15, 32, 24), piel).scale.set(0.95, 1.05, 0.95);
  const ojo = mat(0x241018, 0.2);
  for (const s of [-1, 1]) {
    malla(cabeza, new THREE.SphereGeometry(0.018, 12, 10), ojo).position.set(0.052 * s, 0.01, 0.138);
    const rubor = malla(cabeza, new THREE.SphereGeometry(0.022, 12, 10), mat(0xf07a80));
    rubor.position.set(0.085 * s, -0.035, 0.112);
    rubor.scale.set(1, 0.6, 0.4);
  }
  const boca = malla(cabeza, new THREE.TorusGeometry(0.035, 0.007, 8, 20, Math.PI), mat(0x9c2740));
  boca.position.set(0, -0.045, 0.135);
  boca.rotation.z = Math.PI;

  const casco = malla(cabeza, new THREE.SphereGeometry(0.16, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.52), pelo);
  casco.rotation.x = -0.5;
  casco.position.y = 0.012;

  const melena = new THREE.Group();
  cabeza.add(melena);
  let falda = null;
  if (o.falda) {
    malla(melena, new THREE.SphereGeometry(0.14, 24, 18), pelo).position.set(0, -0.02, -0.06);
    const cola = malla(melena, new THREE.CapsuleGeometry(0.075, 0.22, 8, 16), pelo);
    cola.position.set(0, -0.18, -0.13);
    cola.rotation.x = 0.25;
    malla(cabeza, new THREE.SphereGeometry(0.035, 12, 10), mat(0xff3d6e)).position.set(0.14, 0.07, 0.02);

    const perfil = [[0.31, -0.46], [0.265, -0.36], [0.205, -0.18], [0.14, -0.03], [0.065, 0.08]]
      .map(([r, y]) => new THREE.Vector2(r, y));
    const material = mat(o.abajo, 0.5);
    material.side = THREE.DoubleSide;
    falda = malla(grupo, new THREE.LatheGeometry(perfil, 40), material);
    // Tapa de la cintura: sin ella se ve el hueco cuando el vestido vuela.
    const tapa = malla(falda, new THREE.CircleGeometry(0.138, 40), material);
    tapa.rotation.x = -Math.PI / 2;
    tapa.position.y = -0.028;
  }

  return { piernas, brazos, cintura, torso, hombros, cuello, cabeza, melena, falda };
}

// ---------- Paso básico de bachata (8 pulsos) ----------
const ANCHO = 0.1;   // separación de los pies
const PASO = 0.2;    // tamaño del paso
// Posición lateral de cada pie al terminar cada pulso: 3 pasos y un toque, ida y vuelta.
const PIE_A = [ANCHO + PASO, ANCHO + PASO, ANCHO + 2 * PASO, ANCHO + 2 * PASO,
               ANCHO + 2 * PASO, ANCHO + PASO, ANCHO + PASO, -ANCHO + 0.1];
const PIE_B = [-ANCHO, -ANCHO + PASO, -ANCHO + PASO, ANCHO + 2 * PASO - 0.1,
               -ANCHO + PASO, -ANCHO + PASO, -ANCHO, -ANCHO];

function pie(tabla, n, f) {
  const antes = tabla[(n + 7) % 8] - PASO;
  const ahora = tabla[n] - PASO;
  const t = suave(f / 0.75);
  const movido = Math.abs(ahora - antes) > 0.001;
  const toque = (n % 4 === 3) && movido;
  let alto = movido ? Math.sin(Math.PI * t) * 0.06 : 0;
  if (toque) alto += 0.025 * t;                                  // queda de puntita
  const veniaDeToque = movido && n % 4 === 0;
  if (veniaDeToque) alto += 0.025 * (1 - t);
  return { x: THREE.MathUtils.lerp(antes, ahora, t), y: alto, toque };
}

export function crearPareja() {
  const grupo = new THREE.Group();
  const el = crearMuneco(grupo, {
    piel: 0xc98d68, arriba: 0xf4f1ee, abajo: 0x1d1b2b, zapato: 0x15121c, pelo: 0x1c100c,
  });
  const ella = crearMuneco(grupo, {
    piel: 0xe0a57e, arriba: 0xd3163f, abajo: 0xd3163f, zapato: 0xb3123f, pelo: 0x3a1a12, falda: true,
  });

  // pulso: tiempo en pulsos · activo: 0 = esperando, 1 = bailando
  function animar(pulso, activo, reposo) {
    const n = Math.floor(pulso) % 8;
    const f = pulso % 1;
    const a = pie(PIE_A, n, f);
    const b = pie(PIE_B, n, f);

    // Cada 4 frases de 8, ella da una vuelta bajo su brazo (pulsos 4 a 7).
    const enFrase = pulso % 32;
    const t = (enFrase - 28) / 3.6;
    const giro = activo * suave(t) * Math.PI * 2;
    const suelto = activo * suave((enFrase - 27) / 1) * (1 - suave((enFrase - 31.3) / 0.7));

    // Cadera: sigue a los pies y "pega el golpe" en el pulso 4 y 8.
    const centro = activo * (a.x + b.x) / 2;
    const golpeCadera = n % 4 === 3 ? Math.sin(Math.PI * suave(f)) : 0;
    const ladoGolpe = n < 4 ? -1 : 1;
    const contoneo = activo * (Math.sin(pulso * Math.PI) * 0.035 + golpeCadera * 0.06 * ladoGolpe);
    const rebote = activo * Math.abs(Math.sin(pulso * Math.PI)) * 0.018;
    const respiro = (1 - activo) * Math.sin(reposo * 1.8) * 0.006;

    const manoAlta = V(centro + 0.34, 1.37 + respiro, 0).lerp(V(centro + 0.06, 1.88, 0.2), suelto);
    const datos = [
      { m: el, yaw: 0, z: -0.23, alto: 1.02 },
      { m: ella, yaw: Math.PI + giro, z: 0.23, alto: 0.95 },
    ];

    const cuerpos = datos.map((d, i) => {
      const eje = V(centro, 0, d.z);
      const giroQ = new THREE.Quaternion().setFromAxisAngle(ARRIBA, d.yaw);
      // local -> escena (x = su izquierda, z = su frente)
      const P = (x, y, z) => V(x, y * d.alto, z).applyQuaternion(giroQ).add(eje);
      const signo = i === 0 ? 1 : -1;   // ella mira al revés
      const cad = contoneo * signo;
      const h = 0.91 - rebote + respiro;
      return { ...d, P, giroQ, signo, cad, h };
    });

    cuerpos.forEach((c, i) => {
      const { m, P, giroQ, signo, cad, h } = c;
      const pecho = cad * 0.25;

      const cadera = P(cad, h, 0);
      const talle = P(cad * 0.6, h + 0.17, 0);
      const base = P(pecho, h + 0.43, 0);
      const nuca = P(pecho * 0.8, h + 0.56, 0);
      m.cintura(cadera, talle);
      m.torso(talle, base);
      m.hombros(P(pecho - 0.155, h + 0.44, 0), P(pecho + 0.155, h + 0.44, 0));
      m.cuello(base, nuca);

      m.cabeza.position.copy(P(pecho * 0.6, h + 0.71, 0));
      const mirada = activo * Math.sin(pulso * Math.PI / 4) * 0.12;
      m.cabeza.quaternion.copy(giroQ)
        .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.04, mirada, -cad * 1.2)));
      m.melena.rotation.z = -cad * 2;

      // Piernas. s = +1 pierna izquierda, -1 derecha.
      // Él lidera con su izquierda y ella con su derecha (espejo).
      [1, -1].forEach((s, j) => {
        const paso = (s === signo) ? a : b;
        const desplazado = THREE.MathUtils.lerp(ANCHO * s * signo, paso.x - centro, activo);
        const x = desplazado * signo;
        const vuelta = i === 1 ? suelto * Math.sin(giro * 2 + s) * 0.03 : 0;
        const alza = activo * paso.y + Math.max(0, vuelta);
        const punta = activo && paso.toque ? suave(f) * 0.05 : 0;
        const origen = P(cad + s * 0.085, h - 0.02, 0);
        const tobillo = P(x, 0.075 + alza + punta, 0.02);
        const rodilla = doblar(origen, tobillo, 0.43 * c.alto, 0.43 * c.alto, V(s * 0.1, 0, 1).applyQuaternion(giroQ));
        m.piernas[j].muslo(origen, rodilla.medio);
        m.piernas[j].espinilla(rodilla.medio, rodilla.fin);
        m.piernas[j].pie(P(x, 0.055 + alza + punta, -0.015), P(x + s * 0.012, 0.045 + alza, 0.135));
      });

      // Brazos en posición cerrada; se sueltan durante la vuelta.
      const otro = cuerpos[1 - i];
      let destinos;
      if (i === 0) {
        const espalda = otro.P(otro.cad * 0.25 + 0.06, otro.h + 0.34, -0.12);
        const libre = P(pecho - 0.3, h + 0.08, 0.2);
        destinos = [manoAlta, espalda.lerp(libre, suelto)];
      } else {
        const hombroEl = otro.P(otro.cad * 0.25 - 0.14, otro.h + 0.49, 0.03);
        const libre = P(pecho + 0.36, h + 0.3, 0.14);
        destinos = [hombroEl.lerp(libre, suelto), manoAlta];
      }

      [1, -1].forEach((s, j) => {
        const hombro = P(pecho + s * 0.185, h + 0.43, 0);
        const codoHacia = V(s, -0.8, -0.2).applyQuaternion(giroQ);
        const codo = doblar(hombro, destinos[j], 0.29 * c.alto, 0.28 * c.alto, codoHacia);
        m.brazos[j].brazo(hombro, codo.medio);
        m.brazos[j].antebrazo(codo.medio, codo.fin);
        m.brazos[j].mano.position.copy(codo.fin);
      });

      if (m.falda) {
        m.falda.position.copy(cadera);
        const vuelo = 1 + suelto * 0.45 + activo * golpeCadera * 0.12;
        m.falda.scale.set(vuelo, c.alto, vuelo);
        m.falda.quaternion.copy(giroQ)
          .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -cad * 1.6 * signo)));
      }
    });

    // De perfil, para que se les vean las caras; se mecen despacio.
    grupo.rotation.y = -1.25 + activo * Math.sin(pulso * Math.PI / 32) * 0.4;
  }

  return { grupo, animar };
}
