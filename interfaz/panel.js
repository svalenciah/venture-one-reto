"use strict";

const byId = id => document.getElementById(id);
const data = JSON.parse(byId("datos").textContent);
const numberFormat = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });
const percentFormat = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const number = value => value == null ? "—" : numberFormat.format(value);
const area = value => value == null ? "—" : `${number(value)} m²`;
const distance = value => value == null ? "—" : `${number(value)} m`;
const percent = value => value == null ? "—" : `${percentFormat.format(value)} %`;
const signedPercent = value => value == null ? "—" : `${value > 0 ? "+" : ""}${percent(value)}`;
const escapeHtml = value => String(value ?? "—").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const labels = {
  buenos_aires_el_salvador: "Buenos Aires – El Salvador",
  castellana_laureles: "Castellana – Laureles",
  ditaires_itagui: "Ditaires – Itagüí",
  medellin: "Medellín", itagui: "Itagüí", envigado: "Envigado",
  remodelado: "Remodelado", habitable: "Habitable", por_remodelar: "Por remodelar",
  sin_clasificar: "Sin clasificar", alta: "Alta", media: "Media", baja: "Baja",
  estado_sin_clasificar: "Estado sin clasificar", sin_area: "Sin área", sin_precio: "Sin precio",
  precio_m2_fuera_de_rango: "Precio/m² fuera de rango", tipo_precio_no_aceptado: "Tipo de precio no aceptado",
  pendiente_capa: "Pendiente de capa", no_disponible: "Sin cobertura", fuera_de_capa: "Fuera de capa",
  encontrado: "Encontrado", fecha_publicacion_comparables: "Fecha de publicación de comparables",
  precios_de_cierre: "Precios de cierre", coordenadas_exactas: "Coordenadas exactas",
  direccion: "Dirección", educacion: "Educación", salud: "Salud", parques: "Parques",
  abastecimiento: "Abastecimiento", seguridad: "Seguridad", cultura: "Cultura",
  tranvia: "Tranvía", metro: "Metro", metrocable: "Metrocable", barrio: "Barrio", cruce: "Cruce de vías",
  pedido: "Precio pedido", cierre: "Precio de cierre",
};
const label = value => value ? labels[value] || value.replaceAll("_", " ") : "—";
const name = value => escapeHtml(label(value));
const normalized = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const confidence = level => `<span class="badge ${escapeHtml(level)}">${name(level)}</span>`;
const breach = value => `<span class="badge ${value > 0 ? "positiva" : value < 0 ? "negativa" : ""}">${signedPercent(value)}</span>`;
const fact = (title, value) => `<div><dt>${escapeHtml(title)}</dt><dd>${value}</dd></div>`;

function loadOptions(id, rows, field) {
  const values = [...new Set(rows.map(row => row[field]).filter(Boolean))];
  values.sort((a, b) => label(a).localeCompare(label(b), "es"));
  const select = byId(id);
  select.add(new Option("Todos", ""));
  for (const value of values) select.add(new Option(label(value), value));
}

function matches(id, value) {
  const selected = byId(id).value;
  return !selected || selected === value;
}

function renderRanking() {
  const selection = byId("brecha-ranking").value;
  const rows = data.ranking.filter(row => {
    const state = row.brecha_pct == null ? "sin_referencia" : row.brecha_pct > 0 ? "positiva" : "no_positiva";
    return matches("zona-ranking", row.zona) && matches("estado-ranking", row.estado)
      && matches("confianza-ranking", row.confianza) && (!selection || selection === state);
  });
  byId("conteo-ranking").textContent = `${rows.length} de ${data.ranking.length} inmuebles`;
  byId("filas-ranking").innerHTML = rows.map(row => `<tr>
    <td><button type="button" class="link-button" data-property="${escapeHtml(row.id_inmueble)}"${row.id_inmueble ? "" : " disabled"}>${escapeHtml(row.id_inmueble)}</button>
      <span class="sub">${name(row.zona)} · ${area(row.area_m2)}</span></td>
    <td>${name(row.estado)}</td><td class="number">${number(row.precio_anuncio_cop)}</td>
    <td class="number">${number(row.precio_m2_cop)}</td><td class="number">${number(row.mediana_m2_cop)}</td>
    <td class="number">${breach(row.brecha_pct)}</td><td class="number">${number(row.comparables)}</td>
    <td>${confidence(row.confianza)}</td>
  </tr>`).join("") || '<tr><td colspan="8">Ningún inmueble coincide con los filtros.</td></tr>';
}

