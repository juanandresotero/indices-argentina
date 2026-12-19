/* Avisos de buenas noticias: permiso, registro de la revisión periódica y numerito en el ícono. */
const registro = () => navigator.serviceWorker?.ready;

export const avisosPosibles = () => "Notification" in window && "serviceWorker" in navigator;
export async function revisionConAppCerrada() {
  const reg = await registro();
  return Boolean(reg && "periodicSync" in reg);
}

/** Activa: pide permiso, guarda cómo está todo hoy y pide al celular que revise de vez en cuando. Devuelve un texto de resultado. */
export async function activarAvisos() {
  if (!avisosPosibles()) return "Este navegador no permite avisos.";
  const permiso = await Notification.requestPermission();
  if (permiso !== "granted") return "No diste permiso para avisos. Se puede cambiar en la configuración del celular.";
  const reg = await registro();
  reg.active?.postMessage("empezar-avisos");
  if (!("periodicSync" in reg)) return "Listo, pero este navegador no revisa con la app cerrada: vas a ver el numerito al abrirla.";
  try {
    await reg.periodicSync.register("buenas-noticias", { minInterval: 12 * 60 * 60 * 1000 });
    return "Listo: el celular va a revisar más o menos una vez por día y te avisa si hay muy buenas noticias.";
  } catch {
    return "Listo, pero el celular no dejó programar la revisión (pasa si la app no está instalada). Vas a ver el numerito al abrirla.";
  }
}
export async function desactivarAvisos() {
  const reg = await registro();
  try { await reg?.periodicSync?.unregister("buenas-noticias"); } catch { /* nada */ }
}
export async function probarAviso() {
  if (Notification.permission !== "granted") return "Primero activá los avisos.";
  (await registro())?.active?.postMessage("probar-aviso");
  return "Mandé un aviso de prueba.";
}
/** Numerito en el ícono de la app (donde el celular lo permite). */
export function ponerNumerito(n) {
  if (!("setAppBadge" in navigator)) return;
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}
