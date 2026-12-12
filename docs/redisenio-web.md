# Rediseño web de Gestión Docente

La rama `feature/web-pastel-redesign` parte del piloto web M2.4 en `99a9ddc102ece74aa6994c0d19a02b04dfca364e`. El propietario aprobó la maqueta de D1 y D2 antes de integrar el diseño en React.

| Fase | Trabajo integrado |
| --- | --- |
| D3 | Paleta y componentes visuales compartidos en `src/web-theme.css`. Navegación clara con identidad institucional, búsqueda, menú móvil operable por teclado y acceso a la cuenta. Se conservan las reglas de visibilidad y la protección del cuaderno con cambios pendientes. |
| D4 | Agenda diaria, cuadrícula semanal y calendario mensual. La cuadrícula usa los minutos que entrega el repositorio y asigna carriles a los intervalos simultáneos. La vista semanal usa una agenda táctil en pantallas pequeñas. El calendario auxiliar, los filtros y el resumen se calculan con las clases del rango de consulta. La agenda abre la misma `MatrizAsistencia` que el módulo tradicional. |
| D5 | Estilos de pantalla compartidos en acceso, configuración, directorios, cuadernos y controles documentales. Los generadores y las plantillas oficiales de PDF e impresión conservan su código. |
| D6 | Al reducir períodos, `PlanEditor` enumera las duraciones especiales y pausas afectadas. Cancelar conserva el plan y confirmar actualiza la cantidad y retira las referencias incompatibles en una sola operación del borrador. La validación canónica continúa en `bloquesJornada` y en el servidor. |
| D7 | Compilación TypeScript y Vite, 43 pruebas unitarias, nueve regresiones de documentos y flujos académicos en Chromium y un recorrido del rediseño con respuestas sintéticas. |
| D8 | Candidato en rama independiente para revisión. El despliegue corresponde a Antigravity en una intervención posterior autorizada por el propietario. |

## Verificación local

- El recorrido en Chromium comprobó administración y docencia, intervalos simultáneos, duraciones diferentes, recreos, suspensión, navegación mensual, menú mediante teclado y la reducción de períodos con cancelación y confirmación. Se revisaron anchos de 1440, 768 y 390 px. El recorrido terminó sin errores de consola.
- Se guardó una marca con observación mediante la clase del horario. La misma sesión simulada fue visible en el módulo tradicional. Las pruebas existentes también verificaron vigencias, asistencia masiva, exportación de boletines y PDF paginado.
- La validación directa contra Supabase aislado, WebKit y dispositivos físicos queda pendiente. El recorrido sintético ejercitó el frontend y sus contratos HTTP. La referencia de la validación anterior del servidor es [M2.4 en entorno aislado](m24-validacion.md).

## Decisiones de integración

- Se conservó Día como la vista inicial y el selector de vista existente. Semana presenta la cuadrícula aprobada. Sábado y domingo aparecen en la cuadrícula cuando hay clases visibles o cuando se selecciona esa fecha.
- Los bloques muestran las horas recibidas para cada jornada, incluidas variaciones. `ClaseHorario` aporta las pausas, los intervalos y la suspensión, sin un indicador independiente de jornada especial. El rótulo «Jornada especial» de la maqueta queda sujeto a que el contrato ya entregue ese dato al usuario.
- El resumen distingue clases programadas, suspendidas y clases activas con o sin marcas. La categoría «Sin marcas» incluye las clases todavía no dictadas dentro del rango seleccionado.
- La consulta y escritura de asistencia mantienen el período, curso, paralelo, materia, fecha y ordinal oficial, junto con el control de revisiones. Las migraciones, las políticas y las funciones del servidor quedan fuera de esta entrega.

## Comandos de comprobación

```sh
npm ci
npm run typecheck
npm run build
node --test --test-concurrency=1 tests/regression/academics.test.mjs tests/regression/horario.test.mjs
```

Las nueve pruebas de navegador reutilizan `tests/regression/browser_documents.py`, Vite en el puerto local 4188 y una URL de Supabase local. El archivo de pruebas intercepta las solicitudes y utiliza datos sintéticos.