function renderCatalog() {
  const search = normalized(byId("buscar-anuncio").value.trim());
  const rows = data.anuncios.filter(row => matches("zona-anuncio", row.zona)
    && matches("estado-anuncio", row.estado)
    && matches("validez-anuncio", row.apto_comparable ? "si" : "no")
    && normalized([row.barrio, row.fuente, ...row.ids_agrupados, ...row.origenes_agrupados].join(" ")).includes(search));
  byId("conteo-anuncios").textContent = `${rows.length} de ${data.anuncios.length} anuncios`;
  byId("filas-anuncios").innerHTML = rows.map(row => `<tr>
    <td>${escapeHtml(row.barrio || row.municipio)}<span class="sub">${name(row.zona)}</span></td>
    <td>${name(row.fuente)}<span class="sub">${escapeHtml(row.id_anuncio || "—")}</span></td>
    <td>${name(row.estado)}<span class="sub">${escapeHtml(row.estado_original || "Sin texto original")}</span></td>
    <td class="number">${area(row.area_m2)}</td><td class="number">${number(row.precio)}</td>
    <td class="number">${number(row.precio_m2)}</td>
    <td>${row.apto_comparable ? "Apto" : name(row.motivo_invalido)}</td>
    <td>${escapeHtml(row.origen)}<span class="sub">${row.origenes_agrupados.length > 1
      ? `${row.origenes_agrupados.length} filas agrupadas` : ""}</span></td>
  </tr>`).join("") || '<tr><td colspan="8">Ningún anuncio coincide con los filtros.</td></tr>';
}

function openFicha(id) {
  const row = data.ranking.find(item => item.id_inmueble === id);
  const { inmueble, mercado, entorno, norma, calidad_datos_zona: calidad, datos_faltantes: faltantes } = data.fichas[id];
  const comparables = mercado.comparables;
  const stats = mercado.precio_m2;
  const station = entorno.estacion_mas_cercana;
  const coordinates = inmueble.coordenadas;
  const prices = [row.precio_m2_cop, row.mediana_m2_cop];
  const maxPrice = Math.max(1, ...prices);
  const bars = prices.map((price, index) => {
    if (price == null) return "";
    const title = index === 0 ? "Precio del inmueble" : "Mediana comparable";
    return `<span>${title}</span><progress aria-label="${title} por m²: ${number(price)} COP" value="${price}" max="${maxPrice}"></progress>`;
  }).join("");
  const comparableRows = comparables.map(a => `<tr><td>${name(a.fuente)}<span class="sub">${escapeHtml(a.origen)}</span></td>
    <td class="number">${area(a.area_m2)}</td><td class="number">${number(a.precio)}</td>
    <td class="number">${number(a.precio_m2)}</td></tr>`).join("");
  byId("titulo-ficha").textContent = `${id} · ${inmueble.barrio || label(inmueble.zona)}`;
  byId("contenido-ficha").innerHTML = `
    <p>${escapeHtml(inmueble.direccion || "Dirección sin registrar")} · ${name(inmueble.municipio)} · ${area(inmueble.area_m2)} · ${name(inmueble.estado)}</p>
    <dl class="facts">
      ${fact(label(row.tipo_precio) === "—" ? "Precio del anuncio" : label(row.tipo_precio), number(row.precio_anuncio_cop))}
      ${fact("Precio/m² (COP)", number(row.precio_m2_cop))}
      ${fact("Mediana/m² (COP)", number(row.mediana_m2_cop))}
      ${fact("Brecha", breach(row.brecha_pct))}
    </dl>
    <div class="bars">${bars}</div>
    <h3>Comparables de mercado</h3>
    <p>${confidence(row.confianza)} ${escapeHtml(mercado.confianza.motivo)}</p>
    <p>Rango por m²: ${number(stats.minimo)} a ${number(stats.maximo)} COP. Promedio: ${number(stats.promedio)} COP.</p>
    ${comparableRows ? `<div class="table-wrap"><table>
      <thead><tr><th scope="col">Fuente y origen</th><th scope="col" class="number">Área</th>
      <th scope="col" class="number">Precio (COP)</th><th scope="col" class="number">Precio/m²</th></tr></thead>
      <tbody>${comparableRows}</tbody></table></div>` : "<p>No hay comparables con los criterios configurados.</p>"}
    <p>Medianas por estado en toda la zona (COP/m²)</p>
    <dl class="facts">${Object.entries(mercado.precio_m2_por_estado_en_zona).map(([state, item]) =>
      fact(`${label(state)} · ${item.n} anuncios`, number(item.mediana))).join("")}</dl>
    <h3>Entorno y norma urbanística</h3>
    <p>Radio de ${distance(entorno.radio_busqueda_m)} en línea recta. Precisión de coordenadas: ${name(coordinates.precision)}${entorno.aproximado ? " (entorno aproximado)" : ""}.</p>
    <dl class="facts">
      ${fact("Estación más cercana", station ? `${escapeHtml(station.nombre)} · ${name(station.sistema)} · ${distance(station.distancia_m)}` : "—")}
      ${fact("Estaciones en el radio", number(entorno.estaciones_en_radio))}
      ${Object.entries(entorno.equipamientos_en_radio).map(([key, value]) => fact(label(key), number(value))).join("")}
      ${fact("Tratamiento POT", norma.tratamiento_pot ? escapeHtml(
        [norma.codigo_tratamiento, norma.tratamiento_pot].filter(Boolean).join(" · ")) : name(norma.estado))}
    </dl>
    ${norma.motivo ? `<p>${escapeHtml(norma.motivo)}</p>` : ""}
    ${norma.tratamiento_pot && entorno.aproximado ? "<p>El tratamiento corresponde al punto de referencia del barrio.</p>" : ""}
    <h3>Calidad y trazabilidad</h3>
    <p>${calidad.anuncios_en_zona} filas en la zona, ${calidad.duplicados_eliminados} duplicadas y ${calidad.anuncios_validos} aptas para comparables.</p>
    <p>Datos faltantes: ${faltantes.length ? faltantes.map(name).join(", ") : "ninguno registrado"}.</p>
    <p>Origen del precio: ${escapeHtml(row.origen_precio || "sin coincidencia única")}.</p>
    <a class="download" href="fichas/${encodeURIComponent(id)}.json" download>Descargar ficha JSON</a>`;
  byId("ficha").showModal();
}

