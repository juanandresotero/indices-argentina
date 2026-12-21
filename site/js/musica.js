/* La música del Noticiero Veleta, hecha en el momento con el sintetizador del navegador (Web Audio): sin archivos,
   no pesa nada. Una base corta que se repite: acordes suaves, un arpegio y un pulso de bombo. El ánimo cambia con la
   semana: mayor y luminosa si vino bien, menor si vino mal, neutra si vino pareja. Arranca con el toque que abre la
   historia (los navegadores no dejan sonar nada sin un toque) y se apaga al salir. */

let ctx = null, salida = null, reloj = null, proximo = 0, paso = 0;
const NOTA = (n) => 440 * 2 ** ((n - 69) / 12); // número MIDI → frecuencia

// Progresiones (acordes como notas MIDI) y escala del arpegio, según cómo vino la semana
const ANIMOS = {
  bueno: { bpm: 104, acordes: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]] },   // Do Sol Lam Fa
  malo: { bpm: 88, acordes: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]] },     // Lam Fa Do Sol
  neutro: { bpm: 96, acordes: [[60, 64, 67], [53, 57, 60], [57, 60, 64], [55, 59, 62]] },   // Do Fa Lam Sol
};

function tono(frec, cuando, dura, { tipo = "sine", volumen = 0.1, ataque = 0.02, filtro = 0 } = {}, destino = salida) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.value = frec;
  g.gain.setValueAtTime(0, cuando);
  g.gain.linearRampToValueAtTime(volumen, cuando + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, cuando + dura);
  let ultimo = g;
  if (filtro) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = filtro; g.connect(f); ultimo = f; }
  o.connect(g); ultimo.connect(destino);
  o.start(cuando); o.stop(cuando + dura + 0.05);
}

function bombo(cuando, destino = salida) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(120, cuando); o.frequency.exponentialRampToValueAtTime(42, cuando + 0.18);
  g.gain.setValueAtTime(0.22, cuando); g.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.25);
  o.connect(g); g.connect(destino); o.start(cuando); o.stop(cuando + 0.3);
}

/** Ruido filtrado que barre de grave a agudo: el "whoosh" con que entra cada noticia. */
function soplo(cuando, destino) {
  const largo = 0.45, buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * largo), ctx.sampleRate), datos = buffer.getChannelData(0);
  for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
  const fuente = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  fuente.buffer = buffer; f.type = "bandpass"; f.Q.value = 1.2;
  f.frequency.setValueAtTime(300, cuando); f.frequency.exponentialRampToValueAtTime(3800, cuando + largo);
  g.gain.setValueAtTime(0.0001, cuando); g.gain.exponentialRampToValueAtTime(0.16, cuando + largo * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, cuando + largo);
  fuente.connect(f); f.connect(g); g.connect(destino); fuente.start(cuando); fuente.stop(cuando + largo + 0.05);
}

/** Los sonidos del noticiero, cortos y aparte de la música: "cortina" (la fanfarria de apertura), "barrido" (entra una
    noticia), "urgente" (último momento) y "cierre". */
export function efecto(tipo) {
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A || !tipo) return;
  ctx ??= new A();
  ctx.resume?.();
  const bus = ctx.createGain(), t = ctx.currentTime + 0.03;
  bus.gain.value = 0.6; bus.connect(ctx.destination);
  setTimeout(() => bus.disconnect(), 4500);
  const nota = (n, cuando, dura, opciones) => tono(NOTA(n), t + cuando, dura, opciones, bus);
  if (tipo === "cortina") { // un arpegio que sube y un acorde que queda, con dos golpes
    [55, 60, 64, 67, 72].forEach((n, i) => nota(n, i * 0.13, 0.5, { tipo: "sawtooth", volumen: 0.07, filtro: 1900 }));
    [60, 64, 67, 72].forEach((n) => nota(n, 0.75, 1.7, { tipo: "sawtooth", volumen: 0.055, ataque: 0.03, filtro: 1500 }));
    bombo(t, bus); bombo(t + 0.75, bus);
  } else if (tipo === "barrido") { soplo(t, bus); bombo(t + 0.22, bus); }
  else if (tipo === "urgente") { [81, 76, 81].forEach((n, i) => nota(n, i * 0.16, 0.13, { tipo: "square", volumen: 0.05, filtro: 2600 })); soplo(t + 0.4, bus); }
  else if (tipo === "cierre") [60, 64, 67, 72].forEach((n, i) => nota(n, i * 0.09, 1.6, { tipo: "triangle", volumen: 0.07, ataque: 0.04, filtro: 1800 }));
}

/** Empieza (o retoma) la música con el ánimo de las noticias: "bueno", "malo" o "neutro". Con locutor va más bajita. */
export function sonar(animo = "neutro", volumen = 0.55) {
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  ctx ??= new A();
  ctx.resume?.();
  callar(true);
  salida = ctx.createGain();
  salida.gain.setValueAtTime(0, ctx.currentTime);
  salida.gain.linearRampToValueAtTime(volumen, ctx.currentTime + 1.5);
  salida.connect(ctx.destination);
  const { bpm, acordes } = ANIMOS[animo] || ANIMOS.neutro, pulso = 60 / bpm;
  proximo = ctx.currentTime + 0.1; paso = 0;
  // Se programa un poco adelante cada 50 ms (así no se corta aunque el teléfono esté ocupado)
  reloj = setInterval(() => {
    while (proximo < ctx.currentTime + 0.25) {
      const compas = Math.floor(paso / 8) % acordes.length, acorde = acordes[compas], octavo = paso % 8;
      if (octavo === 0) for (const n of acorde) tono(NOTA(n - 12), proximo, pulso * 4.2, { tipo: "triangle", volumen: 0.035, ataque: 0.4, filtro: 900 });
      tono(NOTA(acorde[octavo % 3] + (octavo >= 4 ? 12 : 0)), proximo, pulso * 0.9, { tipo: "sine", volumen: 0.05, filtro: 2400 });
      if (octavo === 0 || octavo === 4) bombo(proximo);
      proximo += pulso / 2; paso++;
    }
  }, 50);
}

/** Apaga la música (con un fundido corto). */
export function callar(ya = false) {
  clearInterval(reloj); reloj = null;
  if (salida && ctx) {
    const s = salida; salida = null;
    s.gain.cancelScheduledValues(ctx.currentTime);
    s.gain.setValueAtTime(s.gain.value, ctx.currentTime);
    s.gain.linearRampToValueAtTime(0, ctx.currentTime + (ya ? 0.05 : 0.8));
    setTimeout(() => s.disconnect(), ya ? 100 : 900);
  }
}

export const musicaPrendida = () => { try { return localStorage.getItem("vuelo-musica") !== "no"; } catch { return true; } };
export const guardarMusica = (si) => { try { localStorage.setItem("vuelo-musica", si ? "si" : "no"); } catch { /* sin almacenamiento */ } };
