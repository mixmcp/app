# =============================================================================
# notebook.py — ReservaCanabica · Sistema Antropológico e Fitotécnico
#
# Executa no Google Colaboratory acionado pelo GAS via Drive ou Webhook.
# Pipeline: receber dados → validar → analisar → E2SFCA → DiD → Gemini → PDF
#
# Referências metodológicas (base.txt):
#   • E2SFCA  : Two-Step Floating Catchment Area (acesso aos serviços de saúde)
#   • DiD     : Difference-in-Differences bayesiana (efeito causal dos rituais)
#   • WHO-5   : screening de depressão (< 52/100 = risco)
#   • DASS-21 : Depressão ≥ 10 | Ansiedade ≥ 8 | Estresse ≥ 15
#   • RE 1.017.365/STF 2023 — Marco Temporal REJEITADO
# =============================================================================

import os
import sys
import json
import logging
import argparse
import inspect
import warnings
from typing import Dict, Any, List, Optional, Union, Tuple

import pandas as pd               # type: ignore
import numpy as np                # type: ignore
import matplotlib
matplotlib.use('Agg')             # sem display
import matplotlib.pyplot as plt   # type: ignore
import seaborn as sns             # type: ignore
import networkx as nx             # type: ignore
import google.generativeai as genai  # type: ignore
from fpdf import FPDF             # type: ignore

try:
    import folium                 # type: ignore
    FOLIUM_OK = True
except ImportError:
    FOLIUM_OK = False
    warnings.warn('folium não disponível — análise geoespacial desativada.')

try:
    from scipy import stats       # type: ignore
    SCIPY_OK = True
except ImportError:
    SCIPY_OK = False

logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s — %(levelname)s — %(message)s')
log = logging.getLogger(__name__)

# Diretório de saída (Colab ou local)
OUTPUT_DIR = '/content/output' if 'COLAB_GPU' in os.environ else './output_relatorios'
os.makedirs(OUTPUT_DIR, exist_ok=True)

# ---------------------------------------------------------------------------
# MAPEAMENTO: nomes do payload GAS → colunas internas padronizadas
# (corresponde exatamente ao Schemas.gs)
# ---------------------------------------------------------------------------
SCHEMA_FITO = {
    'ID_Registro'              : 'id',
    'ID_Usuario'               : 'usuario',
    'Data_Uso'                 : 'data',
    'Nome_Popular_Planta'      : 'planta',
    'Nome_Cientifico_Planta'   : 'nome_cientifico',
    'Forma_Uso'                : 'forma_uso',
    'Condicao_Tratada'         : 'condicao',
    'Dosagem_Descricao'        : 'dosagem',
    'Cannabis_Medicinal'       : 'cannabis',
    'Efeito_Percebido'         : 'efeito',
    'Intensidade_Efeito'       : 'intensidade',
    'Efeitos_Colaterais'       : 'adversos',
    'GPS_Coordenadas'          : 'gps',
    'Gemini_Analise'           : 'gemini',
}
SCHEMA_SAUDE = {
    'ID_Registro'        : 'id',
    'ID_Usuario'         : 'usuario',
    'Data_Avaliacao'     : 'data',
    'WHO5_Score_Total'   : 'who5',
    'DASS21_Depressao'   : 'dep',
    'DASS21_Ansiedade'   : 'ans',
    'DASS21_Estresse'    : 'est',
    'Nivel_Dor'          : 'dor',
    'Qualidade_Sono'     : 'sono',
    'GPS_Coordenadas'    : 'gps',
}
SCHEMA_RITUAL = {
    'ID_Registro'             : 'id',
    'ID_Usuario'              : 'usuario',
    'Data_Ritual'             : 'data',
    'Tipo_Ritual'             : 'tipo',
    'Nome_Local'              : 'local',
    'Plantas_Utilizadas'      : 'plantas',
    'Descricao_Ritual'        : 'descricao',
    'Funcao_Social'           : 'funcao',
    'GPS_Coordenadas'         : 'gps',
}
SCHEMA_MANEJO = {
    'ID_Registro'        : 'id',
    'ID_Usuario'         : 'usuario',
    'Data_Atividade'     : 'data',
    'Tecnica_Manejo'     : 'tecnica',
    'Area_Hectares'      : 'area_ha',
    'Especies_Manejadas' : 'especies',
    'GPS_Coordenadas'    : 'gps',
}

# Nomes das chaves no payload JSON enviado pelo GAS (coletarDadosParaColab)
ABA_FITO   = 'fitoterapicos'
ABA_SAUDE  = 'saude'
ABA_RITUAL = 'rituais'
ABA_MANEJO = 'manejo'


# =============================================================================
# 1. RECEBIMENTO E VALIDAÇÃO
# =============================================================================

def receber_dados_gas(payload: Union[str, Dict]) -> Dict[str, Any]:
    """Desserializa e valida estruturalmente o payload do GAS."""
    dados: Dict[str, Any] = {}
    if isinstance(payload, str):
        try:
            dados = dict(json.loads(payload))
        except json.JSONDecodeError as e:
            raise ValueError(f'JSON inválido: {e}') from e
    elif isinstance(payload, dict):
        dados = dict(payload)
    else:
        raise TypeError('Formato de payload não suportado.')

    abas = [ABA_FITO, ABA_SAUDE, ABA_RITUAL, ABA_MANEJO]
    for aba in abas:
        if isinstance(dados, dict) and aba in dados:
            valor_aba = dados[aba]
            if not isinstance(valor_aba, list):
                raise ValueError(f"Campo '{aba}' deve ser lista.")
    return dados


def carregar_dataframes(dados: Dict[str, Any],
                        schema: Optional[Dict[str, Dict[str, str]]] = None) -> Dict[str, pd.DataFrame]:
    """Converte cada lista do payload em DataFrame, renomeando colunas pelo schema."""
    schemas: Dict[str, Dict[str, str]] = schema or {
        ABA_FITO:   SCHEMA_FITO,
        ABA_SAUDE:  SCHEMA_SAUDE,
        ABA_RITUAL: SCHEMA_RITUAL,
        ABA_MANEJO: SCHEMA_MANEJO,
    }
    dfs: Dict[str, pd.DataFrame] = {}
    for aba, registros in dados.items():
        if isinstance(registros, list) and registros:
            df = pd.DataFrame(registros)
            mapa = schemas.get(aba, {})
            df.rename(columns={k: v for k, v in mapa.items() if k in df.columns},
                      inplace=True)
            # Converter datas
            for col in ['data']:
                if col in df.columns:
                    df[col] = pd.to_datetime(df[col], errors='coerce')
            dfs[aba] = df
        else:
            dfs[aba] = pd.DataFrame()
    return dfs


