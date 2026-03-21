/**
 * ReservaCanabica — Sistema Antropológico e Fitotécnico
 * Componentes 21–30: Integração GAS ↔ API Gemini
 */

// ============================================================
// COMPONENTE 21: Conectar à API do Gemini
// ============================================================

function _getContextoGeminiBase(papel) {
  const diretrizes = getDiretrizesBaseContexto();
  return [
    `Você atua no projeto ${diretrizes.modelo_referencia}, inspirado pela ${diretrizes.economia_referencia}.`,
    `Seu papel nesta tarefa é: ${papel}.`,
    `Considere sempre: ${diretrizes.principios.join('; ')}.`,
    `Tiers de membresia: ${diretrizes.tiers_membresia.join(', ')}.`,
    `Camadas tecnodelicas: ${diretrizes.camadas_tecnodelicas.join('; ')}.`,
    'Não invente dados ausentes, diferencie observação de inferência e preserve linguagem ética, comunitária e não-extrativa.'
  ].join('\n');
}

/**
 * Envia um prompt para o Gemini e retorna o texto da resposta.
 * @param {string} prompt          Texto do prompt.
 * @param {number} [maxTokens]     Máximo de tokens de saída (padrão: 2048).
 * @param {number} [temperature]   Temperatura criativa (padrão: 0.7).
 * @returns {string}
 */
function chamarGemini(prompt, maxTokens, temperature) {
  const config = getConfig();

  if (!config.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY não configurada. Acesse ⚙️ Sistema → Variáveis de Ambiente.');
  }

  const url = `${config.GEMINI_API_URL}${config.GEMINI_MODEL}:generateContent?key=${config.GEMINI_API_KEY}`;

  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature:     temperature  || 0.7,
      maxOutputTokens: maxTokens    || 2048
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' }
    ]
  };

  const opcoes = {
    method:          'post',
    contentType:     'application/json',
    payload:         JSON.stringify(body),
    muteHttpExceptions: true
  };

  const resposta = UrlFetchApp.fetch(url, opcoes);
  const status   = resposta.getResponseCode();

  if (status !== 200) {
    const erro = JSON.parse(resposta.getContentText());
    throw new Error(`Gemini API [${status}]: ${erro.error?.message || 'Erro desconhecido'}`);
  }

  const json = JSON.parse(resposta.getContentText());
  return json.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

// ============================================================
// COMPONENTE 22: Classificar Narrativa de Ritual
// ============================================================

/**
 * Classifica a narrativa de um ritual usando o Gemini.
 * @param {string} narrativa
 * @param {string} tipoRitual
 * @returns {string} JSON com classificação antropológica.
 */
function classificarNarrativaRitual(narrativa, tipoRitual) {
  const prompt = `${_getContextoGeminiBase('antropologo de rituais, communitas e integracao tecnodelica')}

Você é um antropólogo especialista em comunidades tradicionais brasileiras.

Analise a seguinte narrativa de um ritual do tipo "${tipoRitual}":
---
${narrativa}
---

Retorne EXCLUSIVAMENTE um JSON válido no formato:
{
  "categoria_principal": "ex: Ritual de Cura",
  "funcao_sociocultural": "função central deste ritual para a comunidade",
  "elementos_simbolicos": ["elemento1", "elemento2"],
  "transmissao_saberes": "como o conhecimento é transmitido",
  "papel_da_communitas": "como o ritual fortalece pertencimento e recorrencia comunitaria",
  "camada_tecnodelica_relacionada": "robotica leve|haptica|VR coletiva|nenhuma|indeterminada",
  "relevancia_territorial": "vínculo com o território/terra",
  "patrimonio_imaterial": "enquadramento UNESCO se houver",
  "palavras_chave": ["kw1", "kw2", "kw3"]
}`;

  return chamarGemini(prompt);
}

// ============================================================
// COMPONENTE 23: Identificar Plantas Mencionadas
// ============================================================

/**
 * Identifica todas as plantas mencionadas em um texto livre.
 * @param {string} texto
 * @returns {string} JSON com plantas identificadas.
 */
