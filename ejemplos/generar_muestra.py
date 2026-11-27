"""Regenera los CSV sintéticos de la demostración pública."""
import csv
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
ZONAS = (
    ("buenos_aires_el_salvador", "medellin", "El Salvador", 6.23673, -75.55972),
    ("castellana_laureles", "medellin", "La Castellana", 6.24342, -75.60331),
    ("ditaires_itagui", "itagui", "Ditaires", 6.17152, -75.63057),
)
ESTADOS = (("OK", 4_800_000), ("REMODELADA", 6_100_000), ("Reformar", 4_200_000))


def guardar(nombre, filas):
    with (DATA / nombre).open("w", encoding="utf-8", newline="") as archivo:
        csv_out = csv.DictWriter(archivo, fieldnames=filas[0])
        csv_out.writeheader()
        csv_out.writerows(filas)


def main():
    anuncios, inmuebles, fuentes_geo = [], [], []
    for z, (zona, municipio, barrio, lat, lon) in enumerate(ZONAS):
        for e, (estado, base) in enumerate(ESTADOS):
            for k in range(9):
                n = len(anuncios) + 1
                area = 68 + 3 * e + k
                precio_m2 = base + 300_000 * z + (k - 3) * 70_000
                if k == 0:
                    precio_m2 -= 900_000 + 120_000 * e
                origen = f"demo:publicaciones:{n:03d}"
                identificador = f"demo:anuncio-{n:03d}"
                fila = {
                    "id_anuncio": identificador, "fuente": "portal_demo",
                    "fecha": f"2026-03-{k + 1:02d}", "zona": zona, "municipio": municipio,
                    "barrio": barrio, "area_m2": area, "precio": precio_m2 * area,
                    "habitaciones": 2 + e % 2, "banos": 2, "parqueadero": 1, "estado": estado,
                    "tipo_precio": "pedido", "origen": origen,
                }
                anuncios.append(fila)
                if k == 0 or (k == 8 and z == 0 and e < 2):
                    inmueble = f"INM-{len(inmuebles) + 1:02d}"
                    inmuebles.append({
                        "id_inmueble": inmueble, "id_anuncio": identificador, "origen": origen,
                        "direccion": "", "zona": zona, "municipio": municipio, "barrio": barrio,
                        "area_m2": area, "estado": estado, "lat": round(lat + .0011 * e, 5),
                        "lon": round(lon + .0013 * e + .0004 * k, 5),
                        "precision_coordenadas": "barrio",
                        "fuente_coordenadas": "Punto ilustrativo para la demostración",
                    })
                    fuentes_geo.append({
                        "id_inmueble": inmueble, "origen": origen, "direccion": "", "via_1": "",
                        "via_2": "", "referencia_osm": "",
                    })
    originales = anuncios.copy()
    for z in range(len(ZONAS)):
        fila = originales[z * len(ESTADOS) * 9]
        anuncios.extend([
            {**fila, "origen": f"demo:duplicado:{z + 1}"},
            {**fila, "id_anuncio": f"demo:sin-estado-{z + 1}", "area_m2": 92,
             "origen": f"demo:sin-estado:{z + 1}", "estado": ""},
        ])
    guardar("anuncios_muestra.csv", anuncios)
    guardar("inmuebles_prueba.csv", inmuebles)
    guardar("inmuebles_prueba_fuente.csv", fuentes_geo)


if __name__ == "__main__":
    main()