def _get_df(dfs: Dict[str, pd.DataFrame], aba: str) -> pd.DataFrame:
    """Helper que garante retorno pd.DataFrame (workaround Pyre2 Optional inference)."""
    resultado = dfs.get(aba)
    if isinstance(resultado, pd.DataFrame):
        return resultado
    return pd.DataFrame()


# =============================================================================
# 2. ANÁLISES BÁSICAS
# =============================================================================

def analise_frequencia_plantas(df: pd.DataFrame) -> Optional[pd.DataFrame]:
    """Top 15 plantas por frequência + distribuição por forma de uso."""
    if df.empty or 'planta' not in df.columns:
        return None
    freq = df['planta'].value_counts().head(15)

    fig, axes = plt.subplots(1, 2, figsize=(14, 5),
                             facecolor='#09120e')
    for ax in axes:
        ax.set_facecolor('#111827')
        ax.tick_params(colors='#94a3b8')
        ax.spines[:].set_color('#1f2d20')

    freq.plot(kind='barh', ax=axes[0], color='#34d399', edgecolor='none')
    axes[0].set_title('Top 15 Plantas', color='#d1fae5', fontsize=12)
    axes[0].set_xlabel('Frequência', color='#94a3b8')

    if 'forma_uso' in df.columns:
        df['forma_uso'].value_counts().plot.pie(
            ax=axes[1], colors=sns.color_palette('Greens_r', 8),
            autopct='%1.0f%%', textprops={'color': '#e2e8f0', 'fontsize': 9})
        axes[1].set_ylabel('')
        axes[1].set_title('Forma de Uso', color='#d1fae5', fontsize=12)

    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, 'freq_plantas.png'), dpi=150)
    plt.close()
    return freq.reset_index()


def analise_who5_dass21(df: pd.DataFrame) -> Optional[Dict[str, Any]]:
    """
    WHO-5 (< 52 = screening positivo para depressão) + DASS-21,
    conforme limiares clínicos do base.txt.
    """
    if df.empty or 'who5' not in df.columns:
        log.warning('Dados de saúde insuficientes.')
        return None

    for col in ['who5', 'dep', 'ans', 'est']:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors='coerce')

    who5 = df['who5'].dropna()
    em_risco = int((who5 < 52).sum())
    pct      = float(f"{(100.0 * float(em_risco) / float(len(who5))):.1f}") if len(who5) else 0.0

    fig, axes = plt.subplots(1, 2, figsize=(12, 4), facecolor='#09120e')
    for ax in axes:
        ax.set_facecolor('#111827')
        ax.tick_params(colors='#94a3b8')
        ax.spines[:].set_color('#1f2d20')

    # WHO-5
    axes[0].hist(who5, bins=min(15, len(who5)), color='#34d399', edgecolor='#064e3b')
    axes[0].axvline(52,  color='#ef4444', ls='--', lw=1.5, label='Limiar 52')
    axes[0].axvline(who5.mean(), color='#60a5fa', ls='-',  lw=1.5,
                    label=f'Média {who5.mean():.1f}')
    axes[0].set_title(f'WHO-5 — {pct}% screening positivo (<52)', color='#d1fae5')
    axes[0].set_xlabel('Score (0–100)', color='#94a3b8')
    axes[0].legend(fontsize=8, facecolor='#111827', labelcolor='#94a3b8')

    # DASS-21
    dass_cols = [c for c in ['dep', 'ans', 'est'] if c in df.columns]
    if dass_cols:
        cores_dass = ['#e63946', '#f4a261', '#457b9d']
        labels_dass = ['Depressão', 'Ansiedade', 'Estresse']
        mdias_list = [float(x) for x in list(df[dass_cols].mean().values)]
        labels = [labels_dass[i] for i in range(len(dass_cols))]
        limiares_dass = [10, 8, 15]
        limiares = [limiares_dass[i] for i in range(len(dass_cols))]
        cores = [cores_dass[i] for i in range(len(dass_cols))]
        bars = axes[1].bar(labels, mdias_list, color=cores)
        for lim, bar in zip(limiares, bars):
            axes[1].axhline(lim, color='#6b7280', ls='--', lw=0.8, alpha=0.7)
        axes[1].set_title('DASS-21 — Médias por Subescala', color='#d1fae5')
        axes[1].set_ylabel('Score médio', color='#94a3b8')

    plt.suptitle('Análise Clínica · Lei 8.080/1990 + ANVISA RDC 327/2019',
                 color='#6ee7b7', fontsize=10, y=1.02)
    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, 'analise_clinica_who5_dass21.png'), dpi=150)
    plt.close()

    return {
        'who5_media': float(f'{who5.mean():.1f}') if len(who5) else None,
        'who5_abaixo_limiar': em_risco,
        'pct_em_risco': pct,
        'interpretacao': (
            'Mais de 50% com screening positivo — justifica atenção diferenciada (Lei 8.080/1990 Art. 7)'
            if pct > 50 else f'{pct}% abaixo do limiar WHO-5 (52)'
        ),
    }


