/**
 * ReservaCanabica — Sistema Antropológico e Fitotécnico
 * Componentes 31–40: Integração GAS ↔ Google Colab
 *
 * ARQUITETURA:
 *   O GAS não pode acionar o Colab diretamente via interface gráfica.
 *   A integração é feita por dois mecanismos alternativos/complementares:
 *     (A) Webhook HTTP: um servidor leve (ex: Cloud Run, ngrok, Colab ngrok)
 *         expõe um endpoint que dispara a execução do notebook.
 *     (B) Google Drive: o GAS salva um arquivo JSON de parâmetros no Drive;
 *         o Colab (rodando com watchdog) detecta o arquivo e executa.
 *   A função acionarNotebookColab() tenta (A) e faz fallback para (B).
 */

// ============================================================
// COMPONENTE 31: Autenticar e Obter Acesso ao Colab
// ============================================================

/**
 * Verifica se as credenciais de acesso ao Colab estão disponíveis.
 * Componente 31.
 * @returns {{ ok: boolean, modo: string }}
 */
function verificarAcessoColab() {
  const config = getConfig();

  if (config.COLAB_WEBHOOK_URL) {
    return { ok: true, modo: 'webhook', url: config.COLAB_WEBHOOK_URL };
  }
  if (config.COLAB_NOTEBOOK_ID && config.DRIVE_FOLDER_LAUDOS) {
    return { ok: true, modo: 'drive', notebookId: config.COLAB_NOTEBOOK_ID };
  }
  return { ok: false, modo: 'nenhum', mensagem: 'Configure COLAB_WEBHOOK_URL ou COLAB_NOTEBOOK_ID nas variáveis de ambiente.' };
}

// ============================================================
// COMPONENTE 32: Acionar Execução do Notebook
// ============================================================

/**
 * Aciona a execução do notebook do Colab.
 * Tenta via webhook (modo A); se não configurado, usa Drive (modo B).
 * Componente 32.
 * @param {Object} dados  Payload com os dados coletados da planilha.
 * @returns {string} ID/referência da execução iniciada.
 */
function acionarNotebookColab(dados) {
  const acesso = verificarAcessoColab();

  if (!acesso.ok) {
    throw new Error(`Colab não configurado: ${acesso.mensagem}`);
  }

  if (acesso.modo === 'webhook') {
    return _acionarViaWebhook(dados, acesso.url);
  }

  return _acionarViaDrive(dados);
}

/**
 * Modo A — Aciona o Colab via endpoint HTTP (webhook/Cloud Run).
 * Componente 32 (sub-rotina).
 * @param {Object} dados
 * @param {string} webhookUrl
 * @returns {string} execucaoId retornado pelo servidor.
 */
function _acionarViaWebhook(dados, webhookUrl) {
  const config = getConfig();
  const payload = JSON.stringify({
    acao:      'executar_notebook',
    dados:     dados,
    contexto_modelo: {
      versao_sistema: config.VERSAO_SISTEMA,
      modelo_referencia: config.MODELO_REFERENCIA,
      diretrizes_base: config.DIRETRIZES_BASE
    },
    timestamp: new Date().toISOString()
  });

  const opcoes = {
    method:          'post',
    contentType:     'application/json',
    payload:         payload,
    muteHttpExceptions: true,
    headers: { 'X-ReservaCanabica-Source': 'GAS' }
  };

  const resposta = UrlFetchApp.fetch(webhookUrl, opcoes);
  const status   = resposta.getResponseCode();

  if (status < 200 || status >= 300) {
    throw new Error(`Webhook do Colab retornou erro HTTP ${status}: ${resposta.getContentText().substring(0, 200)}`);
  }

  const json = JSON.parse(resposta.getContentText());
  escreverLog('INFO', `Notebook acionado via webhook. execucao_id: ${json.execucao_id || 'N/A'}`);
  return json.execucao_id || `webhook-${new Date().getTime()}`;
}

