# Skyline (dsh-skyline)

[English](../../README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | **Español** | [Français](README.fr.md) | [Deutsch](README.de.md) | [Русский](README.ru.md) | [Português](README.pt.md) | [العربية](README.ar.md)

> Un compañero de escritorio para Windows para **DeepSeek Harness (DSH)**: isla WPF de vidrio líquido, control real del equipo, entrada de voz que se inserta en tareas en ejecución y razonamiento multiagente que escala hasta 128 agentes.

| | |
|---|---|
| **Versión** | `1.0.0.0` |
| **Fecha de compilación** | 2026-12-22 |
| **Anfitrión** | DSH `0.3.0-rc.4` (fijado) |
| **Plataforma** | Escritorio Windows 10 / 11 |
| **Licencia** | Código disponible, no comercial ([LICENSE](../../LICENSE)) |

## Novedades principales

- **Isla de vidrio líquido** — isla WPF a nivel de sistema con captura real del fondo de escritorio y el shader `GlassyEffect.ps`; transparencia ajustable, sonido, mostrar/ocultar y clics que la atraviesan.
- **Control del equipo** — controlador residente PowerShell/STA (captura, clic, arrastre, desplazamiento, escritura, teclas y portapapeles). Tres capas de aplicación:
  - **Normal** — `skyline_computer` integrado.
  - **NexaLite** — grupo de herramientas de biblioteca externa `nexa_lite_*` (capturas JPEG rápidas y acciones).
  - **NexaMax** — grupo `nexa_max_*` (capturas de alta calidad, comparación de fotogramas `observe` y acciones en lote `batch`).
- **Entrada de voz con dirección de tareas** — di “Hey Skyline” o pulsa el atajo global y dicta. Si una tarea está en curso, la nueva instrucción se **inserta en el turno activo (Steer)** sin interrumpirlo; si no, se pone en cola. La activación sin conexión usa Vosk cuando existen los recursos locales y, si no, `System.Speech` de Windows.
- **Razonamiento multitarea / Super** — modos Un hilo, Multihilo y Super. Multihilo y Super muestran **Máximo de hilos** (1–128, por defecto **8**), que se añade al prompt de razonamiento y se sincroniza con `subagent.maxActiveSubagents` de DSH. Solo el agente líder controla el escritorio.
- **Memoria v3** — archivos JSON + Markdown por pantalla y por aplicación con coordenadas, rutinas y estadísticas.
- **10 paquetes de idioma** — English y 简体中文 integrados; `language/` incluye 8 paquetes más (日本語, 한국어, Español, Français, Deutsch, Русский, Português, العربية) descargables directamente desde GitHub en los ajustes de Skyline.
- **Ajustes compactos** — textos breves, secciones avanzadas plegables, gestor de paquetes de idioma, comprobación de actualizaciones y pie con créditos e información de compilación.

## Requisitos

- Windows 10 u 11.
- DeepSeek Harness `0.3.0-rc.4` con un perfil web funcional.
- Node.js `>= 22` (solo para instalar/compilar desde el código fuente).
- Opcional: entorno y modelos locales de Vosk (no incluidos en Git).

## Instalación

### Desde este repositorio

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/skyline
```

Sustituye `<profile-name>` por tu perfil de DSH y `D:/path/to/skyline` por la carpeta de Skyline. Inicia DSH y abre **Ajustes → Skyline**.

### Desde el paquete de publicación

- `release/skyline/` — cuerpo del plugin instalable en DSH.
- `release/PROMPT.md` — prompt que enseña a un asistente de IA a instalar Skyline.
- `release/language/` — paquetes de idioma adaptados a Skyline, un JSON por idioma más `index.json`.

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/release/skyline
```

También puedes entregar `release/PROMPT.md` a tu asistente de IA para que guíe la instalación.

### Compilar desde el código fuente

```powershell
npm install
npm run check
npm run build:locales
npm run test:agents
npm run build:release
```

### Recursos opcionales de voz sin conexión

El entorno y los modelos de Vosk son archivos grandes y **no** se incluyen en el repositorio ni en el paquete de publicación. Copia `vendor/vosk/win-x86_64/`, `models/vosk-model-small-cn-0.22/` y `models/vosk-model-small-en-us-0.15/` junto a `src/`, `web/` y `language/`. Sin ellos se usa `System.Speech` de Windows.

## Recorrido por los ajustes de Skyline

Abre **Menú de cuenta → Ajustes → Skyline**.

| Sección | Qué controla |
|---|---|
| **Lógica de pensamiento** | Esfuerzo (Corto / Largo / Extra largo) y modo de razonamiento (Un hilo / Multihilo / Super). En Multihilo o Super aparece **Máximo de hilos** (1–128, por defecto 8). |
| **Capa de aplicación** | Herramientas de escritorio: Normal (`skyline_computer`), NexaLite (`nexa_lite_*`) o NexaMax (`nexa_max_*`). |
| **Isla y sonido** | Aspecto de vidrio líquido, transparencia y sonido. |
| **Activar Skyline** | Activación, activación por voz local, atajo global, motor, micrófono, dictado y transcripción. |
| **Memoria / Modo de observación / Canales de modelos / Control del equipo** | Plegados por defecto; se amplían cuando se necesitan. |
| **Paquetes de idioma** | Consulta el catálogo en GitHub y descarga con un clic. |
| **Pie** | Créditos, GitHub, buscar actualizaciones, versión `1.0.0.0`, fecha de compilación `2026-12-22` y soporte. |

## Entrada de voz durante una tarea activa

1. Activa Skyline por voz o atajo mientras una tarea está en ejecución.
2. Dicta la nueva instrucción.
3. Skyline la envía con `mode: 'steer'` a la sesión activa, de modo que el agente recibe la instrucción **sin interrumpir el turno actual**. Si no hay sesión activa, se encola con `mode: 'queue'`.
4. El estado de voz muestra «已插入当前任务» (insertado en la tarea actual).

El destino del dictado prioriza la sesión con un turno activo, luego la sesión dedicada de control del equipo y después la sesión más reciente. Funciona aunque la ventana de DSH esté en segundo plano o cerrada.

## Escalado multiagente (hasta 128 agentes)

- **Un hilo** — un agente lo hace todo; sin subagentes.
- **Multihilo** — subtareas independientes se delegan a subagentes en paralelo y se fusionan; solo el líder usa el escritorio.
- **Super** — el líder divide el objetivo, asigna a varios subagentes responsabilidades, entregables y criterios de aceptación, verifica y sintetiza. Las tareas grandes pueden usar flujos por etapas.

**Máximo de hilos** (por defecto `8`, mínimo `1`, máximo `128`) se inyecta en el prompt de razonamiento de cada sesión con Skyline, indicando el presupuesto de concurrencia y el trabajo por oleadas; al elegir Multihilo o Super, Skyline también sincroniza `subagent.maxActiveSubagents` en DSH. Consulta el informe en inglés con 1 / 8 / 64 agentes en [dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md).

## Cambio de idioma y paquetes de idioma

- **Idioma de la interfaz** — se cambia en el ajuste de idioma de DSH; los textos de Skyline siguen la configuración regional de DSH.
- **Paquetes integrados** — English (`en`) y 简体中文 (`zh`) están incrustados en `web/client.js`.
- **Paquetes externos** — cada `language/<id>.json` es un paquete adaptado a Skyline. En **Ajustes de Skyline → Paquetes de idioma → Actualizar lista** se lee `language/index.json` de GitHub; al pulsar **Descargar**, el paquete se guarda en `<DSH_HOME>/storages/skyline/languages/` y se registra de inmediato en DSH sin reiniciar.
- **Sin conexión** — si GitHub no responde, se muestran los paquetes locales disponibles.
- **Añadir un idioma** — copia `language/en.json` a `language/<id>.json`, traduce `dictionary`, añade la entrada en `language/index.json`, ejecuta `npm run build:locales` y reconstruye la publicación. Las claves ausentes usan inglés.

## Grupos de herramientas

| Capa | Herramientas |
|---|---|
| Normal | `skyline_computer` |
| NexaLite | `nexa_lite_screen`, `nexa_lite_action`, `nexa_lite_memory` |
| NexaMax | `nexa_max_screen`, `nexa_max_action`, `nexa_max_batch`, `nexa_max_memory` |

Las capas Nexa viven en `nexa/` y son grupos de herramientas de biblioteca externa propios, no skills de DSH. En tiempo de ejecución solo se registran las herramientas de la capa activa y cambiar de capa las sustituye en el sitio.

## Desarrollo y publicación

- Guía de desarrollo: [docs/DEVELOPMENT.md](../DEVELOPMENT.md) (inglés)
- Registro de desarrollo: [dev_log/2026-12-22.md](../../dev_log/2026-12-22.md) (chino simplificado)
- Informe de pruebas: [dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md) (inglés)
- Notas de versión: [update_log/1_0_0_0_1222_1.md](../../update_log/1_0_0_0_1222_1.md) (inglés)

## Créditos y contacto

- Proyecto desarrollado conjuntamente por **SinoFlare** y **NexaCloud**, creado por el **Sky Project Team**, formado por algunos miembros del **SinoFlare Core Team**.
- Algunos plugins de terceros están implementados por **NexaCloud** ([github.com/nexacloud-cn](https://github.com/nexacloud-cn)).
- Contacto: [support@sinoflare.com](mailto:support@sinoflare.com)
- Repositorio: [github.com/xiaobocm/skyline](https://github.com/xiaobocm/skyline)

Avisos de terceros: shader `wpf-liquid-glass` (MIT), entorno/modelos opcionales de Vosk (Apache-2.0) y API de plugins de DeepSeek Harness. Ver [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md).

## Licencia

Skyline se publica bajo la **Skyline Source-Available License 1.0** ([LICENSE](../../LICENSE)):

- Uso **no comercial** (personal, educativo, investigación), incluida la consulta y modificación del código, de forma gratuita.
- El **uso comercial** requiere autorización previa por escrito del Sky Project Team.
- La **redistribución y la publicación en cualquier tienda, marketplace, registro de paquetes o sitio de distribución** requieren autorización previa por escrito.
- Solicita autorizaciones en [support@sinoflare.com](mailto:support@sinoflare.com).

Es una licencia de código disponible con restricciones; no es una licencia de código abierto aprobada por la OSI.
