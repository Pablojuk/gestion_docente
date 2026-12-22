# Comportamiento por parciales en Costa–Galápagos 2027–2028

## Funcionamiento del candidato aprobado

La referencia de la auditoría es el commit `5140344294316494f7063d9431051fd75102fc70`. Calificaciones muestra Comportamiento (`ASIG-00C`) como una vista de Cívica y Acompañamiento Integral (`ASIG-00A`) cuando el grupo tiene acceso a Cívica. La nómina se carga por período, curso y paralelo. Las valoraciones usan la matrícula, que identifica al estudiante dentro del grupo y año correspondientes.

El catálogo tiene 15 opciones. El equipo elige nueve para el trimestre en «Elegir habilidades». El formulario marca las cuatro obligatorias, exige sus cupos por categoría y bloquea retirar habilidades con observaciones. «Aplicar selección» edita el borrador y «Guardar borrador» persiste el catálogo elegido. El servidor valida los mismos cupos y que los identificadores sean únicos.

| Categoría | Obligatorias | Escogidas por la institución |
| --- | --- | --- |
| Cognitivas | Autoconocimiento (`autoconocimiento`), Pensamiento crítico (`pensamiento_critico`), Toma de decisiones (`toma_decisiones`) | Una entre Manejo de problemas (`manejo_problemas`) y Pensamiento creativo (`pensamiento_creativo`) |
| Sociales | Manejo de conflictos (`manejo_conflictos`) | Tres entre Trabajo en equipo (`trabajo_equipo`), Conciencia social (`conciencia_social`), Pensamiento ético (`pensamiento_etico`), Empatía (`empatia`), Relaciones interpersonales (`relaciones_interpersonales`), Comunicación efectiva y asertiva (`comunicacion_efectiva_asertiva`) y Ciudadanía global (`conciencia_global`) |
| Emocionales | | Una entre Manejo de emociones y sentimientos (`manejo_emociones_sentimientos`) y Manejo del estrés y las tensiones (`manejo_estres_tension`) |

Comportamiento filtra los mismos insumos a tres sociales elegidas y una emocional elegida. Cívica conserva además las cuatro cognitivas y Manejo de conflictos. Ambas pantallas leen y escriben la misma observación.

La escala presenta Nunca (N), Ocasionalmente (O), Frecuentemente (F) y Siempre (S). La codificación interna es 100, 200, 300 y 400. Para emitir un resultado, el cuaderno exige las nueve frecuencias en Cívica o las cuatro en Comportamiento. Suma sus rangos internos 1 a 4 y aplica la escala vigente. Cívica usa mínimos 35, 33, 30, 27, 20, 18, 15, 13, 11 y 9 para A+, A−, B+, B−, C+, C−, D+, D−, E+ y E−, respectivamente. Comportamiento usa los siguientes mínimos. [Catálogo y escalas](../src/lib/cuaderno-elemental.ts) · [Cálculo de completitud](../src/lib/cuaderno-insumos.ts)

| Mínimo interno | Descripción cualitativa |
| --- | --- |
| 16 | Transforma los desacuerdos en oportunidades de crecimiento y cooperación. |
| 14 | Se involucra y participa en iniciativas que favorecen la convivencia pacífica. |
| 13 | Demuestra habilidades para llegar a acuerdos y asumir compromisos. |
| 6 | Muestra limitaciones para llegar a acuerdos y asumir compromisos. |
| 4 | Requiere acompañamiento comportamental. |

La tabla `cuadernos_por_insumos` tiene una clave compuesta por período, trimestre, curso, paralelo y asignatura. En el modelo anterior, `insumos` almacena la selección y `notas` almacena un mapa matrícula → habilidad → valor. La lectura usa RLS emparentada con el distributivo activo de Cívica o con la administración académica. La escritura va por `guardar_cuaderno_por_insumos`, con validación de permisos, estado del período, pertenencia de la matrícula, revisión y bloqueo transaccional. Se conservan los valores previos de matrículas inactivas. [Tabla y RLS](../supabase/migrations/20261206025414_cuaderno_por_insumos.sql) · [Validadores y bloqueos](../supabase/migrations/20261206202101_cuadernos_bachillerato.sql)

Los boletines y certificados consultan el cuaderno de Cívica para Comportamiento, toman `insumos` y `notas` del trimestre y derivan el texto cualitativo. Los detalles y las instantáneas de documentos consultan esa misma fuente histórica. Esta etapa conserva los contratos y plantillas de documentos existentes. [Boletines](../src/features/boletines/datos.ts) · [Certificados](../src/features/certificados/datos.ts)

## Instructivo de Evaluación Estudiantil 2026

