/**
 * ============================================================================
 * MODULO: banco-dados.js
 * Aplicacao: Ecossistema Matos Restaurante (Plaquinhas, Cardapio e Fichas)
 * Funcao: Adaptador de dados em 3 niveis (Supabase -> Cache Local -> Fabrica),
 *         integracao com Ponte Google Drive, paleta de cores e auditoria.
 * ============================================================================
 */

// Bloco 1: Credenciais Padrao de Conexao (Podem ser preenchidas aqui ou na engrenagem do site)
const CONEXAO_PADRAO_CODIGO = {
  supabaseUrl: 'https://qthpnnfevfvxgadvbaxx.supabase.co/rest/v1/',      // Ex: 'https://seuprojeto.supabase.co'
  supabaseAnonKey: 'sb_publishable_K8eVD6T1k1Ld6eWIhcrG5A_uaVBmoVp',  // Ex: 'eyJhbGciOiJIUzI1NiIsInR5cCI6...'
  urlPonteDrive: 'https://script.google.com/macros/s/AKfycbzmpHw9Ex5cZdbuMWXFQKAawc4K7dkFrYE99TFRU4kmzeqrttPAw6Ra978z9xBye_L-8A/exec',    // Ex: 'https://script.google.com/macros/s/.../exec'
  repoGithub: 'gmp96gmp/plaquinhas',
  usuarioAtual: 'Gerencia'
};

const CHAVES_STORAGE = {
  conexao: 'matos-config-conexao-v2',
  estado: 'matos-estado-dados-v2',
  ativosCache: 'matos-cache-ativos-drive-v2'
};

const TEMPO_LIMITE_REDE_MS = 6500;


