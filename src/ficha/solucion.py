"""Genera el panel local, la base depurada y las fichas del reto."""
import argparse
import csv
import json
from collections import Counter
from math import isfinite
from pathlib import Path

from ficha.ficha import RAIZ, cargar_contexto, cargar_inmuebles, generar_ficha
from ficha.norma import tratamiento_de_feature


def anuncio_del_inmueble(inmueble, anuncios):
    """Recupera la fila original para preservar el precio del inmueble evaluado."""
    por_origen = [a for a in anuncios if inmueble["origen"] and a["origen"] == inmueble["origen"]]
    if len(por_origen) == 1:
        return por_origen[0]
    identificador = inmueble.get("id_anuncio")
    por_id = [a for a in anuncios if identificador and a["id_anuncio"] == identificador]
    firmas = {(a["precio"], a["tipo_precio"]) for a in por_id}
    return por_id[0] if len(firmas) == 1 else {}


def resumen_comparativo(inmueble, ficha, ctx):
    anuncio = anuncio_del_inmueble(inmueble, ctx["crudos"])
    precio = anuncio.get("precio")
    precio = precio if precio and isfinite(precio) else None
    tipo_precio = anuncio.get("tipo_precio")
    area = inmueble["area_m2"]
    precio_m2 = precio / area if precio and area > 0 else None
    mercado = ficha["mercado"]
    estadisticas = mercado["precio_m2"]
    mediana = estadisticas["mediana"]
    # Compara pedidos con pedidos y cierres con cierres. La ficha conserva la
    # referencia general cuando el conjunto contiene distintos tipos de precio.
    origenes = {c["origen"] for c in mercado["comparables"]}
    tipos = {a["tipo_precio"] for a in ctx["anuncios"] if a["origen"] in origenes}
    brecha = None
    if precio_m2 is not None and mediana and tipo_precio and tipos == {tipo_precio}:
        brecha = 100 * (mediana - precio_m2) / mediana
    estacion = ficha["entorno"]["estacion_mas_cercana"] or {}
    return {
        "id_inmueble": inmueble["id_inmueble"],
        "zona": inmueble["zona"],
        "municipio": inmueble["municipio"],
        "barrio": inmueble["barrio"],
        "area_m2": area,
        "estado": inmueble["estado_canonico"],
        "precio_anuncio_cop": round(precio) if precio is not None else None,
        "tipo_precio": tipo_precio,
        "precio_m2_cop": round(precio_m2) if precio_m2 is not None else None,
        "mediana_m2_cop": mediana,
        "brecha_pct": brecha,
        "comparables": estadisticas["n"],
        "confianza": mercado["confianza"]["nivel"],
        "coef_variacion": estadisticas["coef_variacion"],
        "estacion": estacion.get("nombre"),
        "estacion_distancia_m": estacion.get("distancia_m"),
        "entorno_aproximado": ficha["entorno"]["aproximado"],
        "estado_pot": ficha["norma"]["estado"],
        "tratamiento_pot": ficha["norma"]["tratamiento_pot"],
        "codigo_pot": ficha["norma"].get("codigo_tratamiento"),
        "origen_precio": anuncio.get("origen"),
    }


def orden_comparacion(fila):
    brecha = fila["brecha_pct"]
    return brecha is None, -(brecha or 0), fila["id_inmueble"]


def anuncio_exportable(anuncio):
    return {
        **anuncio,
        "estado_original": anuncio["estado"],
        "estado": anuncio["estado_canonico"],
        "apto_comparable": anuncio["motivo_invalido"] is None,
    }


def escribir_csv(ruta, columnas, filas):
    with ruta.open("w", encoding="utf-8-sig", newline="") as archivo:
        escritor = csv.DictWriter(archivo, fieldnames=columnas)
        escritor.writeheader()
        for fila in filas:
            escritor.writerow({
                clave: json.dumps(valor, ensure_ascii=False) if isinstance(valor, list) else valor
                for clave, valor in fila.items()
            })


def escribir_panel(destino, datos):
    interfaz = RAIZ / "interfaz"
    plantilla = (interfaz / "panel.html").read_text(encoding="utf-8")
    recursos = {
        "/* ESTILOS */": (interfaz / "panel.css").read_text(encoding="utf-8"),
        "/* PANEL */": (interfaz / "panel.js").read_text(encoding="utf-8"),
        "/* MAPA */": (interfaz / "mapa.js").read_text(encoding="utf-8"),
        "/* DATOS */": json.dumps(datos, ensure_ascii=False, allow_nan=False).replace("<", "\\u003c"),
    }
    for marcador, contenido in recursos.items():
        plantilla = plantilla.replace(marcador, contenido, 1)
    (destino / "index.html").write_text(plantilla, encoding="utf-8")


