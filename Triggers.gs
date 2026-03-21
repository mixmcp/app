/**
 * ReservaCanabica — Sistema Antropológico e Fitotécnico
 * Componentes 61–68: Automação e Gatilhos (Triggers)
 */

// ============================================================
// COMPONENTE 61: Configurar Gatilho Semanal (Time-Driven)
// ============================================================

/**
 * Configura o gatilho semanal automático para análise completa.
 * Executa toda segunda-feira às 08h00.
 * Componente 61.
 */
function configurarGatilhos() {
  // Remover gatilhos existentes para evitar duplicatas
  ScriptApp.getProjectTriggers().forEach(t => {
    if (['runWeeklyAnalysis', 'runDailyConsolidation', 'onEditHandler', '_runAnaliseEmergencialSaude'].includes(t.getHandlerFunction())) {
      ScriptApp.deleteTrigger(t);
    }
  });

  const config = getConfig();

  // Gatilho semanal — toda segunda-feira às 08h
  ScriptApp.newTrigger('runWeeklyAnalysis')
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.MONDAY)
    .atHour(8)
    .create();

  ScriptApp.newTrigger('runDailyConsolidation')
    .timeBased()
    .everyDays(1)
    .atHour(config.HORA_CONCILIACAO_NOTURNA)
    .create();

  // Gatilho onEdit
  ScriptApp.newTrigger('onEditHandler')
    .forSpreadsheet(SpreadsheetApp.getActiveSpreadsheet())
    .onEdit()
    .create();

  escreverLog('INFO', `Gatilhos configurados: runWeeklyAnalysis (seg. 08h), runDailyConsolidation (${config.HORA_CONCILIACAO_NOTURNA}h) + onEditHandler.`);

  try {
    SpreadsheetApp.getUi().alert(
      '✅ Gatilhos Configurados',
      `• Análise semanal: toda segunda-feira às 08h00\n• Conciliação noturna: diariamente às ${config.HORA_CONCILIACAO_NOTURNA}h\n• Monitoramento de edições: ativo`,
      SpreadsheetApp.getUi().ButtonSet.OK
    );
  } catch (e) { /* silencioso fora de contexto de UI */ }
}

// ============================================================
// COMPONENTE 62: Função Principal do Gatilho Semanal
// ============================================================

/**
 * Ponto de entrada do gatilho semanal.
 * Executa o fluxo completo de análise automatizada.
 * Componente 62.
 */
function runWeeklyAnalysis() {
  escreverLog('INFO', '=== Análise semanal automática iniciada ===');

  try {
    // Componente 63: coletar dados da última semana
    const dados = _coletarDadosDaSemana();
    escreverLog('INFO', `Dados coletados: ${dados.fitoterapicos.length} fit. | ${dados.rituais.length} rituais | ${dados.saude.length} saúde | ${dados.manejo.length} manejo.`);

    // Componente 64: executar notebook do Colab
    const execucaoId = acionarNotebookColab(dados);
    escreverLog('INFO', `Colab acionado. execucao_id: ${execucaoId}`);

    // Componente 65: aguardar resultado e obter link
    const linkLaudo = _aguardarEObterLink(execucaoId);
    escreverLog('INFO', `Link do laudo: ${linkLaudo || 'não disponível'}`);

    if (linkLaudo) {
      atualizarPlanilhaComLink(linkLaudo);
    }

    // Componente 66: enviar e-mail de notificação
    const resumo = _gerarResumoSemanal(dados);
    _enviarEmailRelatorio(resumo, linkLaudo);

    // Processar análises Gemini pendentes
    runGeminiAnalysis();

    escreverLog('SUCESSO', '=== Análise semanal concluída com sucesso ===');

  } catch (e) {
    escreverLog('ERRO', `Falha na análise semanal: ${e.message}`, e.stack);
    _notificarErro(e);
  }
}

function runDailyConsolidation() {
  escreverLog('INFO', '=== Conciliação noturna iniciada ===');

  try {
    const dados = coletarDadosParaColab(1);
    const total = dados.indicadores_operacionais.total_registros;
    escreverLog('INFO', `Conciliação noturna: ${total} registro(s) recentes preparados para reprocessamento.`);

    if (total > 0) {
      const execucaoId = acionarNotebookColab(dados);
      escreverLog('INFO', `Conciliação noturna acionou Colab. Execução: ${execucaoId}`);
    }

    runGeminiAnalysis();
    escreverLog('SUCESSO', '=== Conciliação noturna concluída ===');
  } catch (e) {
    escreverLog('ERRO', `Falha na conciliação noturna: ${e.message}`, e.stack);
  }
}