function identificarPlantasMencionadas(texto) {
  const prompt = `${_getContextoGeminiBase('etnobotanico focado em fitoterapia, narrativa comunitaria e continuidade de cuidado')}

Você é um etnobotânico especialista em flora medicinal brasileira.

Analise o texto abaixo e identifique TODAS as plantas mencionadas, inferidas ou implícitas:
---
${texto}
---

Retorne EXCLUSIVAMENTE um JSON válido:
{
  "plantas": [
    {
      "nome_popular": "...",
      "possiveis_nomes_cientificos": ["Espécie spp."],
      "familia_botanica": "...",
      "uso_mencionado": "...",
      "parte_utilizada": "...",
      "papel_no_ciclo_de_cuidado": "preparacao|integracao|suporte cotidiano|ritual|indeterminado",
      "confianca_identificacao": "alta|media|baixa"
    }
  ],
  "expressoes_nao_identificadas": ["expressão que pode ser planta"],
  "total_plantas_identificadas": 0
}`;

  return chamarGemini(prompt);
}

// ============================================================
// COMPONENTE 24: Extrair Efeitos Colaterais e Efetividade
// ============================================================

/**
 * Analisa efeitos e efetividade de um registro fitoterápico.
 * @param {Object} registro
 * @returns {string} JSON com análise etnofarmacológica.
 */
function extrairEfeitosEfetividade(registro) {
  const prompt = `${_getContextoGeminiBase('farmaceutico clinico e etnofarmacologista com foco em seguranca e recorrencia terapeutica')}

Você é um farmacêutico clínico e etnofarmacologista.

Analise o registro de uso fitoterápico:
• Planta: ${registro.Nome_Popular_Planta || '?'} (${registro.Nome_Cientifico_Planta || 'não informado'})
• Forma de uso: ${registro.Forma_Uso || '?'}
• Condição tratada: ${registro.Condicao_Tratada || '?'}
• Contexto de uso: ${registro.Contexto_Uso || '?'}
• Objetivo transformacional: ${registro.Objetivo_Transformacional || '?'}
• Nível de membresia: ${registro.Nivel_Membresia_Registro || '?'}
• Camada tecnodélica: ${registro.Camada_Tecnodelica || '?'}
• Efeito percebido: ${registro.Efeito_Percebido || '?'}
• Intensidade: ${registro.Intensidade_Efeito || '?'}
• Efeitos adversos relatados: ${registro.Efeitos_Colaterais || 'nenhum'}
• Narrativa: ${registro.Narrativa_Livre || ''}

Retorne EXCLUSIVAMENTE um JSON válido:
{
  "efetividade_percebida": "alta|media|baixa|nenhuma",
  "score_efetividade_0_10": 0,
  "efeitos_terapeuticos": ["efeito1"],
  "efeitos_adversos": ["adverso1"],
  "interacoes_possiveis": ["interação potencial"],
  "papel_no_cuidado_recorrente": "como este uso sustenta preparo, integracao ou manutencao",
  "base_etnofarmacologica": "comentário sobre evidências",
  "recomendacao_acompanhamento": "orientação de segurança"
}`;

  return chamarGemini(prompt);
}

// ============================================================
// COMPONENTE 25: Resumir Manejo Agroflorestal
// ============================================================

/**
 * Gera resumo técnico-científico de uma prática de manejo.
 * @param {Object} registro
 * @returns {string} JSON com resumo técnico.
 */
function resumirManejoAgroflorestal(registro) {
  const prompt = `${_getContextoGeminiBase('agronomo e analista socioecologico de sistemas regenerativos')}

Você é um agrônomo especialista em sistemas agroflorestais tradicionais brasileiros.

Registro de manejo:
• Técnica: ${registro.Tecnica_Manejo || '?'}
• Área: ${registro.Area_Hectares || '?'} ha
• Espécies manejadas: ${registro.Especies_Manejadas || '?'}
• Objetivo: ${registro.Objetivo_Uso || '?'}
• Descrição: ${registro.Descricao_Tecnica || '?'}
• Saberes tradicionais: ${registro.Saberes_Tradicionais || '?'}
• Vínculo de communitas: ${registro.Vinculo_Communitas || '?'}
• Impacto biofílico: ${registro.Impacto_Biofilico || '?'}
• Solo: ${registro.Condicao_Solo || '?'}
• Época de plantio: ${registro.Epoca_Plantio || '?'}

Retorne EXCLUSIVAMENTE um JSON válido:
{
  "resumo_executivo": "2-3 frases descrevendo a prática",
  "tecnicas_identificadas": ["técnica1"],
  "importancia_ecologica": "avaliação ecológica",
  "importancia_cultural": "relevância para a transmissão de saberes",
  "contribuicao_justica_territorial": "como a pratica reforca permanencia e equidade espacial",
  "sustentabilidade": "alta|media|baixa",
  "contribuicao_biodiversidade": "avaliação de impacto",
  "especies_referencia": ["espécie bioindicadora"]
}`;

  return chamarGemini(prompt);
}

