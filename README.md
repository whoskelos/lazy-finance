# Lazy Finance

PWA de finanzas personales que registra los pagos de Apple Pay como gastos pendientes de confirmar.

La especificación está en [docs/lazy_finance.md](docs/lazy_finance.md).

## Desarrollo

Requiere Node.js 22.12 o superior y pnpm.

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Completa `.env.local` con la URL y la clave *publishable* del proyecto de Supabase.

| Comando | Uso |
|---|---|
| `pnpm dev` | Servidor de desarrollo |
| `pnpm test` | Tests |
| `pnpm lint` | Reglas de código y límites entre capas |
| `pnpm build` | Comprobación de tipos y compilación |
| `pnpm preview` | Vista previa de la compilación |

## Supabase

Las migraciones están en `supabase/migrations` y la función que recibe los pagos, en `supabase/functions/ingest-payment`. Los tests aplican las migraciones sobre un PostgreSQL embebido, así que no necesitan Docker.

El CLI está instalado en el proyecto y se ejecuta con `pnpm supabase <comando>`. Para iniciar sesión:

```bash
pnpm supabase login
```

El registro de usuarios está cerrado: las cuentas se crean desde el panel, en **Authentication → Users**.

## Releases

Subir cambios a `main` no toca producción: se despliega al publicar una release en GitHub. `main` debe poder desplegarse siempre; el workflow [ci.yml](.github/workflows/ci.yml) ejecuta lint, tests y build en cada push a `main` y en cada pull request.

### Versiones

[Versionado Semántico](https://semver.org/lang/es/), `MAYOR.MENOR.PARCHE`:

| Cambio | Cuándo | Ejemplo |
|---|---|---|
| Mayor | Rompe la compatibilidad | 1.4.2 → 2.0.0 |
| Menor | Funcionalidad nueva compatible (`feat:`) | 1.4.2 → 1.5.0 |
| Parche | Corrección de errores (`fix:`) | 1.4.2 → 1.4.3 |

Los commits siguen Conventional Commits y cada cambio visible se anota en [CHANGELOG.md](CHANGELOG.md), bajo `Unreleased`. Las preliminares (`2.0.0-beta.1`, `2.0.0-rc.1`) se marcan como pre-release en GitHub y no despliegan.

### Publicar

1. En `CHANGELOG.md`, convierte `Unreleased` en `## [X.Y.Z] - AAAA-MM-DD`, deja un `Unreleased` vacío y actualiza los enlaces del final.
2. Pon la misma versión en `package.json`, haz commit y súbelo a `main`.
3. Si hay migraciones nuevas, aplícalas en Supabase (`pnpm supabase db push`); la release no lo hace.
4. En GitHub, **Releases → Draft a new release**, crea la etiqueta `vX.Y.Z` y publícala.

El workflow falla si la etiqueta, `package.json` y `CHANGELOG.md` no coinciden.

### Volver atrás

Publica un parche con la corrección. Si es urgente, vuelve a ejecutar en **Actions** el workflow de la release anterior (GitHub lo permite durante 30 días). Las migraciones de la base de datos no se deshacen, así que deben ser compatibles con la versión anterior.

El workflow [release.yml](.github/workflows/release.yml) ejecuta lint y tests y, si pasan, despliega en Vercel. Los borradores y las pre-releases no despliegan; para pasar a estable, publica una release nueva `vX.Y.Z`.

Necesita tres secretos en **Settings → Secrets and variables → Actions**: `VERCEL_TOKEN` (se crea en la cuenta de Vercel), `VERCEL_ORG_ID` y `VERCEL_PROJECT_ID` (están en `.vercel/project.json` tras `vercel link`).

En Vercel, `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` deben ser de tipo **Config**, no Secret: el workflow no puede leer las Secret y se detiene.

## Arquitectura

El código se organiza por dominio (*screaming architecture*): las carpetas muestran qué hace la app, no con qué está hecha.

```
src/
├── app/              # Arranque, rutas y estilos globales
├── modules/
│   ├── auth/         # Inicio y cierre de sesión
│   ├── accounts/     # Cuentas y tarjetas vinculadas
│   ├── categories/   # Categorías de gasto e ingreso
│   ├── transactions/ # Movimientos pendientes y confirmados
│   ├── overview/     # Pantalla principal
│   └── settings/     # Página de ajustes
└── shared/           # Código sin conocimiento del negocio
```

Cada módulo puede tener estas capas. Se crean solo cuando hacen falta:

| Capa | Contenido | Puede depender de |
|---|---|---|
| `domain/` | Tipos y reglas de negocio | `shared` y otros dominios |
| `application/` | Casos de uso y stores | `domain` |
| `infrastructure/` | Acceso a Supabase | `domain` |
| `ui/` | Páginas y componentes | `application` y `domain` |

ESLint impide que `domain` dependa de frameworks o capas externas y que `shared` dependa de la app o sus módulos.

Los importes se manejan en céntimos enteros (`Cents`). La conversión desde y hacia la base de datos corresponde a `infrastructure`.
