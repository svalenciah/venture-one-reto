import unittest

from tests import RAIZ
from ficha.ficha import cargar_contexto, cargar_inmuebles, generar_ficha
from ficha.solucion import resumen_comparativo


class Comparacion(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ctx = cargar_contexto(RAIZ)
        cls.inmuebles = {i["id_inmueble"]: i for i in cargar_inmuebles(cls.ctx["params"], RAIZ)}

    def comparar(self, identificador, cambios=None, contexto=None):
        inmueble = {**self.inmuebles[identificador], **(cambios or {})}
        ctx = contexto or self.ctx
        return resumen_comparativo(inmueble, generar_ficha(inmueble, ctx), ctx)

    def test_precio_solicitado_y_brecha_contra_la_mediana(self):
        fila = self.comparar("INM-01")
        self.assertEqual(fila["precio_anuncio_cop"], 250_920_000)
        self.assertEqual(fila["mediana_m2_cop"], 4_905_000)
        self.assertEqual(fila["comparables"], 8)
        self.assertAlmostEqual(fila["brecha_pct"], 100 * (4_905_000 - 3_690_000) / 4_905_000)
        self.assertEqual(fila["confianza"], "alta")
        self.assertEqual(fila["estacion_distancia_m"], 809)

    def test_busca_en_la_fuente_aunque_el_anuncio_este_agrupado(self):
        fila = self.comparar("INM-01", {"origen": "demo:duplicado:1"})
        self.assertEqual(fila["precio_anuncio_cop"], 250_920_000)
        self.assertLess(self.comparar("INM-02")["brecha_pct"], 0)

    def test_sin_precio_o_sin_referencia_deja_brecha_vacia(self):
        falta_precio = self.comparar("INM-04", {"origen": "otro", "id_anuncio": "otro"})
        self.assertIsNone(falta_precio["precio_anuncio_cop"])
        self.assertIsNone(falta_precio["brecha_pct"])
        falta_mediana = self.comparar("INM-04", {"zona": "otra"})
        self.assertEqual(falta_mediana["comparables"], 0)
        self.assertIsNone(falta_mediana["brecha_pct"])
