# Changelog

Todos los cambios relevantes de este proyecto se documentan en este archivo.

El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/), y el proyecto sigue [Versionado Semántico](https://semver.org/lang/es/).

## [Unreleased]

## [1.5.0] - 2027-01-02

### Added

- Los pagos de Apple Pay de un comercio nuevo llegan con una categoría sugerida por IA (Gemini).

## [1.4.0] - 2026-12-30

### Added

- Devoluciones: al añadir un ingreso se puede marcar como devolución de un gasto, que resta de lo gastado sin subir el total.

### Fixed

- El aviso de pagos por confirmar incluye también los de meses anteriores.
- Al confirmar un pago de una tarjeta sin vincular ya no se preselecciona una cuenta, para no asignarlo a la equivocada.

## [1.3.0] - 2026-12-29

### Added

- Vinculación de tarjetas de Apple Pay a cuentas, también para los pagos sin confirmar ya recibidos.

## [1.2.0] - 2026-12-29

### Added

- Revisión de pagos de Apple Pay: confirmarlos con su categoría, cuenta y concepto, o eliminarlos.
- Avisos al guardar cuentas, categorías y el token, y un aviso de error que no desaparece cuando algo falla después de salir de la pantalla.
- Los movimientos se recargan al volver a la app, para ver los pagos recibidos mientras tanto.

## [1.1.0] - 2026-12-29

### Added

- La versión instalada se muestra en Ajustes.

### Fixed

- La app instalada ya no se queda sin responder al abrir una pantalla después de publicar una versión nueva.

## [1.0.0] - 2026-12-29

### Added

- Inicio de sesión con correo y contraseña, con el registro cerrado.
- Cuentas y categorías: crear, editar, archivar y restaurar.
- Gastos e ingresos manuales con concepto: añadir, editar y eliminar.
- Resumen del mes con total, gastado y disponible, anillo por categorías y movimientos agrupados.
- Opción por cuenta para empezar de cero cada mes.
- Pantalla para generar y revocar el token del Atajo de Apple Pay.
- App instalable (PWA).

[unreleased]: https://github.com/whoskelos/lazy-finance/compare/v1.5.0...HEAD
[1.5.0]: https://github.com/whoskelos/lazy-finance/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/whoskelos/lazy-finance/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/whoskelos/lazy-finance/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/whoskelos/lazy-finance/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/whoskelos/lazy-finance/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/whoskelos/lazy-finance/releases/tag/v1.0.0
