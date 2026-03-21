/**
 * ReservaCanabica — Sistema Antropológico e Fitotécnico
 * Componentes 11–20: Funções Nativas de Operação de Dados
 */

// ============================================================
// COMPONENTE 11: Adicionar Registro Fitoterápico
// ============================================================

/**
 * Adiciona um novo registro fitoterápico na planilha.
 * Chamado pelo FormFitoterapico.html via google.script.run.
 * @param {Object} dados
 * @returns {string} ID do registro criado.
 */
function adicionarRegistroFitoterapico(dados) {
  _validarDados(dados, ['ID_Usuario', 'Nome_Popular_Planta', 'Condicao_Tratada']);
  _validarDadosRegulatoriosCannabis(dados);
  const config = getConfig();
  const aba    = getOuCriarAba(config.ABAS.FITOTERAPICOS);
  const id     = _gerarId('FIT');
  const agora  = new Date();

  const cannabisMedicinal = _isUsoCannabisMedicinal(dados) ? 'Sim' : 'Não';

  aba.appendRow([
    id,
    dados.ID_Usuario,
    dados.Data_Uso ? new Date(dados.Data_Uso) : agora,
    dados.Nome_Popular_Planta,
    dados.Nome_Cientifico_Planta   || '',
    dados.Parte_Utilizada          || '',
    dados.Forma_Uso                || '',
    dados.Dosagem_Descricao        || '',
    dados.Condicao_Tratada,
    dados.Duracao_Uso              || '',
    dados.Contexto_Uso             || 'registro longitudinal de cuidado',
    dados.Objetivo_Transformacional || '',
    dados.Nivel_Membresia_Registro || _inferirNivelMembresiaRegistro(dados.ID_Usuario),
    _normalizarNumero(dados.Recorrencia_Cuidado),
    cannabisMedicinal,
    dados.Via_Administracao_Cannabis || '',
    dados.Prescricao_Medica          || (cannabisMedicinal === 'Sim' ? 'Sem prescrição médica' : 'Não se aplica'),
    dados.Profissional_Prescritor    || '',
    dados.Conselho_UF                || '',
    dados.Tipo_Acesso_Cannabis       || '',
    dados.Produto_Regularizado_Anvisa|| '',
    dados.Posologia_Detalhada        || '',
    dados.Monitoramento_Clinico      || '',
    dados.Camada_Tecnodelica         || '',
    dados.Integracao_Pos_Sessao      || '',
    _serializarIndicadoresBiofeedback(dados),
    dados.Efeito_Percebido         || '',
    dados.Intensidade_Efeito       || '',
    dados.Efeitos_Colaterais       || '',
    dados.Narrativa_Livre          || '',
    dados.Fonte_Conhecimento       || '',
    '', '', '', '',   // Gemini (preenchido depois)
    agora
  ]);

  escreverLog('INFO', `Registro fitoterápico criado: ${id} | Planta: ${dados.Nome_Popular_Planta} | Usuário: ${dados.ID_Usuario}`);
  return id;
}

/**
 * Detecta uso de cannabis medicinal via campo explícito ou nome da planta.
 * @param {Object} dados
 * @returns {boolean}
 */
function _isUsoCannabisMedicinal(dados) {
  const sinalizador = String(dados.Cannabis_Medicinal || '').toLowerCase();
  if (sinalizador === 'sim' || sinalizador === 'true') return true;

  const texto = `${dados.Nome_Popular_Planta || ''} ${dados.Nome_Cientifico_Planta || ''}`.toLowerCase();
  return texto.includes('cannabis') || texto.includes('maconha') || texto.includes('canabidiol') || texto.includes('thc');
}

/**
 * Impõe campos mínimos de trilha regulatória para uso medicinal de cannabis.
 * @param {Object} dados
 */
function _validarDadosRegulatoriosCannabis(dados) {
  if (!_isUsoCannabisMedicinal(dados)) return;

  const obrigatorios = [
    'Via_Administracao_Cannabis',
    'Prescricao_Medica',
    'Tipo_Acesso_Cannabis',
    'Posologia_Detalhada'
  ];

  obrigatorios.forEach(campo => {
    if (!dados[campo] || String(dados[campo]).trim() === '') {
      throw new Error(`Para uso medicinal de cannabis, informe o campo obrigatório: "${campo}".`);
    }
  });

  if (String(dados.Prescricao_Medica) === 'Com prescrição médica' &&
      (!dados.Profissional_Prescritor || String(dados.Profissional_Prescritor).trim() === '')) {
    throw new Error('Informe o profissional prescritor quando houver prescrição médica.');
  }
}