// Bloco 2: Dados Padrao de Fabrica (Contingencia caso esteja sem nuvem e sem cache)
export const CONFIG_PADRAO_FABRICA = {
  categorias: [
    {
      id: '00000000-0000-4000-8000-000000000000',
      slug: 'indefinido',
      nome: 'Indefinido',
      cor_fundo: '#FFFFFF',
      cor_borda: '#000000',
      cor_texto: '#000000',
      cor_logo: '#000000',
      usar_cores_diferentes: false,
      moldura_id: 'dupla-classica',
      fonte_familia: 'Courgette',
      logo_id: 'padrao',
      ordem: 0,
      ativo: true
    },
    {
      id: '00000000-0000-4000-8000-000000000001',
      slug: 'saladas',
      nome: 'Saladas',
      cor_fundo: '#004722',
      cor_borda: '#FFFFFF',
      cor_texto: '#FFFFFF',
      cor_logo: '#FFFFFF',
      usar_cores_diferentes: false,
      moldura_id: 'dupla-classica',
      fonte_familia: 'Courgette',
      logo_id: 'padrao',
      ordem: 1,
      ativo: true
    },
    {
      id: '00000000-0000-4000-8000-000000000002',
      slug: 'pratos-quentes',
      nome: 'Pratos Quentes',
      cor_fundo: '#FFFFFF',
      cor_borda: '#720709',
      cor_texto: '#000000',
      cor_logo: '#720709',
      usar_cores_diferentes: true,
      moldura_id: 'dupla-classica',
      fonte_familia: 'Courgette',
      logo_id: 'padrao',
      ordem: 2,
      ativo: true
    },
    {
      id: '00000000-0000-4000-8000-000000000003',
      slug: 'massas',
      nome: 'Massas',
      cor_fundo: '#720709',
      cor_borda: '#D4AF37',
      cor_texto: '#FFFFFF',
      cor_logo: '#D4AF37',
      usar_cores_diferentes: true,
      moldura_id: 'dupla-classica',
      fonte_familia: 'Courgette',
      logo_id: 'padrao',
      ordem: 3,
      ativo: true
    },
    {
      id: '00000000-0000-4000-8000-000000000004',
      slug: 'comida-japonesa',
      nome: 'Comida Japonesa',
      cor_fundo: '#000000',
      cor_borda: '#FFFFFF',
      cor_texto: '#FFFFFF',
      cor_logo: '#FFFFFF',
      usar_cores_diferentes: false,
      moldura_id: 'minimalista-fina',
      fonte_familia: 'Courgette',
      logo_id: 'padrao',
      ordem: 4,
      ativo: true
    },
    {
      id: '00000000-0000-4000-8000-000000000005',
      slug: 'sobremesas',
      nome: 'Sobremesas',
      cor_fundo: '#FFFFFF',
      cor_borda: '#5A3558',
      cor_texto: '#5A3558',
      cor_logo: '#5A3558',
      usar_cores_diferentes: false,
      moldura_id: 'floral-aquarela',
      fonte_familia: 'Courgette',
      logo_id: 'padrao',
      ordem: 5,
      ativo: true
    }
  ],
  pratos: [
    {
      id: '10000000-0000-4000-8000-000000000001',
      nome: 'Lasanha de Frango',
      nome_busca: 'lasanha de frango',
      categoria_id: '00000000-0000-4000-8000-000000000003',
      etiquetas_avisos: ['lactose', 'gluten'],
      observacao_padrao: '',
      texto_ingredientes: 'Massa fresca, peito de frango desfiado, molho bechamel, muçarela e parmesão',
      descricao_comercial: 'Lasanha cremosa de frango desfiado ao molho branco gratinada com parmesão.',
      tipo_subtitulo_padrao: 'nenhum',
      eh_sub_receita: false,
      pendente_ficha_tecnica: true,
      ativo: true
    },
    {
      id: '10000000-0000-4000-8000-000000000002',
      nome: 'Strogonoff de Frango',
      nome_busca: 'strogonoff de frango',
      categoria_id: '00000000-0000-4000-8000-000000000002',
      etiquetas_avisos: ['lactose'],
      observacao_padrao: '',
      texto_ingredientes: 'Cubos de peito de frango, creme de leite, champignon e molho de tomate artesanal',
      descricao_comercial: 'Nosso clássico Strogonoff de frango bem cremoso com champignons fatiados.',
      tipo_subtitulo_padrao: 'nenhum',
      eh_sub_receita: false,
      pendente_ficha_tecnica: true,
      ativo: true
    },
    {
      id: '10000000-0000-4000-8000-000000000003',
      nome: 'Filé à Parmegiana',
      nome_busca: 'file a parmegiana',
      categoria_id: '00000000-0000-4000-8000-000000000002',
      etiquetas_avisos: ['lactose', 'gluten', 'ovo'],
      observacao_padrao: '',
      texto_ingredientes: 'Filé empanado crocante, molho sugo da casa e queijo muçarela gratinado',
      descricao_comercial: 'Filé macio empanado na hora, coberto com molho de tomates frescos e bastante muçarela.',
      tipo_subtitulo_padrao: 'nenhum',
      eh_sub_receita: false,
      pendente_ficha_tecnica: true,
      ativo: true
    },
    {
      id: '10000000-0000-4000-8000-000000000004',
      nome: 'Risotto de Camarão',
      nome_busca: 'risotto de camarao',
      categoria_id: '00000000-0000-4000-8000-000000000002',
      etiquetas_avisos: ['camarao', 'lactose'],
      observacao_padrao: '',
      texto_ingredientes: 'Arroz arbóreo, camarões selecionados, manteiga, vinho branco e parmesão',
      descricao_comercial: 'Risotto cremoso preparado com arroz arbóreo e camarões salteados com ervas.',
      tipo_subtitulo_padrao: 'nenhum',
      eh_sub_receita: false,
      pendente_ficha_tecnica: true,
      ativo: true
    }
  ],
  dicionarioMarca: [
    { id: '20000000-0000-4000-8000-000000000001', termo_digitado: 'estrogonofe', termo_padrao: 'Strogonoff' },
    { id: '20000000-0000-4000-8000-000000000002', termo_digitado: 'strogonofe', termo_padrao: 'Strogonoff' },
    { id: '20000000-0000-4000-8000-000000000003', termo_digitado: 'strongonoff', termo_padrao: 'Strogonoff' },
    { id: '20000000-0000-4000-8000-000000000004', termo_digitado: 'strogonof', termo_padrao: 'Strogonoff' },
    { id: '20000000-0000-4000-8000-000000000005', termo_digitado: 'risoto', termo_padrao: 'Risotto' },
    { id: '20000000-0000-4000-8000-000000000006', termo_digitado: 'file', termo_padrao: 'Filé' },
    { id: '20000000-0000-4000-8000-000000000007', termo_digitado: 'mussarela', termo_padrao: 'Muçarela' },
    { id: '20000000-0000-4000-8000-000000000008', termo_digitado: 'parmegiana', termo_padrao: 'Parmegiana' },
    { id: '20000000-0000-4000-8000-000000000009', termo_digitado: 'bolonhesa', termo_padrao: 'Bolonhesa' },
    { id: '20000000-0000-4000-8000-000000000010', termo_digitado: 'funghi', termo_padrao: 'Funghi' }
  ],
  paletaCores: {
    nomeadas: [
      { nome: 'Branco', hex: '#FFFFFF' },
      { nome: 'Preto', hex: '#000000' },
      { nome: 'Vermelho Matos', hex: '#720709' },
      { nome: 'Verde Matos', hex: '#004722' },
      { nome: 'Dourado Matos', hex: '#D4AF37' },
      { nome: 'Amarelo Tropicana', hex: '#F2CD52' },
      { nome: 'Roxo Tropicana', hex: '#5A3558' }
    ],
    recentes: {
      fundo: ['#FFFFFF', '#000000', '#720709', '#004722'],
      unificado: ['#000000', '#FFFFFF', '#720709', '#004722'],
      texto: ['#000000', '#FFFFFF', '#720709', '#004722'],
      borda: ['#000000', '#FFFFFF', '#720709', '#004722'],
      logo: ['#000000', '#FFFFFF', '#720709', '#004722'],
      categoria: ['#FFFFFF', '#000000', '#720709', '#004722']
    },
    historicoUso: {
      fundo: ['#FFFFFF', '#000000', '#720709', '#004722'],
      unificado: ['#000000', '#FFFFFF', '#720709', '#004722'],
      texto: ['#000000', '#FFFFFF', '#720709', '#004722'],
      borda: ['#000000', '#FFFFFF', '#720709', '#004722'],
      logo: ['#000000', '#FFFFFF', '#720709', '#004722'],
      categoria: ['#FFFFFF', '#000000', '#720709', '#004722']
    }
  },
  layoutGlobal: {
    modoEstilo: 'padrao-unico',       // 'padrao-unico' | 'categorias'
    modeloFisico: 'suporte-aluminio', // 'suporte-aluminio' | 'papel-dobrado'
    presetTamanho: 'padrao-7x4',      // 'padrao-7x4' | 'personalizado'
    larguraCm: 7.0,
    alturaCm: 4.0,
    usarGradeQuantidade: false,
    colunasPorFolha: 3,
    linhasPorFolha: 7,
    orientacao: 'retrato',            // 'retrato' | 'paisagem'
    margemMm: 0,
    centralizarFolha: true,
    corFundo: '#FFFFFF',
    corBorda: '#000000',
    corTexto: '#000000',
    corLogo: '#000000',
    usarCoresDiferentes: false,
    molduraId: 'dupla-classica',
    fonteFamilia: 'Courgette',
    tamanhoFonteBase: 24,
    posicaoLogo: 'rodape-centro',
    logoId: 'padrao'
  },
  filaImpressao: [],
  historicoEdicoes: []
};


