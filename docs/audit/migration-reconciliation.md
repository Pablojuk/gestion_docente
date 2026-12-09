# Conciliación de migraciones

**Referencia estable** · `f9e5e8c7c71f283bfa546a6bdafefce7d6777022`
**Rama de revisión** · `fix/pre-mobile-security`
**Fuente de trabajo** · `pre-mobile-audit.md`, 9 de diciembre de 2026.

## Resultado del contraste

La reconsulta de producción confirmó 45 versiones registradas. La referencia estable contiene 31 archivos y la rama aislada contiene 48. Para cada archivo se calculó SHA-256 del SQL UTF‑8 con líneas LF y sin espacios de borde. En producción se calculó la misma huella sobre `schema_migrations.statements` en una consulta de solo lectura.

- Los **31 SQL existentes** igualaron su huella, incluidos los **17 renombrados**. Se conservan los bytes de los archivos locales renombrados.
- Se recuperaron **12 SQL técnicos** del historial y se verificó su huella.
- Se reconstruyeron **dos versiones con datos de instalación excluidos**. `configure_initial_ueeh_institution` contiene las siete columnas del DDL histórico. El contenido de configuración se define por entorno. `bootstrap_rector_dual_admin_teacher_roles` reserva la versión y documenta el alta por procedimiento separado. No contiene un correo, UUID de una persona ni asignación automática de roles. Estas dos versiones son reconstrucciones para instalaciones nuevas, con huellas diferentes a sus originales, y deben conservarse como excepciones explícitas.

## Validación de la reconstrucción

El script `scripts/check-backend-replay.mjs` ejecutó 45 archivos en PostgreSQL 17.5 aislado por PGlite 0.3.15, con esquemas auxiliares mínimos de los servicios gestionados. Restauró un backup a una segunda instancia, verificó un perfil sintético creado por el trigger y una referencia sintética de Storage, y comparó el inventario antes/después. La base reconstruida no traía cuentas, estudiantes, matrículas ni cuadernos.

| Objeto comparado con PostgreSQL 17.12 vigente | Entradas | Coincidencia |
|---|---:|---:|
| Relaciones, incluidas opciones de RLS y vista | 42 | 42 |
| Columnas, tipos, valores predeterminados y nulabilidad | 363 | 363 |
| Restricciones | 205 | 205 |
| Índices | 94 | 94 |
| Políticas, incluida la de logos | 106 | 106 |
| Permisos efectivos CRUD para anon y authenticated | 84 | 84 |
| Funciones, definición y permisos efectivos de ejecución | 78 | 77 |
| Triggers académicos y de perfil | 25 | 25 |
| Enum | 1 | 1 |
| Configuración del bucket de logos | 1 | 1 |
| **Total** | **999** | **998** |

La diferencia confirmada es `private.handle_new_user()`. La definición operativa asigna roles a una identidad fija. La rama reconstruye el perfil mediante la versión estructural del historial y deja el alta de roles bajo bootstrap explícito. Por privacidad se omite la identidad y no se versiona la excepción. Revisar la configuración de registro, el origen de la diferencia y la continuidad administrativa en staging antes de autorizar una corrección de producción. No se verificó un abuso.

PGlite acredita el esquema PostgreSQL de aplicación y un ciclo de backup/restore de ese motor. La prueba usa objetos auxiliares para Auth y Storage. El simulacro de Docker cubrió Auth, Storage, PostgREST, Edge y comparación de bytes de almacenamiento mediante API. Los parámetros hospedados que quedan fuera del catálogo SQL requieren verificación antes de aprobar el cambio en producción.

## Migraciones recuperadas o reconstruidas

| Versión | Nombre | Evidencia |
|---|---|---|
| 20261204021051 | initial_single_institution_academic_schema | SHA-256 SQL igual |
| 20261204021126 | tighten_teacher_student_row_access | SHA-256 SQL igual |
| 20261204021236 | tighten_rls_and_remove_permissive_duplicates | SHA-256 SQL igual |
| 20261204021317 | least_privilege_api_grants | SHA-256 SQL igual |
| 20261204022053 | configure_initial_ueeh_institution | DDL conservado, datos excluidos |
| 20261204024123 | bootstrap_rector_dual_admin_teacher_roles | Bootstrap nominal excluido |
| 20261204135007 | account_security_management | SHA-256 SQL igual |
| 20261204135118 | account_security_admin_helpers | SHA-256 SQL igual |
| 20261204135230 | account_security_rpc_wrappers | SHA-256 SQL igual |
| 20261204135644 | complete_required_password_change | SHA-256 SQL igual |
| 20261204140209 | secure_password_change_completion | SHA-256 SQL igual |
| 20261204140359 | account_security_self_status | SHA-256 SQL igual |
| 20261204141118 | restrict_admin_edge_access | SHA-256 SQL igual |
| 20261204165106 | docentes_correo_contacto | SHA-256 SQL igual |