// ============================================================
// COMPONENTE 12: Adicionar Registro de Ritual
// ============================================================

/**
 * Adiciona um novo registro de ritual na planilha.
 * @param {Object} dados
 * @returns {string} ID do registro criado.
 */
function adicionarRegistroRitual(dados) {
  _validarDados(dados, ['ID_Usuario', 'Tipo_Ritual', 'Descricao_Ritual']);
  const config = getConfig();
  const aba  = getOuCriarAba(config.ABAS.RITUAIS);
  const id   = _gerarId('RIT');
  const agora = new Date();

  aba.appendRow([
    id,
    dados.ID_Usuario,
    dados.Data_Ritual ? new Date(dados.Data_Ritual) : agora,
    dados.Tipo_Ritual,
    dados.Nome_Local               || '',
    dados.Participantes_Qtd        || '',
    dados.Plantas_Utilizadas        || '',
    dados.Descricao_Ritual,
    dados.Funcao_Social            || '',
    dados.Transmissao_Conhecimento || '',
    dados.Nivel_Membresia_Registro || _inferirNivelMembresiaRegistro(dados.ID_Usuario),
    dados.Camada_Tecnodelica       || '',
    dados.Contexto_Integracao      || '',
    _serializarIndicadoresBiofeedback(dados),
    dados.Narrativa_Livre          || '',
    dados.Sentimento_Registrador   || '',
    dados.GPS_Coordenadas          || '',
    '', '', '',       // Gemini
    agora
  ]);

  escreverLog('INFO', `Registro de ritual criado: ${id} | Tipo: ${dados.Tipo_Ritual}`);
  return id;
}

// ============================================================
// COMPONENTE 13: Registrar Dados de Saúde e Bem-Estar
// ============================================================

/**
 * Registra dados de saúde (WHO-5 + DASS-21) de um usuário.
 * @param {Object} dados
 * @returns {string} ID do registro criado.
 */
function registrarDadosSaude(dados) {
  _validarDados(dados, ['ID_Usuario']);
  const config = getConfig();
  const aba   = getOuCriarAba(config.ABAS.SAUDE);
  const id    = _gerarId('SAD');
  const agora = new Date();

  // WHO-5: 5 questões (0–5 cada) → score total × 4 = 0–100
  const who5 = [
    Number(dados.WHO5_Q1 || 0),
    Number(dados.WHO5_Q2 || 0),
    Number(dados.WHO5_Q3 || 0),
    Number(dados.WHO5_Q4 || 0),
    Number(dados.WHO5_Q5 || 0)
  ];
  const who5Score = who5.reduce((a, b) => a + b, 0) * 4;

  aba.appendRow([
    id,
    dados.ID_Usuario,
    dados.Data_Avaliacao ? new Date(dados.Data_Avaliacao) : agora,
    who5[0], who5[1], who5[2], who5[3], who5[4], who5Score,
    Number(dados.DASS21_Depressao  || 0),
    Number(dados.DASS21_Ansiedade  || 0),
    Number(dados.DASS21_Estresse   || 0),
    dados.Condicoes_Relatadas      || '',
    Number(dados.Nivel_Dor         || 0),
    Number(dados.Qualidade_Sono    || 0),
    dados.Percepcao_Geral          || '',
    dados.Nivel_Membresia_Registro || _inferirNivelMembresiaRegistro(dados.ID_Usuario),
    _normalizarContatoTecnodelico(dados),
    dados.Camada_Tecnodelica       || '',
    _normalizarNumero(dados.Frequencia_Cardiaca_BPM),
    _normalizarNumero(dados.VFC_RMSSD),
    _normalizarNumero(dados.Condutancia_Pele),
    _normalizarNumero(dados.Experiencia_Mistica_0_10),
    dados.Integracao_Pos_Sessao    || '',
    _normalizarNumero(dados.Indice_Recorrencia_Cuidado),
    dados.Observacoes_Enculturacao || '',
    dados.Observacoes_Livres       || '',
    '',   // Gemini_Analise
    agora
  ]);

  // Componente 30: disparar alerta se WHO-5 abaixo do limiar
  _verificarAlertaSaude(dados.ID_Usuario, who5Score);

  escreverLog('INFO', `Dados de saúde registrados: ${id} | WHO-5: ${who5Score}/100`);
  return id;
}