// Bloco 3: Estado em Memoria e Utilitarios Internos
let estadoMemoria = clonarObjeto(CONFIG_PADRAO_FABRICA);
let statusConexaoAtual = {
  modo: 'fabrica', // 'nuvem' | 'local' | 'fabrica'
  online: false,
  ultimoSync: null,
  mensagemErro: ''
};

function clonarObjeto(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function gerarUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function normalizarHex(cor) {
  if (!cor || typeof cor !== 'string') return '#000000';
  let limpo = cor.trim().toUpperCase();
  if (!limpo.startsWith('#')) limpo = '#' + limpo;
  if (/^#[0-9A-F]{3}$/.test(limpo)) {
    limpo = '#' + limpo[1] + limpo[1] + limpo[2] + limpo[2] + limpo[3] + limpo[3];
  }
  return /^#[0-9A-F]{6}$/.test(limpo) ? limpo : '#000000';
}

export function simplificarTextoChave(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}


// Bloco 4: Configuracao de Conexao e Cliente HTTP Supabase (REST)
export function obterConfigConexao() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVES_STORAGE.conexao) || '{}');
    return {
      supabaseUrl: (salvo.supabaseUrl || CONEXAO_PADRAO_CODIGO.supabaseUrl || '').trim().replace(/\/+$/, ''),
      supabaseAnonKey: (salvo.supabaseAnonKey || CONEXAO_PADRAO_CODIGO.supabaseAnonKey || '').trim(),
      urlPonteDrive: (salvo.urlPonteDrive || CONEXAO_PADRAO_CODIGO.urlPonteDrive || '').trim(),
      repoGithub: (salvo.repoGithub || CONEXAO_PADRAO_CODIGO.repoGithub || '').trim(),
      usuarioAtual: (salvo.usuarioAtual || CONEXAO_PADRAO_CODIGO.usuarioAtual || 'Equipe').trim()
    };
  } catch {
    return { ...CONEXAO_PADRAO_CODIGO };
  }
}

export function salvarConfigConexao(novaConfig) {
  const atual = obterConfigConexao();
  const mesclado = {
    ...atual,
    ...novaConfig,
    supabaseUrl: String(novaConfig.supabaseUrl ?? atual.supabaseUrl).trim().replace(/\/+$/, ''),
    supabaseAnonKey: String(novaConfig.supabaseAnonKey ?? atual.supabaseAnonKey).trim(),
    urlPonteDrive: String(novaConfig.urlPonteDrive ?? atual.urlPonteDrive).trim(),
    usuarioAtual: String(novaConfig.usuarioAtual ?? atual.usuarioAtual).trim() || 'Equipe'
  };
  localStorage.setItem(CHAVES_STORAGE.conexao, JSON.stringify(mesclado));
  return mesclado;
}

export function obterStatusConexao() {
  return { ...statusConexaoAtual };
}

function temSupabaseConfigurado() {
  const cfg = obterConfigConexao();
  return Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
}

async function requisicaoSupabase(caminhoTabelaQuery, opcoes = {}) {
  const cfg = obterConfigConexao();
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
    throw new Error('Supabase ainda nao configurado.');
  }

  const controlador = new AbortController();
  const timer = setTimeout(() => controlador.abort(), TEMPO_LIMITE_REDE_MS);

  try {
    const cabecalhos = {
      'apikey': cfg.supabaseAnonKey,
      'Authorization': `Bearer ${cfg.supabaseAnonKey}`,
      'Content-Type': 'application/json',
      ...(opcoes.headers || {})
    };

    const resposta = await fetch(`${cfg.supabaseUrl}/rest/v1/${caminhoTabelaQuery}`, {
      method: opcoes.method || 'GET',
      headers: cabecalhos,
      body: opcoes.body ? JSON.stringify(opcoes.body) : undefined,
      signal: controlador.signal
    });

    if (!resposta.ok) {
      const detalheErro = await resposta.text();
      throw new Error(`Erro Supabase (${resposta.status}): ${detalheErro}`);
    }

    const texto = await resposta.text();
    return texto ? JSON.parse(texto) : null;
  } finally {
    clearTimeout(timer);
  }
}

function persistirCacheLocal() {
  try {
    localStorage.setItem(CHAVES_STORAGE.estado, JSON.stringify(estadoMemoria));
  } catch (erro) {
    console.warn('Aviso ao gravar cache local:', erro);
  }
}

function carregarCacheLocal() {
  try {
    const bruto = localStorage.getItem(CHAVES_STORAGE.estado);
    if (!bruto) return false;
    const lido = JSON.parse(bruto);
    estadoMemoria = {
      categorias: Array.isArray(lido.categorias) && lido.categorias.length
        ? lido.categorias
        : clonarObjeto(CONFIG_PADRAO_FABRICA.categorias),
      pratos: Array.isArray(lido.pratos)
        ? lido.pratos
        : clonarObjeto(CONFIG_PADRAO_FABRICA.pratos),
      dicionarioMarca: Array.isArray(lido.dicionarioMarca) && lido.dicionarioMarca.length
        ? lido.dicionarioMarca
        : clonarObjeto(CONFIG_PADRAO_FABRICA.dicionarioMarca),
      paletaCores: lido.paletaCores
        ? { ...clonarObjeto(CONFIG_PADRAO_FABRICA.paletaCores), ...lido.paletaCores }
        : clonarObjeto(CONFIG_PADRAO_FABRICA.paletaCores),
      layoutGlobal: lido.layoutGlobal
        ? { ...clonarObjeto(CONFIG_PADRAO_FABRICA.layoutGlobal), ...lido.layoutGlobal }
        : clonarObjeto(CONFIG_PADRAO_FABRICA.layoutGlobal),
      filaImpressao: Array.isArray(lido.filaImpressao) ? lido.filaImpressao : [],
      historicoEdicoes: Array.isArray(lido.historicoEdicoes) ? lido.historicoEdicoes : []
    };
    garantirCategoriaIndefinido();
    return true;
  } catch {
    return false;
  }
}

