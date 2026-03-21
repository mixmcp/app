/**
 * ReservaCanabica — Sistema Antropológico e Fitotécnico
 * Componente  1: Configuração Inicial do Projeto no Google Apps Script
 * Componente 69: Função de Interface — Menu Customizado na Planilha
 * Componente 70: runManualAnalysis() — Fluxo Completo sob Demanda
 */

// ============================================================
// INICIALIZAÇÃO E MENU
// ============================================================

/**
 * Cria o menu customizado ao abrir o documento.
 * Componente 69.
 */
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('🌿 ReservaCanabica')
    .addItem('📊 Dashboard', 'abrirDashboard')
    .addSeparator()
    .addSubMenu(
      ui.createMenu('✍️ Novo Registro')
        .addItem('🌱 Registro Fitoterápico', 'abrirFormFitoterapico')
        .addItem('🪬 Registro de Ritual', 'abrirFormRitual')
        .addItem('❤️ Dados de Saúde', 'abrirFormSaude')
        .addItem('🌾 Manejo Agroflorestal', 'abrirFormManejo')
    )
    .addSeparator()
    .addSubMenu(
      ui.createMenu('🔬 Análises')
        .addItem('▶ Análise Cíclica Completa', 'runManualAnalysis')
        .addItem('📅 Últimos 7 Dias', 'analisarUltimaSemana')
        .addItem('🤖 Processar com Gemini', 'runGeminiAnalysis')
        .addItem('📄 Gerar Laudo Antropológico', 'gerarLaudoCompleto')
    )
    .addSubMenu(
      ui.createMenu('⚖️ Jurídico')
        .addItem('Verificar Prontidão Jurídica', 'verificarProntidaoJuridica')
        .addItem('📄 Laudo Completo (+ Jurídico)', 'gerarLaudoCompleto')
        .addItem('📊 Matriz de Evidências ANVISA', 'runSinteseTerapeuticaANVISA')
    )
    .addSeparator()
    .addSubMenu(
      ui.createMenu('⛓️ Sistema')
        .addItem('Inicializar Planilha', 'inicializarPlanilha')
        .addItem('Configurar Gatilhos', 'configurarGatilhos')
        .addItem('Conciliar Dados de Hoje', 'runDailyConsolidation')
        .addItem('Variáveis de Ambiente', 'abrirConfiguracoes')
        .addItem('Arquivar Registros Antigos', 'arquivarRegistrosAntigos')
    )
    .addToUi();
}

// ============================================================
// COMPONENTE 70: runManualAnalysis()
// ============================================================

/**
 * Executa o fluxo completo de análise sob demanda:
 * coleta dados → aciona Colab → aguarda resultado → atualiza planilha.
 * Componente 70.
 */
function runManualAnalysis() {
  const ui = SpreadsheetApp.getUi();
  const resposta = ui.alert(
    '▶ Análise Cíclica Completa',
    'Isso irá:\n1. Consolidar dados longitudinais recentes\n2. Acionar o notebook analítico no Colab\n3. Produzir síntese com foco em membresia, tecnodelia, E2SFCA e DiD\n\nDeseja continuar?',
    ui.ButtonSet.YES_NO
  );
  if (resposta !== ui.Button.YES) return;

  try {
    escreverLog('INFO', 'Análise manual iniciada pelo usuário.');

    // 1. Coletar e preparar dados
    const dados = coletarDadosParaColab();
    escreverLog('INFO', `Dados coletados: ${dados.fitoterapicos.length} fitoterápicos, ${dados.rituais.length} rituais, ${dados.saude.length} saúde, ${dados.manejo.length} manejo.`);

    // 2. Acionar notebook do Colab
    const execucaoId = acionarNotebookColab(dados);
    escreverLog('INFO', `Notebook Colab acionado. Execução: ${execucaoId}`);

    // 3. Aguardar e capturar resultado
    Utilities.sleep(8000);
    const resultado = obterResultadosColab(execucaoId);

    if (resultado && resultado.link_laudo) {
      atualizarPlanilhaComLink(resultado.link_laudo);
      escreverLog('SUCESSO', `Laudo gerado: ${resultado.link_laudo}`);
      ui.alert('✅ Análise Concluída', `Laudo gerado com sucesso!\n\n🔗 ${resultado.link_laudo}`, ui.ButtonSet.OK);
    } else {
      escreverLog('AVISO', 'Análise concluída, mas o link do laudo não foi retornado.');
      ui.alert('⚠️ Análise Parcial', `Análise concluída. O laudo pode ainda estar sendo processado no Colab.\nExecução: ${execucaoId}`, ui.ButtonSet.OK);
    }

  } catch (e) {
    escreverLog('ERRO', `Erro na análise manual: ${e.message}`);
    ui.alert('❌ Erro', `Ocorreu um erro durante a análise:\n\n${e.message}`, ui.ButtonSet.OK);
  }
}