// ============================================================
// COMPONENTE 26: Análise Sentimental de Registro de Saúde
// ============================================================

/**
 * Gera análise psicossocial de um registro de saúde.
 * @param {Object} registro
 * @returns {string} JSON com análise sentimental e clínica.
 */
function analisarSentimentalSaude(registro) {
  const prompt = `${_getContextoGeminiBase('psicologo clinico com foco em longitudinalidade, communitas e seguranca psicossocial')}

Você é um psicólogo clínico especialista em bem-estar comunitário.

Dados de saúde do usuário ${registro.ID_Usuario || '?'}:
• WHO-5 Score: ${registro.WHO5_Score_Total || '?'}/100
• DASS-21 Depressão: ${registro.DASS21_Depressao || '?'}
• DASS-21 Ansiedade: ${registro.DASS21_Ansiedade || '?'}
• DASS-21 Estresse: ${registro.DASS21_Estresse || '?'}
• Nível de dor: ${registro.Nivel_Dor_0_10 || '?'}/10
• Qualidade do sono: ${registro.Qualidade_Sono_0_10 || '?'}/10
• Percepção geral: ${registro.Percepcao_Geral || '?'}
• Nível de membresia: ${registro.Nivel_Membresia_Registro || '?'}
• Contato tecnodélico: ${registro.Contato_Tecnodelico || '?'}
• Camada tecnodélica: ${registro.Camada_Tecnodelica || '?'}
• FC: ${registro.Frequencia_Cardiaca_BPM || '?'}, VFC: ${registro.VFC_RMSSD || '?'}, Condutância: ${registro.Condutancia_Pele || '?'}
• Experiência mística: ${registro.Experiencia_Mistica_0_10 || '?'}/10
• Observações: ${registro.Observacoes_Livres || ''}

Retorne EXCLUSIVAMENTE um JSON válido:
{
  "estado_emocional": "positivo|neutro|negativo|critico",
  "nivel_risco_psicossocial": "baixo|medio|alto|critico",
  "interpretacao_who5": "interpretação clínica",
  "interpretacao_dass21": "análise das subescalas",
  "trajetoria_no_ciclo_de_cuidado": "como o caso se posiciona em preparacao, suporte, integracao ou manutencao",
  "indicadores_preocupantes": ["indicador1"],
  "indicadores_positivos": ["indicador1"],
  "recomendacoes": ["recomendação1"],
  "necessita_intervencao_imediata": false
}`;

  return chamarGemini(prompt);
}

// ============================================================
// COMPONENTE 27: Atualizar Planilha com Análises do Gemini
// ============================================================

/**
 * Processa registros sem análise Gemini em lote e grava os resultados.
 * @param {'fitoterapicos'|'rituais'|'saude'|'manejo'} tipo
 * @param {number} [limite=10]  Máximo de registros por execução (evita timeout).
 * @returns {number} Quantidade de registros processados.
 */
