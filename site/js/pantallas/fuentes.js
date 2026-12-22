/* Confiabilidad de las fuentes: el semáforo del auditor (scripts/auditoria.py). Para poder creer en los datos: qué
   fuente es oficial, cuál se controla contra otra, cuál falló, corrigió datos viejos o dio un salto raro. */
import { el, poner, numero } from "../util.js";
import { json } from "../datos.js";
import { datosDe, PAIS } from "../pais.js";

const COLOR = { verde: "Sin problemas", amarillo: "Con advertencias", rojo: "No confiar por ahora" };

export async function pantallaFuentes(contenedor, r) {
  const a = await json(datosDe("auditoria.json"));
  const nombre = (id) => r.indicadores.find((i) => i.id === id)?.nombre.replace(/ \(.*?\)/g, "") || id;
  poner(contenedor,
    el("div", { class: "cabecera-pantalla" }, el("h1", { class: "titulo-pantalla" }, "¿Se puede ", el("em", { text: "creer?" }))),
    el("p", { class: "nota", text: "En cada actualización la app controla sus fuentes: compara lo que no es oficial contra otra fuente independiente, marca los datos que saltaron mucho más de lo habitual, cuenta cuántos datos viejos corrigió cada fuente y revisa lo que se carga a mano. Un dato dudoso no se borra: aparece como \"a confirmar\"." }));
  poner(contenedor, el("a", { class: "rb-enlace", href: "#/robot" }, "🤖 ", el("b", { text: "Cómo anda el robot" }), " · si trajo los datos hoy, qué falló y qué está demorado"));
  if (!a) { poner(contenedor, el("p", { class: "vacio", text: "Todavía no corrió el control de fuentes." })); return; }

  if (a.en_prueba && PAIS.enPrueba) poner(contenedor, el("p", { class: "aviso fijo", text: a.corridas < 6
    ? `${PAIS.nombre} está en prueba: sale sola cuando el control de fuentes junte 6 controles (lleva ${a.corridas}; se suman dos por día) sin ninguna fuente en rojo.`
    : `${PAIS.nombre} está en prueba: hay una fuente en rojo. Sale sola cuando se arregle.` }));

  const dudosos = Object.entries(a.a_confirmar || {});
  poner(contenedor, el("section", { class: "bloque" },
    el("h2", { text: dudosos.length ? `${dudosos.length} ${dudosos.length === 1 ? "dato a confirmar" : "datos a confirmar"}` : "Ningún dato a confirmar hoy" }),
    ...dudosos.map(([id, motivo]) => el("a", { class: "fuente-dudoso", href: `#/indicador/${id}` }, el("b", { text: nombre(id) }), el("span", { text: motivo })))));

  const tono = (p) => (p >= 8 ? "verde" : p >= 5 ? "amarillo" : "rojo");
  const medio = (x) => numero(x, Number.isInteger(x) ? 0 : 1);
  const tipo = (f) => (f.alternativa ? "alternativa" : f.oficial ? "oficial" : f.privada ? "privada seria" : "no oficial");
  /** Una fuente: una fila con el semáforo, el nombre y su nota; tocándola se abre todo lo que hay que saber de ella. */
  const fila = (f) => el("details", { class: `fuente-fila ${f.color}` },
    el("summary", {},
      el("i", { class: `semaforo ${f.color}`, title: COLOR[f.color] }),
      el("span", { class: "fuente-fila-nombre" }, el("b", { text: f.nombre }), el("small", { text: `${tipo(f)}${f.manual ? " · carga a mano" : ""} · ${COLOR[f.color].toLowerCase()}` })),
      f.puntaje ? el("span", { class: `fuente-puntaje ${tono(f.puntaje)}`, title: "Confiabilidad del 1 al 10" }, el("b", { text: String(f.puntaje) }), "/10") : null,
      el("span", { class: "fuente-fila-flecha", "aria-hidden": "true", text: "›" })),
    el("div", { class: "fuente-fila-cuerpo" },
      f.nota ? el("p", { class: "fuente-que-es", text: f.nota }) : null,
      f.puntaje ? el("div", { class: "fuente-cal" },
        el("p", {}, el("b", { text: `Credibilidad ${medio(f.credibilidad.puntos)} de 5. ` }), f.credibilidad.porque),
        el("p", {}, el("b", { text: `Datos ${medio(f.datos.puntos)} de 5. ` }), f.datos.porque)) : null,
      f.indicadores.length ? el("p", { class: "fuente-ind" }, el("b", { text: "Datos que da en la app: " }), f.indicadores.map(nombre).join(" · ")) : null,
      f.alternativa_de?.length ? el("p", { class: "fuente-ind" }, el("b", { text: "Tapa el INDEC intervenido (2007-2015) en: " }), f.alternativa_de.map(nombre).join(" · ")) : null,
      el("p", { class: "fuente-sub" }, el("b", { text: "Lo que vio el control" })),
      el("ul", {}, f.motivos.map((m) => el("li", { text: m }))),
      ...Object.entries(f.contrastes || {}).map(([id, lista]) => el("p", { class: "fuente-contraste" },
        el("b", { text: `${nombre(id)} contra otras fuentes: ` }),
        lista.map((x) => x.error ? `${x.fuente}: no respondió` : x.nota ? `${x.fuente}: ${x.nota}`
          : x.tipo === "serie" ? `${x.fuente} ${numero(x.otro, 1)} (nuestro ${numero(x.propio, 1)}): distancia ${x.brecha >= 0 ? "+" : "−"}${numero(Math.abs(x.brecha), 1)}, lo habitual entre ${numero(x.habitual[0], 1)} y ${numero(x.habitual[1], 1)} ${x.ok ? "✓" : "✗ se separó"}`
          : `${x.fuente} ${numero(x.otro, x.otro < 100 ? 2 : 0)} (nuestro ${numero(x.propio, x.propio < 100 ? 2 : 0)}, diferencia ${numero(x.dif_pct, 1)}%) ${x.ok ? "✓" : "✗"}`).join(" · "))),
      f.sitio ? el("a", { class: "fuente-sitio", href: f.sitio, target: "_blank", rel: "noopener" }, "Ir al sitio de la fuente ↗") : null));
  // De la más confiable a la menos (a igual nota, por nombre); las alternativas, con las demás
  const ordenadas = [...a.fuentes].sort((x, y) => (y.puntaje || 0) - (x.puntaje || 0) || x.nombre.localeCompare(y.nombre));
  poner(contenedor, el("section", { class: "bloque" },
    el("h2", { text: `Las ${ordenadas.length} fuentes` }),
    el("p", { class: "sub", text: "Cada una con su nota del 1 al 10: la mitad es credibilidad (quién la hace, si es independiente, si fue intervenida) y la otra mitad sale de los controles de sus datos. Tocá una para ver todo." }),
    el("p", { class: "sub", text: a.corridas ? `Controles de los últimos ${a.dias} días · ${a.corridas} ${a.corridas === 1 ? "control guardado" : "controles guardados"} (se suman dos por día).` : "Los controles se empiezan a guardar con la próxima actualización." }),
    el("div", { class: "fuente-lista" }, ordenadas.map(fila)),
    ordenadas.some((f) => f.alternativa) ? el("p", { class: "sub", text: "Alternativa: de 2007 a 2015 el INDEC estuvo intervenido; para no dejar esos años en blanco, la app usa otras fuentes oficiales que no lo estuvieron, elegidas midiendo cuánto se parecieron al INDEC cuando volvió a ser confiable." }) : null),
    a.manual ? el("p", { class: "nota", text: `Carga a mano controlada: ${a.manual.texto}` }) : null);
}
