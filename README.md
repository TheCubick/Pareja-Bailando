# Pareja Bailando 💃🕺

Una carta que se abre, pregunta **"¿Bailas conmigo?"** y, al decir que sí, pone a una pareja en 3D a bailar bachata frente al atardecer, con fuegos artificiales.

Este es un proyecto creado con Claude, por si algún día alguien quiera dedicar esta página.

## Cómo dedicarla

1. Abre la página de inicio.
2. Escribe para quién es y, si quieres, de parte de quién.
3. Si quieres otra canción, pega el enlace de YouTube y elige en qué momento empieza y termina (`minuto:segundo`).
4. Dale a **Crear mi carta**, copia el enlace y envíaselo.

No hay que tocar código: todo va dentro del enlace, así que no se usa base de datos.

## Probarla en tu computadora

No hay nada que instalar ni compilar. Solo hace falta un servidor local (abrir el archivo con doble clic no funciona) e internet:

```bash
git clone https://github.com/TheCubick/Pareja-Bailando.git
cd Pareja-Bailando
python -m http.server 5178
```

Luego abre <http://localhost:5178>.

## Publicarla

Es un sitio estático. En [Vercel](https://vercel.com/new), importa el repositorio y dale a **Deploy**, sin cambiar nada.

El enlace corto de la versión publicada (`/c#...`) depende de `cleanUrls` en `vercel.json`. En otro servicio hay que configurar algo equivalente.

## Personalizar

| Qué | Dónde |
| --- | --- |
| Mensaje de la carta y frases del baile | `js/personaliza.js` |
| Canción por defecto, tramo y ritmo | `js/musica.js` |
| Colores y diseño | `estilo.css` |
| La pareja y sus pasos | `js/pareja.js` |

La pareja se mueve a 128 pulsos por minuto. Con una canción de otro ritmo puede bailar fuera de compás.

## Hecha con

HTML, CSS y JavaScript, [Three.js](https://threejs.org/) para la pareja y el reproductor oficial de YouTube para la música. Si un video no se puede reproducir, suena una bachata generada en el navegador.
