# Operación en producción

La app vive en `/var/www/finanzas` del VPS como proyecto Compose `finanzas`: `web`, `api` y `db`. Traefik, que es de otro proyecto, le da HTTPS.

## Publicar

Requisitos en esta máquina: Docker, Node 24, acceso SSH por llave y, en `.env`, `DOMINIO` y las variables `VPS_*` de `.env.example`.

```
node scripts/verificar.mjs       # todo en verde
git commit ...                   # se publica solo lo que está en git
node scripts/desplegar.mjs
```

La primera vez crea `.env` en el VPS con claves nuevas. No se copian a ningún otro sitio.

### Si el certificado no sale

Solo puede pasar la primera vez o al renovar. El navegador avisa de un certificado no válido y `docker logs traefik` muestra el motivo.

`404 … Certificate not found` es un fallo pasajero de Let's Encrypt. Esperar unos minutos y, en `/var/www/finanzas`, ejecutar `docker compose restart web`: Traefik lo vuelve a pedir. No insistir: hay un máximo de 5 por semana para el mismo dominio.

## Volver a una versión anterior

```
node scripts/desplegar.mjs --version COMMIT
```

Se guardan la versión en marcha y las 2 anteriores en `versiones/`. Si el commit no está, el comando muestra los que hay.

## En el VPS

Desde `/var/www/finanzas`:

| Para | Comando |
|---|---|
| Ver estado | `docker compose ps` |
| Ver registros | `docker compose logs --tail 100 api` |
| Crear usuario | `docker compose exec api python -m app.cli crear-usuario --username ana --nombre "Ana"` |
| Cambiar contraseña | `docker compose exec api python -m app.cli cambiar-clave --username ana` |
| Copia manual | `docker compose exec -T db pg_dump -U postgres -n finanzas finanzas > copia.sql` |

La contraseña se genera y se muestra una vez. Con `--elegir`, la pide sin mostrarla. Cambiarla cierra las sesiones de ese usuario.

No hay copias automáticas.

## Comprobar

```
node scripts/humo.mjs https://DOMINIO
```

Con `HUMO_USUARIO` y `HUMO_CLAVE` en el entorno, además entra, crea una planilla de prueba y la elimina.

## Retirar la app

`docker compose down` la detiene y conserva los datos. `docker compose down -v` borra también la base de datos, sin vuelta atrás. Las demás apps no se ven afectadas.
