# S7 — Despliegue en VPS

**Objetivo:** app en producción con HTTPS, con PostgreSQL propio y vuelta atrás probada, sin afectar a lo que ya corre en el servidor.

**Cubre:** R12

Las acciones sobre el VPS se hacen solo con autorización expresa.

## Decisiones

| Tema | Decisión |
|---|---|
| Base de datos | PostgreSQL 16.15 propio en su contenedor, con esquema `finanzas`. El único que había era del entorno de pruebas de otra app: si lo recrean, los datos se perderían |
| Publicación | Traefik existente: la app se une a su red y se anuncia con etiquetas. No se edita ni reinicia nada ajeno |
| Datos | Empieza de cero |
| Backup | Sin backup automático, por decisión del usuario: si se pierde el disco o el volumen, se pierden los datos |
| Reinicio del servidor | No se ensaya: cortaría las demás apps. Los contenedores vuelven solos (`restart: unless-stopped`) |

Dominio, servidor y red del proxy van en `.env`; no se publican en el repo.

## Forma

```
Internet → Traefik (HTTPS) → web → api → db
           └ red del proxy ┘   └ red propia, sin salida ┘
```

- Solo `web` entra en la red del proxy. Ningún contenedor publica puertos.
- `web` llama a la API por un nombre único, `finanzas-api`: en la red del proxy ya hay otro servicio llamado `api`.
- Memoria máxima: db 256 MB, api 512 MB, web 64 MB. La API necesita unos 330 MB con 4 accesos a la vez (Argon2).
- Traefik añade HSTS. nginx toma de él la IP real del visitante; si no, el límite de intentos vería a todos con la misma.
- `ORIGENES_PERMITIDOS=https://$DOMINIO` y cookie `Secure`.
- `.env` del VPS con permisos 600 y claves propias, creadas la primera vez.

## Publicar

`node scripts/desplegar.mjs` publica el commit actual:

1. Construye las imágenes en local, etiquetadas con el commit; nunca `latest`.
2. Las envía por SSH y las guarda como archivo en el VPS.
3. `migrate` → `api` → `web`. Si `migrate` falla, sigue la versión en marcha; si la nueva no arranca, se repone la anterior.
4. Ejecuta el humo contra el dominio.

## Volver atrás

- Se conservan la versión en marcha y las 2 anteriores, como archivo: el servidor borra cada noche las imágenes sin uso.
- `node scripts/desplegar.mjs --version COMMIT`. No deshace migraciones.
- Las migraciones deben admitir la versión anterior de la app. Un cambio que borre datos se hace en dos despliegues.

## Criterios de aceptación

| ID | Criterio | Test |
|---|---|---|
| S7-CA1 | `https://$DOMINIO` responde con certificado válido; HTTP redirige | Humo |
| S7-CA2 | Entrar, crear, anotar, leer y eliminar una planilla en producción | Humo |
| S7-CA3 | Contenedores, configuración, puertos y esquemas ajenos siguen igual que antes | Comparar antes/después |
| S7-CA4 | `finanzas_app` no puede crear tablas ni leer las claves de los roles | Manual: SQL |
| S7-CA5 | Se puede elegir la contraseña al crear un usuario, sin que quede en pantalla ni en el historial | Integración |
| S7-CA6 | Volver a la versión anterior funciona con los datos intactos | Ensayo |
| S7-CA7 | Al recrear los contenedores, la app vuelve sola con sus datos | Ensayo |
| S7-CA8 | Puertos de `api` y BD no accesibles desde internet por causa de esta app | Escaneo de puertos propio |
| S7-CA9 | El límite de intentos usa la IP real del visitante | E2E |

## Entregable extra

[docs/operacion.md](../../docs/operacion.md): desplegar, volver atrás, crear usuario, ver logs y retirar la app.
