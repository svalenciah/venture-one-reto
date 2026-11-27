# Comparador de inmuebles · Reto Venture One

[**Abrir el comparador en GitHub Pages**](https://svalenciah.github.io/venture-one-reto/)

El panel muestra una demostración con anuncios, precios y ubicaciones ilustrativas generados para probar el flujo. Las capas geográficas son públicas. En **Comparativo** se puede filtrar por zona, estado y confianza. En **Mapa** se pueden alternar las capas de transporte, equipamientos y tratamientos del POT. En **Base de anuncios** se puede explorar y descargar el catálogo depurado.

## Qué calcula

- Conserva la primera fila por ID de anuncio o por la clave de deduplicación configurada. Mantiene la trazabilidad de los registros agrupados.
- Normaliza el estado según `config/parametros.yaml`. Los registros `sin_clasificar` quedan en el catálogo y se excluyen de los comparables.
- Compara el precio por m² con la mediana de anuncios de la misma zona y estado y con área similar. Calcula la confianza según cantidad y dispersión. La brecha sirve para ordenar la revisión de inmuebles.
- Cuenta estaciones y equipamientos en el radio configurado. La capa de tratamientos cubre Medellín en la zona de prueba. Los puntos ilustrativos del mapa se usan para demostrar la consulta espacial.

La demostración recibe 87 filas, retira 3 duplicados, conserva 84 anuncios y genera 11 fichas. Los 3 anuncios sin estado quedan fuera de la comparación.

Fuentes cartográficas públicas. [OpenStreetMap (ODbL)](https://www.openstreetmap.org/copyright) · [Tratamientos de Medellín en el Área Metropolitana](https://portalidem.metropol.gov.co/server/rest/services/DISTRITO_MEDELLIN_POT/MapServer/5)

## Uso local

Con Python 3.9 o superior:

```bash
python3 -m pip install PyYAML==6.0.3
python3 ejemplos/generar_muestra.py
PYTHONPATH=src python3 -m ficha.solucion
python3 validacion/validar.py salidas/fichas
python3 -m unittest discover -s tests -t .
```

Abre `salidas/index.html` en tu navegador. La carpeta también contiene el catálogo y el comparativo en CSV y las fichas JSON. Para trabajar con datos de la empresa, conserva esos archivos en una carpeta de acceso controlado y apunta `--raiz-datos` a ella. El [diccionario](docs/diccionario_datos.md) describe las entradas.

GitHub Actions ejecuta las pruebas y publica los resultados de la demostración cuando se actualiza `main`.
