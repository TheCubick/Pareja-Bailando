// El enlace corto lleva los datos después del #, separados por ~ y en este orden:
//   c#Ana~Luis~idDelVideo~segundoInicial~segundoFinal
const nombre = (texto) => encodeURIComponent(texto.replaceAll('~', ' ').trim().replace(/\s+/g, '_'));

export function empaquetar({ para, de, yt, inicio, fin }) {
  return [nombre(para), nombre(de), yt, inicio, fin].join('~').replace(/~+$/, '');
}

export function leer(hash) {
  const [para = '', de = '', yt = '', inicio = '', fin = ''] = hash.slice(1).split('~');
  const texto = (t) => {
    try {
      return decodeURIComponent(t).replaceAll('_', ' ').slice(0, 40);
    } catch {
      return ''; // enlace mal copiado
    }
  };
  return { para: texto(para), de: texto(de), yt, inicio, fin };
}
