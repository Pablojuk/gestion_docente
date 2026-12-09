# Avance móvil · M1

- Rama `feature/mobile-offline-first` derivada de `6b04b879637e9cbaf77a2e8457c86ddb82cb7058`, cabeza de `refactor/pre-mobile-architecture` al crear el piloto. Los cambios desde el último código probado `9c7124f` hasta la base eran documentación.
- `capacitor.config.ts`, `android/` e `ios/` versionan la configuración y las plantillas nativas. Los bundles copiados se generan mediante `cap sync`.
- `vite.mobile.config.ts`, `mobile/`, `package*.json`, `tsconfig*.json` y `.gitignore` incorporan la entrada separada, la consulta sintética y las dependencias.
- `.github/workflows/mobile-m1.yml` y `tests/mobile/` versionan las comprobaciones web, del piloto y de integridad de paquetes.
- Los resultados de compilación y pruebas se registran en [mobile-testing.md](mobile-testing.md). Las decisiones para esta etapa quedan en [mobile-architecture.md](mobile-architecture.md).
- M2 pendiente de autorización. El siguiente objetivo es una prueba de almacenamiento cifrado con datos sintéticos, migración local y ciclo de claves.

## Cierre de M1 · 9 de diciembre de 2026

| Revisión | Resultado |
|---|---|
| [`1fa8dd2`](https://github.com/Pablojuk/gestion_docente/commit/1fa8dd2921567a577e0e1d5c02d599c831e29f43) | Implementación, proyectos nativos, flujo de Actions, pruebas y documentación inicial. |
| [Actions 48434918135](https://github.com/Pablojuk/gestion_docente/actions/runs/48434918135) | Build web, 38 pruebas académicas de TypeScript, Chromium, WebKit, APK de depuración y app iOS Simulator aprobados. |
| Revisión documental de cierre | Registra la evidencia de CI, los artefactos, el alcance de la verificación y la evaluación documental de un candidato SQLite para M2. |

La verificación de ramas confirmó que `main` seguía en `f9e5e8c7c71f283bfa546a6bdafefce7d6777022` y la rama de referencia en `6b04b879637e9cbaf77a2e8457c86ddb82cb7058`. La M1 queda disponible para revisión con datos sintéticos. La validación de uso en dispositivos y la autorización de M2 siguen pendientes.
