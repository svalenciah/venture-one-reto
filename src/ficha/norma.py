"""Bloque de norma urbanística: tratamiento del POT en el punto del inmueble."""
from ficha.geo import punto_en_geometria


def tratamiento_de_feature(feature, campo):
    """Lee el atributo sin depender de las mayúsculas del servicio o exportador."""
    propiedades = {clave.casefold(): valor for clave, valor in feature["properties"].items()}
    return propiedades.get(campo.casefold())


def bloque_norma(lat, lon, municipio, capa_pot, params_norma):
    """capa_pot es el GeoJSON cargado, o None si el archivo todavía no existe."""
    if municipio not in params_norma["municipios_cubiertos"]:
        return {"tratamiento_pot": None, "estado": "no_disponible",
                "motivo": f"La capa POT cubre solo: {', '.join(params_norma['municipios_cubiertos'])}"}
    if capa_pot is None:
        return {"tratamiento_pot": None, "estado": "pendiente_capa",
                "motivo": f"Falta el archivo {params_norma['archivo_pot']}"}
    campo = params_norma["campo_tratamiento"]
    for f in capa_pot["features"]:
        if f.get("geometry") and punto_en_geometria(lat, lon, f["geometry"]):
            return {
                "tratamiento_pot": tratamiento_de_feature(f, campo),
                "codigo_tratamiento": tratamiento_de_feature(f, "codigo_tratamiento"),
                "estado": "encontrado",
                "motivo": "",
            }
    return {"tratamiento_pot": None, "estado": "fuera_de_capa", "motivo": "El punto no cae en ningún polígono"}