def analise_continuidade_temporal(dfs: Dict[str, pd.DataFrame]) -> Optional[Dict[str, Any]]:
    """
    Linha do tempo de práticas tradicionais — prova de continuidade para
    RE 1.017.365/STF 2023 (Marco Temporal REJEITADO).
    """
    frames = []
    for aba, tipo in [(ABA_FITO, 'Fitoterápico'), (ABA_RITUAL, 'Ritual'),
                      (ABA_SAUDE, 'Saúde'), (ABA_MANEJO, 'Manejo')]:
        df = _get_df(dfs, aba)
        if df.empty or 'data' not in df.columns:
            continue
        tmp = df[['data']].copy()
        tmp['tipo'] = tipo
        tmp = tmp.dropna(subset=['data'])
        frames.append(tmp)

    if not frames:
        log.warning('Sem datas para análise temporal.')
        return None

    df_all = pd.concat(frames).sort_values('data')
    CF88 = pd.Timestamp('1988-10-05')
    anteriores = int((df_all['data'] < CF88).sum())

    df_all['mes'] = df_all['data'].dt.to_period('M').astype(str)
    por_mes = df_all.groupby(['mes', 'tipo']).size().unstack(fill_value=0)

    cores_tipo = ['#1b4332', '#40916c', '#74c69d', '#d8f3dc']
    cores = [cores_tipo[i] for i in range(min(len(cores_tipo), len(por_mes.columns)))]
    fig, ax = plt.subplots(figsize=(14, 4), facecolor='#09120e')
    ax.set_facecolor('#111827')
    ax.tick_params(colors='#94a3b8', axis='both', labelsize=7)
    ax.spines[:].set_color('#1f2d20')
    por_mes.plot(kind='bar', stacked=True, ax=ax, color=cores)
    ax.set_title('Continuidade de Práticas Tradicionais · RE 1.017.365/STF 2023',
                 color='#d1fae5', fontsize=11)
    ax.set_xlabel('Período', color='#94a3b8')
    ax.set_ylabel('Registros', color='#94a3b8')
    ax.legend(fontsize=8, facecolor='#111827', labelcolor='#94a3b8')
    plt.xticks(rotation=45, ha='right')
    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, 'linha_do_tempo_ocupacao.png'), dpi=150)
    plt.close()

    data_min = df_all['data'].min()
    return {
        'total_eventos'            : len(df_all),
        'data_mais_antiga'         : str(data_min.date()) if pd.notna(data_min) else 'n/a',
        'anteriores_cf88'          : anteriores,
        'continuidade_anterior_cf88': anteriores > 0,
        'fundamento_re_1017365'    : (
            f'✅ {anteriores} evento(s) anterior(es) a 05/10/1988 comprovam ocupação preexistente.'
            if anteriores > 0
            else 'Registros contemporâneos — coletar depoimentos ancestrais.'
        ),
    }


# =============================================================================
# 3. ANÁLISE E2SFCA — Acesso a Serviços de Saúde Tradicionais
# =============================================================================

def analise_e2sfca(df_saude: pd.DataFrame,
                   df_manejo: pd.DataFrame,
                   raio_km: float = 10.0) -> Optional[Dict[str, Any]]:
    """
    Enhanced Two-Step Floating Catchment Area (E2SFCA) adaptado para
    mensurar o acesso geográfico da comunidade a pontos de manejo/produção
    de plantas medicinais (base.txt §Metodologia).

    Etapa 1 — Razão oferta/demanda por ponto de provimento (manejo):
        R_j = Σ_{k ∈ {d(k,j) ≤ r}} S_k / P_k
              onde S_k = registros fitoterapicos no raio, P_k = usuários únicos

    Etapa 2 — Somatório ponderado de acesso por ponto de demanda (saúde):
        A_i = Σ_{j ∈ {d(i,j) ≤ r}} R_j

    Requer coluna 'gps' no formato 'lat,lon'.
    """
    def parse_gps(val):
        try:
            lat, lon = str(val).split(',')
            return float(lat.strip()), float(lon.strip())
        except Exception:
            return None, None

    def haversine(lat1, lon1, lat2, lon2):
        R = 6371.0
        φ1, φ2 = np.radians(lat1), np.radians(lat2)
        dφ = np.radians(lat2 - lat1)
        dλ = np.radians(lon2 - lon1)
        a = np.sin(dφ/2)**2 + np.cos(φ1)*np.cos(φ2)*np.sin(dλ/2)**2
        return R * 2 * np.arcsin(np.sqrt(a))

    if df_saude.empty or df_manejo.empty:
        log.warning('E2SFCA: dados insuficientes (saúde ou manejo vazios).')
        return None
    if 'gps' not in df_saude.columns or 'gps' not in df_manejo.columns:
        log.warning('E2SFCA: coluna GPS ausente — registre coordenadas nos formulários.')
        return None

    # Pontos de demanda (usuários com avaliação de saúde)
    demanda = df_saude.copy()
    demanda[['lat', 'lon']] = demanda['gps'].apply(
        lambda v: pd.Series(parse_gps(v)))
    demanda = demanda.dropna(subset=['lat', 'lon'])

    # Pontos de oferta (locais de manejo / farmácia viva)
    oferta = df_manejo.copy()
    oferta[['lat', 'lon']] = oferta['gps'].apply(
        lambda v: pd.Series(parse_gps(v)))
    oferta = oferta.dropna(subset=['lat', 'lon'])

    if demanda.empty or oferta.empty:
        log.warning('E2SFCA: GPS inválido nos registros.')
        return None

    # Etapa 1: razão R_j por ponto de oferta
    oferta = oferta.copy()
    oferta['R'] = 0.0
    for idx_j, row_j in oferta.iterrows():
        pop_alcancada = sum(
            1 for _, row_k in demanda.iterrows()
            if haversine(row_j['lat'], row_j['lon'],
                         row_k['lat'], row_k['lon']) <= raio_km
        )
        oferta.at[idx_j, 'R'] = 1.0 / max(pop_alcancada, 1)

    # Etapa 2: acesso A_i por ponto de demanda
    demanda = demanda.copy()
    demanda['A'] = 0.0
    for idx_i, row_i in demanda.iterrows():
        A = sum(
            row_j['R']
            for _, row_j in oferta.iterrows()
            if haversine(row_i['lat'], row_i['lon'],
                         row_j['lat'], row_j['lon']) <= raio_km
        )
        demanda.at[idx_i, 'A'] = A

    media_acesso = float(demanda['A'].mean())
    sem_acesso   = int(sum(1 for x in demanda['A'] if x == 0))

    # Gráfico de distribuição
    fig, ax = plt.subplots(figsize=(8, 4), facecolor='#09120e')
    ax.set_facecolor('#111827')
    ax.tick_params(colors='#94a3b8')
    ax.spines[:].set_color('#1f2d20')
    demanda['A'].hist(bins=10, ax=ax, color='#34d399', edgecolor='#064e3b')
    ax.axvline(media_acesso, color='#f59e0b', ls='--', lw=1.5,
               label=f'Média {media_acesso:.3f}')
    ax.set_title('E2SFCA — Acesso a Serviços Tradicionais de Saúde', color='#d1fae5')
    ax.set_xlabel('Índice de Acesso (A_i)', color='#94a3b8')
    ax.set_ylabel('Nº de usuários', color='#94a3b8')
    ax.legend(fontsize=8, facecolor='#111827', labelcolor='#94a3b8')
    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, 'e2sfca_acesso.png'), dpi=150)
    plt.close()

    return {
        'raio_km'       : raio_km,
        'n_oferta'      : len(oferta),
        'n_demanda'     : len(demanda),
        'acesso_medio'  : float(f"{media_acesso:.4f}"),
        'sem_acesso'    : sem_acesso,
        'pct_sem_acesso': float(f"{(100.0 * sem_acesso / max(len(demanda), 1)):.1f}"),
        'interpretacao' : (
            f'{sem_acesso} usuário(s) fora do raio de {raio_km} km — '
            'demanda por expansão da Farmácia Viva ou serviço itinerante.'
            if sem_acesso > 0
            else 'Cobertura espacial adequada no raio definido.'
        ),
    }