| Referencia | Aplicación |
| --- | --- |
| Apartado 12, p. 44, Gráfico 6 | La descripción cualitativa del comportamiento figura en el informe al fin del parcial y en el informe al fin del período académico. El promedio truncado del gráfico se refiere a calificaciones de asignaturas o módulos. |
| Apartado 12, p. 45, Gráfico 7 | Inicial, Preparatoria y Básica Elemental tienen Parcial 1, Parcial 2 y una tercera entrega identificada como «Parcial 3 Trimestral». El Anexo 17 muestra tres descripciones comportamentales para Elemental. |
| Apartado 12, p. 45, Gráfico 8 | Básica Media, Superior y Bachillerato tienen Parcial 1, Parcial 2 e Informe Trimestral. El formato sugerido del Anexo 17 incluye la descripción del cierre en esa tercera entrega. |
| Anexo 7, pp. 9, 11, 27 y 31 | Confirma la selección de nueve habilidades y la escala de cuatro frecuencias. Dispone que el equipo docente consense las frecuencias y que las registre el tutor. La ficha da criterios basados en evidencias docentes, con marcas por encima o por debajo de lo esperado. Esos criterios operan sobre las evidencias y no definen una fórmula para combinar frecuencias ya consensuadas de dos parciales. |

Fuentes complementarias. [Anexo 7, lineamientos de Cívica](https://drive.google.com/file/d/1P4zm4OJjx4U3KlqwV5JTceFz8_Po0msS/view) · [Anexo 17, formatos sugeridos](https://drive.google.com/file/d/1ePmMK_Hb6YBolxoh55Kj4hANTuFXa84J/view)

El Anexo 7 alude a «manejo de emociones» en la sección 5.2 y la sección 4 permite elegir una habilidad emocional. Se conserva el selector institucional existente de dos alternativas. Elemental (2.º–4.º EGB), Media (5.º–7.º EGB), Superior (8.º–10.º EGB) y Bachillerato (1.º–3.º) comparten la misma vista web y el mismo catálogo. Los indicadores observables del Anexo 7 sí varían por subnivel. Inicial y Preparatoria usan cuadernos de desarrollo en este repositorio y quedan fuera del módulo actual de Comportamiento.

## Registro por parciales

- El año 2027–2028 se identifica mediante el modelo vigente `costa_2027`. La aplicación mantiene el flujo trimestral anterior para los demás períodos.
- Una columna `observaciones_parciales` del mismo cuaderno de Cívica almacena las frecuencias por parcial, matrícula y habilidad. Se carga y guarda junto con la selección, con una sola revisión. El borrador de cada parcial permanece al cambiar de pestaña. Los períodos anteriores y las observaciones trimestrales previas conservan sus datos.
- Cívica muestra las nueve habilidades en ambos parciales y Comportamiento las cuatro compartidas. El CSV del parcial incluye sus frecuencias y la descripción que resulte de la escala vigente. La tercera vista consulta las observaciones guardadas en los dos parciales y calcula la descripción cuando están completas.
- El tutor designado en `tutores_curso` puede abrir Cívica y Comportamiento y guardar en su grupo Costa, aunque no figure como docente de Cívica en el distributivo. Se mantienen los permisos del docente de Cívica y Rectorado. La nómina específica entrega solo las fichas que el cuaderno necesita, en el contexto autorizado.
- El nuevo RPC exige la revisión actual, conserva la validación de la selección y valida el grupo de cada matrícula modificada. Los clientes del modelo anterior ya no pueden escribir frecuencias trimestrales nuevas para Cívica de Costa sin indicar parcial. La base conserva el campo histórico para consultas existentes.

## Consolidación implementada en la rama integral

El tutor registra en cada parcial las cuatro frecuencias acordadas por el equipo. Para el trimestral se comprueban las ocho observaciones guardadas. Se normaliza su suma a la escala original de cuatro habilidades y se aplican los mismos umbrales, con frecuencias de igual importancia y sin redondear. Por ejemplo, cuatro «Siempre» en el primer parcial y cuatro «Frecuentemente» en el segundo corresponden al umbral 14 y devuelven «Se involucra y participa en iniciativas que favorecen la convivencia pacífica». Si falta una frecuencia, el resultado queda pendiente. Este es un criterio institucional para procesar las observaciones acordadas. El artículo 30 del Acuerdo y el Anexo 7 describen la evaluación formativa y consensuada, pero no prescriben esta operación entre parciales. [Acuerdo MINEDEC-MINEDEC-2026-00082-A](https://educacion.gob.ec/wp-content/uploads/downloads/2026/10/MINEDEC-MINEDEC-2026-00082-A.pdf) · [Anexo 7](https://drive.google.com/file/d/1P4zm4OJjx4U3KlqwV5JTceFz8_Po0msS/view)

El Gráfico 7 denomina la tercera entrega de Elemental «Parcial 3 Trimestral». La fila de comportamiento del formato ilustrativo del Anexo 17 contiene tres descripciones distintas, incluida una bajo «Tercer parcial». Esto evidencia cómo se muestra esa entrega, pero no establece si se debe capturar otra observación consensuada en este sistema o si la tercera descripción puede proceder de una consolidación. El candidato usa dos capturas también en Elemental y deja pendiente la definición institucional de esa tercera valoración. [Anexo 17, formato de Elemental](https://drive.google.com/file/d/1ePmMK_Hb6YBolxoh55Kj4hANTuFXa84J/view)