function garantirCategoriaIndefinido() {
  const existe = estadoMemoria.categorias.some(c => c.slug === 'indefinido');
  if (!existe) {
    estadoMemoria.categorias.unshift(clonarObjeto(CONFIG_PADRAO_FABRICA.categorias[0]));
  }
}


// Bloco 5: Inicializacao em 3 Niveis (Nuvem -> Cache Local -> Fabrica)
export async function inicializarBancoDados() {
  const achouLocal = carregarCacheLocal();

  if (!temSupabaseConfigurado()) {
    statusConexaoAtual = {
      modo: achouLocal ? 'local' : 'fabrica',
      online: false,
      ultimoSync: null,
      mensagemErro: ''
    };
    if (!achouLocal) persistirCacheLocal();
    return obterFotografiaEstado();
  }

  try {
    const [categorias, pratos, dicionario, configs, fila, historico] = await Promise.all([
      requisicaoSupabase('categorias?ativo=eq.true&order=ordem.asc,nome.asc'),
      requisicaoSupabase('pratos?ativo=eq.true&order=nome.asc'),
      requisicaoSupabase('dicionario_marca?ativo=eq.true&order=termo_digitado.asc'),
      requisicaoSupabase('configuracoes_sistema?select=*'),
      requisicaoSupabase('fila_impressao?status=in.(pendente,validado)&order=criado_em.asc'),
      requisicaoSupabase('historico_edicoes?order=criado_em.desc&limit=80')
    ]);

    if (Array.isArray(categorias) && categorias.length) {
      estadoMemoria.categorias = categorias;
    }
    if (Array.isArray(pratos)) {
      estadoMemoria.pratos = pratos;
    }
    if (Array.isArray(dicionario) && dicionario.length) {
      estadoMemoria.dicionarioMarca = dicionario;
    }
    if (Array.isArray(configs)) {
      const cfgPaleta = configs.find(c => c.chave === 'paleta_cores');
      const cfgLayout = configs.find(c => c.chave === 'layout_global');
      if (cfgPaleta && cfgPaleta.valor) {
        estadoMemoria.paletaCores = {
          ...clonarObjeto(CONFIG_PADRAO_FABRICA.paletaCores),
          ...cfgPaleta.valor
        };
      }
      if (cfgLayout && cfgLayout.valor) {
        estadoMemoria.layoutGlobal = {
          ...clonarObjeto(CONFIG_PADRAO_FABRICA.layoutGlobal),
          ...cfgLayout.valor
        };
      }
    }
    if (Array.isArray(fila)) {
      estadoMemoria.filaImpressao = fila;
    }
    if (Array.isArray(historico)) {
      estadoMemoria.historicoEdicoes = historico;
    }

    garantirCategoriaIndefinido();
    persistirCacheLocal();

    statusConexaoAtual = {
      modo: 'nuvem',
      online: true,
      ultimoSync: new Date().toISOString(),
      mensagemErro: ''
    };
  } catch (erro) {
    console.warn('Contingencia ativada (sem conexao com Supabase):', erro.message);
    statusConexaoAtual = {
      modo: achouLocal ? 'local' : 'fabrica',
      online: false,
      ultimoSync: null,
      mensagemErro: erro.message
    };
  }

  return obterFotografiaEstado();
}

export function obterFotografiaEstado() {
  return clonarObjeto(estadoMemoria);
}


// Bloco 6: Auditoria Local + Nuvem e Restauracao de Versoes
function registrarHistoricoLocal(tabelaAlvo, registroId, acao, dadosAnteriores, dadosNovos) {
  const usuario = obterConfigConexao().usuarioAtual || 'Equipe';
  const camposAlterados = [];

  if (acao === 'editar' && dadosAnteriores && dadosNovos) {
    Object.keys(dadosNovos).forEach(chave => {
      if (chave === 'atualizado_em' || chave === 'ultimo_editor') return;
      if (JSON.stringify(dadosAnteriores[chave]) !== JSON.stringify(dadosNovos[chave])) {
        camposAlterados.push(chave);
      }
    });
    if (camposAlterados.length === 0) return;
  }

  estadoMemoria.historicoEdicoes.unshift({
    id: gerarUuid(),
    tabela_alvo: tabelaAlvo,
    registro_id: String(registroId),
    acao,
    usuario,
    campos_alterados: camposAlterados,
    dados_anteriores: dadosAnteriores ? clonarObjeto(dadosAnteriores) : null,
    dados_novos: dadosNovos ? clonarObjeto(dadosNovos) : null,
    criado_em: new Date().toISOString()
  });

  if (estadoMemoria.historicoEdicoes.length > 120) {
    estadoMemoria.historicoEdicoes.length = 120;
  }
}

export function listarHistoricoEdicoes(filtroRegistroId = null) {
  if (!filtroRegistroId) return clonarObjeto(estadoMemoria.historicoEdicoes);
  return clonarObjeto(
    estadoMemoria.historicoEdicoes.filter(h => h.registro_id === String(filtroRegistroId))
  );
}

export async function restaurarVersaoHistorico(historicoId) {
  const item = estadoMemoria.historicoEdicoes.find(h => h.id === historicoId);
  if (!item) throw new Error('Registro de historico nao encontrado.');

  const snapshotAlvo = item.dados_anteriores || item.dados_novos;
  if (!snapshotAlvo) throw new Error('Esta entrada nao possui dados para restauracao.');

  if (item.tabela_alvo === 'pratos') {
    return salvarPrato({ ...snapshotAlvo, ativo: true });
  }
  if (item.tabela_alvo === 'categorias') {
    return salvarCategoria({ ...snapshotAlvo, ativo: true });
  }
  throw new Error(`Restauracao direta indisponivel para a tabela ${item.tabela_alvo}.`);
}