# =============================================================================
# 4. ANÁLISE DiD BAYESIANA — Efeito Causal dos Rituais sobre o WHO-5
# =============================================================================

def analise_did_bayesiana(df_saude: pd.DataFrame,
                          df_ritual: pd.DataFrame) -> Optional[Dict[str, Any]]:
    """
    Difference-in-Differences (DiD) para estimar o efeito causal dos rituais
    culturais sobre indicadores de bem-estar (WHO-5), metodologia do base.txt.

    Grupo tratado  : usuários com ≥ 1 ritual registrado no período.
    Grupo controle : usuários sem ritual no mesmo período.
    Estimativa DiD : (Δ_tratado) − (Δ_controle) com IC 95% por bootstrap.

    Requisito mínimo: ≥ 2 medições de saúde por usuário e ≥ 1 ritual.
    """
    if df_saude.empty or df_ritual.empty:
        log.warning('DiD: insuficiente — saúde ou rituais vazios.')
        return None
    if 'usuario' not in df_saude.columns or 'who5' not in df_saude.columns:
        log.warning('DiD: colunas usuario/who5 ausentes.')
        return None

    df_s = df_saude.dropna(subset=['usuario', 'who5', 'data']).copy()
    df_s['who5'] = pd.to_numeric(df_s['who5'], errors='coerce')
    usr_list_raw = list(df_ritual['usuario'].dropna().unique()) if df_ritual is not None and 'usuario' in getattr(df_ritual, 'columns', []) else []
    usr_strs: List[str] = [str(x) for x in usr_list_raw]

    # Calcular Δwho5 por usuário (último − primeiro)
    deltas = {}
    for usr, grp in df_s.groupby('usuario'):
        srt = grp.sort_values('data')
        if len(srt) >= 2:
            deltas[usr] = float(srt['who5'].iloc[-1]) - float(srt['who5'].iloc[0])

    if not deltas:
        log.warning('DiD: sem usuários com ≥ 2 medições.')
        return None

    tratados  = [v for u, v in deltas.items() if str(u) in usr_strs]
    controles = [v for u, v in deltas.items() if str(u) not in usr_strs]

    if not tratados or not controles:
        log.warning('DiD: um dos grupos está vazio.')
        return None

    efeito_did = np.mean(tratados) - np.mean(controles)

    # Bootstrap IC 95%
    np.random.seed(42)
    B = 2000
    boot = [
        np.random.choice(tratados,  len(tratados),  replace=True).mean() -
        np.random.choice(controles, len(controles), replace=True).mean()
        for _ in range(B)
    ]
    ic_lo, ic_hi = np.percentile(boot, [2.5, 97.5])
    p_val = float(np.mean(np.array(boot) <= 0)) if efeito_did > 0 else float(np.mean(np.array(boot) >= 0))

    # Gráfico
    fig, axes = plt.subplots(1, 2, figsize=(12, 4), facecolor='#09120e')
    for ax in axes:
        ax.set_facecolor('#111827')
        ax.tick_params(colors='#94a3b8')
        ax.spines[:].set_color('#1f2d20')

    # Distribuição bootstrap
    axes[0].hist(boot, bins=40, color='#6ee7b7', edgecolor='none', alpha=0.8)
    axes[0].axvline(efeito_did, color='#34d399', lw=2, label=f'DiD = {efeito_did:.1f}')
    axes[0].axvline(ic_lo, color='#f59e0b', ls='--', lw=1.2)
    axes[0].axvline(ic_hi, color='#f59e0b', ls='--', lw=1.2, label=f'IC 95% [{ic_lo:.1f}, {ic_hi:.1f}]')
    axes[0].axvline(0, color='#ef4444', lw=1, alpha=0.6, label='H₀=0')
    axes[0].set_title('Bootstrap DiD — WHO-5', color='#d1fae5', fontsize=11)
    axes[0].legend(fontsize=8, facecolor='#111827', labelcolor='#94a3b8')

    # Δ WHO-5 por grupo
    grps  = ['Com Ritual', 'Sem Ritual']
    meias = [np.mean(tratados), np.mean(controles)]
    erros = [np.std(tratados, ddof=1)/np.sqrt(len(tratados)),
             np.std(controles, ddof=1)/np.sqrt(len(controles))]
    cores = ['#34d399', '#94a3b8']
    axes[1].bar(grps, meias, yerr=erros, color=cores, edgecolor='none', capsize=5)
    axes[1].axhline(0, color='#6b7280', lw=0.8)
    axes[1].set_title('Δ WHO-5 médio por grupo', color='#d1fae5', fontsize=11)
    axes[1].set_ylabel('Variação score WHO-5', color='#94a3b8')

    plt.suptitle('Difference-in-Differences Bayesiano · Rituais × Bem-Estar',
                 color='#6ee7b7', fontsize=10, y=1.02)
    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, 'did_bayesiano.png'), dpi=150)
    plt.close()

    significante = ic_lo > 0 or ic_hi < 0  # IC não cruza zero
    return {
        'n_tratados'      : len(tratados),
        'n_controles'     : len(controles),
        'efeito_did'      : float(f"{efeito_did:.2f}"),
        'ic_95'           : [float(f"{ic_lo:.2f}"), float(f"{ic_hi:.2f}")],
        'p_bootstrap'     : float(f"{p_val:.3f}"),
        'estatisticamente_significante': significante,
        'interpretacao'   : (
            f'Rituais associados a melhora de {efeito_did:.1f} pontos no WHO-5 '
            f'(IC95%: {ic_lo:.1f} a {ic_hi:.1f}). '
            + ('Efeito significante.' if significante else 'IC cruza zero — ampliar amostra.')
        ),
    }


