# S7 — Despliegue en VPS

**Objetivo:** app en producción con HTTPS, en un esquema nuevo del PostgreSQL del VPS, con backup y vuelta atrás probados.

**Cubre:** R12

Las acciones sobre el VPS se hacen solo con autorización expresa, paso a paso.

## Datos necesarios

| Dato | Para qué |
|---|---|
| Acceso SSH y sistema operativo | Todo |
| Versión, contenedor y red del PostgreSQL (corre en Docker) | Compatibilidad y red |
| Nombre de la BD donde irá el esquema | Conexión |
| Usuario con permiso para crear esquema y roles | Una sola vez |
| Proxy existente (nginx, Traefik, Caddy, ninguno) | Publicación |
| RAM y disco libres | Dimensionar |

Ya definido: dominio (variable `DOMINIO` de `.env`; no se publica en el repo), esquema `finanzas`, sin backup externo.

## 1. Revisión previa (solo lectura)

- Versión de PostgreSQL ≥ 15; el esquema `finanzas` y los roles `finanzas_*` no existen. **Si existen, parar y preguntar.**
- Puertos, redes Docker, proxy y espacio en disco.
- DNS apuntando al VPS.

Después: igualar la versión mayor de PostgreSQL en local y repetir la puerta de calidad completa.

## 2. Preparar la base

- Backup completo de la BD existente antes de tocarla.
- Ejecutar el SQL de `infra/postgres/`: solo crea `finanzas` y sus dos roles.
- Límite de conexiones de `finanzas_app`: 15; la API usa como máximo 10.

## 3. Publicar

- Imágenes etiquetadas con el commit, nunca `latest`. Se construyen en local y se transfieren con `docker save | ssh docker load`; si hay registro privado, se usa ese.
- `.env` creado en el VPS con permisos 600 y secretos propios, distintos a los locales.
- Orden: `migrate` → `api` → `web`. Si `migrate` falla, no se sustituye la versión en marcha.
- `web` escucha solo en la red interna o en 127.0.0.1; el proxy añade HTTPS y redirige HTTP.
- Producción: cookie `Secure`, `/docs` desactivado, límites de memoria, reinicio automático y rotación de logs.
- nginx debe tomar la IP real que envía el proxy del VPS (`real_ip`); si no, el límite de intentos vería a todos con la misma IP.
- `ORIGENES_PERMITIDOS=https://$DOMINIO` y `COOKIE_SEGURA=true`.
- Crear el usuario de producción con el comando de S1.

## 4. Backup

- Diario: `pg_dump --schema=finanzas`, con 14 días de retención.
- Sin copia externa, por decisión del usuario: si se pierde el disco del VPS, se pierden los datos.
- Restauración probada en una BD temporal.

## 5. Volver atrás

- Conservar las 2 imágenes anteriores; volver es cambiar la etiqueta y levantar.
- Las migraciones deben admitir la versión anterior de la app. Un cambio que borre datos se hace en dos despliegues.

## Criterios de aceptación

| ID | Criterio | Test |
|---|---|---|
| S7-CA1 | `https://$DOMINIO` responde con certificado válido; HTTP redirige | Humo |
| S7-CA2 | Humo: login, crear, anotar, leer y eliminar una planilla con un usuario de prueba, que luego se desactiva | Humo |
| S7-CA3 | Los demás esquemas conservan las mismas tablas y dueños que antes | Comparar listado antes/después |
| S7-CA4 | `finanzas_app` no puede leer tablas de otros esquemas | Manual: SQL |
| S7-CA5 | Restaurar el backup reproduce el mismo número de filas por tabla | Script |
| S7-CA6 | Volver a la versión anterior funciona con los datos intactos | Ensayo |
| S7-CA7 | Tras reiniciar el VPS, la app vuelve sola | Ensayo, con permiso: afecta a otros servicios |
| S7-CA8 | Puertos de `api` y BD no accesibles desde internet por causa de esta app | Escaneo de puertos propio |
| S7-CA9 | Los servicios que ya estaban en el VPS siguen sanos | Comparar estado antes/después |

## Entregable extra

`docs/operacion.md`: desplegar, volver atrás, restaurar, crear usuario y ver logs.