// Bloco 7: Operacoes de Pratos, Categorias e Dicionario da Marca
export function listarCategorias() {
  garantirCategoriaIndefinido();
  return clonarObjeto(estadoMemoria.categorias).sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99));
}

export function obterCategoriaIndefinido() {
  garantirCategoriaIndefinido();
  return clonarObjeto(estadoMemoria.categorias.find(c => c.slug === 'indefinido'));
}

export async function salvarCategoria(dados) {
  const usuario = obterConfigConexao().usuarioAtual;
  const slugGerado = dados.slug || simplificarTextoChave(dados.nome).replace(/\s+/g, '-') || gerarUuid();
  const indiceExistente = estadoMemoria.categorias.findIndex(
    c => c.id === dados.id || c.slug === slugGerado
  );

  const anterior = indiceExistente >= 0 ? clonarObjeto(estadoMemoria.categorias[indiceExistente]) : null;
  const registro = {
    id: anterior ? anterior.id : (dados.id || gerarUuid()),
    slug: anterior && anterior.slug === 'indefinido' ? 'indefinido' : slugGerado,
    nome: String(dados.nome || 'Nova Categoria').trim(),
    cor_fundo: normalizarHex(dados.cor_fundo || '#FFFFFF'),
    cor_borda: normalizarHex(dados.cor_borda || '#000000'),
    cor_texto: normalizarHex(dados.cor_texto || '#000000'),
    cor_logo: normalizarHex(dados.cor_logo || '#000000'),
    usar_cores_diferentes: Boolean(dados.usar_cores_diferentes),
    moldura_id: dados.moldura_id || 'dupla-classica',
    fonte_familia: dados.fonte_familia || 'Courgette',
    logo_id: dados.logo_id || 'padrao',
    ordem: Number.isFinite(Number(dados.ordem)) ? Number(dados.ordem) : estadoMemoria.categorias.length,
    ativo: dados.ativo !== false,
    ultimo_editor: usuario
  };

  if (indiceExistente >= 0) {
    estadoMemoria.categorias[indiceExistente] = registro;
  } else {
    estadoMemoria.categorias.push(registro);
  }

  if (!temSupabaseConfigurado()) {
    registrarHistoricoLocal('categorias', registro.id, anterior ? 'editar' : 'criar', anterior, registro);
  }
  persistirCacheLocal();

  if (temSupabaseConfigurado()) {
    try {
      const gravado = await requisicaoSupabase('categorias?on_conflict=slug', {
        method: 'POST',
        headers: { 'Prefer': 'resolution=merge-duplicates,return=representation' },
        body: registro
      });
      if (Array.isArray(gravado) && gravado[0]) {
        const idx = estadoMemoria.categorias.findIndex(c => c.slug === registro.slug);
        if (idx >= 0) estadoMemoria.categorias[idx] = gravado[0];
        persistirCacheLocal();
        return clonarObjeto(gravado[0]);
      }
    } catch (erro) {
      console.warn('Categoria salva localmente (falha ao sincronizar nuvem):', erro.message);
    }
  }

  return clonarObjeto(registro);
}

export async function excluirCategoria(categoriaId) {
  const alvo = estadoMemoria.categorias.find(c => c.id === categoriaId);
  if (!alvo || alvo.slug === 'indefinido') {
    throw new Error('A categoria Indefinido e padrao do sistema e nao pode ser excluida.');
  }

  const catIndefinido = obterCategoriaIndefinido();
  estadoMemoria.pratos.forEach(p => {
    if (p.categoria_id === categoriaId) p.categoria_id = catIndefinido.id;
  });

  estadoMemoria.categorias = estadoMemoria.categorias.filter(c => c.id !== categoriaId);
  registrarHistoricoLocal('categorias', categoriaId, 'excluir', alvo, null);
  persistirCacheLocal();

  if (temSupabaseConfigurado()) {
    try {
      await requisicaoSupabase(`categorias?id=eq.${categoriaId}`, {
        method: 'PATCH',
        body: { ativo: false, ultimo_editor: obterConfigConexao().usuarioAtual }
      });
    } catch (erro) {
      console.warn('Exclusao de categoria mantida localmente:', erro.message);
    }
  }
}