/**
 * Modo B — Salva parâmetros no Drive para o Colab via polling.
 * Componente 33: Passar Dados como Parâmetro para o Notebook.
 * @param {Object} dados
 * @returns {string} ID do arquivo criado no Drive.
 */
function _acionarViaDrive(dados) {
  const config    = getConfig();
  const execucaoId = `drive-${new Date().getTime().toString(36)}`;
  const nomeArqv  = `colab_params_${execucaoId}.json`;
  const conteudo  = JSON.stringify({
    execucao_id: execucaoId,
    dados,
    contexto_modelo: {
      versao_sistema: config.VERSAO_SISTEMA,
      modelo_referencia: config.MODELO_REFERENCIA,
      diretrizes_base: config.DIRETRIZES_BASE
    },
    timestamp: new Date().toISOString()
  }, null, 2);

  const pasta = config.DRIVE_FOLDER_LAUDOS
    ? DriveApp.getFolderById(config.DRIVE_FOLDER_LAUDOS)
    : DriveApp.getRootFolder();

  const arquivo = pasta.createFile(nomeArqv, conteudo, MimeType.PLAIN_TEXT);
  escreverLog('INFO', `Parâmetros salvos no Drive para o Colab: ${execucaoId} → ${nomeArqv}`);
  return execucaoId;
}

// ============================================================
// COMPONENTE 33: Passar Dados da Planilha ao Notebook
// ============================================================
// Implementado em _acionarViaDrive() acima.

// ============================================================
// COMPONENTE 34: Monitorar Status de Execução
// ============================================================

/**
 * Consulta o status de uma execução de notebook no Colab (via webhook).
 * Componente 34.
 * @param {string} execucaoId
 * @returns {{ status: string, porcentagem?: number, mensagem?: string }}
 */
function monitorarStatusColab(execucaoId) {
  const config = getConfig();

  if (!config.COLAB_WEBHOOK_URL) {
    // Modo Drive: não há status em tempo real; retornar "aguardando"
    return { status: 'aguardando', mensagem: 'Modo Drive: verifique manualmente o Drive.' };
  }

  const url = `${config.COLAB_WEBHOOK_URL}/status/${execucaoId}`;
  const opcoes = { method: 'get', muteHttpExceptions: true };

  try {
    const resp   = UrlFetchApp.fetch(url, opcoes);
    const json   = JSON.parse(resp.getContentText());
    return json;
  } catch (e) {
    escreverLog('AVISO', `Não foi possível obter status do Colab (${execucaoId}): ${e.message}`);
    return { status: 'desconhecido', mensagem: e.message };
  }
}

// ============================================================
// COMPONENTE 35: Capturar Resultados (Artefatos) do Colab
// ============================================================

/**
 * Busca os resultados gerados pelo Colab para uma execução.
 * Componente 35.
 * @param {string} execucaoId
 * @returns {Object|null} Objeto com link_laudo, graficos[], etc.
 */
function obterResultadosColab(execucaoId) {
  const config = getConfig();

  // Modo webhook
  if (config.COLAB_WEBHOOK_URL) {
    const url = `${config.COLAB_WEBHOOK_URL}/resultado/${execucaoId}`;
    try {
      const resp = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true });
      if (resp.getResponseCode() === 200) {
        return JSON.parse(resp.getContentText());
      }
    } catch (e) {
      escreverLog('AVISO', `Erro ao buscar resultado do Colab: ${e.message}`);
    }
  }

  // Modo Drive: busca arquivo de resultado depositado pelo notebook
  return _buscarResultadoNoDrive(execucaoId);
}

/**
 * Procura no Drive um arquivo de resultado gerado pelo notebook.
 * Espera: arquivo "colab_result_<execucaoId>.json" na pasta configurada.
 */
function _buscarResultadoNoDrive(execucaoId) {
  const config = getConfig();
  const pasta  = config.DRIVE_FOLDER_LAUDOS
    ? DriveApp.getFolderById(config.DRIVE_FOLDER_LAUDOS)
    : DriveApp.getRootFolder();

  const arquivos = pasta.getFilesByName(`colab_result_${execucaoId}.json`);
  if (!arquivos.hasNext()) return null;

  const arquivo  = arquivos.next();
  const conteudo = arquivo.getBlob().getDataAsString();
  return JSON.parse(conteudo);
}

