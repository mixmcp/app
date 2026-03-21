/**
 * ReservaCanabica — Sistema Antropológico e Fitotécnico
 * Componente  2: Definição de Variáveis de Ambiente no GAS
 * Componente 10: Schema da Aba "Configurações"
 * Componente 15: Função para Ler a Configuração do Sistema
 */

// ============================================================
// COMPONENTE 2: Variáveis de Ambiente (Script Properties)
// ============================================================

const DIRETRIZES_BASE_CONTEXTO = Object.freeze({
  modelo_referencia: 'Transcendência Cíclica',
  economia_referencia: 'Economia da Transformação',
  objetivo_central: 'Deslocar a lógica de cura aguda para uma administração periódica do bem-estar com recorrência comunitária.',
  principios: [
    'captura longitudinal de dados subjetivos e vitais',
    'enculturacao comunitaria e communitas',
    'justica espacial e distribuicao etica do acesso',
    'retroalimentacao entre GAS, Python e dashboard',
    'tecnodelia como suporte de preparacao, integracao e recorrencia'
  ],
  tiers_membresia: [
    'Iniciado Digital',
    'Membro Somatico',
    'Transcendencia'
  ],
  camadas_tecnodelicas: [
    'Robotica leve e haptica afetiva',
    'Fatos hapticos e sinestesia artificial',
    'Realidade virtual para transcendencia em grupo'
  ]
});

function getDiretrizesBaseContexto() {
  return JSON.parse(JSON.stringify(DIRETRIZES_BASE_CONTEXTO));
}

/**
 * Retorna o objeto de configuração consolidado, lendo do PropertiesService.
 * Nunca hardcode chaves de API aqui; use Script Properties no Apps Script.
 * Componente 15.
 */
function getConfig() {
  const props = PropertiesService.getScriptProperties();
  return {
    // ── Chaves e IDs externos ──────────────────────────────
    VERSAO_SISTEMA:        props.getProperty('VERSAO_SISTEMA')        || '1.1.0',
    MODELO_REFERENCIA:     props.getProperty('MODELO_REFERENCIA')     || DIRETRIZES_BASE_CONTEXTO.modelo_referencia,
    GEMINI_API_KEY:        props.getProperty('GEMINI_API_KEY')        || '',
    GEMINI_MODEL:          props.getProperty('GEMINI_MODEL')          || 'gemini-1.5-pro-latest',
    GEMINI_API_URL:        'https://generativelanguage.googleapis.com/v1beta/models/',

    COLAB_NOTEBOOK_ID:     props.getProperty('COLAB_NOTEBOOK_ID')     || '',
    COLAB_WEBHOOK_URL:     props.getProperty('COLAB_WEBHOOK_URL')     || '',

    DRIVE_FOLDER_LAUDOS:   props.getProperty('DRIVE_FOLDER_LAUDOS')   || '',
    DRIVE_FOLDER_GRAFICOS: props.getProperty('DRIVE_FOLDER_GRAFICOS') || '',

    EMAIL_DESTINATARIO:    props.getProperty('EMAIL_DESTINATARIO')    || '',

    // ── Nomes das abas ──────────────────────────────────────
    ABAS: {
      USUARIOS:       'Usuários',
      FITOTERAPICOS:  'Registros Fitoterápicos',
      RITUAIS:        'Registros de Rituais',
      SAUDE:          'Saúde e Bem-Estar',
      MANEJO:         'Manejo Agroflorestal',
      LOGS:           'Logs de Análise',
      CONFIG:         'Configurações'
    },

    // ── Parâmetros operacionais padrao ──────────────────────
    DIAS_RETROATIVOS_PADRAO:  30,
    MAX_REGISTROS_ANALISE:   200,
    ALERTA_WHO5_LIMIAR:       Number(props.getProperty('ALERTA_WHO5_LIMIAR') || 52),
    LIMIAR_CONFORMIDADE_ANVISA: Number(props.getProperty('LIMIAR_CONFORMIDADE_ANVISA') || 70),
    HORA_CONCILIACAO_NOTURNA: Number(props.getProperty('HORA_CONCILIACAO_NOTURNA') || 2),
    JANELA_ANALISE_SEMANAL_DIAS: Number(props.getProperty('JANELA_ANALISE_SEMANAL_DIAS') || 7),
    LIMIAR_EQUIDADE_ESPACIAL: Number(props.getProperty('LIMIAR_EQUIDADE_ESPACIAL') || 0.35),
    LIMIAR_EXPERIENCIA_MISTICA: Number(props.getProperty('LIMIAR_EXPERIENCIA_MISTICA') || 7),

    // ── Diretrizes do modelo ───────────────────────────────
    DIRETRIZES_BASE: getDiretrizesBaseContexto()
  };
}