const quality = data.calidad;
byId("indicadores").innerHTML = [
  [quality.recibidos, "Filas originales"], [quality.duplicados, "Duplicados retirados"],
  [quality.unicos, "Anuncios únicos"], [quality.validos, "Aptos para comparar"],
].map(([value, title]) => `<div class="metric"><strong>${number(value)}</strong><span>${title}</span></div>`).join("");
const exclusions = Object.entries(quality.exclusiones).map(([key, value]) => `${value} por ${label(key).toLowerCase()}`);
byId("resumen-exclusiones").textContent = exclusions.length
  ? `Registros excluidos de los comparables: ${exclusions.join(", ")}.`
  : "Todos los anuncios únicos son aptos para comparar.";
byId("metodologia").innerHTML = `
  <p>La limpieza conserva la primera fila por ID o por coincidencia de ${data.claves_duplicado.map(escapeHtml).join(", ")}.
     La clave compuesta puede agrupar inmuebles distintos con los mismos valores.</p>
  <p>Los comparables comparten zona y estado, y su área queda dentro de ±${percent(data.tolerancia_area * 100)}.
     Se excluye el grupo del propio inmueble. La confianza depende del tamaño de la muestra y de su dispersión.</p>
  <p>Brecha (%) = 100 × (mediana − precio/m² del inmueble) ÷ mediana.
     Se calcula con precios del mismo tipo. Los datos de esta muestra corresponden a precios de publicación.
     La brecha sirve para priorizar la revisión de anuncios.</p>
  <p>Fuentes: CSV de anuncios e inmuebles del reto, parámetros v${escapeHtml(data.version)} y capas
     de OpenStreetMap del ${escapeHtml(data.fecha_osm)}.</p>`;

for (const [id, rows, field] of [
  ["zona-ranking", data.ranking, "zona"], ["estado-ranking", data.ranking, "estado"],
  ["confianza-ranking", data.ranking, "confianza"], ["zona-anuncio", data.anuncios, "zona"],
  ["estado-anuncio", data.anuncios, "estado"],
]) loadOptions(id, rows, field);

for (const id of ["zona-ranking", "estado-ranking", "confianza-ranking", "brecha-ranking"]) {
  byId(id).addEventListener("change", renderRanking);
}
for (const id of ["zona-anuncio", "estado-anuncio", "validez-anuncio"]) {
  byId(id).addEventListener("change", renderCatalog);
}
byId("buscar-anuncio").addEventListener("input", renderCatalog);
byId("filas-ranking").addEventListener("click", event => {
  const button = event.target.closest("button[data-property]");
  if (button) openFicha(button.dataset.property);
});
const viewButtons = [...document.querySelectorAll("[data-view]")];
for (const button of viewButtons) {
  button.addEventListener("click", () => {
    for (const view of viewButtons) {
      const selected = view === button;
      view.setAttribute("aria-pressed", String(selected));
      byId(view.dataset.view).hidden = !selected;
    }
  });
}
renderRanking();
renderCatalog();