// ============================================================
// COMPONENTE 63: Coletar Dados da Última Semana
// ============================================================

/**
 * Coleta apenas os registros criados nos últimos 7 dias.
 * Componente 63.
 * @returns {Object} Payload para o Colab.
 */
function _coletarDadosDaSemana() {
  return coletarDadosParaColab(7);
}

// ============================================================
// COMPONENTE 64: Executar Notebook com Dados Coletados
// ============================================================
// Implementado em ColabIntegration.gs → acionarNotebookColab()

// ============================================================
// COMPONENTE 65: Aguardar Finalização e Obter Link
// ============================================================

/**
 * Aguarda a conclusão da execução do Colab (polling com timeout).
 * Componente 65.
 * @param {string} execucaoId
 * @param {number} [timeoutSegundos=300]
 * @returns {string|null} Link do laudo ou null se timeout.
 */
function _aguardarEObterLink(execucaoId, timeoutSegundos) {
  const configPlanilha = lerConfiguracoesDaPlanilha();
  timeoutSegundos = timeoutSegundos || Number(configPlanilha.colab_timeout_segundos || 300);

  const intervalo = 15; // segundos entre verificações
  const maxTentativas = Math.floor(timeoutSegundos / intervalo);

  for (let i = 0; i < maxTentativas; i++) {
    Utilities.sleep(intervalo * 1000);

    const status = monitorarStatusColab(execucaoId);
    escreverLog('INFO', `Polling Colab [${i+1}/${maxTentativas}]: ${status.status}`);

    if (status.status === 'concluido' || status.status === 'sucesso') {
      const resultado = obterResultadosColab(execucaoId);
      return resultado ? resultado.link_laudo || null : null;
    }
    if (status.status === 'erro') {
      escreverLog('ERRO', `Colab reportou erro: ${status.mensagem}`);
      return null;
    }
    // Modo Drive: monitorarStatusColab sempre retorna 'aguardando' pois não há
    // endpoint de status em tempo real. Verificamos diretamente se o notebook
    // já depositou o arquivo de resultado no Drive.
    if (status.status === 'aguardando') {
      const resultadoDrive = _buscarResultadoNoDrive(execucaoId);
      if (resultadoDrive) {
        escreverLog('INFO', `Resultado Drive encontrado na tentativa ${i + 1}/${maxTentativas}.`);
        return resultadoDrive.link_laudo || null;
      }
    }
  }

  escreverLog('AVISO', `Timeout atingido (${timeoutSegundos}s) aguardando Colab.`);
  return null;
}

// ============================================================
// COMPONENTE 66: Enviar E-mail de Notificação
// ============================================================

/**
 * Envia um e-mail com o resumo semanal e link do relatório.
 * Componente 66.
 * @param {string} resumo  Texto do resumo.
 * @param {string} [link]  Link do laudo no Drive.
 */
function _enviarEmailRelatorio(resumo, link) {
  const config = getConfig();
  const email  = config.EMAIL_DESTINATARIO;

  if (!email) {
    escreverLog('AVISO', 'EMAIL_DESTINATARIO não configurado. Notificação por e-mail ignorada.');
    return;
  }

  const assunto = `[ReservaCanabica] Relatório Semanal — ${new Date().toLocaleDateString('pt-BR')}`;
  const corpo   = `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"></head>
<body style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: auto;">
  <div style="background:#1b4332; padding:20px; border-radius:8px 8px 0 0;">
    <h1 style="color:#d8f3dc; margin:0; font-size:20px;">🌿 ReservaCanabica — Relatório Semanal</h1>
    <p style="color:#95d5b2; margin:4px 0 0;">Semana de ${new Date().toLocaleDateString('pt-BR')}</p>
  </div>
  <div style="border:1px solid #d8f3dc; border-top:none; padding:20px; border-radius:0 0 8px 8px;">
    <h2 style="color:#2d6a4f;">📊 Resumo</h2>
    <pre style="background:#f8f9fa; padding:12px; border-radius:4px; font-size:13px;">${resumo}</pre>
    ${link ? `<p><a href="${link}" style="background:#40916c; color:#fff; padding:10px 20px; border-radius:6px; text-decoration:none; display:inline-block; margin-top:10px;">📄 Abrir Laudo Antropológico</a></p>` : '<p style="color:#888;">Laudo não disponível nesta execução.</p>'}
    <hr style="border:none; border-top:1px solid #eee; margin:20px 0;">
    <p style="font-size:12px; color:#999;">Enviado automaticamente pelo sistema ReservaCanabica GAS. Não responda a este e-mail.</p>
  </div>
</body>
</html>
`;

  GmailApp.sendEmail(email, assunto, resumo, { htmlBody: corpo });
  escreverLog('INFO', `E-mail de relatório enviado para: ${email}`);
}