function atualizarPlanilhaComGemini(tipo, limite) {
  const config = getConfig();
  limite = limite || 10;

  const MAPA = {
    fitoterapicos: { aba: config.ABAS.FITOTERAPICOS, colunaGemini: 'Gemini_Efeitos', fn: (o) => extrairEfeitosEfetividade(o) },
    rituais:       { aba: config.ABAS.RITUAIS,       colunaGemini: 'Gemini_Classificacao', fn: (o) => classificarNarrativaRitual(o.Descricao_Ritual || o.Narrativa_Livre || '', o.Tipo_Ritual || '') },
    saude:         { aba: config.ABAS.SAUDE,         colunaGemini: 'Gemini_Analise', fn: (o) => analisarSentimentalSaude(o) },
    manejo:        { aba: config.ABAS.MANEJO,        colunaGemini: 'Gemini_Resumo', fn: (o) => resumirManejoAgroflorestal(o) }
  };

  const mapa = MAPA[tipo];
  if (!mapa) throw new Error(`Tipo desconhecido: "${tipo}"`);

  const ss  = SpreadsheetApp.getActiveSpreadsheet();
  const aba = ss.getSheetByName(mapa.aba);
  if (!aba || aba.getLastRow() <= 1) return 0;

  const dados    = aba.getDataRange().getValues();
  const cabs     = dados[0];
  const colIdx   = cabs.indexOf(mapa.colunaGemini);
  if (colIdx < 0) {
    throw new Error(`Coluna Gemini não encontrada em "${mapa.aba}": ${mapa.colunaGemini}`);
  }
  let processados = 0;

  for (let i = 1; i < dados.length && processados < limite; i++) {
    if (dados[i][colIdx] !== '' && dados[i][colIdx] !== null) continue; // já processado

    try {
      const obj      = linhaParaObjeto(cabs, dados[i]);
      const resultado = mapa.fn(obj);
      aba.getRange(i + 1, colIdx + 1).setValue(resultado);
      processados++;
      Utilities.sleep(600); // respeitar rate limit da API
    } catch (e) {
      escreverLog('ERRO', `Gemini falhou na linha ${i + 1} de "${mapa.aba}": ${e.message}`);
    }
  }

  escreverLog('INFO', `Gemini [${tipo}]: ${processados} registro(s) processado(s).`);
  return processados;
}

// ============================================================
// COMPONENTE 28: Sugerir Correlações Planta–Sintoma
// ============================================================

/**
 * Analisa padrões de uso planta × condição em lote de registros.
 * @param {Object[]} registros
 * @returns {string} JSON com correlações.
 */
function sugerirCorrelacoesPlataSintoma(registros) {
  const linhas = registros.slice(0, 60)
    .map(r => `${r.Nome_Popular_Planta || '?'} | ${r.Condicao_Tratada || '?'} | ${r.Intensidade_Efeito || '?'}`)
    .join('\n');

  const prompt = `Você é um etnofarmacólogo especialista em medicina tradicional brasileira.

Registros (Planta | Condição | Intensidade do efeito):
${linhas}

Identifique padrões e retorne EXCLUSIVAMENTE um JSON válido:
{
  "correlacoes": [
    {
      "planta": "...",
      "condicao": "...",
      "frequencia_uso": 0,
      "efetividade_media": "baixa|moderada|alta",
      "evidencia_tradicional": "forte|moderada|fraca",
      "nota_etnofarmacologica": "..."
    }
  ],
  "plantas_mais_versateis": ["planta1"],
  "condicoes_mais_tratadas": ["cond1"],
  "sugestoes_pesquisa": ["linha de pesquisa 1"]
}`;

  return chamarGemini(prompt, 3000);
}

// ============================================================
// COMPONENTE 29: Identificar Padrões em Rituais Coletivos
// ============================================================

/**
 * Detecta estruturas recorrentes e padrões culturais nos rituais registrados.
 * @param {Object[]} rituais
 * @returns {string} JSON com análise de padrões.
 */
function identificarPadroesRituais(rituais) {
  const linhas = rituais.slice(0, 40)
    .map((r, i) =>
      `[${i+1}] ${r.Tipo_Ritual || '?'} | ${r.Nome_Local || '?'} | Plants: ${r.Plantas_Utilizadas || 'nenhuma'} | Func: ${r.Funcao_Social || '?'}`
    )
    .join('\n');

  const prompt = `Você é um antropólogo especialista em rituais de comunidades tradicionais brasileiras.

Registros de rituais:
${linhas}

Identifique padrões e retorne EXCLUSIVAMENTE um JSON válido:
{
  "padroes_recorrentes": [
    { "padrao": "...", "frequencia": "alta|media|baixa", "exemplos": ["ex1"] }
  ],
  "ciclos_sazonais": "padrão temporal identificado",
  "papel_das_plantas": "como as plantas se integram aos rituais",
  "transmissao_geracional": "mecanismo de transmissão observado",
  "vinculo_territorial": "relação dos rituais com o território",
  "identidade_cultural_chave": ["elemento1", "elemento2"]
}`;

  return chamarGemini(prompt, 2500);
}