// ============================================================
// COMPONENTE 14: Validar Dados de Entrada
// ============================================================

/**
 * Valida campos obrigatórios e normaliza strings.
 * Lança um Error caso algum campo obrigatório esteja ausente.
 * @param {Object} dados
 * @param {string[]} camposObrigatorios
 */
function _validarDados(dados, camposObrigatorios) {
  if (!dados || typeof dados !== 'object') {
    throw new Error('Objeto de dados inválido ou nulo.');
  }
  camposObrigatorios.forEach(campo => {
    if (dados[campo] === undefined || dados[campo] === null || String(dados[campo]).trim() === '') {
      throw new Error(`Campo obrigatório ausente: "${campo}"`);
    }
  });
  // Normalização: trim em todas as strings
  Object.keys(dados).forEach(k => {
    if (typeof dados[k] === 'string') dados[k] = dados[k].trim();
  });
}

// ============================================================
// COMPONENTE 16: Escrever no Log de Análise
// ============================================================

/**
 * Escreve uma entrada na aba "Logs de Análise".
 * @param {'INFO'|'AVISO'|'ERRO'|'SUCESSO'} nivel
 * @param {string} mensagem
 * @param {string} [detalhes]
 */
function escreverLog(nivel, mensagem, detalhes) {
  try {
    const config = getConfig();
    const aba = getOuCriarAba(config.ABAS.LOGS);
    aba.appendRow([new Date(), nivel, 'GAS', mensagem, detalhes || '']);
    Logger.log(`[${nivel}] ${mensagem}`);
  } catch (e) {
    Logger.log(`[LOG_FALHA] Não foi possível gravar no log: ${e.message}`);
  }
}

// ============================================================
// COMPONENTE 17: Obter Registros por Período
// ============================================================

/**
 * Retorna todos os registros das abas principais dentro de um intervalo de datas.
 * @param {Date} dataInicio
 * @param {Date} dataFim
 * @returns {Object[]}
 */
function obterRegistrosPorPeriodo(dataInicio, dataFim) {
  const config = getConfig();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const resultados = [];

  const alvo = [
    config.ABAS.FITOTERAPICOS,
    config.ABAS.RITUAIS,
    config.ABAS.SAUDE,
    config.ABAS.MANEJO
  ];

  alvo.forEach(nomeAba => {
    const aba = ss.getSheetByName(nomeAba);
    if (!aba || aba.getLastRow() <= 1) return;

    const dados = aba.getDataRange().getValues();
    const cabs  = dados[0];
    dados.slice(1).forEach(row => {
      // A última coluna é sempre Data_Registro
      const dataReg = row[row.length - 1];
      if (dataReg instanceof Date && dataReg >= dataInicio && dataReg <= dataFim) {
        resultados.push({ _aba: nomeAba, ...linhaParaObjeto(cabs, row) });
      }
    });
  });

  return resultados;
}

// ============================================================
// COMPONENTE 18: Dados de Usuário Específico
// ============================================================

/**
 * Retorna todos os dados de um usuário, organizados por categoria.
 * @param {string} userId
 * @returns {Object}
 */