# =============================================================================
# 5. ANÁLISE DE REDE PLANTA-USUÁRIO-RITUAL
# =============================================================================

def analise_rede_conhecimento(df_fito: pd.DataFrame,
                              df_ritual: pd.DataFrame) -> Optional[Dict]:
    """Grafo bipartite Planta ↔ Usuário ↔ Ritual para mapear transmissão de saberes."""
    if df_fito.empty or 'planta' not in df_fito.columns:
        return None

    G = nx.Graph()
    for _, row in df_fito.iterrows():
        if pd.notna(row.get('usuario')) and pd.notna(row.get('planta')):
            G.add_edge(f"👤{row['usuario']}", f"🌿{row['planta']}")
    if not df_ritual.empty and 'tipo' in df_ritual.columns:
        for _, row in df_ritual.iterrows():
            if pd.notna(row.get('usuario')) and pd.notna(row.get('tipo')):
                G.add_edge(f"👤{row['usuario']}", f"🪬{row['tipo']}")

    if G.number_of_edges() == 0:
        return None

    fig, ax = plt.subplots(figsize=(10, 8), facecolor='#09120e')
    ax.set_facecolor('#09120e')
    pos = nx.spring_layout(G, seed=42, k=1.5)
    node_colors = [
        '#34d399' if n.startswith('🌿') else
        '#60a5fa' if n.startswith('👤') else '#f59e0b'
        for n in G.nodes()
    ]
    nx.draw_networkx(G, pos, ax=ax, node_color=node_colors, font_size=7,
                     node_size=600, edge_color='#1f2d20', font_color='#e2e8f0',
                     width=0.8, with_labels=True)
    ax.set_title('Rede de Saberes · Planta–Usuário–Ritual', color='#d1fae5', fontsize=11)
    plt.tight_layout()
    plt.savefig(os.path.join(OUTPUT_DIR, 'rede_conhecimento.png'), dpi=150, facecolor='#09120e')
    plt.close()

    return {
        'nos'    : G.number_of_nodes(),
        'arestas': G.number_of_edges(),
        'densidade': float(f"{nx.density(G):.4f}"),
    }


# =============================================================================
# 6. MAPA GEOESPACIAL (Folium)
# =============================================================================

def analise_geoespacial(dfs: Dict[str, pd.DataFrame]) -> Optional[str]:
    """Mapa interativo com marcadores de todas as categorias."""
    if not FOLIUM_OK:
        return None

    pontos = []
    cores  = {ABA_FITO: 'green', ABA_RITUAL: 'purple', ABA_SAUDE: 'red', ABA_MANEJO: 'orange'}
    for aba, cor in cores.items():
        df = _get_df(dfs, aba)
        if df.empty or 'gps' not in df.columns:
            continue
        for _, row in df.iterrows():
            try:
                lat, lon = [float(x) for x in str(row['gps']).split(',')]
                popup = row.get('planta') or row.get('tipo') or row.get('tecnica') or aba
                pontos.append((lat, lon, str(popup), cor))
            except Exception:
                pass

    if not pontos:
        return None

    centro = [np.mean([p[0] for p in pontos]), np.mean([p[1] for p in pontos])]
    m = folium.Map(location=centro, zoom_start=11,
                   tiles='CartoDB dark_matter')
    for lat, lon, popup, cor in pontos:
        folium.CircleMarker(
            location=[lat, lon], radius=6, color=cor, fill=True,
            fill_opacity=0.8, popup=popup
        ).add_to(m)

    path = os.path.join(OUTPUT_DIR, 'mapa_geoespacial.html')
    m.save(path)
    return path


# =============================================================================
# 7. MATRIZ DE EVIDÊNCIAS JURÍDICAS
# =============================================================================

