"use strict";

(() => {
  const canvas = byId("mapa-lienzo");
  const ctx = canvas.getContext("2d");
  const zone = byId("mapa-zona");
  const selector = byId("mapa-inmueble");
  const potToggle = byId("mapa-pot");
  const info = byId("mapa-seleccion");
  const rows = data.ranking.map(row => ({
    ...row, ...data.fichas[row.id_inmueble].inmueble.coordenadas,
  }));
  const { estaciones, equipamientos, pot, radio_m: radius, fuente_pot: potSource } = data.mapa;
  const origin = rows[0] || { lat: 6.22, lon: -75.58 };
  const metersPerDegree = Math.PI * 6371008.8 / 180;
  const metersPerLon = metersPerDegree * Math.cos(origin.lat * Math.PI / 180);
  const meters = (lon, lat) => [(lon - origin.lon) * metersPerLon, (origin.lat - lat) * metersPerDegree];
  const homes = rows.map(row => ({ ...row, position: meters(row.lon, row.lat) }));
  const mapPoints = points => points.map(([lon, lat, name, category]) => ({
    position: meters(lon, lat), name: name || label(category), category,
  }));
  const stations = mapPoints(estaciones);
  const places = mapPoints(equipamientos);
  function buildBoundary({ geometria, tratamiento }) {
    const path = new Path2D();
    const polygons = geometria.type === "Polygon" ? [geometria.coordinates] : geometria.coordinates;
    for (const polygon of polygons) {
      for (const ring of polygon) {
        ring.forEach(([lon, lat], index) => {
          const xy = meters(lon, lat);
          if (index === 0) path.moveTo(...xy);
          else path.lineTo(...xy);
        });
        path.closePath();
      }
    }
    const tone = Array.from(tratamiento || "").reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4;
    return { path, tone };
  }
  let boundaries;

  const camera = { x: 0, y: 0, scale: 1 };
  let width = 0;
  let height = 0;
  let drag = null;
  const shownHomes = () => homes.filter(home => !zone.value || zone.value === home.zona);
  const selectedHome = () => homes.find(home => home.id_inmueble === selector.value);
  const toScreen = ([x, y]) => [
    (x - camera.x) * camera.scale + width / 2,
    (y - camera.y) * camera.scale + height / 2,
  ];

  function measure() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return false;
    const pixelsX = Math.round(width * ratio);
    const pixelsY = Math.round(height * ratio);
    if (canvas.width !== pixelsX || canvas.height !== pixelsY) {
      canvas.width = pixelsX;
      canvas.height = pixelsY;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return true;
  }

  function center() {
    if (!measure()) return;
    const home = selectedHome();
    const points = home ? [home.position] : shownHomes().map(item => item.position);
    if (!points.length) {
      Object.assign(camera, { x: 0, y: 0, scale: .04 });
    } else {
      const xs = points.map(point => point[0]);
      const ys = points.map(point => point[1]);
      const padding = home ? Math.max(radius * 1.2, 700) : Math.max(radius * 1.4, 1100);
      const spanX = Math.max(...xs) - Math.min(...xs) + 2 * padding;
      const spanY = Math.max(...ys) - Math.min(...ys) + 2 * padding;
      camera.x = (Math.max(...xs) + Math.min(...xs)) / 2;
      camera.y = (Math.max(...ys) + Math.min(...ys)) / 2;
      camera.scale = Math.min(width / spanX, height / spanY);
    }
    render();
  }

  function dot(position, size, color, outline = false) {
    const [x, y] = toScreen(position);
    if (x < -15 || y < -15 || x > width + 15 || y > height + 15) return;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.7;
      ctx.stroke();
    }
  }

  function drawStation(context, x, y) {
    context.beginPath();
    context.roundRect(x - 7, y - 7, 14, 14, 3);
    context.fillStyle = "#155eae";
    context.fill();
    context.strokeStyle = "#fff";
    context.lineWidth = 1;
    context.stroke();

    context.fillStyle = "#fff";
    context.beginPath();
    context.roundRect(x - 4, y - 4.5, 8, 7.5, 2);
    context.fill();
    context.fillRect(x - 3, y + 3, 1.5, 1.5);
    context.fillRect(x + 1.5, y + 3, 1.5, 1.5);
    context.fillStyle = "#155eae";
    context.fillRect(x - 2.5, y - 3, 5, 2.5);
  }

  function drawEquipment(context, x, y, size) {
    context.beginPath();
    context.moveTo(x, y - size);
    context.lineTo(x + size, y);
    context.lineTo(x, y + size);
    context.lineTo(x - size, y);
    context.closePath();
    context.fillStyle = "#217743";
    context.fill();
    context.strokeStyle = "#fff";
    context.lineWidth = .75;
    context.stroke();
  }

  function drawPoints(points, drawSymbol) {
    for (const point of points) {
      const [x, y] = toScreen(point.position);
      if (x >= -8 && y >= -8 && x <= width + 8 && y <= height + 8) {
        drawSymbol(x, y);
      }
    }
  }

  function drawGrid() {
    const step = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]
      .find(m => m * camera.scale >= 54) || 50000;
    const gap = step * camera.scale;
    const [startX, startY] = toScreen([0, 0]);
    ctx.beginPath();
    for (let x = ((startX % gap) + gap) % gap; x < width; x += gap) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = ((startY % gap) + gap) % gap; y < height; y += gap) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.strokeStyle = "#d6e2dc";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#1e413a";
    ctx.font = "12px system-ui";
    ctx.fillText("↑ N", width - 37, 23);
    ctx.fillText(step < 1000 ? `${step} m` : `${number(step / 1000)} km`, 16, height - 22);
    ctx.fillRect(16, height - 16, gap, 2);
  }

  function render() {
    if (!measure()) return;
    ctx.clearRect(0, 0, width, height);
    if (potToggle.checked) {
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(camera.scale, camera.scale);
      ctx.translate(-camera.x, -camera.y);
      ctx.strokeStyle = "#8d6939a0";
      ctx.lineWidth = 0.75 / camera.scale;
      boundaries ??= pot.map(buildBoundary);
      for (const { path, tone } of boundaries) {
        ctx.fillStyle = ["#f5e3bd", "#f2dac1", "#ecd59e", "#f2e8ce"][tone];
        ctx.fill(path, "evenodd");
        ctx.stroke(path);
      }
      ctx.restore();
    }
    drawGrid();

    const home = selectedHome();
    if (home) {
      const [x, y] = toScreen(home.position);
      ctx.beginPath();
      ctx.arc(x, y, radius * camera.scale, 0, 2 * Math.PI);
      ctx.fillStyle = "#861f4916";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#861f49";
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (byId("mapa-equipamientos").checked) {
      const size = camera.scale < .12 ? 3 : 4;
      drawPoints(places, (x, y) => drawEquipment(ctx, x, y, size));
    }
    if (byId("mapa-estaciones").checked) {
      drawPoints(stations, (x, y) => drawStation(ctx, x, y));
    }
    for (const item of shownHomes()) dot(item.position, 5.5, "#861f49", true);
    if (home) {
      dot(home.position, 8, "#861f49", true);
      const [x, y] = toScreen(home.position);
      ctx.font = "bold 12px system-ui";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#fff";
      ctx.strokeText(home.id_inmueble, x + 10, y - 8);
      ctx.fillStyle = "#72203e";
      ctx.fillText(home.id_inmueble, x + 10, y - 8);
    }
  }

  function updateSelection() {
    const home = selectedHome();
    byId("mapa-abrir-ficha").disabled = !home;
    byId("mapa-calles").href = home
      ? `https://www.openstreetmap.org/?mlat=${home.lat}&mlon=${home.lon}#map=16/${home.lat}/${home.lon}`
      : "https://www.openstreetmap.org/#map=12/6.222/-75.583";
    if (home) {
      const ficha = data.fichas[home.id_inmueble];
      const station = ficha.entorno.estacion_mas_cercana;
      const totalPlaces = Object.values(ficha.entorno.equipamientos_en_radio).reduce((a, b) => a + b, 0);
      info.textContent = `${home.id_inmueble} · ${home.barrio || label(home.zona)} · Radio de ${distance(radius)}`
        + ` · ${totalPlaces} equipamientos y ${ficha.entorno.estaciones_en_radio} estaciones dentro del radio`
        + (station ? ` · Estación más cercana: ${station.nombre} (${distance(station.distancia_m)})` : "")
        + ` · POT: ${ficha.norma.tratamiento_pot || label(ficha.norma.estado)}`
        + (ficha.entorno.aproximado ? " · Ubicación aproximada de barrio" : " · Ubicación por cruce de vías");
    } else {
      info.textContent = `${shownHomes().length} inmuebles en la vista. Selecciona un punto o usa el selector.`;
    }
    center();
  }

  function updateZone() {
    selector.replaceChildren(new Option("Seleccionar inmueble", ""));
    for (const home of shownHomes()) {
      selector.add(new Option(`${home.id_inmueble} · ${home.barrio || label(home.zona)}`, home.id_inmueble));
    }
    updateSelection();
  }

  function zoom(factor) {
    camera.scale = Math.max(.002, Math.min(3, camera.scale * factor));
    render();
  }

  function near(points, event, threshold) {
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    let nearest;
    for (const point of points) {
      const [px, py] = toScreen(point.position);
      const distance = Math.hypot(x - px, y - py);
      if (distance < threshold) {
        nearest = point;
        threshold = distance;
      }
    }
    return nearest;
  }

  if (!pot.length) {
    potToggle.checked = false;
    potToggle.disabled = true;
    byId("mapa-leyenda-pot").hidden = true;
  }
  byId("mapa-fuente").textContent = "Estaciones y equipamientos de OpenStreetMap. Mapa local con cuadrícula de distancia."
    + (pot.length ? ` Tratamientos de Medellín · ${potSource || "capa local"}.`
      : " Capa POT no cargada en esta copia.");
  drawStation(byId("mapa-icono-estacion").getContext("2d"), 8, 8);
  drawEquipment(byId("mapa-icono-equipamiento").getContext("2d"), 8, 8, 5);
  loadOptions("mapa-zona", homes, "zona");
  updateZone();
  zone.addEventListener("change", updateZone);
  selector.addEventListener("change", updateSelection);
  byId("mapa-abrir-ficha").addEventListener("click", () => openFicha(selector.value));
  byId("mapa-acercar").addEventListener("click", () => zoom(1.4));
  byId("mapa-alejar").addEventListener("click", () => zoom(1 / 1.4));
  byId("mapa-reiniciar").addEventListener("click", center);
  for (const id of ["mapa-estaciones", "mapa-equipamientos", "mapa-pot"]) {
    byId(id).addEventListener("change", render);
  }
  document.querySelector('[data-view="mapa"]').addEventListener("click", center);
  new ResizeObserver(render).observe(canvas);
  canvas.addEventListener("pointerdown", event => {
    if (event.button !== 0 || event.pointerType === "touch") return;
    drag = { x: event.clientX, y: event.clientY, cameraX: camera.x, cameraY: camera.y, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", event => {
    if (!drag) {
      const home = near(shownHomes(), event, 10);
      const station = byId("mapa-estaciones").checked && near(stations, event, 8);
      const place = byId("mapa-equipamientos").checked && near(places, event, 6);
      canvas.title = home?.id_inmueble || station?.name || place?.name || "";
      return;
    }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) < 4 && !drag.moved) return;
    drag.moved = true;
    canvas.classList.add("dragging");
    camera.x = drag.cameraX - dx / camera.scale;
    camera.y = drag.cameraY - dy / camera.scale;
    render();
  });
  canvas.addEventListener("pointerup", event => {
    const moved = drag?.moved;
    drag = null;
    canvas.classList.remove("dragging");
    if (moved) return;
    const home = near(shownHomes(), event, 11);
    if (home) {
      selector.value = home.id_inmueble;
      updateSelection();
    }
  });
  canvas.addEventListener("pointercancel", () => {
    drag = null;
    canvas.classList.remove("dragging");
  });
})();