function obterDadosUsuario(userId) {
  const config = getConfig();
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const resultado = { usuario: null, fitoterapicos: [], rituais: [], saude: [], manejo: [] };

  // Buscar dados cadastrais
  const abaUsuarios = ss.getSheetByName(config.ABAS.USUARIOS);
  if (abaUsuarios && abaUsuarios.getLastRow() > 1) {
    const dados = abaUsuarios.getDataRange().getValues();
    const cabs  = dados[0];
    const linha = dados.slice(1).find(r => r[0] === userId);
    if (linha) resultado.usuario = linhaParaObjeto(cabs, linha);
  }

  // Buscar registros em cada categoria
  const mapa = [
    { aba: config.ABAS.FITOTERAPICOS, key: 'fitoterapicos' },
    { aba: config.ABAS.RITUAIS,       key: 'rituais'       },
    { aba: config.ABAS.SAUDE,         key: 'saude'         },
    { aba: config.ABAS.MANEJO,        key: 'manejo'        }
  ];

  mapa.forEach(({ aba: nomeAba, key }) => {
    const aba = ss.getSheetByName(nomeAba);
    if (!aba || aba.getLastRow() <= 1) return;

    const dados = aba.getDataRange().getValues();
    const cabs  = dados[0];
    dados.slice(1)
      .filter(row => row[1] === userId) // coluna 1 = ID_Usuario
      .forEach(row => resultado[key].push(linhaParaObjeto(cabs, row)));
  });

  return resultado;
}

// ============================================================
// COMPONENTE 19: Arquivar Registros Antigos
// ============================================================

/**
 * Move registros com mais de `diasLimite` dias para abas de arquivo.
 * @param {number} [diasLimite=365]
 * @returns {number} Total de registros arquivados.
 */
function arquivarRegistrosAntigos(diasLimite) {
  diasLimite = diasLimite || 365;
  const dataLimite = new Date();
  dataLimite.setDate(dataLimite.getDate() - diasLimite);

  const config = getConfig();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let totalArquivados = 0;

  const abasAlvo = [
    config.ABAS.FITOTERAPICOS,
    config.ABAS.RITUAIS,
    config.ABAS.SAUDE,
    config.ABAS.MANEJO
  ];

  abasAlvo.forEach(nomeAba => {
    const aba = ss.getSheetByName(nomeAba);
    if (!aba || aba.getLastRow() <= 1) return;

    const dados        = aba.getDataRange().getValues();
    const cabecalhos   = dados[0];
    const nomeArquivo  = `${nomeAba} [Arquivo]`;

    let abaArquivo = ss.getSheetByName(nomeArquivo);
    if (!abaArquivo) {
      abaArquivo = ss.insertSheet(nomeArquivo);
      abaArquivo.appendRow(cabecalhos);
    }

    const antigas  = [];
    const recentes = [cabecalhos];

    dados.slice(1).forEach(row => {
      const dataReg = row[row.length - 1];
      (dataReg instanceof Date && dataReg < dataLimite ? antigas : recentes).push(row);
    });

    if (antigas.length > 0) {
      abaArquivo.getRange(
        abaArquivo.getLastRow() + 1, 1,
        antigas.length, antigas[0].length
      ).setValues(antigas);

      aba.clearContents();
      aba.getRange(1, 1, recentes.length, recentes[0].length).setValues(recentes);
      totalArquivados += antigas.length;
    }
  });

  escreverLog('INFO', `Arquivamento concluído: ${totalArquivados} registros movidos (> ${diasLimite} dias).`);
  return totalArquivados;
}

// ============================================================
// COMPONENTE 20: Coletar e Preparar Dados para o Colab
// ============================================================

/**
 * Coleta todos os dados da planilha e monta o payload JSON para o Colab.
 * @param {number} [dias] - Período retroativo. Default: config.DIAS_RETROATIVOS_PADRAO.
 * @returns {Object}
 */
