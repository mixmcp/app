/**
 * ReservaCanabica — Sistema Antropológico e Fitotécnico
 * Componentes 3–10: Estrutura e Schemas das Abas da Planilha
 */

// ============================================================
// SCHEMAS DAS ABAS
// Cada schema define: nome da aba, colunas e (opcionalmente) valores padrão.
// ============================================================

/** Componente 4: Schema da Aba "Usuários" */
const SCHEMA_USUARIOS = {
  nome: 'Usuários',
  colunas: [
    'ID_Usuario', 'Nome_Completo', 'Email', 'Tipo_Usuario',
    'Comunidade', 'Localidade', 'GPS_Coordenadas',
    'Nivel_Membresia', 'Status_Membresia', 'Trilha_Cuidado',
    'Consentimento_Pesquisa', 'Data_Cadastro', 'Data_Ultima_Atividade', 'Ativo'
  ]
};

/** Componente 5: Schema da Aba "Registros Fitoterápicos" */
const SCHEMA_FITOTERAPICOS = {
  nome: 'Registros Fitoterápicos',
  colunas: [
    'ID_Registro', 'ID_Usuario', 'Data_Uso',
    'Nome_Popular_Planta', 'Nome_Cientifico_Planta',
    'Parte_Utilizada', 'Forma_Uso', 'Dosagem_Descricao',
    'Condicao_Tratada', 'Duracao_Uso',
    'Contexto_Uso', 'Objetivo_Transformacional', 'Nivel_Membresia_Registro',
    'Recorrencia_Cuidado',
    // Trilha regulatória para cannabis medicinal (ANVISA)
    'Cannabis_Medicinal', 'Via_Administracao_Cannabis',
    'Prescricao_Medica', 'Profissional_Prescritor', 'Conselho_UF',
    'Tipo_Acesso_Cannabis', 'Produto_Regularizado_Anvisa',
    'Posologia_Detalhada', 'Monitoramento_Clinico',
    'Camada_Tecnodelica', 'Integracao_Pos_Sessao', 'Indicadores_Biofeedback',
    'Efeito_Percebido', 'Intensidade_Efeito', 'Efeitos_Colaterais',
    'Narrativa_Livre', 'Fonte_Conhecimento',
    // Colunas preenchidas pelo Gemini
    'Gemini_Classificacao', 'Gemini_Plantas_Identificadas',
    'Gemini_Correlacoes', 'Gemini_Efeitos',
    'Data_Registro'
  ]
};

/** Componente 6: Schema da Aba "Registros de Rituais" */
const SCHEMA_RITUAIS = {
  nome: 'Registros de Rituais',
  colunas: [
    'ID_Registro', 'ID_Usuario', 'Data_Ritual',
    'Tipo_Ritual', 'Nome_Local', 'Participantes_Qtd',
    'Plantas_Utilizadas', 'Descricao_Ritual',
    'Funcao_Social', 'Transmissao_Conhecimento',
    'Nivel_Membresia_Registro', 'Camada_Tecnodelica',
    'Contexto_Integracao', 'Indicadores_Biofeedback',
    'Narrativa_Livre', 'Sentimento_Registrador', 'GPS_Coordenadas',
    // Gemini
    'Gemini_Classificacao', 'Gemini_Padroes', 'Gemini_Analise_Sentimental',
    'Data_Registro'
  ]
};

