# Reglas de dominio verificadas

Este documento separa las reglas localizadas en los repositorios originales. No constituye una homologación entre ambos sistemas.

## UEEH

Fuente: `Pablojuk/UEEH`, especialmente `src/domain/calculations.py`, `src/infrastructure/persistence/schema.py` y `src/application/services/grade_registration_service.py`.

### Cálculos identificados

- El promedio formativo y el promedio sumativo aplican la regla de mejora: si la nota de mejora es superior a la nota base, se promedia ambas; si no, se conserva la nota base.
- Los promedios resueltos se truncan a dos decimales con criterio equivalente a `ROUND_DOWN`.
- La nota trimestral se calcula con ponderación 70 % formativo y 30 % sumativo, y se trunca a dos decimales.
- El promedio anual se calcula como la media aritmética de los tres trimestres y se trunca a dos decimales.
- La escala cualitativa institucional de cuatro niveles es: DA (9,00–10,00), AA (7,00–8,99), PA (4,01–6,99) y NA (≤ 4,00).
- La regla de supletorio conserva la nota final cuando es igual o superior a 7; si es inferior a 7 y el supletorio alcanza 7, la definitiva pasa a 7.
- La valoración de acompañamiento pondera Siempre=4, Frecuentemente=3, Ocasionalmente=2 y Nunca=1, con intervalos de valoración A+ a E- definidos en el código fuente.

### Entidades de persistencia localizadas

- configuración del sistema e institución;
- docentes;
- cursos, paralelos y asignaturas;
- períodos lectivos y trimestres;
- estudiantes y matrículas;
- asignaciones docentes;
- registros de calificaciones y supletorios;
- configuración de actividades;
- evaluaciones de acompañamiento;
- configuración de habilidades de acompañamiento;
- evaluaciones de animación a la lectura;
- evaluaciones de orientación vocacional;
- registros y justificaciones de asistencia (incorporados por migración de compatibilidad).

### Consideraciones de implementación

- La configuración permite entre 1 y 20 actividades por asignación y trimestre; el servicio usa 3 por defecto cuando no existe configuración.
- El servicio excluye de la lógica cuantitativa básica las asignaturas especiales identificadas en el código: orientación vocacional y profesional, comportamiento, acompañamiento integral en el aula y animación a la lectura.
- Se deben portar y probar las reglas específicas de cada módulo antes de habilitar su registro en la web.

## CERTI_UEEH

Fuente: `Pablojuk/CERTI_UEEH`, especialmente `procesador_notas.py`, `asistencia.js` y sus plantillas HTML.

### Funciones y procesos localizados

- Importación y lectura de archivos Excel.
- Consolidación de información de T1, T2, T3 y supletorios.
- Generación de boletines PDF.
- Plantillas de certificados por nivel/grado, incluidos formatos de BGU y optativas.
- Catálogo de asignaturas y correspondencia de nombres.
- Escalas cualitativas y presentación de notas en certificados.
- Registro de asistencia por trimestre y resumen anual.
- Configuración de períodos trimestrales, exclusión de días sin clases y validación de superposición de períodos.

### Reglas de asistencia localizadas

- Se manejan tres trimestres: T1, T2 y T3.
- Los períodos requieren fechas válidas y la fecha inicial no puede superar la fecha final.
- Los períodos de los trimestres no deben superponerse.
- Los días lectivos excluyen fines de semana y fechas configuradas como días sin clases.
- Las faltas pueden ser justificadas o injustificadas.
- El resumen anual suma los trimestres configurados.

## Regla de migración

No se deben mezclar automáticamente las funciones homónimas de UEEH y CERTI_UEEH. Antes de consolidar una fórmula compartida se compararán las implementaciones originales y se crearán pruebas con casos de borde y resultados esperados.