function coletarDadosParaColab(dias) {
  const config = getConfig();
  dias = dias || config.DIAS_RETROATIVOS_PADRAO;

  const dataFim   = new Date();
  const dataInicio = new Date();
  dataInicio.setDate(dataInicio.getDate() - dias);

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  function lerAbaComoObjetos(nomeAba) {
    const aba = ss.getSheetByName(nomeAba);
    if (!aba || aba.getLastRow() <= 1) return [];
    const dados = aba.getDataRange().getValues();
    const cabs  = dados[0];
    const registros = dados.slice(1).map(row => linhaParaObjeto(cabs, row));
    const campoData = _descobrirCampoData(cabs);
    const filtrados = _filtrarRegistrosPorPeriodo(registros, campoData, dataInicio, dataFim);
    return filtrados.slice(0, config.MAX_REGISTROS_ANALISE);
  }

  const fitoterapicos = lerAbaComoObjetos(config.ABAS.FITOTERAPICOS);
  const rituais       = lerAbaComoObjetos(config.ABAS.RITUAIS);
  const saude         = lerAbaComoObjetos(config.ABAS.SAUDE);
  const manejo        = lerAbaComoObjetos(config.ABAS.MANEJO);

  const payload = {
    meta: {
      periodo_inicio:     dataInicio.toISOString(),
      periodo_fim:        dataFim.toISOString(),
      dias_retroativos:   dias,
      timestamp_coleta:   new Date().toISOString(),
      versao_sistema:     config.VERSAO_SISTEMA,
      modelo_referencia:  config.MODELO_REFERENCIA,
      principios_base:    config.DIRETRIZES_BASE.principios,
      tiers_membresia:    config.DIRETRIZES_BASE.tiers_membresia,
      camadas_tecnodelicas: config.DIRETRIZES_BASE.camadas_tecnodelicas
    },
    indicadores_operacionais: _gerarIndicadoresOperacionaisPayload({ fitoterapicos, rituais, saude, manejo }),
    fitoterapicos,
    rituais,
    saude,
    manejo
  };

  escreverLog('INFO',
    `Dados coletados para Colab: ${payload.fitoterapicos.length} fitoterápicos, ` +
    `${payload.rituais.length} rituais, ${payload.saude.length} saúde, ` +
    `${payload.manejo.length} manejo.`
  );
  return payload;
}

/**
 * Atualiza a célula de link do último laudo gerado na aba Configurações.
 * @param {string} linkLaudo
 */
function atualizarPlanilhaComLink(linkLaudo) {
  const config = getConfig();
  const aba = getOuCriarAba(config.ABAS.CONFIG);
  const dados = aba.getDataRange().getValues();
  const idx   = dados.findIndex(row => row[0] === 'ultimo_laudo_link');

  if (idx >= 0) {
    aba.getRange(idx + 1, 2).setValue(linkLaudo);
  } else {
    aba.appendRow(['ultimo_laudo_link', linkLaudo, 'Link do último laudo gerado']);
  }

  const idxData = dados.findIndex(row => row[0] === 'ultima_execucao_relatorio');
  const timestamp = new Date().toISOString();
  if (idxData >= 0) {
    aba.getRange(idxData + 1, 2).setValue(timestamp);
  } else {
    aba.appendRow(['ultima_execucao_relatorio', timestamp, 'Timestamp da última atualização de laudo']);
  }
}

// ============================================================
// AUXILIAR: Adicionar Registro de Manejo
// ============================================================

/**
 * Adiciona um novo registro de manejo agroflorestal na planilha.
 * @param {Object} dados
 * @returns {string} ID criado.
 */
function adicionarRegistroManejo(dados) {
  _validarDados(dados, ['ID_Usuario', 'Tecnica_Manejo', 'Descricao_Tecnica']);
  const config = getConfig();
  const aba    = getOuCriarAba(config.ABAS.MANEJO);
  const id     = _gerarId('MAN');
  const agora  = new Date();

  aba.appendRow([
    id,
    dados.ID_Usuario,
    dados.Data_Atividade ? new Date(dados.Data_Atividade) : agora,
    dados.Tecnica_Manejo,
    dados.Area_Hectares        || '',
    dados.GPS_Coordenadas      || '',
    dados.Especies_Manejadas    || '',
    dados.Objetivo_Uso         || '',
    dados.Descricao_Tecnica,
    dados.Saberes_Tradicionais  || '',
    dados.Nivel_Membresia_Registro || _inferirNivelMembresiaRegistro(dados.ID_Usuario),
    dados.Vinculo_Communitas    || '',
    dados.Impacto_Biofilico     || '',
    dados.Indicadores_Territoriais || '',
    dados.Condicao_Solo        || '',
    dados.Epoca_Plantio        || '',
    dados.Ciclo_Rotacao        || '',
    dados.Narrativa_Livre      || '',
    '',   // Gemini_Resumo
    agora
  ]);

  escreverLog('INFO', `Registro de manejo criado: ${id} | Técnica: ${dados.Tecnica_Manejo}`);
  return id;
}

// ============================================================
// FUNÇÕES AUXILIARES PRIVADAS
// ============================================================

/**
 * Gera um ID único com prefixo legível.
 * @param {string} prefixo  ex: 'FIT', 'RIT', 'SAD', 'MAN'
 * @returns {string}
 */
