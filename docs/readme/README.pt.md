# Skyline (dsh-skyline)

[English](../../README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | [Русский](README.ru.md) | **Português** | [العربية](README.ar.md)

> Um companheiro de área de trabalho do Windows para o **DeepSeek Harness (DSH)**: ilha WPF de vidro líquido, controle real do computador, entrada de voz que se insere em tarefas em execução e raciocínio multiagente que escala até 128 agentes.

| | |
|---|---|
| **Versão** | `1.0.0.0` |
| **Data de build** | 2026-12-22 |
| **Host** | DSH `0.3.0-rc.4` (fixado) |
| **Plataforma** | Área de trabalho Windows 10 / 11 |
| **Licença** | Código disponível, não comercial ([LICENSE](../../LICENSE)) |

## Destaques

- **Ilha de vidro líquido** — ilha WPF no nível do sistema com captura real do plano de fundo e shader `GlassyEffect.ps`; transparência ajustável, som, ocultar/mostrar e cliques atravessando.
- **Controle do computador** — driver residente PowerShell/STA (captura, clique, arrasto, rolagem, digitação, teclas e área de transferência). Três camadas de aplicação:
  - **Normal** — `skyline_computer` integrado.
  - **NexaLite** — grupo de ferramentas de biblioteca externa `nexa_lite_*` (capturas JPEG rápidas e ações).
  - **NexaMax** — grupo `nexa_max_*` (capturas em alta qualidade, comparação de quadros `observe` e ações em lote `batch`).
- **Entrada de voz com direcionamento de tarefa** — diga “Hey Skyline” ou use o atalho global e dite. Se houver uma tarefa em andamento, a nova instrução é **inserida no turno ativo (Steer)** sem interrompê-lo; caso contrário, entra na fila. A ativação offline usa Vosk quando os recursos locais existem e, se não, `System.Speech` do Windows.
- **Raciocínio multithread / Super** — modos Single-thread, Multithread e Super. Multithread e Super exibem **Máximo de threads** (1–128, padrão **8**), inserido no prompt de raciocínio e sincronizado com `subagent.maxActiveSubagents` do DSH. Apenas o agente líder controla a área de trabalho.
- **Memória v3** — arquivos JSON + Markdown por monitor e por aplicativo com coordenadas, rotinas e estatísticas.
- **10 pacotes de idioma** — English e 简体中文 integrados; `language/` traz mais 8 pacotes (日本語, 한국어, Español, Français, Deutsch, Русский, Português, العربية) baixáveis diretamente do GitHub nas configurações do Skyline.
- **Configurações compactas** — textos curtos, seções avançadas recolhíveis, gerenciador de pacotes de idioma, verificação de atualizações e rodapé com créditos e dados de build.

## Requisitos

- Windows 10 ou 11.
- DeepSeek Harness `0.3.0-rc.4` com um perfil web funcional.
- Node.js `>= 22` (somente para instalar/compilar a partir do código-fonte).
- Opcional: runtime e modelos locais do Vosk (não incluídos no Git).

## Instalação

### Deste repositório

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/skyline
```

Substitua `<profile-name>` pelo seu perfil DSH e `D:/path/to/skyline` pela pasta do Skyline. Inicie o DSH e abra **Configurações → Skyline**.

### A partir do pacote de lançamento

- `release/skyline/` — corpo do plugin instalável no DSH.
- `release/PROMPT.md` — prompt que ensina um assistente de IA a instalar o Skyline.
- `release/language/` — pacotes de idioma adaptados ao Skyline, um JSON por idioma mais `index.json`.

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/release/skyline
```

Ou entregue `release/PROMPT.md` ao seu assistente de IA para conduzir a instalação.

### Compilar do código-fonte

```powershell
npm install
npm run check
npm run build:locales
npm run test:agents
npm run build:release
```

### Recursos opcionais de voz offline

O runtime e os modelos do Vosk são grandes e **não** estão incluídos no repositório nem no pacote de lançamento. Copie `vendor/vosk/win-x86_64/`, `models/vosk-model-small-cn-0.22/` e `models/vosk-model-small-en-us-0.15/` ao lado de `src/`, `web/` e `language/`. Sem eles, o Skyline usa `System.Speech` do Windows.

## Visão geral das configurações do Skyline

Abra **Menu da conta → Configurações → Skyline**.

| Seção | O que controla |
|---|---|
| **Lógica de pensamento** | Esforço (Curto / Longo / Extra longo) e modo (Single-thread / Multithread / Super). Em Multithread ou Super aparece **Máximo de threads** (1–128, padrão 8). |
| **Camada de aplicação** | Ferramentas da área de trabalho: Normal (`skyline_computer`), NexaLite (`nexa_lite_*`) ou NexaMax (`nexa_max_*`). |
| **Ilha e som** | Aparência de vidro líquido, transparência, som. |
| **Ativar Skyline** | Ativação, ativação por voz local, atalho global, mecanismo, microfone, ditado e transcrição. |
| **Memória / Modo de observação / Canais de modelos / Controle do computador** | Recolhidos por padrão; expanda quando precisar. |
| **Pacotes de idioma** | Lê o catálogo do GitHub e baixa com um clique. |
| **Rodapé** | Créditos, GitHub, verificar atualizações, versão `1.0.0.0`, data de build `2026-12-22`, suporte. |

## Entrada de voz durante uma tarefa ativa

1. Ative o Skyline por voz ou atalho enquanto uma tarefa roda.
2. Dite a nova instrução.
3. O Skyline a envia com `mode: 'steer'` para a sessão ativa, e o agente em execução recebe a instrução **sem interromper o turno atual**. Sem sessão ativa, ela entra na fila normal (`mode: 'queue'`).
4. O status de voz mostra “已插入当前任务” (inserido na tarefa atual).

O destino do ditado prioriza a sessão com turno ativo, depois a sessão dedicada de controle do computador e depois a sessão mais recente. Funciona com a janela do DSH em segundo plano ou fechada.

## Escalonamento multiagente (até 128 agentes)

- **Single-thread** — um agente faz tudo, sem subagentes.
- **Multithread** — subtarefas independentes vão para subagentes em paralelo e são mescladas; apenas o líder usa a área de trabalho.
- **Super** — o líder divide o objetivo, orienta vários subagentes com papéis, entregas e critérios de aceite, verifica e sintetiza. Trabalhos grandes podem usar fluxos por etapas.

**Máximo de threads** (padrão `8`, mínimo `1`, máximo `128`) é injetado no prompt de raciocínio de cada sessão com Skyline (orçamento de concorrência e início em ondas) e sincronizado com `subagent.maxActiveSubagents` do DSH. Relatório de teste em inglês com 1 / 8 / 64 agentes: [dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md).

## Troca de idioma e pacotes de idioma

- **Idioma da interface** — altere na configuração de idioma do DSH; os textos do Skyline seguem o locale do DSH.
- **Pacotes integrados** — English (`en`) e 简体中文 (`zh`) estão embutidos em `web/client.js`.
- **Pacotes externos** — cada `language/<id>.json` é um pacote adaptado ao Skyline. Em **Configurações do Skyline → Pacotes de idioma → Atualizar lista**, o Skyline lê `language/index.json` do GitHub; **Baixar** salva em `<DSH_HOME>/storages/skyline/languages/` e registra imediatamente no DSH, sem reiniciar.
- **Offline** — se o GitHub não responder, os pacotes locais disponíveis são exibidos.
- **Adicionar um idioma** — copie `language/en.json` para `language/<id>.json`, traduza `dictionary`, adicione a entrada em `language/index.json`, execute `npm run build:locales` e reconstrua o lançamento. Chaves ausentes usam inglês.

## Grupos de ferramentas

| Camada | Ferramentas |
|---|---|
| Normal | `skyline_computer` |
| NexaLite | `nexa_lite_screen`, `nexa_lite_action`, `nexa_lite_memory` |
| NexaMax | `nexa_max_screen`, `nexa_max_action`, `nexa_max_batch`, `nexa_max_memory` |

As camadas Nexa ficam em `nexa/` e são grupos de ferramentas de biblioteca externa próprios, não skills do DSH. Em tempo de execução só as ferramentas da camada ativa são registradas; trocar de camada as substitui na hora.

## Desenvolvimento e lançamento

- Guia do desenvolvedor: [docs/DEVELOPMENT.md](../DEVELOPMENT.md) (inglês)
- Diário de desenvolvimento: [dev_log/2026-12-22.md](../../dev_log/2026-12-22.md) (chinês simplificado)
- Relatório de teste: [dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md) (inglês)
- Notas de versão: [update_log/1_0_0_0_1222_1.md](../../update_log/1_0_0_0_1222_1.md) (inglês)

## Créditos e contato

- Projeto desenvolvido em conjunto por **SinoFlare** e **NexaCloud**, feito pela **Sky Project Team**, formada por alguns membros do **SinoFlare Core Team**.
- Alguns plugins de terceiros são implementados pela **NexaCloud** ([github.com/nexacloud-cn](https://github.com/nexacloud-cn)).
- Contato: [support@sinoflare.com](mailto:support@sinoflare.com)
- Repositório: [github.com/xiaobocm/skyline](https://github.com/xiaobocm/skyline)

Avisos de terceiros: shader `wpf-liquid-glass` (MIT), runtime/modelos opcionais do Vosk (Apache-2.0), APIs de plugins do DeepSeek Harness. Veja [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md).

## Licença

O Skyline é distribuído sob a **Skyline Source-Available License 1.0** ([LICENSE](../../LICENSE)):

- Uso **não comercial** (pessoal, educacional, pesquisa), incluindo leitura e modificação do código, é gratuito.
- O **uso comercial** exige autorização prévia por escrito da Sky Project Team.
- **Redistribuição e publicação em qualquer loja, marketplace, registro de pacotes ou site de distribuição** exigem autorização prévia por escrito.
- Solicitações: [support@sinoflare.com](mailto:support@sinoflare.com).

É uma licença de código disponível com restrições; não é uma licença de código aberto aprovada pela OSI.
