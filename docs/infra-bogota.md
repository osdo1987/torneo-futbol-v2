# Infraestructura Bogotá (OCI Always Free) — despliegue y operación

> Documento de la sesión 2026-12-16. Complementa `deploy-vm.md` (producción SJ) y `AGENTS.md`.
> Objetivo: dejar registro reproducible de lo que se creó en Bogotá y cómo desplegar/operar la app de torneos.

## 1. Contexto / por qué se hizo

- La VM de app en San José (`159.54.175.196`, `osdosoft-app-prd`) llevaba caída por un incidente de OCI (fuera de capacidad). La BD en SJ siguió viva.
- La cuenta OCI se actualizó a **PAYG** (límites subieron: `standard-a1-core-count = 250`, `standard-a1-memory-count = 1666`). **OJO: PAYG no significa gratis** (ver sección Costos).
- Se creó infraestructura en la región **`sa-bogota-1`** para probar rendimiento y como base de prod/dev separadas.

## 2. Costos — MUY IMPORTANTE

Solo es **$0 (Always Free)** si se respeta exactamente esto:

| Recurso | Límite Always Free | Lo usado |
|---|---:|---|
| `VM.Standard.A1.Flex` (ARM, Ampere) | **4 OCPUs y 24 GB RAM en total por cuenta** | 2 OCPUs / 12 GB (2 VMs × 1 OCPU/6 GB) |
| `VM.Standard.E2.1.Micro` (x86/AMD) | **2 instancias por cuenta** | 1 usada (`osdosoft-db-prd` en SJ) |
| Boot volumes | 200 GB total (Always Free) | 50 GB (app-bog) + 50 GB (db-bog) + 47 GB (app SJ) + 47 GB (db SJ) = 194 GB |

- **Cualquier otra shape** (`VM.Standard.E4/E5/E3/Standard3`, etc.) **genera costo** en PAYG. Se lanzó una `E4.Flex` temporal para validar y se **TERMINÓ** de inmediato (ver historial abajo). No volver a lanzarla.
- Queda margen A1: 2 OCPU / 12 GB libres. No superar 4/24 en total.
- La BD de SJ (`osdosoft-db-prd`, Micro) es prod actual: no terminarla.

## 3. Inventario OCI (estado al 2026-12-16)

### 3.1 VMs

| Nombre | Región | AD | Shape | OCPU/RAM | IP pública | IP privada | Estado | Rol |
|---|---|---|---|---:|---|---|---|---|
| `osdosoft-app-bogota` | sa-bogota-1 | pCES:SA-BOGOTA-1-AD-1 | VM.Standard.A1.Flex (ARM) | 1 / 6 GB | `157.137.220.243` | `10.0.1.92` | RUNNING | App torneos (Docker) |
| `osdosoft-db-bogota` | sa-bogota-1 | pCES:SA-BOGOTA-1-AD-1 | VM.Standard.A1.Flex (ARM) | 1 / 6 GB | `129.38.92.191` | `10.0.1.223` | RUNNING | BD (reservada, sin desplegar) |
| `osdosoft-db-prd` | us-sanjose-1 | pCES:US-SANJOSE-1-AD-1 (FD-3) | VM.Standard.E2.1.Micro | 1/8 / 1 GB | `192.9.130.203` | `10.0.0.147` | RUNNING | PostgreSQL prod (docker `teams_db_prod`) |
| `osdosoft-app-prd` (vieja) | us-sanjose-1 | — | (terminada) | — | `159.54.175.196` (ya no aplica) | — | **TERMINADA** | caída; disco preservado |

### 3.2 Discos de arranque (SJ)

| Disco | Tamaño | Estado | Nota |
|---|---:|---|---|
| Boot volume app SJ (`ocid1.bootvolume...rpsl55q`) | 47 GB | AVAILABLE | Disco x86 de la app original, **preservado** (intacto). No sirve para A1 (ARM) ni entre regiones. |
| Boot volume db SJ | 47 GB | AVAILABLE | adjunto a `osdosoft-db-prd` |

### 3.3 Red Bogotá (creada)

- VCN: `osdosoft-vcn-bogota` `10.0.0.0/16` (ocid1.vcn.oc1.sa-bogota-1.amaaaaaabxhg5uqa2inykkepzf7zkg73tptwkrkjgex24x3mcrdrlgmtth2a)
- Subnet pública: `osdosoft-subnet-public-bogota` `10.0.1.0/24` (ocid1.subnet.oc1.sa-bogota-1.aaaaaaaakhzwrgekit35qp4r7fdq2xcnycdkvwzquubr4jzdog5nuolfo5qa)
- Internet Gateway: `osdosoft-igw-bogota` + route table 0.0.0.0/0 -> IGW.
- Security List (ingress): TCP 22/80/443 desde 0.0.0.0/0; TODO el tráfico desde `10.0.0.0/16` (intra-VCN). Egress: todo. **Puerto 5432 NO expuesto a internet**.
- Imágenes usadas: `Canonical-Ubuntu-24.04-aarch64-2026.11.05-0` (ARM).

