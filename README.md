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
