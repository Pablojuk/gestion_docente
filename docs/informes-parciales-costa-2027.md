# Informes individuales por parcial para Costa 2027–2028

## Integración en Boletines PDF

Boletines conserva sus filtros, su consulta de distributivo, los firmantes y su panel de vista previa, actualización, Excel e impresión. El selector «Informe correspondiente a» aparece en los tres trimestres del modelo `costa_2027` cuando se trata de calificaciones y el operador es el tutor designado del grupo o Rectorado. Para Anual y Trimestral se usan las plantillas institucionales existentes. Comportamiento usa la descripción consolidada de cada trimestre Costa en esas plantillas.

Matemática y las demás materias formativas elegibles, Cívica y Comportamiento habilitan el informe individual del grupo. Cívica se valora con las nueve observaciones de ese mismo parcial y Comportamiento deriva su texto de las cuatro compartidas. Animación a la Lectura, OVP, los cuadernos de desarrollo y Asistencia mantienen su flujo y no muestran el selector. El informe es individual por estudiante y abarca las materias formativas activas según el distributivo o cuaderno del grupo.

El informe toma exclusivamente el parcial seleccionado. Para las materias cuantitativas usa los aportes y refuerzos aplicados del cuaderno aprobado. Se distinguen los valores incompletos de los pendientes. Los proyectos y evaluaciones sumativas quedan reservados para el informe trimestral. En Elemental se exponen letras y sus equivalencias. Las optativas de Bachillerato identificadas por el catálogo institucional conservan una valoración cualitativa. La escala cuantitativa usa la precisión de dos decimales truncados y las equivalencias vigentes del sistema.

## Normativa y diseño

Se adaptó el artículo imprimible del HTML entregado. El informe conserva su composición, sus bloques, el A4 vertical y las firmas de tutoría, Rectorado y representante legal. Los códigos, nombres, observaciones y firmas del prototipo se sustituyeron por los datos del sistema. Se conservó la firma manual de recepción del representante legal. Los logotipos se resuelven mediante la configuración de identidad gráfica existente y, por defecto, los archivos oficiales `public/assets/ueeh-logo.webp` y `public/assets/ministerio-logo.png`.

Los artículos 7 y 8 del Acuerdo 2026-00082-A respaldan la escala cualitativa de Básica Elemental y los valores truncados de Media, Superior y Bachillerato. El artículo 9 respalda las valoraciones cualitativas de optativas y períodos pedagógicos especiales. Los artículos 30 y 39 disponen la descripción formativa del comportamiento y los contenidos y entrega de los informes. Las equivalencias numéricas DA, AA, PA y NA son la escala de referencia existente de Gestión Docente. [Acuerdo ministerial](https://educacion.gob.ec/wp-content/uploads/downloads/2026/10/MINEDEC-MINEDEC-2026-00082-A.pdf)

## Permisos, edición y trazabilidad

La consulta de informes nuevos exige tutoría activa del grupo o administración académica, trimestre del mismo año y matrícula activa. Devuelve solo las observaciones y los resultados estrictamente necesarios para un estudiante y parcial. Las recomendaciones pueden revisarse y guardarse antes de imprimir. La sugerencia académica se ofrece únicamente para materias con un resultado completo registrado que se encuentra por debajo del umbral de refuerzo. Evita inferir hábitos o circunstancias. El tutor puede sustituirla o escribir su propio texto. Si no hay registro, el informe marca ese apartado como pendiente.

Los textos se guardan en el esquema privado por matrícula, trimestre y parcial. Se controla la revisión para prevenir sobrescritura concurrente y se registran el usuario y el momento de la última edición. El historial de los documentos usa el mecanismo existente de Boletines.

## Preproducción

La plataforma oficial conserva su flujo de GitHub Pages en `main`. La rama `feature/costa-2027-evaluacion-integral` tiene su propio flujo de validación, sin pasos de despliegue. Las demostraciones deben compilarse con `VITE_PREPRODUCCION=true` y un backend de pruebas aislado. El ZIP local preparado para Antigravity mantiene sus datos sintéticos en un volumen propio y usa `http://localhost:8765/gestion_docente/`.

Un frontend independiente en Cloudflare Pages o ChatGPT Sites podría actualizarse desde el código de la rama y usar un proyecto Supabase dedicado con su clave publicable. La organización disponible tiene el plan gratuito con dos proyectos activos, que alcanza el límite documentado. El alojamiento estático no aporta por sí solo autenticación, persistencia PostgreSQL ni el contrato RPC de este candidato. Docker Compose local permite probar el mismo stack y guardar datos sin depender del chat. [Límite de Supabase Free](https://supabase.com/docs/guides/platform/billing-on-supabase) · [Cloudflare Pages y Git](https://developers.cloudflare.com/pages/configuration/git-integration/)
