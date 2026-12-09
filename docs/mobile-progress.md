# Avance móvil · M1

- Rama `feature/mobile-offline-first` derivada de `6b04b879637e9cbaf77a2e8457c86ddb82cb7058`, cabeza de `refactor/pre-mobile-architecture` al crear el piloto. Los cambios desde el último código probado `9c7124f` hasta la base eran documentación.
- `capacitor.config.ts`, `android/` e `ios/` versionan la configuración y las plantillas nativas. Los bundles copiados se generan mediante `cap sync`.
- `vite.mobile.config.ts`, `mobile/`, `package*.json`, `tsconfig*.json` y `.gitignore` incorporan la entrada separada, la consulta sintética y las dependencias.
- `.github/workflows/mobile-m1.yml` y `tests/mobile/` versionan las comprobaciones web, del piloto y de integridad de paquetes.
- Los resultados de compilación y pruebas se registran en [mobile-testing.md](mobile-testing.md). Las decisiones para esta etapa quedan en [mobile-architecture.md](mobile-architecture.md).
- M2 pendiente de autorización. El siguiente objetivo es una prueba de almacenamiento cifrado con datos sintéticos, migración local y ciclo de claves.