/**
 * Grava ou atualiza uma Script Property.
 * @param {string} chave
 * @param {string} valor
 */
function setConfiguracao(chave, valor) {
  PropertiesService.getScriptProperties().setProperty(chave, valor.toString());
}

/**
 * Retorna todas as configurações mascarando valores sensíveis.
 * Exposta ao HTML via google.script.run.
 */
function getConfiguracoesExibicao() {
  const props = PropertiesService.getScriptProperties().getProperties();
  const config = getConfig();
  const mascarar = (v) => v ? '✅ Configurado' : '❌ Não configurado';
  return {
    VERSAO_SISTEMA:        config.VERSAO_SISTEMA,
    MODELO_REFERENCIA:     config.MODELO_REFERENCIA,
    GEMINI_API_KEY:        mascarar(props.GEMINI_API_KEY),
    GEMINI_MODEL:          props.GEMINI_MODEL          || 'gemini-1.5-pro-latest',
    COLAB_NOTEBOOK_ID:     props.COLAB_NOTEBOOK_ID     || '(não configurado)',
    COLAB_WEBHOOK_URL:     mascarar(props.COLAB_WEBHOOK_URL),
    DRIVE_FOLDER_LAUDOS:   props.DRIVE_FOLDER_LAUDOS   || '(raiz do Drive)',
    DRIVE_FOLDER_GRAFICOS: props.DRIVE_FOLDER_GRAFICOS || '(raiz do Drive)',
    EMAIL_DESTINATARIO:    props.EMAIL_DESTINATARIO    || '(não configurado)',
    ALERTA_WHO5_LIMIAR:    String(config.ALERTA_WHO5_LIMIAR),
    LIMIAR_CONFORMIDADE_ANVISA: String(config.LIMIAR_CONFORMIDADE_ANVISA),
    HORA_CONCILIACAO_NOTURNA: String(config.HORA_CONCILIACAO_NOTURNA),
    JANELA_ANALISE_SEMANAL_DIAS: String(config.JANELA_ANALISE_SEMANAL_DIAS)
  };
}

/**
 * Salva todas as configurações enviadas pelo formulário HTML de Configurações.
 * @param {Object} dados  { chave: valor, ... }
 */
function salvarConfiguracoes(dados) {
  const props = PropertiesService.getScriptProperties();
  Object.entries(dados).forEach(([k, v]) => {
    if (v !== null && v !== undefined && v !== '') {
      props.setProperty(k, v.toString());
    }
  });
  escreverLog('INFO', 'Configurações atualizadas via formulário.');
  return { ok: true };
}

// ============================================================
// CLASSIFICAÇÕES E LISTAS CONTROLADAS
// ============================================================

/**
 * Vocabulários controlados usados nos formulários e validações.
 * Exposto ao HTML via google.script.run.getClassificacoes().
 */
