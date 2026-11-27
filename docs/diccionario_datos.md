# Entradas del comparador

Usa CSV con encabezado y codificación UTF-8. La copia pública incluye tres archivos generados por `ejemplos/generar_muestra.py`.

| Archivo | Campos y uso |
|---|---|
| `data/anuncios_muestra.csv` | `id_anuncio`, `fuente`, `fecha` (ISO, opcional), `zona`, `municipio`, `barrio`, `area_m2`, `precio` (COP), `habitaciones`, `banos`, `parqueadero`, `estado`, `tipo_precio` (`pedido` o `cierre`) y `origen` (ID único de fila). |
| `data/inmuebles_prueba.csv` | `id_inmueble`, `id_anuncio` y `origen` para vincular el inmueble con el precio, `direccion`, `zona`, `municipio`, `barrio`, `area_m2`, `estado`, `lat`, `lon`, `precision_coordenadas` y `fuente_coordenadas`. Las coordenadas están en WGS84. |
| `data/inmuebles_prueba_fuente.csv` | Trazabilidad opcional del levantamiento. El cálculo usa las coordenadas ya procesadas del archivo anterior. |
| `data/geo/transporte.geojson` | Puntos de OpenStreetMap (ODbL) con `nombre`, `sistema` y `osm_id`. |
| `data/geo/equipamientos.geojson` | Puntos de OpenStreetMap (ODbL) con `nombre`, `categoria` y `osm_id`. |
| `data/geo/pot_tratamientos.geojson` | Polígonos de Medellín en WGS84 con `TRATAMIENTO` y `CODIGO_TRATAMIENTO`. Los metadatos incluyen la fuente oficial. |

Los estados aceptados se definen en `config/parametros.yaml`. Cuando el estado está vacío o carece de mapeo, el programa lo conserva como `sin_clasificar` en el catálogo y lo excluye de los comparables.