// ============================================================
// COMPONENTE 67: Configurar Gatilho onEdit()
// ============================================================
// Já configurado em configurarGatilhos() acima.

/** Handler instalado como gatilho onEdit(). */
function onEditHandler(e) {
  if (!e || !e.range) return;
  const config = getConfig();

  const nomeAba = e.range.getSheet().getName();
  const coluna  = e.range.getColumn();
  const linha   = e.range.getRow();
  if (linha <= 1) return; // cabeçalho

  // Componente 68: detectar entrada na aba de Saúde
  if (nomeAba === config.ABAS.SAUDE) {
    _verificarAlertaOnEdit(e, config);
  }
}

// ============================================================
// COMPONENTE 68: lógica do onEdit — Alerta de Saúde de Risco
// ============================================================

/**
 * Se um novo registro de saúde inserido manualmente apresentar WHO-5 baixo,
 * dispara análise pontual via Gemini.
 * Componente 68.
 */
function _verificarAlertaOnEdit(e, config) {
  const abaSchema = SCHEMA_SAUDE;
  const idxScore  = abaSchema.colunas.indexOf('WHO5_Score_Total'); // índice 0-based
  if (idxScore < 0) return;

  const linhaIdx = e.range.getRow();
  const aba      = e.range.getSheet();

  try {
    const scoreVal = aba.getRange(linhaIdx, idxScore + 1).getValue();
    const score    = Number(scoreVal);
    const limiar   = config.ALERTA_WHO5_LIMIAR;

    if (!isNaN(score) && score > 0 && score < limiar) {
      const userId = aba.getRange(linhaIdx, 2).getValue(); // coluna ID_Usuario
      escreverLog('AVISO',
        `onEdit: WHO-5 Score ${score}/100 inserido na linha ${linhaIdx} (usuário: ${userId}). Abaixo do limiar ${limiar}.`
      );
      // Agendar análise pontual (evita lentidão do onEdit)
      ScriptApp.newTrigger('_runAnaliseEmergencialSaude')
        .timeBased()
        .after(30 * 1000) // 30 segundos depois
        .create();
    }
  } catch (err) {
    Logger.log(`[onEdit] Erro ao verificar alerta: ${err.message}`);
  }
}

/** Processa análise Gemini de saúde após o alerta de onEdit. */
function _runAnaliseEmergencialSaude() {
  atualizarPlanilhaComGemini('saude', 5);
  // Auto-remover este gatilho de uso único
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === '_runAnaliseEmergencialSaude')
    .forEach(t => ScriptApp.deleteTrigger(t));
}

// ============================================================
// FUNÇÕES AUXILIARES DO GATILHO
// ============================================================

/**
 * Gera um texto de resumo semanal simples para o e-mail.
 * @param {Object} dados  Payload coletado.
 * @returns {string}
 */
function _gerarResumoSemanal(dados) {
  const indicadores = dados.indicadores_operacionais || {};
  const linhas = [
    `Período: últimos 7 dias — ${new Date().toLocaleDateString('pt-BR')}`,
    `─────────────────────────────────────`,
    `Registros fitoterápicos: ${dados.fitoterapicos.length}`,
    `Registros de rituais:    ${dados.rituais.length}`,
    `Avaliações de saúde:     ${dados.saude.length}`,
    `Registros de manejo:     ${dados.manejo.length}`,
    `Total:                   ${dados.fitoterapicos.length + dados.rituais.length + dados.saude.length + dados.manejo.length}`,
    ``
  ];

  if (indicadores.who5_medio !== null && indicadores.who5_medio !== undefined) {
    linhas.push(`WHO-5 Score médio: ${indicadores.who5_medio}/100`);
  }

  if (indicadores.alertas_who5) {
    linhas.push(`Triagens WHO-5 abaixo do limiar: ${indicadores.alertas_who5}`);
  }

  return linhas.join('\n');
}

/** Notifica erros críticos por e-mail. */
function _notificarErro(e) {
  const email = getConfig().EMAIL_DESTINATARIO;
  if (!email) return;
  try {
    GmailApp.sendEmail(
      email,
      '[ReservaCanabica] ❌ Erro na análise semanal',
      `Ocorreu um erro na execução automática:\n\n${e.message}\n\n${e.stack || ''}`
    );
  } catch (mailErr) {
    Logger.log(`Não foi possível enviar e-mail de erro: ${mailErr.message}`);
  }
}