const CLASSIFICACOES = {
  FORMAS_USO: [
    'Chá (infusão)', 'Chá (decocção)', 'Tintura', 'Óleo essencial',
    'Inalação/Vaporização', 'Cataplasma/Emplasto', 'Banho ritual',
    'Defumação/Incenso', 'Ingestão in natura', 'Xarope', 'Garrafada'
  ],

  PARTES_PLANTA: [
    'Folhas', 'Flores', 'Raízes', 'Caule/Casca', 'Frutos',
    'Sementes', 'Resina', 'Látex', 'Planta inteira'
  ],

  CONDICOES_SAUDE: [
    'Ansiedade / Estresse', 'Insônia / Distúrbios do sono',
    'Dor crônica', 'Falta de foco / Concentração',
    'Falta de apetite', 'Náusea / Enjoo', 'Tensão muscular',
    'Fadiga / Falta de energia', 'Cefaleia / Enxaqueca',
    'Depressão leve', 'Ansiedade social', 'Bloqueio criativo',
    'Inflamação', 'Problemas digestivos', 'Oscilações de humor',
    'Bem-estar geral / Manutenção'
  ],

  TIPOS_RITUAL: [
    'Pajelança', 'Benzimento / Benzedura', 'Celebração de Colheita',
    'Ritual de Cura', 'Cerimônia de Passagem', 'Ritual de Proteção',
    'Festa do Roçado', 'Ritual Funerário', 'Ritual de Plantio',
    'Celebração Sazonal', 'Roda de Conversa Intergeracional', 'Outro'
  ],

  TECNICAS_MANEJO: [
    'Roça de Toco', 'Coivara', 'Capoeira', 'Sistema Agroflorestal (SAF)',
    'Horta Medicinal', 'Pomar Nativo', 'Coleta Extrativista',
    'Viveiro de Mudas', 'Manejo de Capoeira', 'Quintais Agroflorestais'
  ],

  INTENSIDADE_EFEITO: [
    'Nenhum', 'Leve', 'Moderado', 'Significativo', 'Muito Significativo'
  ],

  SENTIMENTO_GERAL: [
    'Muito Negativo', 'Negativo', 'Neutro', 'Positivo', 'Muito Positivo'
  ],

  CONDICAO_SOLO: [
    'Muito fértil', 'Fértil', 'Moderado', 'Degradado', 'Em recuperação'
  ],

  TIPO_USUARIO: [
    'Cotista', 'Pesquisador', 'Liderança Comunitária',
    'Agente de Saúde', 'Benzedeiro/a', 'Observador Externo'
  ],

  STATUS_PRESCRICAO: [
    'Com prescrição médica', 'Sem prescrição médica', 'Não se aplica'
  ],

  TIPO_PROFISSIONAL_PRESCRITOR: [
    'Médico(a)', 'Dentista', 'Médico(a) veterinário(a)', 'Não informado'
  ],

  VIAS_ADMINISTRACAO_CANNABIS: [
    'Oral (óleo/cápsula)', 'Sublingual', 'Tópica', 'Inalatória (vaporização)',
    'Outra via'
  ],

  TIPO_ACESSO_CANNABIS: [
    'Produto regularizado ANVISA (RDC 327/2019)',
    'Importação excepcional por prescrição',
    'Associação de pacientes com decisão judicial',
    'Autocultivo com decisão judicial',
    'Não informado'
  ]
};

// ============================================================
// LEITURA DE CONFIGURAÇÕES DA PLANILHA
// Componente 15 (complemento)
// ============================================================

/**
 * Lê parâmetros da aba "Configurações" da planilha como dicionário.
 * @returns {Object}
 */
function lerConfiguracoesDaPlanilha() {
  const config = getConfig();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const aba = ss.getSheetByName(config.ABAS.CONFIG);
  if (!aba || aba.getLastRow() <= 1) return {};

  const dados = aba.getDataRange().getValues();
  const resultado = {};
  dados.slice(1).forEach(row => {
    if (row[0]) resultado[row[0]] = row[1];
  });
  return resultado;
}