def gerar_matriz_evidencias_juridicas(dfs: Dict[str, pd.DataFrame],
                                      resumo_temporal: Optional[Dict] = None,
                                      analise_clinica: Optional[Dict] = None,
                                      e2sfca: Optional[Dict] = None,
                                      did: Optional[Dict] = None) -> Dict[str, Any]:
    """
    Mapeia cada conjunto de dados aos dispositivos legais pertinentes
    (CF/88, OIT 169, ANVISA RDC 327/2019, RE 1.017.365/STF 2023).
    """
    MATRIZ_LEG = {
        ABA_FITO: {
            'relevancia': 'Uso medicinal tradicional contínuo / CTA / Eficácia terapêutica',
            'dispositivos': ['CF/88 Arts. 215 e 216', 'Lei 13.123/2015 (CTA)',
                             'ANVISA RDC 327/2019', 'OIT 169 Art. 25'],
        },
        ABA_RITUAL: {
            'relevancia': 'Identidade cultural, coesão coletiva, patrimônio imaterial',
            'dispositivos': ['CF/88 Art. 216 §1º', 'UNESCO PCI (Dec. 5.753/2006)',
                             'OIT 169 Arts. 2 e 7', 'RE 1.017.365/STF 2023'],
        },
        ABA_SAUDE: {
            'relevancia': 'Atenção diferenciada à saúde / base terapêutica ANVISA',
            'dispositivos': ['CF/88 Art. 196', 'Lei 8.080/1990 Art. 3',
                             'ADPF 709/STF', 'ANVISA RDC 327/2019 Art. 6'],
        },
        ABA_MANEJO: {
            'relevancia': 'Vínculo ambiental e gestão sustentável do território',
            'dispositivos': ['CF/88 Art. 225', 'Lei 12.651/2012',
                             'Decreto 6.040/2007 (PNPCT)', 'CBD Art. 8(j)'],
        },
    }

    relatorio: Dict[str, Any] = {
        'data_geracao'         : pd.Timestamp.now().isoformat(),
        'total_por_categoria'  : {},
        'matriz_juridica'      : [],
        'linha_do_tempo'       : resumo_temporal or {},
        'analise_clinica'      : analise_clinica or {},
        'e2sfca'               : e2sfca or {},
        'did_bayesiano'        : did or {},
    }

    for aba, meta in MATRIZ_LEG.items():
        df = dfs.get(aba)
        n = len(df) if df is not None else 0
        relatorio['total_por_categoria'][aba] = n
        relatorio['matriz_juridica'].append({
            'categoria'           : aba,
            'n_registros'         : n,
            'relevancia'          : meta['relevancia'],
            'dispositivos'        : meta['dispositivos'],
            'requisito_atendido'  : n >= 3,
        })

    matriz = relatorio['matriz_juridica']
    atend  = sum(1 for m in matriz if m['requisito_atendido'])
    relatorio['nivel_prontidao_juridica'] = (
        'ALTO' if atend >= 3 else 'MÉDIO' if atend >= 2 else 'INICIAL')
    relatorio['percentual_aderencia'] = f'{round(100 * atend / max(len(matriz), 1))}%'

    # Evidência E2SFCA e DiD como diferencial metodológico
    if e2sfca:
        relatorio['nota_e2sfca'] = (
            f'E2SFCA (raio {e2sfca.get("raio_km")} km): acesso médio {e2sfca.get("acesso_medio")}. '
            + e2sfca.get('interpretacao', '')
        )
    if did and did.get('estatisticamente_significante'):
        relatorio['nota_did'] = (
            f'DiD Bayesiano: rituais associados a +{did.get("efeito_did")} pts WHO-5 '
            f'(IC95% {did.get("ic_95")}). Evidência causal para petição ANVISA.'
        )

    out = os.path.join(OUTPUT_DIR, 'matriz_evidencias_juridicas.json')
    with open(out, 'w', encoding='utf-8') as f:
        json.dump(relatorio, f, ensure_ascii=False, indent=2, default=str)
    log.info(f'Matriz jurídica: {atend}/{len(matriz)} — {relatorio["nivel_prontidao_juridica"]}')
    return relatorio


# =============================================================================
# 8. LAUDO COM GEMINI
# =============================================================================

def gerar_laudo_com_gemini(dfs: Dict[str, pd.DataFrame],
                           api_key: str,
                           resumo_temporal: Optional[Dict] = None,
                           analise_clinica: Optional[Dict] = None,
                           e2sfca: Optional[Dict] = None,
                           did: Optional[Dict] = None) -> Dict[str, str]:
    """Gera seções do Laudo Antropológico via Gemini 1.5 Pro."""
    genai.configure(api_key=api_key)
    model = genai.GenerativeModel('gemini-1.5-pro-latest')

    def gr(prompt: str, tokens: int = 2000) -> str:
        try:
            return model.generate_content(
                prompt,
                generation_config={'max_output_tokens': tokens, 'temperature': 0.6}
            ).text
        except Exception as e:
            log.error(f'Gemini erro: {e}')
            return f'[Erro Gemini: {e}]'

    df_f = dfs.get(ABA_FITO)
    df_s = dfs.get(ABA_SAUDE)
    df_r = dfs.get(ABA_RITUAL)
    df_m = dfs.get(ABA_MANEJO)

    len_f = len(df_f) if df_f is not None else 0
    len_s = len(df_s) if df_s is not None else 0
    len_r = len(df_r) if df_r is not None else 0
    len_m = len(df_m) if df_m is not None else 0

    top_plantas = (df_f['planta'].value_counts().head(10).to_dict()
                   if df_f is not None and 'planta' in getattr(df_f, 'columns', []) else {})
    who5_med    = analise_clinica.get('who5_media', 'n/a') if analise_clinica else 'n/a'
    pct_risco   = analise_clinica.get('pct_em_risco', 'n/a') if analise_clinica else 'n/a'
    e2sfca_txt  = e2sfca.get('interpretacao', 'dados GPS não disponíveis') if e2sfca else ''
    did_txt     = did.get('interpretacao', 'dados insuficientes') if did else ''
    tempo_txt   = resumo_temporal.get('fundamento_re_1017365', '') if resumo_temporal else ''
    tipos_rit   = df_r['tipo'].value_counts().head(5).index.tolist() if df_r is not None and 'tipo' in getattr(df_r, 'columns', []) else []
    tecnicas    = df_m['tecnica'].value_counts().head(5).index.tolist() if df_m is not None and 'tecnica' in getattr(df_m, 'columns', []) else []

    secoes: Dict[str, str] = {}

    # 1. Materialidade
    secoes['1. Materialidade da Tradição'] = gr(
        f"""Você é antropólogo redator de laudos periciais ABNT.
Dados: {len_f} registros fitoterápicos | {len_r} rituais ({tipos_rit}) |
{len_m} manejo ({tecnicas}) | WHO-5 médio: {who5_med}/100.
{tempo_txt}

Redija 4 parágrafos técnico-jurídicos sobre a "Materialidade da Tradição",
comprovando continuidade das práticas para fins de RE 1.017.365/STF 2023.""", 2500)

    # 2. Farmácia Viva
    secoes['2. A Farmácia Viva da Comunidade'] = gr(
        f"""Etnobotânico redator de laudo pericial.
Top plantas: {top_plantas}. Total registros: {len_f}.

Redija 3 parágrafos sobre a "Farmácia Viva": diversidade, soberania alimentar,
CF/88 Art. 216, Lei 13.123/2015.""", 2000)

    # 3. Corpo-Território
    narrativas = (df_s['Observacoes_Livres'].dropna().head(3).tolist()
                  if df_s is not None and 'Observacoes_Livres' in getattr(df_s, 'columns', []) else [])
    narrativas_txt = [narrativas[i] for i in range(min(2, len(narrativas)))]
    secoes['3. Corpo-Território e Saúde Coletiva'] = gr(
        f"""Antropólogo especialista em saúde coletiva.
WHO-5 médio: {who5_med}/100 | {pct_risco}% com screening positivo.
E2SFCA: {e2sfca_txt}
DiD Bayesiano: {did_txt}
Narrativas: {narrativas_txt}

Redija 4 parágrafos articulando conceito de Corpo-Território com os dados
clínicos e métodos E2SFCA/DiD, fundamentando pedido de atenção diferenciada
(Lei 8.080/1990 + OIT 169 Art. 25).""", 2500)

    # 4. Embasamento Jurídico
    secoes['4. Embasamento Jurídico e Normativo'] = gr(
        f"""Advogado constitucionalista — comunidades tradicionais.
Dados: {len_f+len_r} registros principais. {tempo_txt}
E2SFCA p/ acesso à saúde: {e2sfca_txt}
DiD p/ eficácia ritual: {did_txt}

Redija 5 parágrafos sobre embasamento jurídico:
CF/88 Arts. 215,216,225,231 | OIT 169 | UNDRIP | Lei 13.123/2015 |
ANVISA RDC 327/2019 | RE 1.017.365/STF 2023.""", 3000)

    # 5. Pleitos
    secoes['5. Pleitos aos Três Poderes'] = gr(
        f"""Procurador de direitos humanos — comunidades tradicionais.
Registros: {len_f} fito | {len_r} rituais | {len_s} saúde | {len_m} manejo.
Prontidão jurídica baseada nos dados coletados.

Estruture em: Judiciário (STF/STJ/TRF) | Executivo (FUNAI/INCRA/ANVISA/MS) |
Legislativo (PL 399/2018, PL 2.657/2019).""", 2500)

    return secoes


