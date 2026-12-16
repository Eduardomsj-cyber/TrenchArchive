# TRENCH ARCHIVE · 1914

> Archivo de colección | Sistema web de inventario, pedidos y escuadrones

![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-API_REST-222222?logo=flask)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Persistencia-4169E1?logo=postgresql&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)
![Proyecto](https://img.shields.io/badge/Proyecto-Académico-751F38)

Proyecto de **Programación Web · Práctica 4**, desarrollado como una aplicación cliente-servidor con operaciones CRUD y reglas de negocio. Inspirado visualmente en el universo ficticio de Trench Crusade, el sistema administra una colección de miniaturas, sin realizar ventas ni pagos reales.

## Contenido

- [Funcionalidades](#funcionalidades)
- [Arquitectura](#arquitectura)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Instalación y ejecución](#instalación-y-ejecución)
- [API REST](#api-rest)
- [Modelo de datos](#modelo-de-datos)
- [Seguridad y pruebas](#seguridad-y-pruebas)
- [Contexto artístico](#contexto-artístico)

## Funcionalidades

| Módulo | Descripción |
| --- | --- |
| Autenticación | Inicio y cierre de sesión, control de intentos y protección CSRF. |
| Catálogo | Tarjetas de miniaturas, búsqueda, filtros de facción y existencias. |
| Inventario | Alta, consulta, edición y eliminación de productos con formularios modales. |
| Facciones y categorías | Administración de catálogos relacionados. |
| Clientes | Registro y actualización de clientes ficticios. |
| Pedidos | Selección de productos, cálculo de importes, reserva y devolución de existencias. |
| Escuadrones | Selección de facción y miniaturas con límite de puntos validado en servidor. |
| Bitácora | Consulta de eventos, usuario, resultado, fecha y dirección IP de conexión. |

## Arquitectura

```mermaid
flowchart LR
    U["Navegador"] --> R["React + Bootstrap / Vite :5184"]
    R <-->|"HTTP / JSON / cookies"| F["Flask REST :5084"]
    F --> V["Sesión, CSRF y validaciones"]
    V --> O["SQLAlchemy"]
    O <-->|"SQL / transacciones"| P[("PostgreSQL :55484")]
```

El frontend centraliza las solicitudes en una función `api()`. Vite reenvía las rutas `/api` al backend Flask, que valida las solicitudes y utiliza SQLAlchemy para consultar o modificar PostgreSQL. Las reglas críticas de inventario y escuadrones se aplican en el servidor. Es una arquitectura modular, no un conjunto de microservicios.

## Estructura del proyecto

```text
TrenchArchive/
├── backend/
│   ├── app.py                 # Rutas REST, sesión y reglas de negocio
│   ├── models.py              # Entidades, relaciones y restricciones
│   ├── requirements.txt      # Dependencias Python
│   └── .env.example          # Plantilla de configuración local
├── frontend/
│   ├── src/
│   │   ├── main.jsx           # Componentes, formularios y cliente HTTP
│   │   └── style.css          # Estilos de la interfaz
│   ├── public/art/
│   │   └── sources.json       # Referencias de las ilustraciones
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js        # Proxy local hacia Flask
├── scripts/
│   └── preparar_arte.py       # Ilustraciones opcionales / marcadores locales
├── evidencias/
│   └── pruebas.txt           # Resultados registrados de pruebas HTTP
├── verificar.py              # Prueba de integración con Playwright
├── .gitignore
└── README.md
```

## Instalación y ejecución

**Requisitos:** Python 3.12 recomendado, Node.js compatible con Vite 7 (20.19+ o 22.12+), npm, Git y una instancia PostgreSQL local. Las instrucciones usan PowerShell en Windows.

### 1. Clonar y preparar el entorno

```powershell
git clone https://github.com/Eduardomsj-cyber/TrenchArchive.git
cd TrenchArchive
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
```

### 2. Configurar PostgreSQL

Desde una sesión administrativa de PostgreSQL, crear una base y un usuario exclusivos de desarrollo:

```sql
CREATE ROLE trench_app LOGIN PASSWORD 'CAMBIAR_PASSWORD_LOCAL';
CREATE DATABASE trench_archive OWNER trench_app;
```

Editar `backend/.env` con los datos de la instancia y una clave de sesión aleatoria. La plantilla usa el puerto original 55484; si la instancia escucha en 5432, modificar la URL. Para generar una clave:

```powershell
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
```

Establecer también `DEMO_PASSWORD` con una contraseña propia. El backend crea las tablas y los registros de demostración en el primer arranque. Usuario inicial: `admin`. No se incluyen credenciales originales.

### 3. Preparar los recursos visuales

```powershell
.\.venv\Scripts\python.exe -m pip install Pillow
.\.venv\Scripts\python.exe scripts\preparar_arte.py
```

Esto genera marcadores visuales locales originales para que la aplicación funcione sin redistribuir ilustraciones de terceros. Si se cuenta con autorización para utilizar los recursos originales, la opción `--descargar` permite obtenerlos desde las referencias de `sources.json`.

### 4. Iniciar el backend

```powershell
.\.venv\Scripts\python.exe backend\app.py
```

API: `http://127.0.0.1:5084/api/status`.

### 5. Iniciar el frontend (otra terminal)

```powershell
cd frontend
npm ci
npm run dev
```

Abrir **http://127.0.0.1:5184/** e iniciar sesión con `admin` y la contraseña propia configurada en el primer arranque.

Para compilar el frontend: `npm run build`.

## API REST

Las rutas protegidas requieren sesión; las escrituras autenticadas requieren el encabezado `X-CSRF-Token` obtenido al iniciar sesión.

| Método | Ruta | Propósito |
| --- | --- | --- |
| GET | /api/status | Comprobar disponibilidad del servidor y BD |
| POST | /api/login | Autenticación |
| GET | /api/session | Recuperar sesión y CSRF |
| POST | /api/logout | Cerrar sesión |
| GET, POST | /api/{recurso} | Listar o crear |
| GET, PUT, DELETE | /api/{recurso}/{id} | Consultar, modificar o eliminar |
| GET, POST | /api/orders | Consultar o registrar pedidos |
| PUT | /api/orders/{id} | Completar o cancelar pedido |
| GET, POST | /api/squads | Listar o crear escuadrones |
| DELETE | /api/squads/{id} | Eliminar escuadrón |
| GET | /api/audit | Consultar hasta 100 eventos recientes |

Recursos CRUD: `products`, `factions`, `categories` y `customers`.

**Estados HTTP:** 200 (correcto), 201 (creación), 400 (datos inválidos), 401 (sin sesión o credenciales incorrectas), 403 (CSRF), 404 (ruta inexistente), 409 (conflicto), 429 (límite de intentos).

## Modelo de datos

```mermaid
erDiagram
    FACTION ||--o{ PRODUCT : clasifica
    CATEGORY ||--o{ PRODUCT : categoriza
    CUSTOMER ||--o{ ORDER : realiza
    ORDER ||--o{ ORDER_LINE : contiene
    PRODUCT ||--o{ ORDER_LINE : referencia
    FACTION ||--o{ SQUAD : agrupa
    SQUAD ||--o{ SQUAD_LINE : contiene
    PRODUCT ||--o{ SQUAD_LINE : referencia
```

Además, `User` conserva las cuentas y sus hashes de contraseña; `Audit` registra eventos. Los precios se almacenan como valores decimales y se aplican restricciones de integridad. La creación de pedidos bloquea filas de inventario mediante `with_for_update()`; la cancelación restituye unidades y evita una devolución duplicada.

## Seguridad y pruebas

- Contraseñas verificadas mediante hash de Werkzeug.
- Sesión de 30 minutos, cookies HttpOnly y SameSite Strict.
- Token CSRF para operaciones autenticadas de escritura.
- Límite de cinco fallos en diez minutos por usuario o IP.
- Validación de tipos, rangos y relaciones en el backend.
- Manejo de conflictos de integridad y reversión de la transacción ante errores.

**Evidencia:** [Resultados registrados de las pruebas HTTP](evidencias/pruebas.txt).

Para repetir las pruebas sobre una **base nueva y desechable**, con los dos servidores ejecutándose:

```powershell
.\.venv\Scripts\python.exe -m pip install playwright
.\.venv\Scripts\python.exe verificar.py
```

El script utiliza Microsoft Edge instalado, crea registros de prueba y modifica existencias; no ejecutarlo sobre una base productiva. Algunos identificadores de prueba son fijos, por lo que una segunda ejecución sobre la misma base puede producir conflictos. Los resultados documentan pruebas funcionales, no una certificación de seguridad ni una prueba de carga.

**Alcance:** entorno académico local. Antes de publicar un servicio real se requiere HTTPS, cookies Secure, servidor WSGI, gestión de roles, migraciones, respaldos y políticas de auditoría.

## Contexto artístico

La estética de Trench Archive toma inspiración del horror gótico y la guerra de trincheras del universo ficticio **Trench Crusade**. Los nombres comerciales, puntos, precios y existencias del ejercicio son ficticios y no representan reglas oficiales. Las referencias visuales están en [la página oficial de lore](https://www.trenchcrusade.com/lore/) y en `frontend/public/art/sources.json`.

El repositorio publica el código académico, no una licencia sobre el arte de terceros. Las imágenes originales no se redistribuyen en Git; se conservan las referencias y una opción de preparación local. Proyecto independiente, sin afiliación oficial.

---

**Eduardo José Medina Santiago** · Ingeniería en Sistemas Computacionales · Programación Web · 2026
