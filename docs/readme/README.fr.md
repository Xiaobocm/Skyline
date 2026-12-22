# Skyline (dsh-skyline)

[English](../../README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | **Français** | [Deutsch](README.de.md) | [Русский](README.ru.md) | [Português](README.pt.md) | [العربية](README.ar.md)

> Un compagnon de bureau Windows pour **DeepSeek Harness (DSH)** : îlot WPF en verre liquide, véritable contrôle de l’ordinateur, saisie vocale qui s’insère dans les tâches en cours et raisonnement multi-agents jusqu’à 128 agents.

| | |
|---|---|
| **Version** | `1.0.0.0` |
| **Date de build** | 2026-12-22 |
| **Hôte** | DSH `0.3.0-rc.4` (épinglé) |
| **Plateforme** | Bureau Windows 10 / 11 |
| **Licence** | Code source disponible, non commercial ([LICENSE](../../LICENSE)) |

## Points clés

- **Îlot en verre liquide** — îlot WPF au niveau système, capture réelle du fond du bureau et shader `GlassyEffect.ps` ; transparence réglable, son, masquage/affichage et clic à travers.
- **Contrôle de l’ordinateur** — pilote résident PowerShell/STA (capture, clic, glisser, molette, saisie, touches, presse-papiers). Trois couches d’application :
  - **Normal** — `skyline_computer` intégré.
  - **NexaLite** — groupe d’outils de bibliothèque externe `nexa_lite_*` (captures JPEG rapides et actions).
  - **NexaMax** — groupe `nexa_max_*` (captures haute qualité, comparaison d’images `observe`, actions par lot `batch`).
- **Saisie vocale avec pilotage** — dites « Hey Skyline » ou utilisez le raccourci global, puis dictez. Si une tâche est en cours, la nouvelle instruction est **insérée dans le tour actif (Steer)** sans l’interrompre ; sinon elle est mise en file. La veille hors ligne utilise Vosk si les ressources locales sont présentes, sinon `System.Speech` de Windows.
- **Raisonnement multithread / Super** — modes Mono-thread, Multithread et Super. Multithread et Super affichent **Threads max** (1–128, par défaut **8**), injecté dans le prompt de raisonnement et synchronisé avec `subagent.maxActiveSubagents` de DSH. Seul l’agent principal contrôle le bureau.
- **Mémoire v3** — fichiers JSON + Markdown par écran et par application (coordonnées, routines, statistiques).
- **10 packs de langue** — English et 简体中文 intégrés ; `language/` fournit 8 packs (日本語, 한국어, Español, Français, Deutsch, Русский, Português, العربية) téléchargeables directement depuis GitHub dans les réglages Skyline.
- **Réglages compacts** — textes courts, sections avancées repliables, gestionnaire de packs de langue, vérification des mises à jour et pied de page avec crédits et informations de build.

## Prérequis

- Windows 10 ou 11.
- DeepSeek Harness `0.3.0-rc.4` avec un profil web fonctionnel.
- Node.js `>= 22` (uniquement pour installer/compiler depuis les sources).
- Facultatif : environnement et modèles Vosk locaux (non inclus dans Git).

## Installation

### Depuis ce dépôt

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/skyline
```

Remplacez `<profile-name>` par votre profil DSH et `D:/path/to/skyline` par le dossier de Skyline. Lancez DSH puis ouvrez **Réglages → Skyline**.

### Depuis le paquet de publication

- `release/skyline/` — corps du plugin installable dans DSH.
- `release/PROMPT.md` — prompt apprenant à un assistant IA comment installer Skyline.
- `release/language/` — packs de langue adaptés à Skyline, un JSON par langue plus `index.json`.

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/release/skyline
```

Vous pouvez aussi remettre `release/PROMPT.md` à votre assistant IA pour qu’il guide l’installation.

### Compiler depuis les sources

```powershell
npm install
npm run check
npm run build:locales
npm run test:agents
npm run build:release
```

### Ressources vocales hors ligne facultatives

L’environnement et les modèles Vosk sont volumineux et **ne sont pas** inclus dans le dépôt ni dans le paquet de publication. Copiez `vendor/vosk/win-x86_64/`, `models/vosk-model-small-cn-0.22/` et `models/vosk-model-small-en-us-0.15/` à côté de `src/`, `web/` et `language/`. Sans eux, Skyline utilise `System.Speech` de Windows.

## Aperçu des réglages Skyline

Ouvrez **Menu du compte → Réglages → Skyline**.

| Section | Rôle |
|---|---|
| **Logique de réflexion** | Effort (Court / Long / Très long) et mode de raisonnement (Mono-thread / Multithread / Super). En Multithread ou Super, **Threads max** apparaît (1–128, défaut 8). |
| **Couche applicative** | Outils du bureau : Normal (`skyline_computer`), NexaLite (`nexa_lite_*`) ou NexaMax (`nexa_max_*`). |
| **Îlot et son** | Apparence verre liquide, transparence, son. |
| **Activer Skyline** | Activation, activation vocale locale, raccourci global, moteur, micro, dictée et transcription. |
| **Mémoire / Mode d’observation / Canaux de modèles / Contrôle du bureau** | Repliés par défaut ; à déplier au besoin. |
| **Packs de langue** | Lit le catalogue sur GitHub et télécharge en un clic. |
| **Pied de page** | Crédits, GitHub, vérification des mises à jour, version `1.0.0.0`, date de build `2026-12-22`, support. |

## Saisie vocale pendant une tâche active

1. Activez Skyline par la voix ou le raccourci pendant qu’une tâche s’exécute.
2. Dictez la nouvelle instruction.
3. Skyline l’envoie avec `mode: 'steer'` à la session active : l’agent reçoit l’instruction **sans interrompre le tour en cours**. Sans session active, elle est mise en file (`mode: 'queue'`).
4. L’état vocal affiche « 已插入当前任务 » (inséré dans la tâche en cours).

La dictée cible d’abord la session avec un tour actif, puis la session dédiée au contrôle de l’ordinateur, puis la session la plus récente. Elle fonctionne même si la fenêtre DSH est en arrière-plan ou fermée.

## Mise à l’échelle multi-agents (jusqu’à 128 agents)

- **Mono-thread** — un seul agent fait tout, sans sous-agent.
- **Multithread** — les sous-tâches indépendantes sont confiées à des sous-agents parallèles puis fusionnées ; seul l’agent principal utilise le bureau.
- **Super** — l’agent principal découpe l’objectif, briefe plusieurs sous-agents avec livrables et critères d’acceptation, vérifie et synthétise. Les gros travaux peuvent utiliser des workflows par étapes.

**Threads max** (défaut `8`, min `1`, max `128`) est injecté dans le prompt de raisonnement de chaque session Skyline (budget de concurrence et lancement par vagues) et synchronisé avec `subagent.maxActiveSubagents` de DSH en modes Multithread/Super. Voir le rapport de test en anglais 1 / 8 / 64 agents : [dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md).

## Changement de langue et packs de langue

- **Langue de l’interface** — modifiez-la dans le réglage de langue de DSH ; les chaînes Skyline suivent la locale DSH.
- **Packs intégrés** — English (`en`) et 简体中文 (`zh`) sont intégrés dans `web/client.js`.
- **Packs externes** — chaque `language/<id>.json` est un pack adapté à Skyline. Dans **Réglages Skyline → Packs de langue → Actualiser la liste**, Skyline lit `language/index.json` sur GitHub ; **Télécharger** enregistre le pack dans `<DSH_HOME>/storages/skyline/languages/` et l’enregistre immédiatement dans DSH, sans redémarrage.
- **Hors ligne** — si GitHub est injoignable, les packs locaux disponibles sont affichés.
- **Ajouter une langue** — copiez `language/en.json` en `language/<id>.json`, traduisez `dictionary`, ajoutez une entrée dans `language/index.json`, exécutez `npm run build:locales` puis reconstruisez la publication. Les clés manquantes retombent sur l’anglais.

## Groupes d’outils

| Couche | Outils |
|---|---|
| Normal | `skyline_computer` |
| NexaLite | `nexa_lite_screen`, `nexa_lite_action`, `nexa_lite_memory` |
| NexaMax | `nexa_max_screen`, `nexa_max_action`, `nexa_max_batch`, `nexa_max_memory` |

Les couches Nexa vivent dans `nexa/` : ce sont des groupes d’outils de bibliothèque externe maison, pas des skills DSH. Seule la couche active est enregistrée à l’exécution ; changer de couche remplace les outils sur place.

## Développement et publication

- Guide développeur : [docs/DEVELOPMENT.md](../DEVELOPMENT.md) (anglais)
- Journal de développement : [dev_log/2026-12-22.md](../../dev_log/2026-12-22.md) (chinois simplifié)
- Rapport de test : [dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md) (anglais)
- Notes de version : [update_log/1_0_0_0_1222_1.md](../../update_log/1_0_0_0_1222_1.md) (anglais)

## Crédits et contact

- Projet développé conjointement par **SinoFlare** et **NexaCloud**, réalisé par la **Sky Project Team**, formée de certains membres de la **SinoFlare Core Team**.
- Certains plugins tiers sont implémentés par **NexaCloud** ([github.com/nexacloud-cn](https://github.com/nexacloud-cn)).
- Contact : [support@sinoflare.com](mailto:support@sinoflare.com)
- Dépôt : [github.com/xiaobocm/skyline](https://github.com/xiaobocm/skyline)

Mentions tierces : shader `wpf-liquid-glass` (MIT), environnement/modèles Vosk facultatifs (Apache-2.0), API de plugins DeepSeek Harness. Voir [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md).

## Licence

Skyline est publié sous la **Skyline Source-Available License 1.0** ([LICENSE](../../LICENSE)) :

- Usage **non commercial** (personnel, éducatif, recherche) gratuit, y compris la consultation et la modification du code source.
- L’**usage commercial** nécessite une autorisation écrite préalable de la Sky Project Team.
- La **redistribution et la publication sur toute boutique, place de marché, registre de paquets ou site de distribution** nécessitent une autorisation écrite préalable.
- Demandes : [support@sinoflare.com](mailto:support@sinoflare.com).

Il s’agit d’une licence « code source disponible » avec restrictions, et non d’une licence open source approuvée par l’OSI.