export function listarPratos() {
  return clonarObjeto(estadoMemoria.pratos)
    .filter(p => p.ativo !== false)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export async function salvarPrato(dadosPrato) {
  const usuario = obterConfigConexao().usuarioAtual;
  const nomeLimpo = String(dadosPrato.nome || '').trim();
  if (!nomeLimpo) throw new Error('O nome do prato nao pode ficar vazio.');

  const chaveBusca = simplificarTextoChave(nomeLimpo);
  const indiceExistente = estadoMemoria.pratos.findIndex(
    p => p.id === dadosPrato.id || p.nome_busca === chaveBusca
  );
  const anterior = indiceExistente >= 0 ? clonarObjeto(estadoMemoria.pratos[indiceExistente]) : null;
  const catIndef = obterCategoriaIndefinido();

  const registro = {
    id: anterior ? anterior.id : (dadosPrato.id || gerarUuid()),
    nome: nomeLimpo,
    nome_busca: chaveBusca,
    categoria_id: dadosPrato.categoria_id ?? (anterior ? anterior.categoria_id : catIndef.id),
    etiquetas_avisos: Array.isArray(dadosPrato.etiquetas_avisos)
      ? [...new Set(dadosPrato.etiquetas_avisos)]
      : (anterior ? anterior.etiquetas_avisos : []),
    observacao_padrao: String(dadosPrato.observacao_padrao ?? (anterior?.observacao_padrao || '')).trim(),
    texto_ingredientes: String(dadosPrato.texto_ingredientes ?? (anterior?.texto_ingredientes || '')).trim(),
    descricao_comercial: String(dadosPrato.descricao_comercial ?? (anterior?.descricao_comercial || '')).trim(),
    tipo_subtitulo_padrao: dadosPrato.tipo_subtitulo_padrao || anterior?.tipo_subtitulo_padrao || 'nenhum',
    eh_sub_receita: Boolean(dadosPrato.eh_sub_receita ?? anterior?.eh_sub_receita ?? false),
    pendente_ficha_tecnica: anterior ? Boolean(anterior.pendente_ficha_tecnica) : true,
    ativo: dadosPrato.ativo !== false,
    ultimo_editor: usuario
  };

  if (indiceExistente >= 0) {
    estadoMemoria.pratos[indiceExistente] = registro;
  } else {
    estadoMemoria.pratos.push(registro);
  }

  if (!temSupabaseConfigurado()) {
    registrarHistoricoLocal('pratos', registro.id, anterior ? 'editar' : 'criar', anterior, registro);
  }
  persistirCacheLocal();

  if (temSupabaseConfigurado()) {
    try {
      const gravado = await requisicaoSupabase('pratos?on_conflict=nome_busca', {
        method: 'POST',
        headers: { 'Prefer': 'resolution=merge-duplicates,return=representation' },
        body: registro
      });
      if (Array.isArray(gravado) && gravado[0]) {
        const idx = estadoMemoria.pratos.findIndex(p => p.nome_busca === chaveBusca);
        if (idx >= 0) estadoMemoria.pratos[idx] = gravado[0];
        persistirCacheLocal();
        return clonarObjeto(gravado[0]);
      }
    } catch (erro) {
      console.warn('Prato salvo localmente (aguardando conexao):', erro.message);
    }
  }

  return clonarObjeto(registro);
}

export async function excluirPrato(pratoId) {
  const alvo = estadoMemoria.pratos.find(p => p.id === pratoId);
  if (!alvo) return;

  estadoMemoria.pratos = estadoMemoria.pratos.filter(p => p.id !== pratoId);
  registrarHistoricoLocal('pratos', pratoId, 'excluir', alvo, null);
  persistirCacheLocal();

  if (temSupabaseConfigurado()) {
    try {
      await requisicaoSupabase(`pratos?id=eq.${pratoId}`, {
        method: 'PATCH',
        body: { ativo: false, ultimo_editor: obterConfigConexao().usuarioAtual }
      });
    } catch (erro) {
      console.warn('Exclusao de prato mantida localmente:', erro.message);
    }
  }
}

export function listarDicionarioMarca() {
  return clonarObjeto(estadoMemoria.dicionarioMarca);
}

export async function salvarTermoDicionario(termoDigitado, termoPadrao) {
  const digitadoLimpo = simplificarTextoChave(termoDigitado);
  const padraoLimpo = String(termoPadrao || '').trim();
  if (!digitadoLimpo || !padraoLimpo) throw new Error('Preencha o termo digitado e a grafia padrao.');

  const idx = estadoMemoria.dicionarioMarca.findIndex(
    d => simplificarTextoChave(d.termo_digitado) === digitadoLimpo
  );
  const registro = {
    id: idx >= 0 ? estadoMemoria.dicionarioMarca[idx].id : gerarUuid(),
    termo_digitado: digitadoLimpo,
    termo_padrao: padraoLimpo,
    ativo: true,
    ultimo_editor: obterConfigConexao().usuarioAtual
  };

  if (idx >= 0) {
    estadoMemoria.dicionarioMarca[idx] = registro;
  } else {
    estadoMemoria.dicionarioMarca.push(registro);
  }
  persistirCacheLocal();

  if (temSupabaseConfigurado()) {
    try {
      await requisicaoSupabase('dicionario_marca?on_conflict=termo_digitado', {
        method: 'POST',
        headers: { 'Prefer': 'resolution=merge-duplicates,return=representation' },
        body: registro
      });
    } catch (erro) {
      console.warn('Termo salvo localmente:', erro.message);
    }
  }
  return clonarObjeto(registro);
}

export async function excluirTermoDicionario(termoId) {
  estadoMemoria.dicionarioMarca = estadoMemoria.dicionarioMarca.filter(d => d.id !== termoId);
  persistirCacheLocal();
  if (temSupabaseConfigurado()) {
    try {
      await requisicaoSupabase(`dicionario_marca?id=eq.${termoId}`, { method: 'DELETE' });
    } catch (erro) {
      console.warn('Remocao de termo mantida localmente:', erro.message);
    }
  }
}


// Bloco 8: Layout Global e Historico Inteligente de Cores (4 Recentes + Nomeadas)
export function obterLayoutGlobal() {
  return clonarObjeto(estadoMemoria.layoutGlobal);
}

export async function salvarLayoutGlobal(parcialLayout) {
  estadoMemoria.layoutGlobal = {
    ...estadoMemoria.layoutGlobal,
    ...parcialLayout
  };
  persistirCacheLocal();
  await sincronizarConfigSistema('layout_global', estadoMemoria.layoutGlobal);
  return obterLayoutGlobal();
}

export function obterPaletaCores() {
  return clonarObjeto(estadoMemoria.paletaCores);
}

export function obterCoresRecentes(contexto = 'fundo') {
  const mapaRecentes = estadoMemoria.paletaCores.recentes || {};
  const padrao = ['#FFFFFF', '#000000', '#720709', '#004722'];
  const lista = Array.isArray(mapaRecentes[contexto]) ? mapaRecentes[contexto] : padrao;
  return lista.slice(0, 4).map(normalizarHex);
}

export function obterListaCompletaCoresPersonalizado(contexto = 'fundo') {
  const nomeadas = (estadoMemoria.paletaCores.nomeadas || []).map(item => ({
    hex: normalizarHex(item.hex),
    nome: item.nome,
    possuiNome: true
  }));

  const setNomeadas = new Set(nomeadas.map(n => n.hex));
  const historicoCtx = (estadoMemoria.paletaCores.historicoUso?.[contexto] || []).map(normalizarHex);

  const avulsasUsadas = [];
  historicoCtx.forEach(hex => {
    if (!setNomeadas.has(hex) && !avulsasUsadas.some(a => a.hex === hex)) {
      avulsasUsadas.push({ hex, nome: hex, possuiNome: false });
    }
  });

  // Sempre exibe primeiro as cores com nome e depois as demais utilizadas na ordem de uso
  return [...nomeadas, ...avulsasUsadas];
}

export async function registrarCorEscolhida(contexto, corHex) {
  const hex = normalizarHex(corHex);
  if (!estadoMemoria.paletaCores.recentes) estadoMemoria.paletaCores.recentes = {};
  if (!estadoMemoria.paletaCores.historicoUso) estadoMemoria.paletaCores.historicoUso = {};

  const atuaisRecentes = obterCoresRecentes(contexto).filter(c => c !== hex);
  estadoMemoria.paletaCores.recentes[contexto] = [hex, ...atuaisRecentes].slice(0, 4);

  const atualHistorico = (estadoMemoria.paletaCores.historicoUso[contexto] || [])
    .map(normalizarHex)
    .filter(c => c !== hex);
  estadoMemoria.paletaCores.historicoUso[contexto] = [hex, ...atualHistorico].slice(0, 30);

  persistirCacheLocal();
  await sincronizarConfigSistema('paleta_cores', estadoMemoria.paletaCores);
  return obterCoresRecentes(contexto);
}

export async function nomearCorPersonalizada(corHex, nomeCor) {
  const hex = normalizarHex(corHex);
  const nomeLimpo = String(nomeCor || '').trim();
  if (!nomeLimpo) throw new Error('Informe um nome para a cor.');

  if (!Array.isArray(estadoMemoria.paletaCores.nomeadas)) {
    estadoMemoria.paletaCores.nomeadas = [];
  }

  const idx = estadoMemoria.paletaCores.nomeadas.findIndex(c => normalizarHex(c.hex) === hex);
  if (idx >= 0) {
    estadoMemoria.paletaCores.nomeadas[idx].nome = nomeLimpo;
  } else {
    estadoMemoria.paletaCores.nomeadas.push({ nome: nomeLimpo, hex });
  }

  persistirCacheLocal();
  await sincronizarConfigSistema('paleta_cores', estadoMemoria.paletaCores);
  return obterPaletaCores();
}

async function sincronizarConfigSistema(chave, valor) {
  if (!temSupabaseConfigurado()) return;
  try {
    await requisicaoSupabase('configuracoes_sistema?on_conflict=chave', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: {
        chave,
        valor,
        ultimo_editor: obterConfigConexao().usuarioAtual
      }
    });
  } catch (erro) {
    console.warn(`Configuracao "${chave}" mantida localmente:`, erro.message);
  }
}


