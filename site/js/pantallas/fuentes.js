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
  const ficha = (f) => el("article", { class: `fuente-ficha ${f.color}` },
      el("header", {},
        el("i", { class: `semaforo ${f.color}`, title: COLOR[f.color] }),
        el("b", { text: f.nombre }),
        el("span", { class: "etiquetas" },
          el("span", { class: `etiqueta ${f.oficial || f.privada ? "si" : "no"}`, text: f.oficial ? "oficial" : f.privada ? "privada seria" : "no oficial" }),
          f.manual ? el("span", { class: "etiqueta", text: "carga a mano" }) : null),
        f.puntaje ? el("span", { class: `fuente-puntaje ${tono(f.puntaje)}`, title: "Confiabilidad del 1 al 10" }, el("b", { text: String(f.puntaje) }), "/10") : null),
      f.puntaje ? el("div", { class: "fuente-cal" },
        el("p", {}, el("b", { text: `Credibilidad ${medio(f.credibilidad.puntos)} de 5. ` }), f.credibilidad.porque),
        el("p", {}, el("b", { text: `Datos ${medio(f.datos.puntos)} de 5. ` }), f.datos.porque)) : null,
      f.indicadores.length ? el("p", { class: "fuente-ind", text: f.indicadores.map(nombre).join(" · ") }) : null,
      f.alternativa_de?.length ? el("p", { class: "fuente-ind" }, el("b", { text: "Tapa el INDEC intervenido (2007-2015) en: " }), f.alternativa_de.map(nombre).join(" · ")) : null,
      el("ul", {}, f.motivos.map((m) => el("li", { text: m }))),
      ...Object.entries(f.contrastes || {}).map(([id, lista]) => el("p", { class: "fuente-contraste" },
        el("b", { text: `${nombre(id)} contra otras fuentes: ` }),
        lista.map((x) => x.error ? `${x.fuente}: no respondió` : x.nota ? `${x.fuente}: ${x.nota}`
          : x.tipo === "serie" ? `${x.fuente} ${numero(x.otro, 1)} (nuestro ${numero(x.propio, 1)}): distancia ${x.brecha >= 0 ? "+" : "−"}${numero(Math.abs(x.brecha), 1)}, lo habitual entre ${numero(x.habitual[0], 1)} y ${numero(x.habitual[1], 1)} ${x.ok ? "✓" : "✗ se separó"}`
          : `${x.fuente} ${numero(x.otro, x.otro < 100 ? 2 : 0)} (nuestro ${numero(x.propio, x.propio < 100 ? 2 : 0)}, diferencia ${numero(x.dif_pct, 1)}%) ${x.ok ? "✓" : "✗"}`).join(" · "))),
      f.nota ? el("p", { class: "fuente-nota", text: f.nota }) : null);
  const alternativas = a.fuentes.filter((f) => f.alternativa);
  poner(contenedor, el("section", { class: "bloque" },
    el("h2", { text: "Fuentes" }),
    el("p", { class: "sub", text: "Cada fuente tiene una nota del 1 al 10: la mitad es credibilidad (quién la hace, si es independiente, si fue intervenida) y la otra mitad sale de los controles de sus datos." }),
    el("p", { class: "sub", text: a.corridas ? `Últimos ${a.dias} días · ${a.corridas} ${a.corridas === 1 ? "control guardado" : "controles guardados"} (se suman dos por día)` : "Los controles se empiezan a guardar con la próxima actualización automática (dos por día)." }),
    ...a.fuentes.filter((f) => !f.alternativa).map(ficha)),
    alternativas.length ? el("section", { class: "bloque" }, el("h2", { text: "Fuentes alternativas" }),
      el("p", { class: "sub", text: "De 2007 a 2015 el INDEC estuvo intervenido. Para no dejar esos años en blanco, la app usa otras fuentes oficiales que no lo estuvieron, elegidas midiendo cuánto se parecieron al INDEC cuando volvió a ser confiable." }),
      ...alternativas.map(ficha)) : null,
    a.manual ? el("p", { class: "nota", text: `Carga a mano controlada: ${a.manual.texto}` }) : null);
}