/** Componente 7: Schema da Aba "Saúde e Bem-Estar" (WHO-5 + DASS-21) */
const SCHEMA_SAUDE = {
  nome: 'Saúde e Bem-Estar',
  colunas: [
    'ID_Registro', 'ID_Usuario', 'Data_Avaliacao',
    // WHO-5 (escala 0–5 por questão → score total 0–100)
    'WHO5_Q1_Bom_Humor', 'WHO5_Q2_Calmo_Relaxado',
    'WHO5_Q3_Ativo_Vigoroso', 'WHO5_Q4_Acordado_Descansado',
    'WHO5_Q5_Vida_Interessante', 'WHO5_Score_Total',
    // DASS-21 (subescalas: 0–42 cada)
    'DASS21_Depressao', 'DASS21_Ansiedade', 'DASS21_Estresse',
    // Dados adicionais
    'Condicoes_Relatadas', 'Nivel_Dor_0_10', 'Qualidade_Sono_0_10',
    'Percepcao_Geral', 'Nivel_Membresia_Registro', 'Contato_Tecnodelico',
    'Camada_Tecnodelica', 'Frequencia_Cardiaca_BPM', 'VFC_RMSSD',
    'Condutancia_Pele', 'Experiencia_Mistica_0_10',
    'Integracao_Pos_Sessao', 'Indice_Recorrencia_Cuidado',
    'Observacoes_Enculturacao', 'Observacoes_Livres',
    // Gemini
    'Gemini_Analise',
    'Data_Registro'
  ]
};

/** Componente 8: Schema da Aba "Manejo Agroflorestal" */
const SCHEMA_MANEJO = {
  nome: 'Manejo Agroflorestal',
  colunas: [
    'ID_Registro', 'ID_Usuario', 'Data_Atividade',
    'Tecnica_Manejo', 'Area_Hectares', 'GPS_Coordenadas',
    'Especies_Manejadas', 'Objetivo_Uso',
    'Descricao_Tecnica', 'Saberes_Tradicionais',
    'Nivel_Membresia_Registro', 'Vinculo_Communitas',
    'Impacto_Biofilico', 'Indicadores_Territoriais',
    'Condicao_Solo', 'Epoca_Plantio', 'Ciclo_Rotacao',
    'Narrativa_Livre',
    // Gemini
    'Gemini_Resumo',
    'Data_Registro'
  ]
};

/** Componente 9: Schema da Aba "Logs de Análise" */
const SCHEMA_LOGS = {
  nome: 'Logs de Análise',
  colunas: ['Timestamp', 'Nivel', 'Componente', 'Mensagem', 'Detalhes']
};

/** Componente 10: Schema da Aba "Configurações" (com valores padrão) */
const SCHEMA_CONFIG = {
  nome: 'Configurações',
  colunas: ['Parametro', 'Valor', 'Descricao'],
  valoresPadrao: [
    ['versao_sistema',          '1.1.0',  'Versão atual do sistema GAS'],
    ['modelo_referencia',       'Transcendência Cíclica', 'Modelo conceitual adotado pelo ecossistema'],
    ['dias_retroativos',        '30',     'Dias retroativos padrão para coleta de dados'],
    ['max_registros_analise',   '200',    'Máximo de registros por ciclo de análise'],
    ['analise_semanal_ativa',   'true',   'Habilitar análise automática semanal (true/false)'],
    ['hora_conciliacao_noturna','2',      'Hora da conciliação noturna automatizada'],
    ['email_relatorios',        '',       'E-mail para receber relatórios automáticos'],
    ['idioma_laudos',           'pt-BR',  'Idioma para geração dos laudos antropológicos'],
    ['alerta_who5_limiar',      '52',     'Score WHO-5 abaixo deste valor dispara alerta de saúde'],
    ['colab_timeout_segundos',  '300',    'Tempo máximo de espera pela execução do notebook Colab'],
    ['limiar_conformidade_anvisa', '70',  'Percentual mínimo de registros de cannabis com dados regulatórios completos'],
    ['limiar_equidade_espacial', '0.35',  'Índice mínimo desejado de distribuição territorial'],
    ['janela_analise_semanal_dias', '7',  'Janela padrão da síntese longitudinal semanal']
  ]
};

const TODOS_SCHEMAS = [
  SCHEMA_USUARIOS, SCHEMA_FITOTERAPICOS, SCHEMA_RITUAIS,
  SCHEMA_SAUDE, SCHEMA_MANEJO, SCHEMA_LOGS, SCHEMA_CONFIG
];

// ============================================================
// COMPONENTE 3: Criação da Planilha Principal
// ============================================================

/**
 * Cria todas as abas com cabeçalhos formatados.
 * Abas já existentes não são modificadas.
 * Componente 3.
 */