function _gerarId(prefixo) {
  const ts  = new Date().getTime().toString(36).toUpperCase();
  const rnd = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefixo}-${ts}-${rnd}`;
}

/**
 * Verifica o score WHO-5 e grava alerta no log se estiver abaixo do limiar.
 * @param {string} userId
 * @param {number} who5Score
 */
function _verificarAlertaSaude(userId, who5Score) {
  const limiar = getConfig().ALERTA_WHO5_LIMIAR;
  if (who5Score < limiar) {
    escreverLog('AVISO',
      `⚠️ Alerta de bem-estar longitudinal: usuário ${userId} com WHO-5 Score ${who5Score}/100 (limiar: ${limiar}).`
    );
  }
}

function _normalizarNumero(valor) {
  if (valor === null || valor === undefined || valor === '') return '';
  const numero = Number(valor);
  return isNaN(numero) ? '' : numero;
}

function _normalizarContatoTecnodelico(dados) {
  if (dados.Contato_Tecnodelico !== undefined && dados.Contato_Tecnodelico !== null && dados.Contato_Tecnodelico !== '') {
    return String(dados.Contato_Tecnodelico);
  }
  if (dados.Camada_Tecnodelica) return 'Sim';
  if (_normalizarNumero(dados.Experiencia_Mistica_0_10) !== '') return 'Sim';
  return 'Não informado';
}

function _serializarIndicadoresBiofeedback(dados) {
  const indicadores = {
    frequencia_cardiaca_bpm: _normalizarNumero(dados.Frequencia_Cardiaca_BPM),
    vfc_rmssd: _normalizarNumero(dados.VFC_RMSSD),
    condutancia_pele: _normalizarNumero(dados.Condutancia_Pele)
  };
  const possuiAlgum = Object.values(indicadores).some(valor => valor !== '');
  return possuiAlgum ? JSON.stringify(indicadores) : '';
}

function _inferirNivelMembresiaRegistro(userId) {
  if (!userId) return '';

  const config = getConfig();
  const abaUsuarios = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(config.ABAS.USUARIOS);
  if (!abaUsuarios || abaUsuarios.getLastRow() <= 1) return '';

  const dados = abaUsuarios.getDataRange().getValues();
  const cabecalhos = dados[0];
  const idxUser = cabecalhos.indexOf('ID_Usuario');
  const idxNivel = cabecalhos.indexOf('Nivel_Membresia');
  if (idxUser < 0 || idxNivel < 0) return '';

  const linha = dados.slice(1).find(row => row[idxUser] === userId);
  return linha ? linha[idxNivel] || '' : '';
}

function _descobrirCampoData(cabecalhos) {
  const candidatos = ['Data_Registro', 'Data_Avaliacao', 'Data_Uso', 'Data_Ritual', 'Data_Atividade'];
  return candidatos.find(campo => cabecalhos.includes(campo)) || null;
}

function _filtrarRegistrosPorPeriodo(registros, campoData, dataInicio, dataFim) {
  if (!campoData) return registros;

  return registros.filter(registro => {
    const bruto = registro[campoData];
    if (!bruto) return false;
    const data = bruto instanceof Date ? bruto : new Date(bruto);
    return !isNaN(data.getTime()) && data >= dataInicio && data <= dataFim;
  });
}

function _gerarIndicadoresOperacionaisPayload(dados) {
  const who5 = (dados.saude || [])
    .map(registro => Number(registro.WHO5_Score_Total || 0))
    .filter(score => score > 0);

  const mediaWho5 = who5.length
    ? Number((who5.reduce((acc, valor) => acc + valor, 0) / who5.length).toFixed(1))
    : null;

  return {
    total_registros: (dados.fitoterapicos || []).length + (dados.rituais || []).length + (dados.saude || []).length + (dados.manejo || []).length,
    total_fitoterapicos: (dados.fitoterapicos || []).length,
    total_rituais: (dados.rituais || []).length,
    total_saude: (dados.saude || []).length,
    total_manejo: (dados.manejo || []).length,
    who5_medio: mediaWho5,
    alertas_who5: who5.filter(score => score < getConfig().ALERTA_WHO5_LIMIAR).length
  };
}
