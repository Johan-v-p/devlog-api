<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Johan-v-p/devlog-api/main/docs/banner-tinta.svg">
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Johan-v-p/devlog-api/main/docs/banner-papel.svg">
  <img alt="devlog: Registro diario de estudio: sesiones, rachas y metas." src="https://raw.githubusercontent.com/Johan-v-p/devlog-api/main/docs/banner-tinta.svg" width="100%">
</picture>

# DevLog API 📊

> API REST para que developers registren y analicen su progreso de aprendizaje diario.

[![FastAPI](https://img.shields.io/badge/FastAPI-0.136-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python)](https://python.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square&logo=postgresql)](https://postgresql.org)
[![Docker](https://img.shields.io/badge/Docker-Containerized-2496ED?style=flat-square&logo=docker)](https://docker.com)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

---

## 🌐 Demo en vivo

| Recurso | URL |
|---|---|
| 🖥️ Interfaz web | [johan-v-p.github.io/devlog-ui](https://johan-v-p.github.io/devlog-ui/) |
| 📖 API Docs (Swagger) | [devlog-api-l9sw.onrender.com/docs](https://devlog-api-l9sw.onrender.com/docs) |

> ⚡ **Nota:** El servidor usa el plan gratuito de Render — la primera petición puede tardar ~30 segundos mientras despierta.

---

## 📌 ¿Qué problema resuelve?

Los developers que aprenden por su cuenta no tienen una forma estructurada de medir su progreso. DevLog API permite:

- Registrar sesiones de estudio con horas, tecnologías y nivel de energía
- Visualizar estadísticas de progreso (racha de días, horas por semana, tecnologías más estudiadas)
- Establecer metas semanales y hacer seguimiento de su cumplimiento
- Identificar patrones de productividad personal a lo largo del tiempo

---

## 🚀 Funcionalidades

### Gestión de usuarios
- Registro y autenticación con email y contraseña
- Hash seguro de contraseñas con **Argon2** (pwdlib)
- Autenticación stateless con **JWT**

### Sesiones de estudio
- Registro de sesiones con fecha, horas totales y nivel de energía (1-5)
- Notas opcionales por sesión
- Historial completo con paginación

### Tecnologías
- Catálogo de tecnologías sin duplicados
- Asociación de múltiples tecnologías por sesión con horas individuales
- Estadísticas de uso por tecnología

### Metas semanales
- Creación de metas con objetivo de horas y rango de fechas
- Cálculo automático de progreso basado en sesiones registradas
- Sin tabla extra — el progreso se calcula con queries SQL

### Estadísticas
- Total de horas acumuladas
- Horas por semana / mes
- Racha de días consecutivos de estudio
- Tecnología más estudiada del período

---

## 🏗️ Arquitectura

El proyecto sigue una **arquitectura por capas** con separación clara de responsabilidades:

```
Request HTTP
     │
     ▼
  Routers          → Valida datos con Pydantic, enruta al service
     │
     ▼
  Services         → Lógica de negocio, reglas y transformaciones
     │
     ▼
  Repositories     → Queries a PostgreSQL con SQLAlchemy
     │
     ▼
  PostgreSQL
```

### Estructura de carpetas

```
devlog-api/
│
├── app/
│   ├── main.py                  # Punto de entrada — registra routers
│   ├── core/
│   │   ├── config.py            # Variables de entorno (pydantic-settings)
│   │   ├── database.py          # Engine, SessionLocal, Base, get_db
│   │   ├── security.py          # Hash de passwords + JWT
│   │   └── auth_dependency.py   # Dependencia de autenticación
│   ├── models/                  # Tablas SQLAlchemy
│   ├── schemas/                 # Validación Pydantic (Create/Update/Response)
│   ├── routers/                 # Endpoints FastAPI
│   ├── services/                # Lógica de negocio
│   └── repositories/            # Queries a la BD
│
├── migrations/                  # Alembic — historial de cambios en BD
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 🗄️ Modelo de datos

```
usuarios (1) ──────────────────── sesiones (N)
                                       │
                                       │ (N:M via tabla pivote)
                                       │
                                  tecnologias (M)

usuarios (1) ──────────────────── metas_semanales (N)
```

### Tablas principales

| Tabla | Descripción |
|---|---|
| `usuarios` | Datos de autenticación y perfil |
| `sesiones` | Registros de estudio por día |
| `tecnologias` | Catálogo único de tecnologías |
| `sesion_tecnologias` | Relación N:M sesiones ↔ tecnologías |
| `metas_semanales` | Objetivos de horas por período |

---

## 🛠️ Stack tecnológico

| Categoría | Tecnología |
|---|---|
| **Framework** | FastAPI 0.136 |
| **Lenguaje** | Python 3.12 |
| **Base de datos** | PostgreSQL 16 |
| **ORM** | SQLAlchemy 2.0 |
| **Migraciones** | Alembic |
| **Validación** | Pydantic v2 |
| **Autenticación** | JWT (PyJWT) + Argon2 (pwdlib) |
| **Servidor** | Uvicorn |
| **Contenedores** | Docker + Docker Compose |
| **Deploy** | Render (API + PostgreSQL) |
| **Frontend** | HTML/CSS/JS vanilla (GitHub Pages) |
| **Gestión de deps** | uv |

---

## ⚡ Endpoints principales

### Autenticación
```
POST /auth/login          → Login, devuelve JWT
POST /usuarios/           → Registro de usuario
```

### Sesiones
```
GET    /sesiones/          → Lista todas las sesiones
GET    /sesiones/{id}      → Obtiene una sesión
POST   /sesiones/          → Crea sesión (🔒 requiere auth)
PUT    /sesiones/{id}      → Actualiza sesión (🔒 requiere auth)
DELETE /sesiones/{id}      → Elimina sesión (🔒 requiere auth)
```

### Tecnologías
```
GET    /tecnologias/       → Lista el catálogo
POST   /tecnologias/       → Agrega tecnología
DELETE /tecnologias/{id}   → Elimina tecnología
```

### Metas semanales
```
GET    /metas_semanales/         → Lista metas
POST   /metas_semanales/         → Crea meta (🔒 requiere auth)
PUT    /metas_semanales/{id}     → Actualiza meta (🔒 requiere auth)
DELETE /metas_semanales/{id}     → Elimina meta (🔒 requiere auth)
```

> Ver documentación completa e interactiva en `/docs`

---

## 🚀 Cómo correr el proyecto localmente

### Prerequisitos
- Docker y Docker Compose
- Git

### 1. Clona el repositorio

```bash
git clone https://github.com/Johan-v-p/devlog-api.git
cd devlog-api
```

### 2. Configura las variables de entorno

```bash
cp .env.example .env
```

Edita `.env` y cambia las contraseñas (`POSTGRES_PASSWORD`, la misma en `DATABASE_URL`, y `SECRET_KEY`).
Para generar una `SECRET_KEY` segura:
```bash
python3 -c "import secrets; print(secrets.token_hex(32))"
```

### 3. Levanta los contenedores

```bash
docker compose up -d --build
```

Esto levanta:
- **API** en `http://localhost:8000` (se recarga sola al guardar cambios en `app/`)
- **PostgreSQL** en `127.0.0.1:5432` (solo visible desde tu máquina)

### 4. Migraciones

Se aplican solas cada vez que arranca la API (`alembic upgrade head`). Para crear una nueva:

```bash
uv run alembic revision --autogenerate -m "describe el cambio"
```

### 5. Abre la documentación

```
http://localhost:8000/docs
```

---

## 🖥️ Interfaz web

La carpeta `web/` es una interfaz en HTML, CSS y JavaScript sin frameworks, en blanco y negro con estilo de manga:
racha de días, horas de la semana, metas con progreso, sesiones con sus tecnologías y un catálogo de tecnologías.
La sirve **nginx** (servicio `web` de Docker Compose) y le pasa `/api/` a la API, así la interfaz y la API
comparten origen y no hace falta CORS ni escribir la dirección del servidor en el código.

| Dónde | Interfaz | API |
|---|---|---|
| Portátil | http://localhost:8080 | http://localhost:8000/docs |
| Homelab | http://valle-homelab.local:8080 | http://valle-homelab.local:8000/docs |

La configuración de nginx está en `deploy/nginx.conf`. La fuente JetBrains Mono va incluida en `web/fuentes/` (licencia OFL).

---

## 🌍 Entornos

| Entorno | Dónde | Archivo de variables | Cómo se levanta |
|---|---|---|---|
| **Local** | Tu portátil | `.env` | `docker compose up -d` (usa `docker-compose.yml` + `docker-compose.override.yml`) |
| **Homelab** | Servidor propio | `.env` del servidor, con `COMPOSE_FILE=docker-compose.yml` | `docker compose up -d --build` (sin recarga, arranca con el sistema) |
| **Producción** | Render | Variables en el panel de Render (copia local en `.env.produccion`) | Deploy de Render |

- `.env` y `.env.*` nunca se suben a git (solo `.env.example`).
- Dentro de Docker la API arma su `DATABASE_URL` con los datos de `POSTGRES_*`: aunque copies una URL de producción
  al `.env`, el contenedor sigue usando su propia base.
- Para trabajar **a propósito** contra producción (por ejemplo, una migración):
  ```bash
  uv run --env-file .env.produccion alembic upgrade head
  ```

---

## 🔧 Desarrollo sin Docker

### Prerequisitos
- Python 3.12+
- PostgreSQL 16
- uv

```bash
# Instalar uv
curl -LsSf https://astral.sh/uv/install.sh | sh

# Crear entorno virtual e instalar dependencias
uv venv
source .venv/bin/activate
uv sync

# Configurar variables de entorno
cp .env.example .env
# Edita .env con tu configuración local

# Aplicar migraciones
alembic upgrade head

# Correr el servidor
uvicorn app.main:app --reload
```

---

## 🔀 Flujo de trabajo Git

El proyecto sigue **GitHub Flow** con **Conventional Commits**:

```bash
# Nueva funcionalidad
git checkout -b feature/nombre-funcionalidad
git commit -m "feat(scope): descripción"
git push origin feature/nombre-funcionalidad
# Abrir Pull Request → merge a main
```

### Tipos de commits usados
| Tipo | Descripción |
|---|---|
| `feat` | Nueva funcionalidad |
| `fix` | Corrección de bug |
| `chore` | Configuración o dependencias |
| `docs` | Documentación |
| `refactor` | Mejora sin cambio funcional |

---

## 🔐 Seguridad implementada

- **Passwords** hasheados con Argon2 (nunca en texto plano)
- **JWT** stateless con expiración configurable
- **Variables de entorno** para todos los secretos
- **CORS** configurado para el frontend
- **Validación** de datos con Pydantic v2 en todos los endpoints
- **Rutas protegidas** con dependency injection (`Depends`)

---

## 📁 Variables de entorno

| Variable | Descripción | Ejemplo |
|---|---|---|
| `DATABASE_URL` | URL de conexión a PostgreSQL | `postgresql://user:pass@host/db` |
| `SECRET_KEY` | Clave para firmar JWT | `02cb0f488fcd46...` |
| `ALGORITHM` | Algoritmo JWT | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Expiración del token | `30` |
| `APP_NAME` | Nombre de la aplicación | `devlog-api` |
| `APP_VERSION` | Versión de la aplicación | `0.1.0` |
| `DEBUG` | Modo debug | `True` / `False` |

---

## 🤝 Contribuir

1. Fork el repositorio
2. Crea una rama: `git checkout -b feature/nueva-funcionalidad`
3. Haz commit: `git commit -m "feat: nueva funcionalidad"`
4. Push: `git push origin feature/nueva-funcionalidad`
5. Abre un Pull Request

---

## 👨‍💻 Autor

**Johan** — Valle del Cauca, Colombia 🇨🇴

- GitHub: [@Johan-v-p](https://github.com/Johan-v-p)

---

## 📄 Licencia

MIT License — ver [LICENSE](LICENSE) para más detalles.