def datos_mapa(ctx):
    entorno = ctx["params"]["entorno"]

    def puntos(capa, campo, valores):
        return [
            [*f["geometry"]["coordinates"][:2], f["properties"].get("nombre"), f["properties"][campo]]
            for f in ctx[capa]["features"]
            if f["properties"][campo] in valores
        ]

    campo = ctx["params"]["norma"]["campo_tratamiento"]
    capa_pot = ctx["pot"] or {}
    return {
        "radio_m": entorno["radio_busqueda_m"],
        "estaciones": puntos("transporte", "sistema", entorno["sistemas_transporte"]),
        "equipamientos": puntos("equipamientos", "categoria", entorno["categorias_equipamientos"]),
        "fuente_pot": capa_pot.get("metadata", {}).get("fuente"),
        "pot": [
            {"geometria": feature["geometry"], "tratamiento": tratamiento_de_feature(feature, campo)}
            for feature in capa_pot.get("features", [])
            if (feature.get("geometry") or {}).get("type") in {"Polygon", "MultiPolygon"}
        ],
    }


def generar(raiz, destino):
    ctx = cargar_contexto(raiz)
    params = ctx["params"]
    inmuebles = cargar_inmuebles(params, raiz)
    fichas = {i["id_inmueble"]: generar_ficha(i, ctx) for i in inmuebles}
    ranking = sorted(
        (resumen_comparativo(i, fichas[i["id_inmueble"]], ctx) for i in inmuebles),
        key=orden_comparacion,
    )
    anuncios = [anuncio_exportable(a) for a in ctx["anuncios"]]
    motivos = Counter(a["motivo_invalido"] for a in anuncios if a["motivo_invalido"])
    calidad = {
        "recibidos": len(ctx["crudos"]),
        "duplicados": len(ctx["crudos"]) - len(anuncios),
        "unicos": len(anuncios),
        "validos": len(anuncios) - sum(motivos.values()),
        "exclusiones": dict(motivos),
    }

    carpeta_fichas = destino / "fichas"
    carpeta_fichas.mkdir(parents=True, exist_ok=True)
    for identificador, ficha in fichas.items():
        # Los identificadores se usan como nombres de archivo locales.
        if not identificador or not all(c.isalnum() or c in "-_" for c in identificador):
            raise ValueError(f"Identificador de inmueble inválido: {identificador!r}")
        (carpeta_fichas / f"{identificador}.json").write_text(
            json.dumps(ficha, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8"
        )
    columnas_anuncios = [
        "id_anuncio", "fuente", "fecha", "zona", "municipio", "barrio", "area_m2", "precio",
        "habitaciones", "banos", "parqueadero", "estado", "tipo_precio", "origen", "precio_m2",
        "estado_canonico", "origenes_agrupados", "ids_agrupados", "motivo_invalido",
        "estado_original", "apto_comparable",
    ]
    escribir_csv(destino / "anuncios_limpios.csv", columnas_anuncios, anuncios)
    columnas_ranking = [
        "id_inmueble", "zona", "municipio", "barrio", "area_m2", "estado", "precio_anuncio_cop",
        "tipo_precio", "precio_m2_cop", "mediana_m2_cop", "brecha_pct", "comparables", "confianza",
        "coef_variacion", "estacion", "estacion_distancia_m", "entorno_aproximado", "estado_pot",
        "tratamiento_pot", "codigo_pot", "origen_precio",
    ]
    ranking_csv = [{**r, "brecha_pct": round(r["brecha_pct"], 4)}
                   if r["brecha_pct"] is not None else r for r in ranking]
    escribir_csv(destino / "comparativo.csv", columnas_ranking, ranking_csv)
    escribir_panel(destino, {
        "ranking": ranking,
        "anuncios": anuncios,
        "fichas": fichas,
        "calidad": calidad,
        "version": params["version"],
        "tolerancia_area": params["comparables"]["tolerancia_area"],
        "claves_duplicado": params["deduplicacion"]["claves_sin_id"],
        "fecha_osm": ctx["transporte"]["metadata"]["fecha_osm"],
        "mapa": datos_mapa(ctx),
    })
    return calidad, len(fichas)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raiz-datos", type=Path, default=RAIZ, help="Carpeta con config/ y data/")
    parser.add_argument("--salida", type=Path, default=RAIZ / "salidas", help="Carpeta de resultados")
    args = parser.parse_args()
    calidad, cantidad = generar(args.raiz_datos, args.salida)
    print(f"{calidad['recibidos']} anuncios → {calidad['unicos']} únicos → {calidad['validos']} aptos.")
    print(f"{cantidad} fichas. Panel: {args.salida.resolve() / 'index.html'}")


if __name__ == "__main__":
    main()
