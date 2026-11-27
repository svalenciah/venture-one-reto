import unittest

from tests import RAIZ
from ficha.ficha import cargar_contexto
from ficha.solucion import datos_mapa


class Mapa(unittest.TestCase):
    def test_incluye_las_capas_configuradas_y_el_radio(self):
        ctx = cargar_contexto(RAIZ)
        mapa = datos_mapa({**ctx, "pot": None})
        self.assertEqual(mapa["radio_m"], ctx["params"]["entorno"]["radio_busqueda_m"])
        self.assertGreater(len(mapa["estaciones"]), 0)
        self.assertGreater(len(mapa["equipamientos"]), 0)
        sistemas = {p[3] for p in mapa["estaciones"]}
        self.assertEqual(sistemas, set(ctx["params"]["entorno"]["sistemas_transporte"]))
        self.assertEqual(mapa["pot"], [])

    def test_incluye_geometria_y_tratamiento_de_la_capa_pot(self):
        ctx = cargar_contexto(RAIZ)
        poligono = {"type": "Polygon", "coordinates": [[[-75.57, 6.23], [-75.55, 6.23],
                    [-75.55, 6.25], [-75.57, 6.23]]]}
        ctx["pot"] = {"features": [{"geometry": poligono,
                                  "properties": {"tratamiento": "Consolidación"}}]}
        self.assertEqual(datos_mapa(ctx)["pot"], [
            {"geometria": poligono, "tratamiento": "Consolidación"}])