// Bloco 9: Operacoes de Banco para a Fila Acumulada de Impressao
export function listarFilaBanco(apenasPendentes = true) {
  const lista = clonarObjeto(estadoMemoria.filaImpressao);
  if (!apenasPendentes) return lista;
  return lista.filter(item => item.status === 'pendente' || item.status === 'validado');
}

export async function inserirItemFilaBanco(dadosItem) {
  const novo = {
    id: gerarUuid(),
    texto_solicitado: String(dadosItem.texto_solicitado || '').trim(),
    nome_revisado: dadosItem.nome_revisado || null,
    prato_id: dadosItem.prato_id || null,
    categoria_id: dadosItem.categoria_id || null,
    etiquetas_avisos: Array.isArray(dadosItem.etiquetas_avisos) ? dadosItem.etiquetas_avisos : [],
    observacao_extra: String(dadosItem.observacao_extra || '').trim(),
    tipo_subtitulo: dadosItem.tipo_subtitulo || 'nenhum',
    quantidade_copias: Math.max(1, Number(dadosItem.quantidade_copias) || 1),
    solicitante: String(dadosItem.solicitante || obterConfigConexao().usuarioAtual || 'Equipe').trim(),
    origem: dadosItem.origem || 'web',
    status: 'pendente',
    criado_em: new Date().toISOString()
  };

  if (!novo.texto_solicitado) throw new Error('Informe o nome do prato solicitado.');

  estadoMemoria.filaImpressao.push(novo);
  persistirCacheLocal();

  if (temSupabaseConfigurado()) {
    try {
      const gravado = await requisicaoSupabase('fila_impressao', {
        method: 'POST',
        headers: { 'Prefer': 'return=representation' },
        body: novo
      });
      if (Array.isArray(gravado) && gravado[0]) {
        const idx = estadoMemoria.filaImpressao.findIndex(f => f.id === novo.id);
        if (idx >= 0) estadoMemoria.filaImpressao[idx] = gravado[0];
        persistirCacheLocal();
        return clonarObjeto(gravado[0]);
      }
    } catch (erro) {
      console.warn('Solicitacao guardada na fila local:', erro.message);
    }
  }

  return clonarObjeto(novo);
}

export async function atualizarStatusItensFilaBanco(listaIds, novoStatus = 'impresso') {
  if (!Array.isArray(listaIds) || listaIds.length === 0) return;
  const conjunto = new Set(listaIds);
  const agora = new Date().toISOString();

  estadoMemoria.filaImpressao.forEach(item => {
    if (conjunto.has(item.id)) {
      item.status = novoStatus;
      if (novoStatus === 'impresso') item.impresso_em = agora;
    }
  });

  if (novoStatus === 'impresso' || novoStatus === 'cancelado') {
    estadoMemoria.filaImpressao = estadoMemoria.filaImpressao.filter(i => !conjunto.has(i.id));
  }
  persistirCacheLocal();

  if (temSupabaseConfigurado()) {
    try {
      const filtroIds = listaIds.map(id => `"${id}"`).join(',');
      await requisicaoSupabase(`fila_impressao?id=in.(${filtroIds})`, {
        method: 'PATCH',
        body: {
          status: novoStatus,
          ...(novoStatus === 'impresso' ? { impresso_em: agora } : {})
        }
      });
    } catch (erro) {
      console.warn('Atualizacao de status da fila mantida localmente:', erro.message);
    }
  }
}