## Versiones renombradas

| Migración | Versión en Git estable | Versión registrada |
|---|---|---|
| `registro_cualitativo_elemental` | 20261205211635 | 20261205212256 |
| `cuaderno_por_insumos` | 20261206024603 | 20261206025414 |
| `cuadernos_especiales_elemental` | 20261206034637 | 20261206035011 |
| `plantillas_elemental_por_grupo` | 20261206040642 | 20261206040859 |
| `cuadernos_basica_media` | 20261206041600 | 20261206041746 |
| `refuerzos_basica_media` | 20261206044206 | 20261206044457 |
| `proteger_matriculas_con_calificaciones` | 20261206141000 | 20261206140933 |
| `cuadernos_basica_superior` | 20261206145000 | 20261206145213 |
| `ponderacion_sumativa_por_periodo` | 20261206151000 | 20261206150714 |
| `cuadernos_bachillerato` | 20261206202000 | 20261206202101 |
| `proteger_columnas_sumativas` | 20261206202700 | 20261206202847 |
| `cuadernos_inicial_preparatoria` | 20261206203800 | 20261206204311 |
| `control_asistencia` | 20261207023600 | 20261207023828 |
| `optimizar_catalogo_asistencia` | 20261207024500 | 20261207024630 |
| `asistencia_mensual` | 20261207030000 | 20261207025940 |
| `acceso_docente_desde_directorio` | 20261207135614 | 20261207140300 |
| `cierre_anual_y_supletorios` | 20261207144218 | 20261207144847 |

## Reconciliación y reversión

Usar las versiones registradas en Supabase como orden de replay en instancias nuevas. Las versiones recuperadas ya figuran en el libro de producción. Mantener las dos reconstrucciones marcadas y documentar su contenido excluido. No reejecutar versiones históricas, editar `schema_migrations` ni usar `migration repair` para convertir diferencias de contenido en coincidencias. Cualquier corrección aprobada debe viajar en una migración posterior con su propia revisión y comparación de catálogo.

Para revertir en esta fase, conservar el punto estable y abandonar o revertir los commits en la rama independiente. Producción sigue fuera del procedimiento de reversión porque no recibe cambios con esta fase.

## Migración posterior para el trigger

Se añadió una migración nueva y separada del historial conciliado. El simulacro aplica 46 archivos en total: 45 históricos y la actualización del trigger. La diferencia histórica permanece documentada. La actualización crea perfiles sin asignar roles y exige un administrador general válido si la instancia contiene usuarios.

Para el ensayo del CLI 3.5.0 se añade `BEGIN/COMMIT` alrededor de `20261204231621_numerar_estudiantes_y_eliminar_lista.sql` en la copia temporal. El primer intento evidenció SQLSTATE 25P01 en su `LOCK TABLE`. Los bytes reconciliados del historial permanecen en la rama. El wrapper conserva el alcance transaccional del archivo y se usa exclusivamente en el entorno aislado.


La reconciliación histórica permanece en 45 archivos. La rama añade tres versiones posteriores con alcance aislado.

| Versión nueva | Objetivo | Verificación |
|---|---|---|
| `20261209143037` | Quitar la asignación automática de roles y preservar administradores existentes | [46 migraciones](https://github.com/Pablojuk/gestion_docente/actions/runs/48326495652) y pruebas con usuarios sintéticos en PostgreSQL |
| `20261209144142` | Limitar la política de lectura docente al contexto de cada matrícula | [47 migraciones](https://github.com/Pablojuk/gestion_docente/actions/runs/48327276852) con matriz de permisos |
| `20261209144612` | Crear instantáneas de certificados en el servidor | [48 migraciones](https://github.com/Pablojuk/gestion_docente/actions/runs/48397050452) con emisión, revocación y restitución de catálogo |

Los hashes y la comparación de paridad con producción corresponden a la reconstrucción base. Las tres diferencias posteriores son cambios intencionados de la rama. B, C y D conservan el historial conciliado.