function criarTodasAsAbas() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  TODOS_SCHEMAS.forEach(schema => _criarAbaSeNaoExistir(ss, schema));

  escreverLog('INFO', 'Inicialização completa: todas as abas verificadas/criadas.');
  return { ok: true, mensagem: 'Planilha inicializada com sucesso.' };
}

/**
 * Cria uma aba com cabeçalho e formatação padrão, se ainda não existir.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @param {Object} schema
 * @returns {GoogleAppsScript.Spreadsheet.Sheet}
 */
function _criarAbaSeNaoExistir(ss, schema) {
  let aba = ss.getSheetByName(schema.nome);
  if (aba) {
    _garantirCabecalhosDoSchema(aba, schema);
    return aba;
  }

  aba = ss.insertSheet(schema.nome);

  if (schema.colunas && schema.colunas.length > 0) {
    const hRange = aba.getRange(1, 1, 1, schema.colunas.length);
    hRange.setValues([schema.colunas]);
    hRange.setBackground('#1b4332');
    hRange.setFontColor('#d8f3dc');
    hRange.setFontWeight('bold');
    hRange.setFontFamily('Google Sans, Arial, sans-serif');
    aba.setFrozenRows(1);
    aba.setColumnWidths(1, schema.colunas.length, 160);
  }

  if (schema.valoresPadrao && schema.valoresPadrao.length > 0) {
    aba.getRange(2, 1, schema.valoresPadrao.length, 3)
       .setValues(schema.valoresPadrao);
  }

  Logger.log(`[Schemas] Aba criada: "${schema.nome}"`);
  return aba;
}

/**
 * Garante que uma aba existente tenha todos os cabeçalhos previstos no schema.
 * Campos faltantes são adicionados ao final para preservar dados legados.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} aba
 * @param {Object} schema
 */
function _garantirCabecalhosDoSchema(aba, schema) {
  if (!schema || !schema.colunas || schema.colunas.length === 0) return;

  const ultimaColuna = Math.max(1, aba.getLastColumn());
  const cabecalhosAtuais = aba.getRange(1, 1, 1, ultimaColuna).getValues()[0].map(h => String(h || ''));
  const faltantes = schema.colunas.filter(col => !cabecalhosAtuais.includes(col));
  if (faltantes.length === 0) return;

  const inicio = cabecalhosAtuais.filter(Boolean).length + 1;
  aba.getRange(1, inicio, 1, faltantes.length).setValues([faltantes]);
  aba.getRange(1, inicio, 1, faltantes.length)
    .setBackground('#1b4332')
    .setFontColor('#d8f3dc')
    .setFontWeight('bold')
    .setFontFamily('Google Sans, Arial, sans-serif');

  aba.setColumnWidths(inicio, faltantes.length, 160);
  escreverLog('INFO', `Schema atualizado na aba "${schema.nome}": ${faltantes.length} coluna(s) adicionada(s).`);
}

/**
 * Retorna uma aba existente ou cria-a a partir do schema correspondente.
 * @param {string} nomeAba
 * @returns {GoogleAppsScript.Spreadsheet.Sheet}
 */
function getOuCriarAba(nomeAba) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let aba = ss.getSheetByName(nomeAba);
  if (aba) return aba;

  const schema = TODOS_SCHEMAS.find(s => s.nome === nomeAba);
  if (schema) {
    const existente = ss.getSheetByName(nomeAba);
    if (existente) {
      _garantirCabecalhosDoSchema(existente, schema);
      return existente;
    }
    return _criarAbaSeNaoExistir(ss, schema);
  }

  // Aba genérica sem schema definido
  return ss.insertSheet(nomeAba);
}

/**
 * Converte uma linha de dados e os cabeçalhos em um objeto JS.
 * @param {Array} cabecalhos
 * @param {Array} linha
 * @returns {Object}
 */
function linhaParaObjeto(cabecalhos, linha) {
  const obj = {};
  cabecalhos.forEach((h, i) => {
    obj[h] = linha[i] instanceof Date ? linha[i].toISOString() : linha[i];
  });
  return obj;
}