// ============================================================
// INICIALIZAÇÃO DA PLANILHA
// ============================================================

function inicializarPlanilha() {
  const ui = SpreadsheetApp.getUi();
  const resposta = ui.alert(
    '⚙️ Inicializar Planilha',
    'Isso irá criar todas as abas e cabeçalhos necessários ao modelo de Transcendência Cíclica.\nAbas existentes serão preservadas e terão apenas campos faltantes adicionados.\n\nDeseja continuar?',
    ui.ButtonSet.YES_NO
  );
  if (resposta !== ui.Button.YES) return;
  criarTodasAsAbas();
  ui.alert('✅ Sucesso', 'Planilha inicializada com todas as abas do sistema!', ui.ButtonSet.OK);
}

function analisarUltimaSemana() {
  const dados = coletarDadosParaColab(7);
  const total = dados.indicadores_operacionais.total_registros;
  escreverLog('INFO', `Análise semanal: ${total} registros no período.`);
  SpreadsheetApp.getUi().alert(
    '📅 Análise dos Últimos 7 Dias',
    `Registros encontrados: ${total}\nWHO-5 médio: ${dados.indicadores_operacionais.who5_medio || 'n/a'}\nAlertas WHO-5: ${dados.indicadores_operacionais.alertas_who5}\n\nConsulte a aba "Logs de Análise" para detalhes.`,
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

// ============================================================
// ABERTURA DE FORMULÁRIOS (SIDEBARS / DIÁLOGOS)
// ============================================================

function abrirDashboard() {
  const html = HtmlService.createHtmlOutputFromFile('Dashboard')
    .setTitle('🌿 ReservaCanabica')
    .setWidth(380);
  SpreadsheetApp.getUi().showSidebar(html);
}

function abrirFormFitoterapico() {
  const html = HtmlService.createHtmlOutputFromFile('FormFitoterapico')
    .setTitle('🌱 Registro Fitoterápico')
    .setWidth(420);
  SpreadsheetApp.getUi().showSidebar(html);
}

function abrirFormRitual() {
  const html = HtmlService.createHtmlOutputFromFile('FormRitual')
    .setTitle('🪬 Registro de Ritual')
    .setWidth(420);
  SpreadsheetApp.getUi().showSidebar(html);
}

function abrirFormSaude() {
  const html = HtmlService.createHtmlOutputFromFile('FormSaude')
    .setTitle('❤️ Saúde e Bem-Estar')
    .setWidth(420);
  SpreadsheetApp.getUi().showSidebar(html);
}

function abrirFormManejo() {
  const html = HtmlService.createHtmlOutputFromFile('FormManejo')
    .setTitle('🌾 Manejo Agroflorestal')
    .setWidth(420);
  SpreadsheetApp.getUi().showSidebar(html);
}

function abrirConfiguracoes() {
  const html = HtmlService.createHtmlOutputFromFile('Configuracoes')
    .setTitle('⚙️ Configurações do Sistema')
    .setWidth(420);
  SpreadsheetApp.getUi().showSidebar(html);
}

// ============================================================
// FUNÇÕES EXPOSTAS AO HTML (chamadas via google.script.run)
// ============================================================

/** Retorna as opções de classificação para preencher selects nos formulários. */
function getClassificacoes() {
  return CLASSIFICACOES;
}

/** Retorna o ID do usuário ativo (email como identificador). */
function getUsuarioAtivo() {
  return Session.getActiveUser().getEmail();
}

/** Retorna estatísticas gerais para o Dashboard. */
function getEstatisticasDashboard() {
  const config = getConfig();
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  function contarLinhas(nomeAba) {
    const aba = ss.getSheetByName(nomeAba);
    return aba ? Math.max(0, aba.getLastRow() - 1) : 0;
  }

  const totalFito   = contarLinhas(config.ABAS.FITOTERAPICOS);
  const totalRitual = contarLinhas(config.ABAS.RITUAIS);
  const totalSaude  = contarLinhas(config.ABAS.SAUDE);
  const totalManejo = contarLinhas(config.ABAS.MANEJO);
  const totalLogs   = contarLinhas(config.ABAS.LOGS);
  const totalUsuarios = contarLinhas(config.ABAS.USUARIOS);

  let alertasWho5 = 0;
  const abaSaude = ss.getSheetByName(config.ABAS.SAUDE);
  if (abaSaude && abaSaude.getLastRow() > 1) {
    const dadosSaude = abaSaude.getDataRange().getValues();
    const cabsSaude = dadosSaude[0];
    const idxWho5 = cabsSaude.indexOf('WHO5_Score_Total');
    if (idxWho5 >= 0) {
      alertasWho5 = dadosSaude.slice(1)
        .map(row => Number(row[idxWho5] || 0))
        .filter(score => score > 0 && score < config.ALERTA_WHO5_LIMIAR)
        .length;
    }
  }

  return {
    usuarios:       totalUsuarios,
    fitoterapicos: totalFito,
    rituais:       totalRitual,
    saude:         totalSaude,
    manejo:        totalManejo,
    logs:          totalLogs,
    alertas_who5:  alertasWho5,
    modelo:        config.MODELO_REFERENCIA,
    total:         totalFito + totalRitual + totalSaude + totalManejo,
    ultima_atualizacao: new Date().toLocaleString('pt-BR')
  };
}

/**
 * Dispara a síntese terapêutica ANVISA via menu do GAS.
 */
function runSinteseTerapeuticaANVISA() {
  const ui = SpreadsheetApp.getUi();
  try {
    const config = getConfig();
    const ss     = SpreadsheetApp.getActiveSpreadsheet();

    function lerAba(nome) {
      const aba = ss.getSheetByName(nome);
      if (!aba || aba.getLastRow() <= 1) return [];
      const d = aba.getDataRange().getValues();
      return d.slice(1).map(row => linhaParaObjeto(d[0], row));
    }

    const fito  = lerAba(config.ABAS.FITOTERAPICOS);
    const saude = lerAba(config.ABAS.SAUDE);
    const resultado = gerarSinteseTerapeuticaANVISA(fito, saude);

    if (resultado) {
      escreverLog('SUCESSO', 'Síntese ANVISA gerada.');
      const pasta = config.DRIVE_FOLDER_LAUDOS
        ? DriveApp.getFolderById(config.DRIVE_FOLDER_LAUDOS)
        : DriveApp.getRootFolder();
      const nome = `Sintese_ANVISA_${Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd')}.json`;
      const arqv = pasta.createFile(nome, resultado, MimeType.PLAIN_TEXT);
      arqv.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      ui.alert('✅ Síntese ANVISA Gerada', `Arquivo salvo no Drive:\n${arqv.getUrl()}`, ui.ButtonSet.OK);
    } else {
      ui.alert('⚠️ Dados insuficientes', 'Registros fitoterápicos e/ou de saúde são necessários.', ui.ButtonSet.OK);
    }
  } catch (e) {
    escreverLog('ERRO', `Erro na síntese ANVISA: ${e.message}`);
    ui.alert('❌ Erro', e.message, ui.ButtonSet.OK);
  }
}

// ============================================================
// FUNÇÕES DE CONFIGURAÇÃO (chamadas pelo Configuracoes.html)
// ============================================================

/**
 * Retorna um resumo de status das configurações atuais para exibição.
 * Não expõe valores sensíveis (API keys) — apenas presença/ausência.
 * @returns {Object.<string, string>}
 */
function getStatusConfiguracoesSistema() {
  const props = PropertiesService.getScriptProperties().getProperties();
  const config = getConfig();

  function status(val) {
    return val ? '✅ Configurado' : '⚠️ Não definido';
  }

  return {
    'GEMINI_API_KEY'       : status(props.GEMINI_API_KEY),
    'GEMINI_MODEL'         : config.GEMINI_MODEL || '⚠️ Não definido',
    'COLAB_NOTEBOOK_ID'    : status(props.COLAB_NOTEBOOK_ID),
    'COLAB_WEBHOOK_URL'    : status(props.COLAB_WEBHOOK_URL),
    'DRIVE_FOLDER_LAUDOS'  : status(props.DRIVE_FOLDER_LAUDOS),
    'DRIVE_FOLDER_GRAFICOS': status(props.DRIVE_FOLDER_GRAFICOS),
    'EMAIL_DESTINATARIO'   : props.EMAIL_DESTINATARIO ? `✅ ${props.EMAIL_DESTINATARIO}` : '⚠️ Não definido',
    'Versão do Sistema'    : config.VERSAO_SISTEMA || '1.0.0',
  };
}

/**
 * Salva configurações no Script Properties do GAS.
 * Apenas chaves presentes em `dados` são atualizadas.
 * @param {Object} dados  Mapa chave→valor (apenas strings).
 */
function salvarConfiguracoesSistema(dados) {
  if (!dados || typeof dados !== 'object') {
    throw new Error('Dados de configuração inválidos.');
  }
  const props = PropertiesService.getScriptProperties();
  const permitidas = [
    'GEMINI_API_KEY', 'GEMINI_MODEL',
    'COLAB_NOTEBOOK_ID', 'COLAB_WEBHOOK_URL',
    'DRIVE_FOLDER_LAUDOS', 'DRIVE_FOLDER_GRAFICOS',
    'EMAIL_DESTINATARIO'
  ];
  const para_salvar = {};
  permitidas.forEach(chave => {
    if (dados[chave] && String(dados[chave]).trim() !== '') {
      para_salvar[chave] = String(dados[chave]).trim();
    }
  });
  if (Object.keys(para_salvar).length === 0) return;
  props.setProperties(para_salvar, true); // mergeWithExistingProperties = true
  escreverLog('INFO', `Configurações atualizadas: ${Object.keys(para_salvar).join(', ')}`);
}

/**
 * Obtém recomendação de uso de plantas/rituais via Gemini para uma condição.
 * Exposta ao HTML (sidebar) como complemento inteligente ao formulário fitoterápico.
 * @param {string} condicao
 * @returns {string}
 */
function obterRecomendacaoIA(condicao) {
  if (!condicao || condicao.trim() === '') {
    throw new Error('Informe a condição de saúde para obter recomendação.');
  }
  const prompt = `${_getContextoGeminiBase('curadoria educativa de fitoterapia e suporte comunitario')}

Você é um conselheiro de fitoterapia e medicina tradicional brasileira.
Contexto: sistema de documentação etnobotânica e de cuidado recorrente de uma comunidade tradicional.
Condição relatada: "${condicao}"

Forneça uma resposta educativa e segura sobre plantas medicinais tradicionais
que historicamente aparecem nesse contexto de cuidado, descrevendo forma de uso, limites e precauções.
Considere preparação, integração e manutenção do bem-estar. Limite: 2 parágrafos curtos.
Inclua aviso de que não substitui consulta clínica.`;

  return chamarGemini(prompt, 600, 0.6);
}

/**
 * Alias sem confirmação de UI — usado pelo Configuracoes.html.
 * Cria todas as abas sem mostrar alert.
 */
function verificarEstruturaAbas() {
  const config = getConfig();
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Garantir que todas as abas existam com seus schemas
  Object.entries(config.ABAS).forEach(([, nomeAba]) => {
    getOuCriarAba(nomeAba);
  });

  // Aplicar headers se a função de schema existir
  if (typeof inicializarHeaders === 'function') {
    inicializarHeaders();
  }

  escreverLog('INFO', 'Todas as abas verificadas/criadas pelo verificarEstruturaAbas().');
}
