/* Mis avisos: "avisame cuando el dólar blue pase de 1.800" (umbral) o "avisame el día que sale la inflación" (sale).
   Se guardan en el almacenamiento de la app (Cache "avisos"), donde también los lee el service worker para avisar
   con la app cerrada (sw.js, revisarMisAvisos). Al abrir la app se revisan en el momento. */
import { cumpleAviso } from "./analitica.js";
import { numero } from "./util.js";

const CLAVE = "./__mis-avisos__";
const caja = () => caches.open("avisos");

export async function leerAvisos({ estricto = false } = {}) {
  try { const r = await (await caja()).match(CLAVE); return r ? await r.json() : []; }
  catch (e) { if (estricto) throw e; return []; } // para escribir, una lectura fallida no puede terminar borrando la lista
}
async function guardar(lista) { await (await caja()).put(CLAVE, new Response(JSON.stringify(lista))); }

export async function agregarAviso(aviso) {
  const lista = await leerAvisos({ estricto: true });
  lista.push({ id: `${Date.now()}-${Math.round(Math.random() * 1e6)}`, creado: new Date().toISOString(), ...aviso });
  await guardar(lista);
  return lista;
}
export async function quitarAviso(id) { const lista = (await leerAvisos({ estricto: true })).filter((a) => a.id !== id); await guardar(lista); return lista; }

/** Pide permiso y que el celular revise de vez en cuando (aparte de los de buenas noticias). Devuelve un texto. */
export async function activarMisAvisos() {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return "Este navegador no permite avisos: los vas a ver al abrir la app.";
  const permiso = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permiso !== "granted") return "Sin permiso para avisos: los vas a ver solo al abrir la app.";
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((ok) => setTimeout(() => ok(null), 3000))]);
  if (!reg) return "Listo: te aviso al abrir la app.";
  try {
    if ("periodicSync" in reg) { await reg.periodicSync.register("mis-avisos", { minInterval: 6 * 60 * 60 * 1000 }); return "Listo: te aviso aunque la app esté cerrada (el celular revisa más o menos una vez por día)."; }
  } catch { /* la app no está instalada */ }
  return "Listo, pero este celular no revisa con la app cerrada: te aviso al abrirla.";
}

/** Al abrir la app: los avisos de este país que se cumplieron (y no se avisaron) y lo que sale hoy. Los marca avisados. */
export async function avisosParaMostrar(r, pais, hoy = new Date()) {
  const lista = await leerAvisos({ estricto: true });
  const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  const mostrar = [];
  for (const a of lista) {
    if (a.pais !== pais || a.avisado) continue;
    if (a.tipo === "umbral") {
      const ind = r.indicadores.find((i) => i.id === a.ind), v = ind?.estado?.ultimo_valor;
      if (cumpleAviso(a.condicion, a.valor, v)) { mostrar.push({ texto: `${a.nombre} ${a.condicion === "sube" ? "pasó de" : "bajó de"} ${a.valorTexto}: ahora está en ${numero(v, ind.decimales ?? 1)} ${ind.unidad}.`, href: `#/indicador/${a.ind}` }); a.avisado = hoyIso; }
    } else if (a.tipo === "sale" && a.fecha === hoyIso) {
      mostrar.push({ texto: `Hoy ${a.hora ? `a las ${a.hora.replace(":00", "")} h ` : ""}sale ${a.nombre}.`, href: a.href }); a.avisado = hoyIso;
    }
  }
  // Los "sale" que ya pasaron se borran solos
  const vigentes = lista.filter((a) => !(a.tipo === "sale" && a.fecha < hoyIso));
  if (mostrar.length || vigentes.length !== lista.length) await guardar(vigentes);
  return mostrar;
}