// ============================================================
// COMPONENTE 30: Gerar Alerta por Queda de Indicadores de Saúde
// ============================================================

/**
 * Analisa histórico de saúde de um usuário e gera alerta estruturado.
 * @param {string}   userId
 * @param {Object[]} historicoSaude   Registros mais recentes (últimos 5–10).
 * @returns {string|null} JSON com alerta ou null se dados insuficientes.
 */
function gerarAlertaSaude(userId, historicoSaude) {
  if (!historicoSaude || historicoSaude.length < 2) return null;

  const serie = historicoSaude.slice(-6).map(r =>
    `${r.Data_Avaliacao} | WHO-5: ${r.WHO5_Score_Total}/100 | Dor: ${r.Nivel_Dor_0_10}/10 | Sono: ${r.Qualidade_Sono_0_10}/10 | DASS-Dep: ${r.DASS21_Depressao} | DASS-Ans: ${r.DASS21_Ansiedade}`
  ).join('\n');

  const prompt = `Você é um especialista em saúde pública e bem-estar comunitário.

Série histórica do usuário ${userId}:
${serie}

Avalie tendências e retorne EXCLUSIVAMENTE um JSON válido:
{
  "tendencia_geral": "melhora|estavel|piora",
  "variacao_who5_percentual": "ex: -15%",
  "nivel_alerta": "verde|amarelo|laranja|vermelho",
  "fatores_de_risco": ["fator1"],
  "mensagem_alerta": "texto empático para o usuário",
  "acoes_recomendadas": ["ação1"],
  "necessita_encaminhamento": false
}`;

  return chamarGemini(prompt);
}

// ============================================================
// COMPONENTE LEGAL-1: Análise Jurídica de Práticas Tradicionais
// ============================================================

/**
 * Classifica juridicamente um conjunto de práticas tradicionais, indicando
 * o enquadramento em cada dispositivo legal pertinente.
 * Usado para fortalecer petições junto a órgãos como FUNAI, INCRA e STF.
 * @param {Object[]} registros  Array de registros mistos (fit + rituais + manejo)
 * @returns {string} JSON com análise jurídica.
 */
function analisarJuridicamentePraticas(registros) {
  if (!registros || registros.length === 0) return null;

  const amostra = registros.slice(0, 30).map(r =>
    `[${r._aba || 'registro'}] ${r.Nome_Popular_Planta || r.Tipo_Ritual || r.Tecnica_Manejo || '?'} | ` +
    `${r.Condicao_Tratada || r.Descricao_Ritual || r.Descricao_Tecnica || ''} | ` +
    `Data: ${r.Data_Uso || r.Data_Ritual || r.Data_Atividade || 'n/a'}`
  ).join('\n');

  const prompt = `Você é um jurista especialista em direito das minorias, comunidades tradicionais e legislação de plantas medicinais no Brasil.

Classifique juridicamente as práticas documentadas abaixo, identificando TODOS os dispositivos legais aplicáveis:

REGISTROS:
${amostra}

Retorne EXCLUSIVAMENTE um JSON válido:
{
  "enquadramentos": [
    {
      "pratica": "nome ou tipo da prática",
      "dispositivos_constitucionais": ["CF/88 Art. 216"],
      "tratados_internacionais": ["OIT 169 Art. 25"],
      "legislacao_infraconstitucional": ["Decreto 6.040/2007"],
      "jurisprudencia_aplicavel": ["RE 1.017.365/STF 2023"],
      "nivel_protecao": "alto|medio|baixo",
      "recomendacao": "ação jurídica recomendada"
    }
  ],
  "dispositivos_mais_relevantes": ["dispositivo1"],
  "nivel_risco_juridico": "baixo|medio|alto",
  "acoes_prioritarias": ["primeiro passo jurídico recomendado"],
  "compatibilidade_pl_cannabis": "avaliação de compatibilidade com PL 399/2018 e 2657/2019"
}`;

  return chamarGemini(prompt, 3000, 0.4);
}

// ============================================================
// COMPONENTE LEGAL-2: Síntese Terapêutica para Base ANVISA
// ============================================================