## 4. Acceso SSH

Claves (locales, NO van al repo):
- App (y VMs nuevas de app): `C:\Users\USUARIO\Downloads\vm-app\ssh-key-2026-05-11.key`
- BD (y VM nueva de BD): `C:\Users\USUARIO\Downloads\vm-bd\ssh-key-2026-05-11.key`

```bash
# App Bogotá (torneos)
ssh -i "C:/Users/USUARIO/Downloads/vm-app/ssh-key-2026-05-11.key" ubuntu@157.137.220.243

# BD Bogotá (reservada)
ssh -i "C:/Users/USUARIO/Downloads/vm-bd/ssh-key-2026-05-11.key" ubuntu@129.38.92.191

# BD San José (prod, sigue viva)
ssh -i "C:/Users/USUARIO/Downloads/vm-bd/ssh-key-2026-05-11.key" ubuntu@192.9.130.203
```

> La VM app vieja SJ `159.54.175.196` está caída/terminada. No usar.

## 5. Lo que se desplegó (app torneos en Bogotá)

- Repo: `/opt/torneo-futbol-v2` (origen `https://github.com/osdo1987/torneo-futbol-v2.git`, branch `main`).
- Docker `29.10.2` + Docker Compose `v5.8.1` (plugin `docker compose`, no el binario legacy).
- Red docker externa: `osdosoft_public`.
- Contenedores: `torneo_api_prod` (gunicorn :5000, interno) + `torneo_frontend_prod` (nginx :80).
- `.env` en `/opt/torneo-futbol-v2/.env` (chmod 600, NO commitear):
  - `FLASK_APP=run.py`, `FLASK_ENV=production`, `SEED_DEMO=0`
  - `DATABASE_URL=postgresql+psycopg2://teams_user:<PASSWORD>@192.9.130.203:5432/torneo_futbol` (**BD en SJ**, ver nota de rendimiento)
  - `JWT_SECRET_KEY` / `SECRET_KEY`: generados nuevos (secretos no reutilizados). Invalidan sesiones previas de esta instancia.
- La contraseña de BD se tomó del contenedor `teams_db_prod` en la VM BD SJ (`POSTGRES_PASSWORD`) y NO se documenta aquí.
- Se creó `/opt/torneo-futbol-v2/docker-compose.override.yml` para publicar el puerto 80 (la VM no tiene el gateway):
  ```yaml
  services:
    frontend:
      ports:
        - "80:80"
  ```
- Se abrieron puertos 80/443 en iptables de la VM (Ubuntu Oracle image trae REJECT por defecto). Regla insertada antes del REJECT.

### 5.1 Comandos de despliegue / operación (Bogotá)

```bash
ssh -i "C:/Users/USUARIO/Downloads/vm-app/ssh-key-2026-05-11.key" ubuntu@157.137.220.243
cd /opt/torneo-futbol-v2
git pull --ff-only origin main

# levantar (con override para exponer :80)
sudo docker compose -f docker-compose.prod.yml -f docker-compose.override.yml up --build -d

# estado / logs
sudo docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
sudo docker logs --tail 100 torneo_api_prod
sudo docker logs --tail 100 torneo_frontend_prod

# verificación local (dentro de la VM)
curl -s -o /dev/null -w '%{http_code}\n' http://localhost/
```

> A diferencia de la VM SJ (que usa `docker-compose` v1 y el gateway), aquí se usa `docker compose` (plugin v2) y se publica :80 directo con el override. NO mezclar con el gateway de SJ.

## 6. Incidentes resueltos en esta sesión

1. **VM SJ sin cupo (Out of host capacity)**: ~40 reintentos fallidos. Al subir la cuenta a PAYG, los límites subieron pero el free-tier Micro seguía sin cupo en SJ. Se lanzó una `VM.Standard.E4.Flex` (PAYG, **con costo**) solo para validar y se **TERMINÓ** conservando el disco. No repetir.
2. **405 en `POST /api/auth/login` (nginx)**: `frontend/nginx/default.conf` no tenía `location /api/` (solo `/apidocs`, `/flasgger_static`, `/static/` y el stream SSE). Nginx devolvía 405. **Fix:** agregar proxy `/api/` -> `torneo_api_prod:5000` (ya aplicado en la VM). **IMPORTANTE:** el fix también está en el working tree local (`frontend/nginx/default.conf`) pero **NO está commiteado** — hay que commitearlo/pushearlo.
3. **500 login (columna inexistente)**: el `.env` apuntaba a `teams_control` (esquema de teams) en vez de `torneo_futbol`. Fix: corregir `DATABASE_URL` a `.../torneo_futbol` y recrear contenedores.
4. **Puerto 80 no accesible**: contenedor escuchaba en 80 interno pero no publicado en host + iptables de Oracle rechazaba INPUT. Fix: override con `ports: 80:80` y regla iptables ACCEPT para 80/443 antes del REJECT.
5. **Recreación tras `docker compose down`**: el `down` pierde el puerto publicado si se levanta sin el override. Siempre levantar con `-f docker-compose.prod.yml -f docker-compose.override.yml`.