// ============================================================
// COMPONENTE 36: Salvar Gráfico do Colab no Drive
// ============================================================

/**
 * Salva uma imagem/gráfico (base64 ou URL) em uma pasta do Drive.
 * Componente 36.
 * @param {string} nomeArquivo
 * @param {string} conteudoBase64  Imagem em base64 (PNG/SVG).
 * @returns {string} URL pública do arquivo no Drive.
 */
function salvarGraficoNoDrive(nomeArquivo, conteudoBase64) {
  const config = getConfig();
  const pasta  = config.DRIVE_FOLDER_GRAFICOS
    ? DriveApp.getFolderById(config.DRIVE_FOLDER_GRAFICOS)
    : DriveApp.getRootFolder();

  const bytes   = Utilities.base64Decode(conteudoBase64);
  const blob    = Utilities.newBlob(bytes, 'image/png', nomeArquivo);
  const arquivo = pasta.createFile(blob);
  arquivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  escreverLog('INFO', `Gráfico salvo no Drive: ${arquivo.getUrl()}`);
  return arquivo.getUrl();
}

// ============================================================
// COMPONENTE 37: Atualizar Planilha com Link do Relatório
// ============================================================
// Implementada em DataOperations.gs → atualizarPlanilhaComLink()

// ============================================================
// COMPONENTE 38: Estrutura do Notebook — Instalação de Dependências
// ============================================================

/**
 * Retorna o código da célula de instalação de dependências do Colab.
 * Permite que o GAS crie/atualize o notebook via API do Drive.
 * Componente 38.
 * @returns {string}
 */
function getCelulaInstalacaoDependencias() {
  return [
    '# Célula 1 — Instalação de dependências',
    '!pip install -q pandas numpy matplotlib seaborn networkx folium scipy google-generativeai fpdf gspread google-auth',
    '',
    'import importlib, sys',
    'for pkg in ["pandas", "numpy", "matplotlib", "seaborn", "networkx", "folium", "scipy", "google.generativeai", "fpdf", "gspread"]:',
    '    print(f"✅ {pkg} {importlib.import_module(pkg).__version__}" if pkg in sys.modules or importlib.util.find_spec(pkg) else f"⚠️ {pkg} não disponível")'
  ].join('\n');
}

// ============================================================
// COMPONENTE 39: Estrutura do Notebook — Receber Dados do GAS
// ============================================================

/**
 * Retorna o código Python para o notebook receber dados do GAS via Drive.
 * Componente 39.
 * @returns {string}
 */
function getCelulaReceberDados() {
  return [
    '# Célula 2 — Recebimento de dados do GAS via Google Drive',
    'import json, os',
    'from google.colab import drive',
    'drive.mount("/content/drive")',
    '',
    '# O GAS salva o JSON de parâmetros na pasta configurada',
    'PASTA_PARAMS = "/content/drive/MyDrive/ReservaCanabica/"',
    'arqs = sorted([f for f in os.listdir(PASTA_PARAMS) if f.startswith("colab_params_")], reverse=True)',
    '',
    'if not arqs:',
    '    raise FileNotFoundError("Nenhum arquivo de parâmetros encontrado no Drive.")',
    '',
    'with open(os.path.join(PASTA_PARAMS, arqs[0])) as f:',
    '    payload = json.load(f)',
    '',
    'execucao_id   = payload.get("execucao_id")',
    'dados         = payload["dados"]',
    'meta_contexto = payload.get("contexto_modelo", {})',
    'fitoterapicos = dados.get("fitoterapicos", [])',
    'rituais       = dados.get("rituais", [])',
    'saude         = dados.get("saude", [])',
    'manejo        = dados.get("manejo", [])',
    '',
    'print(f"✅ Dados recebidos: {len(fitoterapicos)} fitoterápicos, {len(rituais)} rituais, {len(saude)} saúde, {len(manejo)} manejo")',
    'print(f"Modelo: {meta_contexto.get(\"modelo_referencia\", \"n/a\")} | Execução: {execucao_id}")'
  ].join('\n');
}