/**
 * Consolida os dados de saúde (WHO-5, DASS-21) e fitoterápicos em uma síntese
 * clínico-científica no padrão exigido pela ANVISA para autorizações de
 * uso medicinal (RDC 327/2019 Art. 6 — base de evidências).
 * @param {Object[]} registrosFito    Registros Fitoterápicos
 * @param {Object[]} registrosSaude  Registros de Saúde e Bem-Estar
 * @returns {string} JSON com síntese de evidência.
 */
function gerarSinteseTerapeuticaANVISA(registrosFito, registrosSaude) {
  const totalFito  = registrosFito  ? registrosFito.length  : 0;
  const totalSaude = registrosSaude ? registrosSaude.length : 0;

  if (totalFito + totalSaude === 0) return null;

  const queixas = {};
  (registrosFito || []).forEach(r => {
    const c = r.Condicao_Tratada;
    if (c) queixas[c] = (queixas[c] || 0) + 1;
  });
  const topQueixas = Object.entries(queixas)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([k, v]) => `${k} (${v} relatos)`)
    .join(', ');

  const scoresWho5 = (registrosSaude || [])
    .map(r => Number(r.WHO5_Score_Total || 0))
    .filter(s => s > 0);
  const mediaWho5 = scoresWho5.length > 0
    ? (scoresWho5.reduce((a, b) => a + b, 0) / scoresWho5.length).toFixed(1)
    : 'n/a';

  const intensidades = {};
  (registrosFito || []).forEach(r => {
    const i = r.Intensidade_Efeito;
    if (i) intensidades[i] = (intensidades[i] || 0) + 1;
  });

  const prompt = `Você é um farmacêutico clínico e pesquisador em etnofarmacologia responsável por elaborar uma síntese de evidências terapêuticas para submissão à ANVISA.

Com base nos dados coletados desta comunidade, elabore uma SÍNTESE DE EVIDÊNCIAS TERAPÊUTICAS no padrão ANVISA RDC 327/2019:

DADOS CLÍNICOS:
• Registros de uso fitoterápico: ${totalFito}
• Condições mais tratadas: ${topQueixas || 'diversas'}
• Distribuição de intensidade de efeito: ${JSON.stringify(intensidades)}
• Avaliações de saúde (WHO-5 + DASS-21): ${totalSaude}
• WHO-5 Score médio: ${mediaWho5}/100

Retorne EXCLUSIVAMENTE um JSON válido:
{
  "tipo_estudo": "série de casos / coorte observacional",
  "populacao": "descrição da população estudada",
  "n_total": ${totalFito + totalSaude},
  "indicacoes_documentadas": [
    { "indicacao": "...", "n_relatos": 0, "efetividade_media": "alta|media|baixa" }
  ],
  "desfechos_who5": {
    "media_score": "${mediaWho5}/100",
    "interpretacao_clinica": "...",
    "populacao_sob_risco": "% com score < 50"
  },
  "eventos_adversos": "relato de eventos adversos identificados",
  "nivel_evidencia_anvisa": "IIa|IIb|III|IV",
  "enquadramento_rdc_327": "como esse dossiê se enquadra no Art. 6 da RDC 327/2019",
  "proximos_passos_regulatorios": ["passo1", "passo2"],
  "parecer_etnofarmacologico": "síntese em 3-4 frases para submissão formal"
}`;

  return chamarGemini(prompt, 3000, 0.45);
}

// ============================================================
// PONTO DE ENTRADA: Análise Gemini completa
// ============================================================

/**
 * Processa todos os registros pendentes de análise Gemini.
 * Chamado pelo menu ou pelo gatilho semanal.
 */
function runGeminiAnalysis() {
  escreverLog('INFO', 'Iniciando análise Gemini em todos os registros pendentes...');
  let total = 0;
  total += atualizarPlanilhaComGemini('fitoterapicos', 10) || 0;
  total += atualizarPlanilhaComGemini('rituais',       10) || 0;
  total += atualizarPlanilhaComGemini('saude',         10) || 0;
  total += atualizarPlanilhaComGemini('manejo',        10) || 0;

  escreverLog('SUCESSO', `Análise Gemini concluída. Total: ${total} registro(s) processado(s).`);

  try {
    SpreadsheetApp.getUi().alert(
      '✅ Gemini Concluído',
      `${total} registro(s) analisado(s) com sucesso.`,
      SpreadsheetApp.getUi().ButtonSet.OK
    );
  } catch (e) {
    // Silencioso quando chamado por gatilho (sem UI)
  }
}