## 7. Rendimiento (medido)

- App+API local en VM Bogotá (sin BD): ~2–5 ms.
- Consulta `SELECT 1` desde contenedor en Bogotá -> BD en San José (`192.9.130.203:5432`): **~2243 ms** por consulta (latencia cross-region).
- **Conclusión:** usable pero lento en pantallas con varias consultas. Para rendimiento real, poner **app y BD en la misma región** (migrar BD a `osdosoft-db-bogota` 129.38.92.191 y apuntar `DATABASE_URL` a ella).

## 8. DNS / Cloudflare (estado)

- `torneos.osdosoft.com` -> **`157.137.220.243`** (VM app Bogotá). Verificado: `https://torneos.osdosoft.com` responde 200 y login llega a la API (401 credenciales inválidas = OK, no 405).
- `club-manager.osdosoft.com` / `e-shop.osdosoft.com` -> **siguen en `159.54.175.196` (SJ, caída)**. NO moverlos a 157.137.220.243: en esa VM solo está desplegado torneos.
- `osdosoft.com` y `www` -> Cloudflare Pages (independiente).
- Token Cloudflare que se usó en la sesión quedó **inválido**; para cambios de DNS por API se necesita uno nuevo con permiso `Zone:DNS:Edit` sobre `osdosoft.com`. SSL/TLS en modo Flexible/Full (origen es HTTP:80).

## 9. Pendientes recomendados

1. **Commitear y pushear** el fix de `frontend/nginx/default.conf` (bloque `/api/`).
2. **Migrar la BD a Bogotá** (`osdosoft-db-bogota`) para eliminar la latencia ~2.2 s: instalar Docker+Postgres en 129.38.92.191, restaurar dump de `torneo_futbol`, apuntar `DATABASE_URL` a 10.0.1.223, validar, luego repurponer micro SJ para dev.
3. Desplegar `club-manager` y `e-shop` en la VM app Bogotá (o decidir topología) y recién entonces mover sus DNS.
4. Opcional: rehacer la app SJ como A1.Flex/Micro cuando haya cupo, o consolidar todo en Bogotá.
5. Limpiar el archivo basura `nul` en el working tree local (artefacto Windows) y no commitearlo.


## 10. Teams Control (desplegado 2026-12-16)

- **App**: `teams-control-app` desplegada en VM Bogotá (`157.137.220.243`) junto a torneos, detrás de `osdosoft_gateway`.
- **Ruta repo en VM**: `/opt/teams-control-app` (copiada por tar; no es clone git). Compose: `docker compose -f docker-compose.prod.yml up --build -d`.
- **BD**: `teams_control` en **VM BD San José** (`192.9.130.203`, contenedor `teams_db_prod`, user `teams_user`). La BD fue recreada VACÍA (drop/create). Solo se creó el usuario `SUPER_ADMIN` (seed idempotente `scripts/seed_superadmin.py`, `SEED_SUPERADMIN=1`).
- **Credenciales superadmin**: guardadas en la VM app en `/opt/teams-control-app/.superadmin_credentials.txt` (chmod 600). No están en el repo.
- **Contenedores**: `teams_api_prod` (gunicorn :5000), `teams_frontend_prod` (nginx :80). Red `osdosoft_public`.
- **Gateway** (`~/osdosoft-gateway` en VM app, contenedor `osdosoft_gateway`, publica :80):
  - `torneos.osdosoft.com` -> `torneo_frontend_prod:80`
  - `club-manager.osdosoft.com` / `osdosoft.com` / `www.osdosoft.com` -> `teams_frontend_prod:80`
  - Torneos ya NO publica :80 directo; va por el gateway.
- **DNS pendiente**: apuntar `club-manager.osdosoft.com` a `157.137.220.243` en Cloudflare (hoy sigue en 159.54.175.196 caído). `osdosoft.com/www` están en Cloudflare Pages.
- **Cambios de código (teams-control-app, locales, sin commit)**: `scripts/seed_superadmin.py` (nuevo), `entrypoint.prod.sh` (seed_superadmin), `docker-compose.prod.yml` (env/logging/red/gunicorn), `.env.prod.example`, `frontend/Dockerfile` (NODE_OPTIONS), `.gitignore`, `docker-compose.override.yml`.