// ============================================================
// COMPONENTE 40: Estrutura do Notebook — Análise com Pandas/Matplotlib
// ============================================================

/**
 * Retorna o código Python da seção de análise e visualização do notebook.
 * Componente 40.
 * @returns {string}
 */
function getCelulaAnaliseVisualizacao() {
  return [
    '# Célula 3 — Análise e Visualização com Pandas e Matplotlib',
    'import pandas as pd',
    'import matplotlib.pyplot as plt',
    'import matplotlib',
    'matplotlib.rcParams["font.family"] = "DejaVu Sans"',
    '',
    'df_fito    = pd.DataFrame(fitoterapicos)',
    'df_rituais = pd.DataFrame(rituais)',
    'df_saude   = pd.DataFrame(saude)',
    'df_manejo  = pd.DataFrame(manejo)',
    'meta = dados.get("meta", {}) if isinstance(dados, dict) else {}',
    '',
    '# ── Gráfico 1: Frequência de uso de plantas ───────────',
    'if not df_fito.empty and "Nome_Popular_Planta" in df_fito.columns:',
    '    contagem = df_fito["Nome_Popular_Planta"].value_counts().head(15)',
    '    fig, ax = plt.subplots(figsize=(10, 6))',
    '    contagem.plot(kind="barh", ax=ax, color="#2d6a4f")',
    '    ax.set_title("Top 15 Plantas Mais Utilizadas", fontsize=14, fontweight="bold")',
    '    ax.set_xlabel("Frequência de uso")',
    '    plt.tight_layout()',
    '    plt.savefig("/content/grafico_plantas.png", dpi=150)',
    '    plt.show()',
    '',
    '# ── Gráfico 2: Série temporal WHO-5 ───────────────────',
    'if not df_saude.empty and "WHO5_Score_Total" in df_saude.columns:',
    '    df_saude["Data_Avaliacao"] = pd.to_datetime(df_saude["Data_Avaliacao"], errors="coerce")',
    '    serie = df_saude.sort_values("Data_Avaliacao").set_index("Data_Avaliacao")["WHO5_Score_Total"]',
    '    fig, ax = plt.subplots(figsize=(12, 4))',
    '    serie.plot(ax=ax, marker="o", color="#52b788", linewidth=2)',
    '    ax.axhline(50, color="#e63946", linestyle="--", label="Limiar de alerta (50)")',
    '    ax.set_title("Evolução do Bem-Estar (WHO-5)", fontsize=14, fontweight="bold")',
    '    ax.set_ylabel("Score WHO-5 (0–100)")',
    '    ax.legend()',
    '    plt.tight_layout()',
    '    plt.savefig("/content/grafico_who5.png", dpi=150)',
    '    plt.show()'
    '',
    '# ── Gráfico 3: Camadas tecnodélicas registradas ───────',
    'if not df_saude.empty and "Camada_Tecnodelica" in df_saude.columns:',
    '    serie_camadas = df_saude["Camada_Tecnodelica"].fillna("Não informada").replace("", "Não informada").value_counts()',
    '    if not serie_camadas.empty:',
    '        fig, ax = plt.subplots(figsize=(10, 4))',
    '        serie_camadas.plot(kind="bar", ax=ax, color="#1b4332")',
    '        ax.set_title("Distribuição de Camadas Tecnodélicas", fontsize=13, fontweight="bold")',
    '        ax.set_ylabel("Registros")',
    '        ax.set_xlabel("Camada")',
    '        plt.tight_layout()',
    '        plt.savefig("/content/grafico_camadas_tecnodelicas.png", dpi=150)',
    '        plt.show()'
  ].join('\n');
}