# =============================================================================
# 9. PDF FINAL
# =============================================================================

def montar_relatorio_pdf(secoes: Dict[str, str],
                         metadata: Optional[Dict] = None,
                         filename: str = 'Laudo_Antropologico.pdf') -> str:
    """Gera PDF do laudo com seções e metadados."""
    class PDF(FPDF):
        def header(self):
            self.set_font('Arial', 'B', 13)
            self.set_text_color(30, 100, 60)
            self.cell(0, 10, 'LAUDO ANTROPOLÓGICO E JURÍDICO — RESERVA CANÁBICA', 0, 1, 'C')
            self.set_draw_color(30, 100, 60)
            self.line(10, 22, 200, 22)
            self.ln(5)

        def footer(self):
            self.set_y(-15)
            self.set_font('Arial', 'I', 7)
            self.set_text_color(150, 150, 150)
            self.cell(0, 10, f'Página {self.page_no()} · ReservaCanabica · Transcendência Cíclica e Tecnodelia', 0, 0, 'C')

    safe = lambda s: str(s).encode('latin-1', 'replace').decode('latin-1')

    pdf = PDF()
    pdf.set_auto_page_break(auto=True, margin=20)
    pdf.add_page()

    # Metadados
    if metadata:
        pdf.set_font('Arial', 'I', 9)
        pdf.set_text_color(80, 80, 80)
        for k, v in metadata.items():
            pdf.cell(0, 6, safe(f'{k}: {v}'), 0, 1)
        pdf.ln(4)

    # Seções
    for titulo, conteudo in secoes.items():
        pdf.set_font('Arial', 'B', 13)
        pdf.set_text_color(30, 100, 60)
        pdf.cell(0, 8, safe(titulo), 0, 1)
        pdf.set_draw_color(30, 100, 60)
        pdf.line(10, pdf.get_y(), 200, pdf.get_y())
        pdf.ln(3)
        pdf.set_font('Arial', '', 11)
        pdf.set_text_color(40, 40, 40)
        pdf.multi_cell(0, 6, safe(conteudo))
        pdf.ln(6)

    path = os.path.join(OUTPUT_DIR, filename)
    pdf.output(path)
    log.info(f'PDF gerado: {path}')
    return path


def salvar_no_drive(pdf_path: str) -> str:
    """Copia o PDF para o Google Drive (se rodando no Colab)."""
    if 'COLAB_GPU' not in os.environ:
        return f'Local: {pdf_path}'
    try:
        from google.colab import drive   # type: ignore
        import shutil
        drive.mount('/content/drive', force_remount=False)
        dest = f'/content/drive/MyDrive/ReservaCanabica/{os.path.basename(pdf_path)}'
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        shutil.copy(pdf_path, dest)
        return dest
    except Exception as e:
        log.error(f'Drive: {e}')
        return pdf_path


# =============================================================================
# 10. PIPELINE COMPLETO
# =============================================================================

