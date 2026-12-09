# Rendimiento · Fase 4

## Compilación comparable

Medición inicial en el entorno de trabajo con Node 24 y Vite 7.3.8, usando la misma configuración sintética. El script lee el manifiesto de Vite, suma los archivos JavaScript y CSS requeridos de forma estática por la entrada y mide gzip por archivo. Las importaciones dinámicas se contabilizan en el total de archivos generados. El tamaño inicial no representa la transferencia completa de una vista.

| Compilación | Inicial JS/CSS bytes | Inicial gzip bytes | Total JS/CSS bytes | Total gzip bytes |
|---|---:|---:|---:|---:|
| `301cdc4` · base | 420.459 | 120.650 | 1.231.431 | 355.934 |
| `c92661d` · vigencias | 420.494 | 120.666 | 1.236.202 | 357.903 |
| `9f74ec0` · piloto de carga diferida descartado | 226.516 | 69.064 | 1.238.452 | 360.065 |
| `9c7124f` · pantallas opcionales diferidas | 411.569 | 118.753 | 1.237.473 | 360.094 |

El primer piloto redujo el peso estático, pero el inicio de sesión tardó 957,5 ms frente a 213,5 ms de la base en el ensayo de navegación controlada. También pasó de una a cuatro solicitudes JavaScript hasta mostrar el encabezado. Se descartó esa separación como estrategia de carga. La variante final mantiene el acceso principal junto con la entrada y difiere configuración y recuperación de contraseña. Su peso inicial en gzip disminuye 1,6 % respecto de la base. El total aumenta 1,2 % e incluye los cambios de vigencias y descarga web. [Medición del piloto descartado](https://github.com/Pablojuk/gestion_docente/actions/runs/48428442899).

El workflow mide la apertura de inicio y la ruta pública de detalle con cinco contextos de Chromium sin caché por versión. Sirve las dos compilaciones con 50 ms de retardo por respuesta estática y red local. Registra medianas de tiempo hasta mostrar el encabezado y número de solicitudes. Las mediciones son sintéticas y pueden variar con el runner.

| Vista | Mediana base | Mediana final | Solicitudes JS base → final | Solicitudes totales base → final |
|---|---:|---:|---:|---:|
| Inicio de sesión | 172,6 ms | 172,4 ms | 1 → 1 | 7 → 7 |
| Detalle de notas público | 453,6 ms | 455,6 ms | 8 → 9 | 13 → 14 |

La versión final conserva el tiempo observado del acceso principal y el detalle público añade una solicitud. Las diferencias de tiempo de esta ejecución controlada son pequeñas. [Medición final en GitHub Actions](https://github.com/Pablojuk/gestion_docente/actions/runs/48429369757).

## PostgreSQL

El inventario cuenta claves foráneas de los esquemas de aplicación sin índice válido que cubra el prefijo relevante. Se compara el plan de una consulta de asignaciones por período, curso, paralelo y materia con un índice parcial candidato. La tabla temporal reproduce la estructura de índices, se carga con 600 y 6.000 filas sintéticas y se mide la mediana de cinco repeticiones por combinación después de una ejecución de calentamiento.

El inventario es del clúster reconstruido. La actividad de índices de un runner recién creado no permite decidir qué índices de producción eliminar. El candidato se prueba sobre una tabla temporal y ninguna política RLS ni índice productivo cambia por este ensayo. Los asesores y el patrón de producción se revisarán por separado con evidencia autorizada.


Resultados confirmados del ensayo con 53 migraciones. Se encontraron 43 de 82 claves foráneas sin índice de prefijo equivalente. El recuento usa un criterio de catálogo local. La cifra anterior de 40 corresponde a otra revisión y no acredita uso ni desuso en producción.

| Filas sintéticas | Plan actual | Mediana actual | Plan con índice candidato | Mediana con candidato | Máximo de bloques locales |
|---:|---|---:|---|---:|---|
| 600 | Seq Scan | 0,054 ms | Index Scan | 0,005 ms | 6 → 3 |
| 6.000 | Seq Scan | 0,386 ms | Bitmap Heap Scan | 0,008 ms | 58 → 9 |

Se conserva el índice como candidato para contrastar con volumen y carga de escritura representativos. La consulta temporal mejora en ambos tamaños. El tiempo absoluto del plan existente y la naturaleza sintética del ensayo no justifican ampliar la migración de vigencias con un índice todavía. Quedan pendientes el análisis de uso de los siete índices previamente observados y el contraste de políticas permisivas y consultas por carga autenticada. [Evidencia PostgreSQL](https://github.com/Pablojuk/gestion_docente/actions/runs/48429369757).
