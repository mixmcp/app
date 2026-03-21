# MIX MCP 
## *Transcendência Cíclica e Tecnodelia*

> **III Congresso Brasileiro de Saúde Física, Mental e Social**
> En-Si-Sanar · Cannabis · 2026

---

## Visão Geral

O **MIX MCP** é uma plataforma integrada de coleta, análise e documentação de práticas tradicionais de uma comunidade de usuários de plantas medicinais, com foco em cannabis medicinal e fitocterapia tradicional. O sistema articula:

| Camada         | Tecnologia              | Papel                                              |
|----------------|-------------------------|----------------------------------------------------|
| **Membros**    | HTML + GAS Sidebar      | Formulários de registro (Fitoterápico, Ritual, Saúde, Manejo) |
| **GAS**        | Google Apps Script      | Orquestração, gatilhos, menus, Gemini, Laudo       |
| **Python/Colab** | notebook.py (Colab)   | Análise E2SFCA, DiD Bayesiano, PDF, redes          |
| **BI**         | Sheets + Drive          | Dashboards, laudos, arquivos JSON/PDF              |

---

## Arquitetura (ver `system.html`)

```
Membros ──► GAS (Code.gs, Triggers.gs, DataOperations.gs)
                │
                ├──► Gemini API  (GeminiIntegration.gs, Laudo.gs)
                │
                └──► Colab/Python (notebook.py via ColabIntegration.gs)
                          │
                          └──► Drive (PDF, JSON, Mapas HTML)
```

---

## Estrutura de Arquivos

```
app/
├── Code.gs                  # Menu, orchestração e funções expostas ao HTML
├── Config.gs                # Variáveis de ambiente e constantes
├── Schemas.gs               # Definição de colunas de cada aba
├── DataOperations.gs        # CRUD nas abas da planilha, validação, logs
├── ColabIntegration.gs      # Acionamento do notebook.py via Drive/Webhook
├── GeminiIntegration.gs     # Chamadas à API Gemini (classificação, análise)
├── Laudo.gs                 # Geração do Laudo Antropológico e Jurídico
├── LegalFramework.gs        # Base legal (CF/88, OIT 169, ANVISA, STF)
├── Triggers.gs              # Gatilhos automáticos (onEdit, semanal)
├── notebook.py              # Pipeline Python (Colab): E2SFCA · DiD · Gemini
├── Dashboard.html           # Painel principal (sidebar GAS)
├── FormFitoterapico.html    # Formulário de uso fitoterápico + trilha ANVISA
├── FormRitual.html          # Formulário de rituais e práticas culturais
├── FormSaude.html           # Formulário WHO-5 + DASS-21
├── FormManejo.html          # Formulário de manejo agroflorestal
├── Configuracoes.html       # Configuração de variáveis de ambiente
├── system.html              # Diagrama SVG da arquitetura do sistema
├── base.txt                 # Texto-base: Transcendência Cíclica e Tecnodelia
├── requirements.txt         # Dependências Python para o Colab
└── README.md                # Este arquivo
```

---

## Funcionalidades Principais

### Coleta de Dados (GAS + HTML)
- **Registro Fitoterápico** — planta, via, condição, eficácia, trilha regulatória ANVISA/cannabis
- **Registro de Ritual** — tipo, participantes, plantas, função social, GPS
- **Saúde e Bem-Estar** — WHO-5 (limiar < 52/100) + DASS-21 interativo em tempo real
- **Manejo Agroflorestal** — técnica, área, espécies, saberes tradicionais, GPS

### Análises Python (notebook.py)
| Análise | Descrição |
|---|---|
| **Frequência de Plantas** | Top-15 rankig + distribuição por forma de uso |
| **WHO-5 / DASS-21** | Screening clínico com limiares normativos |
| **Continuidade Temporal** | Linha do tempo para RE 1.017.365/STF 2023 |
| **E2SFCA** | Acesso espacial a serviços tradicionais de saúde (raio configurável) |
| **DiD Bayesiano** | Efeito causal dos rituais sobre WHO-5 (bootstrap 2000 iter., IC 95%) |
| **Rede de Saberes** | Grafo bipartite Planta ↔ Usuário ↔ Ritual |
| **Mapa Geoespacial** | Folium interativo com marcadores por categoria |

### Laudo Antropológico e Jurídico (GeminiIntegration + Laudo.gs)
- **Materialidade da Tradição** — continuidade para STF RE 1.017.365
- **A Farmácia Viva** — diversidade, soberania, CF/88 Art. 216
- **Corpo-Território** — saúde coletiva, E2SFCA, OIT 169 Art. 25
- **Embasamento Jurídico** — CF/88, ANVISA RDC 327/2019, OIT 169, UNDRIP
- **Pleitos** — Judiciário / Executivo / Legislativo

---

## Configuração

### 1. Google Apps Script
1. Abra a planilha Google Sheets associada
2. **Extensões → Apps Script** → copie todos os arquivos `.gs`
3. Vá em **⚙️ Configurações → Variáveis de Ambiente** e preencha:
   - `GEMINI_API_KEY` — obtida em [Google AI Studio](https://aistudio.google.com)
   - `COLAB_NOTEBOOK_ID` — ID do arquivo `notebook.py` no Drive
   - `EMAIL_DESTINATARIO` — e-mail para relatórios semanais

### 2. Google Colab
```bash
# No Colab, instale as dependências:
!pip install -r requirements.txt
```
Execute o notebook com o payload enviado pelo GAS ou use a CLI:
```bash
python notebook.py --api-key SUA_GEMINI_API_KEY --payload payload.json
```

---

## Variáveis de Ambiente (Script Properties)

| Chave                  | Descrição                                  | Obrigatória |
|------------------------|--------------------------------------------|-------------|
| `GEMINI_API_KEY`       | Chave da API Google Gemini                 | ✅ Sim       |
| `GEMINI_MODEL`         | Modelo Gemini (padrão: `gemini-1.5-pro-latest`) | Não    |
| `COLAB_NOTEBOOK_ID`    | ID do notebook Python no Drive             | Sim (Colab) |
| `COLAB_WEBHOOK_URL`    | URL Cloud Run/webhook alternativo          | Não          |
| `DRIVE_FOLDER_LAUDOS`  | ID da pasta Drive para laudos PDF          | Não          |
| `DRIVE_FOLDER_GRAFICOS`| ID da pasta Drive para gráficos            | Não          |
| `EMAIL_DESTINATARIO`   | E-mail para relatório semanal automático   | Não          |

---

## Fundamentos Metodológicos

- **Transcendência Cíclica** (base.txt): modelo de análise em 4 camadas — Membros, GAS, Python/Colab, BI
- **E2SFCA**: *Enhanced Two-Step Floating Catchment Area* — acesso geográfico a serviços tradicionais
- **DiD Bayesiano**: *Difference-in-Differences* com bootstrap para estimar efeito causal dos rituais sobre WHO-5
- **RE 1.017.365/STF 2023**: Marco Temporal REJEITADO — documentação de continuidade de ocupação/práticas
- **OIT 169 / CF/88 Arts. 215, 216, 225**: eixo jurídico-constitucional da proteção cultural

---

## Licença e Ética

Sistema de uso interno da comunidade. Os dados são pseudonimizados e armazenados exclusivamente na planilha Google Sheets vinculada ao projeto. Nenhum dado é compartilhado com terceiros sem consentimento explícito dos participantes.

---

*MIX MCP · 2026*