// Bloco 10: Ponte Google Drive (Logos, Molduras, [tags]) + Fallback Local
export async function carregarAtivosExternos(opcoes = {}) {
  const cfg = obterConfigConexao();
  const resultado = {
    logos: [],
    molduras: [],
    origemDrive: false
  };

  // 1. Tenta carregar a logo local do repositorio GitHub como base garantida
  const candidatosLocais = ['./logo-matos.svg', './logo.svg', './115905.png'];
  for (const caminho of candidatosLocais) {
    try {
      const resp = await fetch(caminho, { cache: 'no-cache' });
      if (resp.ok) {
        const ehSvg = caminho.endsWith('.svg');
        if (ehSvg) {
          const textoSvg = await resp.text();
          const base64 = btoa(unescape(encodeURIComponent(textoSvg)));
          resultado.logos.push({
            id: 'padrao',
            nomeBase: 'logo-matos',
            nomeExibicao: 'Logo Matos (Padrão)',
            extensao: 'svg',
            conteudoSvg: textoSvg,
            dataUrl: `data:image/svg+xml;base64,${base64}`
          });
        } else {
          const blob = await resp.blob();
          const dataUrl = await converterBlobParaDataUrl(blob);
          resultado.logos.push({
            id: 'padrao',
            nomeBase: 'logo-matos',
            nomeExibicao: 'Logo Matos (Padrão)',
            extensao: 'png',
            conteudoSvg: null,
            dataUrl
          });
        }
        break;
      }
    } catch {
      // Ignora caso o arquivo local nao exista
    }
  }

  // 2. Consulta a Ponte do Google Drive no Workspace (caso configurada)
  if (cfg.urlPonteDrive) {
    try {
      const params = new URLSearchParams({
        acao: 'listar',
        tipo: 'todos',
        incluirConteudo: 'sim'
      });
      if (opcoes.tag) params.set('tag', opcoes.tag);
      if (opcoes.incluirPadrao) params.set('incluirPadrao', 'sim');

      const respDrive = await fetch(`${cfg.urlPonteDrive}?${params.toString()}`);
      const jsonDrive = await respDrive.json();

      if (jsonDrive && jsonDrive.sucesso) {
        resultado.origemDrive = true;
        const logosAgrupadas = priorizarFormatosPorNomeBase(jsonDrive.logos || [], ['svg', 'png', 'webp', 'jpg', 'jpeg']);
        logosAgrupadas.forEach(logoDrive => {
          resultado.logos.push(logoDrive);
        });
        resultado.molduras = priorizarFormatosPorNomeBase(jsonDrive.molduras || [], ['svg', 'png', 'webp', 'jpg', 'jpeg']);
        try {
          localStorage.setItem(CHAVES_STORAGE.ativosCache, JSON.stringify({
            logos: logosAgrupadas,
            molduras: resultado.molduras
          }));
        } catch {
          // Cache opcional caso exceda cota do navegador
        }
      }
    } catch (erro) {
      console.warn('Falha ao consultar Ponte do Google Drive, tentando cache local:', erro.message);
      try {
        const cacheSalvo = JSON.parse(localStorage.getItem(CHAVES_STORAGE.ativosCache) || 'null');
        if (cacheSalvo) {
          resultado.logos.push(...(cacheSalvo.logos || []));
          resultado.molduras = cacheSalvo.molduras || [];
        }
      } catch {
        // Segue apenas com ativos locais
      }
    }
  }

  return resultado;
}

export async function carregarArquivoDriveSobDemanda(idArquivo) {
  const cfg = obterConfigConexao();
  if (!cfg.urlPonteDrive || !idArquivo) return null;
  const resp = await fetch(`${cfg.urlPonteDrive}?acao=arquivo&id=${encodeURIComponent(idArquivo)}`);
  const json = await resp.json();
  return json && json.sucesso ? json.arquivo : null;
}

function priorizarFormatosPorNomeBase(listaArquivos, ordemPreferencia) {
  const grupos = new Map();
  listaArquivos.forEach(arq => {
    const chave = `${arq.subpasta || ''}/${arq.nomeBase}`;
    const atual = grupos.get(chave);
    if (!atual) {
      grupos.set(chave, arq);
      return;
    }
    const pesoNovo = ordemPreferencia.indexOf(arq.extensao);
    const pesoAtual = ordemPreferencia.indexOf(atual.extensao);
    if (pesoNovo !== -1 && (pesoAtual === -1 || pesoNovo < pesoAtual)) {
      grupos.set(chave, arq);
    }
  });
  return Array.from(grupos.values());
}

function converterBlobParaDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.onerror = reject;
    leitor.readAsDataURL(blob);
  });
}


// Bloco 11: Backup Manual em Arquivo JSON (Exportacao e Importacao)
export function exportarBackupJson() {
  return JSON.stringify({
    versao: '2.0',
    exportadoEm: new Date().toISOString(),
    dados: estadoMemoria
  }, null, 2);
}

export function importarBackupJson(textoJson) {
  const lido = JSON.parse(textoJson);
  const fonte = lido.dados || lido;
  if (!Array.isArray(fonte.pratos) || !Array.isArray(fonte.categorias)) {
    throw new Error('Arquivo JSON invalido para o ecossistema Matos.');
  }
  estadoMemoria = {
    ...clonarObjeto(CONFIG_PADRAO_FABRICA),
    ...fonte
  };
  garantirCategoriaIndefinido();
  persistirCacheLocal();
  return obterFotografiaEstado();
}