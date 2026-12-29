// Reproductor oficial de YouTube (IFrame Player API). El video debe quedar visible.

// Acepta enlaces de youtube.com, youtu.be, music.youtube.com, shorts, o solo el ID.
export function idDeYouTube(texto) {
  const t = (texto ?? '').trim();
  const valido = (id) => (/^[\w-]{11}$/.test(id ?? '') ? id : null);
  if (valido(t)) return t;
  try {
    const u = new URL(t);
    const sitio = u.hostname.replace(/^(www|m|music)\./, '');
    if (sitio === 'youtu.be') return valido(u.pathname.slice(1));
    if (sitio !== 'youtube.com') return null;
    return valido(u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1]);
  } catch {
    return null;
  }
}

export function crearVideo(videoId, elemento, { inicio, fin }, avisos) {
  let player;
  let listo = false;
  let permitido = false; // solo suena después de que digan que sí
  let reloj = 0;
  let ultimo = 0;
  let espera;

  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player(elemento, {
      width: '100%',
      height: '100%',
      videoId,
      playerVars: { playsinline: 1, rel: 0, start: Math.floor(inicio) },
      events: {
        onReady: () => {
          listo = true;
          if (permitido) player.playVideo();
          // Al llegar al final elegido, regresa al inicio.
          if (fin) setInterval(() => {
            if (player.getPlayerState() === YT.PlayerState.PLAYING && player.getCurrentTime() >= fin) {
              player.seekTo(inicio, true);
            }
          }, 250);
        },
        onStateChange: ({ data }) => {
          const E = YT.PlayerState;
          if (data === E.BUFFERING) return;
          if (data === E.PLAYING) {
            if (!permitido) return player.pauseVideo();
            clearTimeout(espera);
          }
          if (data === E.ENDED && permitido) {
            player.seekTo(inicio, true);
            player.playVideo();
            return;
          }
          avisos.sonando(data === E.PLAYING);
        },
        onError: () => { clearTimeout(espera); avisos.fallo(); },
        onAutoplayBlocked: () => avisos.bloqueado(),
      },
    });
  };
  const script = document.createElement('script');
  script.src = 'https://www.youtube.com/iframe_api';
  script.onerror = () => avisos.fallo();
  document.head.append(script);

  return {
    tocar() {
      permitido = true;
      if (listo) player.playVideo();
      clearTimeout(espera);
      espera = setTimeout(() => avisos.bloqueado(), 4000);
    },
    pausar() {
      clearTimeout(espera);
      if (listo) player.pauseVideo();
    },
    detener() {
      permitido = false;
      this.pausar();
    },
    // YouTube actualiza el tiempo a saltos; aquí se suaviza para que el baile no tiemble.
    tiempo() {
      if (!listo || !player.getCurrentTime) return 0;
      const ahora = performance.now() / 1000;
      const dt = Math.min(ahora - ultimo, 0.1);
      ultimo = ahora;
      const real = player.getCurrentTime() || 0;
      if (player.getPlayerState() !== YT.PlayerState.PLAYING) return (reloj = real);
      reloj += dt;
      const error = real - reloj;
      reloj = Math.abs(error) > 0.35 ? real : reloj + error * 0.05;
      return reloj;
    },
  };
}
