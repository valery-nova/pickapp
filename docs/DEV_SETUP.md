# Puesta en marcha para el equipo

Guía para que otra persona del equipo levante la plataforma y vea cómo avanza.

## Requisitos
- Node 20.9 o más nuevo (se desarrolla con Node 24) y npm.
- Para la app móvil, además: Flutter y un emulador o teléfono Android.
- No hace falta ninguna cuenta ni clave para ver la plataforma: funciona con las 5 tiendas de ejemplo.

## Levantar todo (un solo comando)
Desde la raíz del repositorio:

```bash
npm run dev
```

La primera vez instala las dependencias de `apps/backend` y `apps/panel`. Cuando termina muestra:

- Panel: http://localhost:3000
- API: http://localhost:4000/api/health

Se detiene con Ctrl+C. Entrá por `/login` → **Emprendedora** y elegí una de las tiendas de ejemplo (Aurora Beauty, Essence Parfums, Glow Lab, Bloom Natural o Casa Nova), o creá tu propia cuenta.

## Verlo desde otra computadora de la misma red
```bash
npm run dev:share
```

Compila el panel y lo deja accesible en la red; al final imprime una dirección como `http://192.168.x.x:3000`. La otra persona la abre en su navegador. Si Windows pregunta por el firewall, permití Node en redes privadas. No es para producción.

## Verlo desde fuera de la red
Opciones, de menos a más trabajo:
1. **Túnel temporal** (para una demo puntual): con `npm run dev:share` activo, `cloudflared tunnel --url http://localhost:3000` entrega una URL pública mientras dure el proceso. Cualquiera con esa URL puede entrar y crear cuentas; los datos son de prueba.
2. **Servidor propio**: el panel (`apps/panel`) se despliega en Vercel con *Root Directory* `apps/panel` y la variable `BACKEND_URL`; el backend (`apps/backend`, `npm start`) necesita un proceso que quede corriendo (por los eventos en vivo), por ejemplo en Render, Railway o Fly. Para esto hay que definir antes la base de datos y las claves (ver más abajo).

## Los datos se guardan
Sin base de datos conectada, el backend guarda un archivo en `apps/backend/.data/demo-db.json` (cuentas, tiendas, pedidos). Sobrevive a los reinicios. Cada persona tiene el suyo: no se sube a git.

- Empezar de cero con las tiendas de ejemplo: borrá esa carpeta `.data` y reiniciá.
- Cambiar la ubicación: variable `PICKAPP_DATA_FILE`. Desactivar el guardado: `PICKAPP_DATA_FILE=off`.

## Fotos de los productos
Sin hacer nada se ven ilustraciones. Para fotos reales de Unsplash: creá una clave gratuita en https://unsplash.com/developers y, en `apps/backend`:

```powershell
$env:UNSPLASH_ACCESS_KEY = "<tu clave>"
npm run mock:photos
```

Las claves nuevas permiten 50 pedidos por hora, así que puede hacer falta repetirlo una hora después (retoma donde quedó). Los créditos quedan en `apps/backend/public/mock/photos/CREDITS.md`.

## App móvil
```bash
cd apps/mobile
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000
```

`10.0.2.2` sirve para el emulador Android. Con un teléfono físico usá la IP de la computadora donde corre el backend. La carpeta `android/` no está en el repo: `apps/mobile/README.md` explica cómo generarla.

## Claves y credenciales
No están en el repositorio y no deben subirse. Se guardan en `apps/backend/.env.local` y `apps/panel/.env.local` (git las ignora). La lista de variables está en `apps/backend/README.md`; los valores se piden a quien administra Supabase, Clerk, la IA y LiveKit. Sin ellas todo corre con los datos de ejemplo.

## Ver el avance
Rama de trabajo: `nady07/plataforma-mvp`. El plan por fases está en `docs/ARCHITECTURE_PLAN.md` y el detalle técnico en `CLAUDE.md`.