def executar_pipeline_completo(payload_gas: Union[str, Dict],
                               gemini_api_key: str) -> Dict[str, Any]:
    """
    Pipeline principal do notebook — chamado pelo GAS via Drive/Webhook.
    Retorna dicionário com links e resumos para o GAS atualizar a planilha.
    """
    log.info('═══ PIPELINE RESERVA CANÁBICA ═══')

    log.info('1. Recebendo e validando dados...')
    try:
        dados = receber_dados_gas(payload_gas)
    except Exception as e:
        return {'status': 'error', 'message': str(e)}

    log.info('2. Carregando DataFrames...')
    dfs = carregar_dataframes(dados)
    for aba, df in dfs.items():
        log.info(f'   {aba}: {len(df)} registros')

    log.info('3. Análises descritivas...')
    analise_frequencia_plantas(dfs.get(ABA_FITO, pd.DataFrame()))
    analise_clinica = analise_who5_dass21(dfs.get(ABA_SAUDE, pd.DataFrame()))

    log.info('4. Continuidade temporal (Marco Temporal)...')
    resumo_temporal = analise_continuidade_temporal(dfs)

    log.info('5. E2SFCA — Acesso espacial a serviços tradicionais...')
    e2sfca = analise_e2sfca(
        dfs.get(ABA_SAUDE, pd.DataFrame()),
        dfs.get(ABA_MANEJO, pd.DataFrame())
    )

    log.info('6. DiD Bayesiano — Efeito causal dos rituais...')
    did = analise_did_bayesiana(
        dfs.get(ABA_SAUDE, pd.DataFrame()),
        dfs.get(ABA_RITUAL, pd.DataFrame())
    )

    log.info('7. Rede de conhecimentos...')
    analise_rede_conhecimento(
        dfs.get(ABA_FITO, pd.DataFrame()),
        dfs.get(ABA_RITUAL, pd.DataFrame())
    )

    log.info('8. Mapa geoespacial...')
    analise_geoespacial(dfs)

    log.info('9. Matriz de evidências jurídicas...')
    matriz = gerar_matriz_evidencias_juridicas(
        dfs, resumo_temporal, analise_clinica, e2sfca, did)

    log.info('10. Gerando Laudo com Gemini...')
    secoes = gerar_laudo_com_gemini(
        dfs, gemini_api_key, resumo_temporal, analise_clinica, e2sfca, did)

    log.info('11. Montando PDF...')
    metadata = {
        'Data de geração'       : pd.Timestamp.now().strftime('%d/%m/%Y'),
        'Prontidão jurídica'    : f'{matriz["nivel_prontidao_juridica"]} ({matriz["percentual_aderencia"]})',
        'WHO-5 médio'           : f'{(analise_clinica or {}).get("who5_media", "n/a")}/100',
        'Efeito DiD (rituais)'  : f'{(did or {}).get("efeito_did", "n/a")} pts WHO-5',
        'Acesso E2SFCA médio'   : f'{(e2sfca or {}).get("acesso_medio", "n/a")}',
        'RE 1.017.365/STF 2023' : (resumo_temporal or {}).get('fundamento_re_1017365', ''),
    }
    pdf_path = montar_relatorio_pdf(secoes, metadata)

    log.info('12. Salvando no Drive...')
    link = salvar_no_drive(pdf_path)

    log.info('══ Pipeline concluído ══')
    return {
        'status'           : 'success',
        'relatorio_link'   : link,
        'pdf_path'         : pdf_path,
        'matriz_juridica'  : matriz,
        'analise_temporal' : resumo_temporal,
        'analise_clinica'  : analise_clinica,
        'e2sfca'           : e2sfca,
        'did_bayesiano'    : did,
        'nivel_prontidao'  : matriz.get('nivel_prontidao_juridica', 'INICIAL'),
    }


# =============================================================================
# ENTRYPOINT
# =============================================================================

if __name__ == '__main__':
    parser = argparse.ArgumentParser(
        description='Pipeline Antropológico e Fitotécnico — ReservaCanabica')
    parser.add_argument('--payload', type=str, help='Caminho para payload JSON do GAS')
    parser.add_argument('--api-key', type=str, help='Gemini API Key')
    args = parser.parse_args()

    api_key = args.api_key or os.environ.get('GEMINI_API_KEY', '')
    if not api_key:
        log.error('GEMINI_API_KEY não configurada. Use --api-key ou defina a variável de ambiente.')
        sys.exit(1)

    if args.payload:
        with open(args.payload, 'r', encoding='utf-8') as f:
            payload: Union[str, Dict] = json.load(f)
    else:
        log.info('Payload não informado — usando dados de demonstração.')
        payload = {
            ABA_FITO: [
                {'ID_Usuario': 'usuario1', 'Data_Uso': '2024-01-15',
                 'Nome_Popular_Planta': 'Cannabis', 'Condicao_Tratada': 'Ansiedade',
                 'Forma_Uso': 'Tintura', 'Cannabis_Medicinal': 'Sim',
                 'Efeito_Percebido': 'Melhora significativa', 'Intensidade_Efeito': 'Alta',
                 'GPS_Coordenadas': '-15.7801,-47.9292'},
                {'ID_Usuario': 'usuario2', 'Data_Uso': '2024-02-03',
                 'Nome_Popular_Planta': 'Arruda', 'Condicao_Tratada': 'Cefaleia',
                 'Forma_Uso': 'Chá', 'Cannabis_Medicinal': 'Não',
                 'Efeito_Percebido': 'Alívio parcial', 'Intensidade_Efeito': 'Moderada',
                 'GPS_Coordenadas': '-15.7900,-47.9350'},
            ],
            ABA_SAUDE: [
                {'ID_Usuario': 'usuario1', 'Data_Avaliacao': '2024-01-10',
                 'WHO5_Score_Total': 36, 'DASS21_Depressao': 8,
                 'DASS21_Ansiedade': 6, 'DASS21_Estresse': 10,
                 'GPS_Coordenadas': '-15.7801,-47.9292'},
                {'ID_Usuario': 'usuario1', 'Data_Avaliacao': '2024-03-10',
                 'WHO5_Score_Total': 56, 'DASS21_Depressao': 4,
                 'DASS21_Ansiedade': 3, 'DASS21_Estresse': 6,
                 'GPS_Coordenadas': '-15.7801,-47.9292'},
                {'ID_Usuario': 'usuario2', 'Data_Avaliacao': '2024-01-15',
                 'WHO5_Score_Total': 48, 'DASS21_Depressao': 12,
                 'DASS21_Ansiedade': 9, 'DASS21_Estresse': 14,
                 'GPS_Coordenadas': '-15.7900,-47.9350'},
                {'ID_Usuario': 'usuario2', 'Data_Avaliacao': '2024-03-15',
                 'WHO5_Score_Total': 52, 'DASS21_Depressao': 8,
                 'DASS21_Ansiedade': 5, 'DASS21_Estresse': 9,
                 'GPS_Coordenadas': '-15.7900,-47.9350'},
            ],
            ABA_RITUAL: [
                {'ID_Usuario': 'usuario1', 'Data_Ritual': '2024-02-01',
                 'Tipo_Ritual': 'Benzimento', 'Nome_Local': 'Casa da Benzedeira',
                 'Plantas_Utilizadas': 'Arruda, Alecrim',
                 'GPS_Coordenadas': '-15.7850,-47.9310'},
            ],
            ABA_MANEJO: [
                {'ID_Usuario': 'usuario1', 'Data_Atividade': '2024-01-20',
                 'Tecnica_Manejo': 'Roça de Toco', 'Area_Hectares': '0.5',
                 'Especies_Manejadas': 'Mandioca, Milho',
                 'GPS_Coordenadas': '-15.7820,-47.9300'},
            ],
        }

    resultado = executar_pipeline_completo(payload, api_key)
    log.info('Resultado: ' + json.dumps(resultado, indent=2, default=str))
