/**
 * ============================================================================
 * MODULO: painel-controle.js
 * Aplicacao: Gerador de Plaquinhas de Buffet - Matos Restaurante
 * Funcao: Orquestracao das 3 etapas independentes, tela rapida mobile da fila,
 *         seletores de cor estilo Canva, editor de categorias e configuracoes.
 * ============================================================================
 */

import {
  normalizarHex,
  obterConfigConexao,
  salvarConfigConexao,
  obterStatusConexao,
  inicializarBancoDados,
  listarHistoricoEdicoes,
  restaurarVersaoHistorico,
  listarCategorias,
  obterCategoriaIndefinido,
  salvarCategoria,
  excluirCategoria,
  listarPratos,
  salvarPrato,
  excluirPrato,
  listarDicionarioMarca,
  salvarTermoDicionario,
  excluirTermoDicionario,
  obterLayoutGlobal,
  salvarLayoutGlobal,
  obterCoresRecentes,
  obterListaCompletaCoresPersonalizado,
  registrarCorEscolhida,
  nomearCorPersonalizada,
  carregarAtivosExternos,
  carregarArquivoDriveSobDemanda,
  exportarBackupJson,
  importarBackupJson
} from './banco-dados.js';

import {
  gerarOpcoesListaSuspensa
} from './corretor-ortografico.js';

import {
  calcularGeometriaFolhaA4,
  obterResumoOcupacaoFila,
  enviarSolicitacaoRapida,
  enviarLoteParaFila,
  cancelarItemDaFila,
  limparTodaFilaPendente,
  concluirImpressaoDaFila,
  criarSessaoRevisao,
  reavaliarExistenciaNoCatalogo
} from './fila-impressao.js';

import {
  CATALOGO_ETIQUETAS_AVISOS,
  POSICOES_LOGO,
  registrarAtivosCarregados,
  adicionarLogoUploadLocal,
  adicionarMolduraUploadLocal,
  adicionarFonteUploadLocal,
  carregarFontesSubpastaGithub,
  listarLogosDisponiveis,
  listarMoldurasDisponiveis,
  listarFontesDisponiveis,
  desenharCardPlaquinha2D,
  desenharMockupPlaquinha3D,
  gerarCanvasesFolhasA4,
  baixarPdfFolhasA4
} from './motor-grafico.js';


// Bloco 1: Combinacoes Rapidas da Marca e Estado da Sessao de Interface
const COMBINACOES_RAPIDAS_MARCA = [
  { nome: 'Clássico Matos', corFundo: '#FFFFFF', corTexto: '#000000', corBorda: '#000000', corLogo: '#000000', separadas: false },
  { nome: 'Vermelho + Dourado', corFundo: '#720709', corTexto: '#FFFFFF', corBorda: '#D4AF37', corLogo: '#D4AF37', separadas: true },
  { nome: 'Branco + Vermelho', corFundo: '#FFFFFF', corTexto: '#000000', corBorda: '#720709', corLogo: '#720709', separadas: true },
  { nome: 'Verde Matos', corFundo: '#004722', corTexto: '#FFFFFF', corBorda: '#FFFFFF', corLogo: '#FFFFFF', separadas: false },
  { nome: 'Preto Premium', corFundo: '#000000', corTexto: '#FFFFFF', corBorda: '#D4AF37', corLogo: '#FFFFFF', separadas: true },
  { nome: 'Tropicana', corFundo: '#5A3558', corTexto: '#FFFFFF', corBorda: '#F2CD52', corLogo: '#F2CD52', separadas: true }
];

const estadoUi = {
  modoOperacao: 'impressao', // 'solicitar' | 'impressao'
  etapaAtual: 1,
  sessaoRevisao: [],
  ocultarEtiquetasImpressao: false,
  rascunhoLayout: null,
  coresEscolhidasRascunhoLayout: {},
  categoriasRascunho: [],
  categoriaEditandoId: null,
  coresEscolhidasRascunhoCat: {},
  alvoSelecaoLogo: 'layout', // 'layout' | 'categoria'
  contextoPickerCor: null,   // { escopo, campo, contextoHistorico, valorInicial }
  corTemporariaPicker: '#720709'
};

const el = id => document.getElementById(id);

function escaparHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function exibirNotificacao(mensagem) {
  const container = el('container-notificacoes');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'toast-aviso';
  toast.textContent = mensagem;
  container.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 3200);
}


// Bloco 2: Inicializacao Geral do Aplicativo e Sincronizacao de Ativos
async function iniciarAplicacao() {
  vincularEventosGlobais();

  await inicializarBancoDados();
  atualizarIndicadorConexao();

  const cfgConexao = obterConfigConexao();
  if (cfgConexao.usuarioAtual) {
    el('input-rapido-solicitante').value = cfgConexao.usuarioAtual;
  }

  // Carrega logos/molduras (local + Google Drive) e fontes da subpasta /fonte
  await sincronizarAtivosVisuais();

  // Permite abrir direto na tela mobile de solicitacao via ?modo=solicitar
  const paramsUrl = new URLSearchParams(window.location.search);
  if (paramsUrl.get('modo') === 'solicitar') {
    alternarModoOperacao('solicitar');
  } else {
    alternarModoOperacao('impressao');
    navegarParaEtapa(1);
  }

  atualizarPainelFilaInterface();
}

async function sincronizarAtivosVisuais() {
  try {
    const cfg = obterConfigConexao();
    const [ativos, _fontes] = await Promise.all([
      carregarAtivosExternos(),
      carregarFontesSubpastaGithub(cfg.repoGithub)
    ]);
    await registrarAtivosCarregados(ativos);
  } catch (erro) {
    console.warn('Aviso ao carregar ativos visuais:', erro);
  }
}

function atualizarIndicadorConexao() {
  const status = obterStatusConexao();
  const badge = el('indicador-conexao');
  if (!badge) return;

  if (status.modo === 'nuvem' && status.online) {
    badge.textContent = 'Supabase Conectado';
    badge.className = 'status-conexao status-nuvem';
  } else if (status.modo === 'local') {
    badge.textContent = 'Memória Local';
    badge.className = 'status-conexao status-local';
  } else {
    badge.textContent = 'Padrão Local';
    badge.className = 'status-conexao status-local';
  }
}


// Bloco 3: Navegacao entre Modo Solicitacao Mobile e as 3 Paginas de Impressao
function alternarModoOperacao(modo) {
  estadoUi.modoOperacao = modo === 'solicitar' ? 'solicitar' : 'impressao';
  const ehSolicitar = estadoUi.modoOperacao === 'solicitar';

  el('btn-modo-solicitar').classList.toggle('ativo', ehSolicitar);
  el('btn-modo-solicitar').setAttribute('aria-selected', String(ehSolicitar));
  el('btn-modo-impressao').classList.toggle('ativo', !ehSolicitar);
  el('btn-modo-impressao').setAttribute('aria-selected', String(!ehSolicitar));

  el('barra-etapas-impressao').classList.toggle('oculto', ehSolicitar);
  el('tela-solicitacao-rapida').classList.toggle('oculto', !ehSolicitar);

  if (ehSolicitar) {
    el('tela-etapa-1').classList.add('oculto');
    el('tela-etapa-2').classList.add('oculto');
    el('tela-etapa-3').classList.add('oculto');
    atualizarPainelFilaInterface();
  } else {
    navegarParaEtapa(estadoUi.etapaAtual);
  }
}

function navegarParaEtapa(numeroEtapa) {
  estadoUi.etapaAtual = numeroEtapa;

  el('tela-solicitacao-rapida').classList.add('oculto');
  el('tela-etapa-1').classList.toggle('oculto', numeroEtapa !== 1);
  el('tela-etapa-2').classList.toggle('oculto', numeroEtapa !== 2);
  el('tela-etapa-3').classList.toggle('oculto', numeroEtapa !== 3);

  const temSessao = estadoUi.sessaoRevisao.length > 0;
  const todosValidados = temSessao && estadoUi.sessaoRevisao.every(i => i.validado);

  const nav1 = el('passo-nav-1');
  const nav2 = el('passo-nav-2');
  const nav3 = el('passo-nav-3');

  nav2.disabled = !temSessao;
  nav3.disabled = !todosValidados;

  [nav1, nav2, nav3].forEach((botao, idx) => {
    const passo = idx + 1;
    botao.classList.toggle('ativo', passo === numeroEtapa);
    botao.classList.toggle('concluido', passo < numeroEtapa);
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (numeroEtapa === 1) {
    atualizarPainelFilaInterface();
  } else if (numeroEtapa === 2) {
    renderizarListaCardsRevisao();
  } else if (numeroEtapa === 3) {
    prepararTelaEtapa3();
  }
}


// Bloco 4: Tela Rapida de Solicitacao e Fila Acumulada (Etapa 1)
function atualizarPainelFilaInterface() {
  const layout = obterLayoutGlobal();
  const resumo = obterResumoOcupacaoFila(layout);

  // Contador no topo
  const badgeTopo = el('badge-contador-fila-topo');
  badgeTopo.textContent = String(resumo.totalPlaquinhas);
  badgeTopo.classList.toggle('oculto', resumo.totalPlaquinhas === 0);

  const orientacaoTexto = resumo.geometria.orientacao === 'paisagem' ? 'Paisagem' : 'Retrato';
  const detalheCapacidade = `${resumo.capacidadePorFolha} por folha A4 (${orientacaoTexto})`;

  // Medidor na Tela Rapida Mobile
  el('medidor-fila-rapida-texto').textContent =
    `${resumo.totalPlaquinhas} de ${resumo.capacidadePorFolha} plaquinhas na fila`;
  el('medidor-fila-rapida-detalhe').textContent = resumo.faltamParaFecharFolha === 0
    ? 'Folha A4 fechada!'
    : `Faltam ${resumo.faltamParaFecharFolha} p/ fechar folha (${detalheCapacidade})`;
  el('medidor-fila-rapida-barra').style.width = `${resumo.percentualFolhaAtual}%`;

  const containerRapido = el('lista-itens-fila-rapida');
  if (resumo.itens.length === 0) {
    containerRapido.innerHTML = '<p class="texto-suave pequeno">Nenhuma solicitação aguardando na fila.</p>';
  } else {
    containerRapido.innerHTML = resumo.itens.map(item => `
      <div class="linha-item-fila">
        <div>
          <strong>${item.quantidade_copias > 1 ? `${item.quantidade_copias}x ` : ''}${escaparHtml(item.nome_revisado || item.texto_solicitado)}</strong>
          <span class="texto-suave pequeno"> • ${escaparHtml(item.solicitante || 'Equipe')}</span>
        </div>
        <button type="button" class="botao-texto-perigo pequeno" data-remover-fila="${escaparHtml(item.id)}">Remover</button>
      </div>
    `).join('');
  }

  // Medidor e chips na Etapa 1
  el('texto-ocupacao-folha-etapa1').textContent =
    `${resumo.totalPlaquinhas} plaquinha(s) acumulada(s) • Capacidade atual: ${detalheCapacidade}`;
  el('percentual-ocupacao-folha-etapa1').textContent = `${resumo.percentualFolhaAtual}% da folha`;
  el('barra-ocupacao-folha-etapa1').style.width = `${resumo.percentualFolhaAtual}%`;

  const containerChips = el('lista-resumo-fila-etapa1');
  if (resumo.itens.length === 0) {
    containerChips.innerHTML = '<span class="texto-suave pequeno">Fila vazia no momento. Você pode digitar pratos abaixo.</span>';
  } else {
    containerChips.innerHTML = resumo.itens.map(item => `
      <span class="chip-item-fila">
        ${item.quantidade_copias > 1 ? `<strong>${item.quantidade_copias}x</strong>` : ''}
        ${escaparHtml(item.nome_revisado || item.texto_solicitado)}
        <button type="button" title="Remover da fila" data-remover-fila="${escaparHtml(item.id)}">✕</button>
      </span>
    `).join('');
  }
}

async function tratarEnvioSolicitacaoRapida(evento) {
  evento.preventDefault();
  const campoPrato = el('input-rapido-prato');
  const campoCopias = el('input-rapido-copias');
  const campoSolicitante = el('input-rapido-solicitante');
  const campoObs = el('input-rapido-observacao');

  try {
    const criado = await enviarSolicitacaoRapida({
      textoPrato: campoPrato.value,
      quantidadeCopias: campoCopias.value,
      solicitante: campoSolicitante.value || 'Equipe',
      observacaoExtra: campoObs.value
    });

    campoPrato.value = '';
    campoCopias.value = '1';
    campoObs.value = '';
    campoPrato.focus();

    atualizarPainelFilaInterface();
    exibirNotificacao(`"${criado.nome_revisado || criado.texto_solicitado}" enviado para a fila!`);
  } catch (erro) {
    exibirNotificacao(erro.message);
  }
}

function preencherExemploComErros() {
  el('textarea-lista-pratos').value = [
    'lasanha de frango',
    'estrogonofe de camarao',
    'file a parmegiana',
    'risoto ao funghi',
    'escondidinho de carne seca',
    'mussarela de bufala com rucula'
  ].join('\n');
}

function iniciarRevisaoEtapa2() {
  try {
    const textoListaManual = el('textarea-lista-pratos').value;
    const incluirFilaAcumulada = el('chk-incluir-fila-acumulada').checked;

    estadoUi.sessaoRevisao = criarSessaoRevisao({
      textoListaManual,
      incluirFilaAcumulada
    });

    navegarParaEtapa(2);
  } catch (erro) {
    exibirNotificacao(erro.message);
  }
}


// Bloco 5: Etapa 2 — Revisao, Lista Suspensa Editavel, Categorias, Avisos e Validacao
function renderizarListaCardsRevisao() {
  const container = el('lista-cards-revisao');
  const categorias = listarCategorias();

  container.innerHTML = estadoUi.sessaoRevisao.map((item, idx) =>
    gerarHtmlCardRevisao(item, idx, categorias)
  ).join('');

  atualizarBarraProgressoValidacao();
}

function gerarHtmlCardRevisao(item, indice, categorias) {
  const opcoesCategoria = categorias.map(cat => `
    <option value="${escaparHtml(cat.id)}" ${cat.id === item.categoria_id ? 'selected' : ''}>
      ${escaparHtml(cat.nome)}
    </option>
  `).join('');

  const selosStatus = [];
  if (item.foiCorrigidoAutomaticamente) {
    selosStatus.push(`<span class="selo-status-revisao corrigido">Corrigido de: "${escaparHtml(item.nomeInputInicial)}"</span>`);
  }
  if (item.jaExisteNoCatalogo) {
    selosStatus.push('<span class="selo-status-revisao catalogo">Já no catálogo</span>');
  } else {
    selosStatus.push('<span class="selo-status-revisao">Prato novo</span>');
  }
  if (item.validado) {
    const textoModo = item.modoValidacao === 'apenas-documento' ? 'Validado só neste PDF' : 'Validado';
    selosStatus.push(`<span class="selo-status-revisao ok">✓ ${textoModo}</span>`);
  }

  const chipsAvisos = (item.etiquetas_avisos || []).map(idAviso => {
    const info = CATALOGO_ETIQUETAS_AVISOS.find(e => e.id === idAviso);
    if (!info) return '';
    return `<span class="chip-carimbo" style="color:${info.cor}">${escaparHtml(info.rotulo)}</span>`;
  }).join('');

  const checksMenuAvisos = CATALOGO_ETIQUETAS_AVISOS.map(aviso => {
    const marcado = (item.etiquetas_avisos || []).includes(aviso.id) ? 'checked' : '';
    return `
      <label class="rotulo-checkbox">
        <input type="checkbox" data-acao="toggle-etiqueta-item" data-id="${item.itemSessaoId}" value="${aviso.id}" ${marcado}>
        <span style="color:${aviso.cor};font-weight:700;font-size:0.78rem;">${escaparHtml(aviso.rotulo)}</span>
      </label>
    `;
  }).join('');

  let campoTextoSubtituloHtml = '';
  if (item.tipo_subtitulo === 'observacao') {
    campoTextoSubtituloHtml = `
      <div class="campo-grupo" style="margin-top:10px;">
        <label>Observação impressa na plaquinha</label>
        <input type="text" class="campo-texto pequeno" maxlength="65" data-acao="editar-subtitulo-texto" data-campo="observacao_padrao" data-id="${item.itemSessaoId}" value="${escaparHtml(item.observacao_padrao)}" placeholder="Ex: Sem pimenta / Molho à parte">
      </div>
    `;
  } else if (item.tipo_subtitulo === 'ingredientes') {
    campoTextoSubtituloHtml = `
      <div class="campo-grupo" style="margin-top:10px;">
        <label>Bloco de ingredientes (editável)</label>
        <input type="text" class="campo-texto pequeno" maxlength="95" data-acao="editar-subtitulo-texto" data-campo="texto_ingredientes" data-id="${item.itemSessaoId}" value="${escaparHtml(item.texto_ingredientes)}" placeholder="Ex: Arroz arbóreo, funghi, manteiga e parmesão">
      </div>
    `;
  } else if (item.tipo_subtitulo === 'descricao') {
    campoTextoSubtituloHtml = `
      <div class="campo-grupo" style="margin-top:10px;">
        <label>Descrição comercial do prato</label>
        <input type="text" class="campo-texto pequeno" maxlength="95" data-acao="editar-subtitulo-texto" data-campo="descricao_comercial" data-id="${item.itemSessaoId}" value="${escaparHtml(item.descricao_comercial)}" placeholder="Ex: Risotto cremoso preparado com funghi selecionado">
      </div>
    `;
  }

  // Regra condicional de botoes: Reimpressao do catalogo vs Prato novo
  const botoesValidacaoHtml = item.jaExisteNoCatalogo
    ? `
      <div class="pilha-botoes-validacao">
        <button type="button" class="botao-primario pequeno" data-acao="validar-salvar" data-id="${item.itemSessaoId}">
          💾 Validar e salvar
        </button>
        <button type="button" class="botao-apenas-documento" data-acao="validar-apenas-doc" data-id="${item.itemSessaoId}">
          Validar apenas neste documento
        </button>
      </div>
    `
    : `
      <div class="pilha-botoes-validacao">
        <button type="button" class="botao-primario pequeno" data-acao="validar-salvar" data-id="${item.itemSessaoId}">
          ✓ Validar
        </button>
      </div>
    `;

  return `
    <article id="card-revisao-${item.itemSessaoId}" class="card-revisao-prato ${item.validado ? 'validado' : ''}" data-item-id="${item.itemSessaoId}">
      <div class="topo-card-revisao">
        <div class="badges-origem-prato">
          <strong>#${indice + 1}</strong>
          ${selosStatus.join('')}
        </div>
        <button type="button" class="botao-texto-perigo pequeno" data-acao="remover-item-revisao" data-id="${item.itemSessaoId}">
          Excluir da lista
        </button>
      </div>

      <div class="campo-grupo caixa-combobox">
        <label>Nome do prato na plaquinha (máx. 48 caracteres)</label>
        <input
          type="text"
          class="campo-texto grande input-nome-revisao"
          maxlength="48"
          autocomplete="off"
          data-id="${item.itemSessaoId}"
          value="${escaparHtml(item.nomeFinal)}"
        >
        <div id="dropdown-pratos-${item.itemSessaoId}" class="lista-suspensa-pratos oculto"></div>
      </div>

      <div class="grade-controles-revisao">
        <div class="campo-grupo">
          <label>Categoria (não impressa)</label>
          <select class="campo-select pequeno" data-acao="mudar-categoria-item" data-id="${item.itemSessaoId}">
            ${opcoesCategoria}
          </select>
        </div>

        <div class="campo-grupo">
          <label>Cópias</label>
          <input type="number" class="campo-texto pequeno" min="1" max="50" data-acao="mudar-copias-item" data-id="${item.itemSessaoId}" value="${item.quantidade_copias}">
        </div>

        <div class="campo-grupo caixa-menu-etiquetas">
          <label>Avisos alergênicos</label>
          <button type="button" class="botao-secundario pequeno botao-abrir-etiquetas" data-acao="abrir-menu-etiquetas" data-id="${item.itemSessaoId}">
            <span>Etiquetas de Avisos (${(item.etiquetas_avisos || []).length})</span>
            <span>▾</span>
          </button>
          <div id="menu-etiquetas-${item.itemSessaoId}" class="menu-etiquetas-suspenso oculto">
            ${checksMenuAvisos}
          </div>
        </div>
      </div>

      ${chipsAvisos ? `<div class="chips-etiquetas-ativas">${chipsAvisos}</div>` : ''}

      <div class="rodape-card-revisao">
        <div class="campo-grupo" style="min-width:210px;">
          <label>Linha extra abaixo do nome</label>
          <select class="campo-select pequeno" data-acao="mudar-tipo-subtitulo" data-id="${item.itemSessaoId}">
            <option value="nenhum" ${item.tipo_subtitulo === 'nenhum' ? 'selected' : ''}>Nenhum texto extra</option>
            <option value="observacao" ${item.tipo_subtitulo === 'observacao' ? 'selected' : ''}>Observação manual</option>
            <option value="ingredientes" ${item.tipo_subtitulo === 'ingredientes' ? 'selected' : ''}>Bloco de ingredientes</option>
            <option value="descricao" ${item.tipo_subtitulo === 'descricao' ? 'selected' : ''}>Descrição do prato</option>
          </select>
        </div>

        ${botoesValidacaoHtml}
      </div>

      ${campoTextoSubtituloHtml}
    </article>
  `;
}

function reRenderizarCardUnicoRevisao(itemSessaoId) {
  const idx = estadoUi.sessaoRevisao.findIndex(i => i.itemSessaoId === itemSessaoId);
  if (idx < 0) return;
  const elAtual = el(`card-revisao-${itemSessaoId}`);
  if (!elAtual) return;

  const categorias = listarCategorias();
  const wrapper = document.createElement('div');
  wrapper.innerHTML = gerarHtmlCardRevisao(estadoUi.sessaoRevisao[idx], idx, categorias).trim();
  elAtual.replaceWith(wrapper.firstElementChild);
  atualizarBarraProgressoValidacao();
}

function abrirListaSuspensaCombobox(itemSessaoId) {
  const item = estadoUi.sessaoRevisao.find(i => i.itemSessaoId === itemSessaoId);
  const dropdown = el(`dropdown-pratos-${itemSessaoId}`);
  if (!item || !dropdown) return;

  fecharMenusSuspensosAbertos(dropdown);

  const opcoes = gerarOpcoesListaSuspensa({
    textoCampoAtual: item.nomeFinal,
    textoInputInicial: item.nomeInputInicial,
    nomeCorrigidoInicial: item.nomeSugeridoCorretor,
    foiCorrigidoInicialmente: item.foiCorrigidoAutomaticamente,
    listaPratos: listarPratos()
  });

  dropdown.innerHTML = opcoes.map((op, i) => `
    <button
      type="button"
      class="item-lista-suspensa ${op.tipo === 'adicionar-banco' ? 'opcao-adicionar-banco' : ''}"
      data-acao="escolher-opcao-combobox"
      data-id="${itemSessaoId}"
      data-indice-opcao="${i}"
    >
      <span>${op.tipo === 'adicionar-banco' ? '➕ ' : ''}${escaparHtml(op.rotulo)}</span>
      <span class="texto-suave pequeno">${op.tipo === 'adicionar-banco' ? 'Novo' : 'Catálogo'}</span>
    </button>
  `).join('');

  dropdown.dataset.opcoesCache = JSON.stringify(opcoes);
  dropdown.classList.remove('oculto');
}

async function selecionarOpcaoCombobox(itemSessaoId, indiceOpcao) {
  const item = estadoUi.sessaoRevisao.find(i => i.itemSessaoId === itemSessaoId);
  const dropdown = el(`dropdown-pratos-${itemSessaoId}`);
  if (!item || !dropdown) return;

  const opcoes = JSON.parse(dropdown.dataset.opcoesCache || '[]');
  const escolhida = opcoes[indiceOpcao];
  if (!escolhida) return;

  if (escolhida.tipo === 'adicionar-banco') {
    item.nomeFinal = escolhida.valorNome;
    const salvo = await salvarPrato({
      nome: item.nomeFinal,
      categoria_id: item.categoria_id,
      etiquetas_avisos: item.etiquetas_avisos,
      observacao_padrao: item.observacao_padrao,
      texto_ingredientes: item.texto_ingredientes,
      descricao_comercial: item.descricao_comercial,
      tipo_subtitulo_padrao: item.tipo_subtitulo
    });
    item.pratoCatalogoId = salvo.id;
    item.jaExisteNoCatalogo = true;
    exibirNotificacao(`"${salvo.nome}" adicionado ao banco de dados!`);
  } else if (escolhida.prato) {
    const p = escolhida.prato;
    item.nomeFinal = p.nome;
    item.pratoCatalogoId = p.id;
    item.jaExisteNoCatalogo = true;
    item.categoria_id = p.categoria_id || obterCategoriaIndefinido().id;
    item.etiquetas_avisos = [...(p.etiquetas_avisos || [])];
    item.observacao_padrao = p.observacao_padrao || item.observacao_padrao;
    item.texto_ingredientes = p.texto_ingredientes || '';
    item.descricao_comercial = p.descricao_comercial || '';
    item.tipo_subtitulo = p.tipo_subtitulo_padrao || item.tipo_subtitulo;
  }

  dropdown.classList.add('oculto');
  reRenderizarCardUnicoRevisao(itemSessaoId);
}

async function validarItemRevisao(itemSessaoId, salvarNoBanco = true) {
  const idx = estadoUi.sessaoRevisao.findIndex(i => i.itemSessaoId === itemSessaoId);
  if (idx < 0) return;

  const item = estadoUi.sessaoRevisao[idx];
  const nomeLimpo = String(item.nomeFinal || '').trim();
  if (!nomeLimpo) {
    exibirNotificacao('O nome do prato não pode ficar em branco.');
    return;
  }

  if (salvarNoBanco) {
    const gravado = await salvarPrato({
      id: item.pratoCatalogoId || undefined,
      nome: nomeLimpo,
      categoria_id: item.categoria_id,
      etiquetas_avisos: item.etiquetas_avisos,
      observacao_padrao: item.observacao_padrao,
      texto_ingredientes: item.texto_ingredientes,
      descricao_comercial: item.descricao_comercial,
      tipo_subtitulo_padrao: item.tipo_subtitulo
    });
    item.pratoCatalogoId = gravado.id;
    item.jaExisteNoCatalogo = true;
    item.modoValidacao = 'salvo-catalogo';
  } else {
    item.modoValidacao = 'apenas-documento';
  }

  item.validado = true;
  reRenderizarCardUnicoRevisao(itemSessaoId);

  // Verifica se todos os pratos da lista foram validados
  const todosValidados = estadoUi.sessaoRevisao.every(i => i.validado);
  if (todosValidados) {
    exibirNotificacao('Todos os pratos validados! Abrindo formatação...');
    setTimeout(() => {
      if (estadoUi.etapaAtual === 2) {
        navegarParaEtapa(3);
      }
    }, 550);
    return;
  }

  // Rola automaticamente para o proximo prato pendente de validacao
  const proximoPendente =
    estadoUi.sessaoRevisao.slice(idx + 1).find(i => !i.validado) ||
    estadoUi.sessaoRevisao.find(i => !i.validado);

  if (proximoPendente) {
    const cardAlvo = el(`card-revisao-${proximoPendente.itemSessaoId}`);
    if (cardAlvo) {
      cardAlvo.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
}

function atualizarBarraProgressoValidacao() {
  const total = estadoUi.sessaoRevisao.length;
  const validados = estadoUi.sessaoRevisao.filter(i => i.validado).length;

  el('contador-progresso-validacao').textContent = `${validados} de ${total} validados`;
  const concluido = total > 0 && validados === total;
  el('btn-avancar-etapa-3').disabled = !concluido;
  el('passo-nav-3').disabled = !concluido;
}


// Bloco 6: Etapa 3 — Seletor Padrao Unico vs Categorias, Previa A4 e PDF 300 DPI
function prepararTelaEtapa3() {
  const layout = obterLayoutGlobal();
  const usarCategorias = layout.modoEstilo === 'categorias';

  el('aba-modo-padrao-unico').classList.toggle('ativo', !usarCategorias);
  el('aba-modo-padrao-unico').setAttribute('aria-selected', String(!usarCategorias));
  el('aba-modo-categorias').classList.toggle('ativo', usarCategorias);
  el('aba-modo-categorias').setAttribute('aria-selected', String(usarCategorias));

  // Botao Editar Categorias fica acinzentado/desabilitado quando Padrao Unico esta ativo
  el('btn-abrir-modal-categorias').disabled = !usarCategorias;

  el('chk-retirar-etiquetas-impressao').checked = estadoUi.ocultarEtiquetasImpressao;
  renderizarPreviaFolhasA4();
}

async function alternarModoEstiloEtapa3(novoModo) {
  await salvarLayoutGlobal({ modoEstilo: novoModo });
  prepararTelaEtapa3();
}

function obterItensProntosParaImpressao() {
  const validados = estadoUi.sessaoRevisao.filter(i => i.validado);
  return validados.length > 0 ? validados : estadoUi.sessaoRevisao;
}

function renderizarPreviaFolhasA4() {
  const itens = obterItensProntosParaImpressao();
  const layout = obterLayoutGlobal();
  const categorias = listarCategorias();

  const { folhas, geometria } = gerarCanvasesFolhasA4(itens, {
    layoutGlobal: layout,
    categorias,
    ocultarEtiquetasImpressao: estadoUi.ocultarEtiquetasImpressao,
    escalaQualidade: 0.42 // Leve para visualizacao fluida em tela
  });

  const orientacaoTxt = geometria.orientacao === 'paisagem' ? 'Paisagem' : 'Retrato';
  el('resumo-geometria-impressao').textContent =
    `${geometria.larguraCardCm.toFixed(1).replace('.', ',')} × ${geometria.alturaFrenteCardCm.toFixed(1).replace('.', ',')} cm • ` +
    `${geometria.colunas}×${geometria.linhas} (${geometria.capacidadePorFolha}/folha) • ${orientacaoTxt} • ${folhas.length} folha(s) A4`;

  const palco = el('container-previa-folhas-a4');
  palco.innerHTML = '';

  folhas.forEach((canvasFolha, i) => {
    const envoltorio = document.createElement('div');
    envoltorio.className = 'envoltorio-folha-a4';
    envoltorio.title = `Folha A4 ${i + 1} de ${folhas.length}`;
    envoltorio.appendChild(canvasFolha);
    palco.appendChild(envoltorio);
  });
}

async function executarDownloadPdf300Dpi() {
  const botao = el('btn-baixar-pdf-a4');
  const textoOriginal = botao.textContent;
  botao.disabled = true;
  botao.textContent = 'Gerando PDF 300 DPI...';

  try {
    const itens = obterItensProntosParaImpressao();
    const layout = obterLayoutGlobal();
    const categorias = listarCategorias();

    const info = await baixarPdfFolhasA4(itens, {
      layoutGlobal: layout,
      categorias,
      ocultarEtiquetasImpressao: estadoUi.ocultarEtiquetasImpressao
    });

    const idsFilaConcluidos = itens.map(i => i.filaId).filter(Boolean);
    if (idsFilaConcluidos.length > 0) {
      await concluirImpressaoDaFila(idsFilaConcluidos);
      atualizarPainelFilaInterface();
    }

    exibirNotificacao(`PDF baixado com sucesso (${info.totalFolhas} folha(s) A4)!`);
  } catch (erro) {
    exibirNotificacao(`Erro ao gerar PDF: ${erro.message}`);
  } finally {
    botao.disabled = false;
    botao.textContent = textoOriginal;
  }
}

async function executarImpressaoDiretaNavegador() {
  const itens = obterItensProntosParaImpressao();
  const layout = obterLayoutGlobal();
  const categorias = listarCategorias();

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const { folhas } = gerarCanvasesFolhasA4(itens, {
    layoutGlobal: layout,
    categorias,
    ocultarEtiquetasImpressao: estadoUi.ocultarEtiquetasImpressao,
    escalaQualidade: 1
  });

  const areaImpressao = el('area-impressao-direta');
  areaImpressao.innerHTML = '';

  folhas.forEach(canvas => {
    const img = document.createElement('img');
    img.className = 'pagina-impressao-a4';
    img.src = canvas.toDataURL('image/png');
    areaImpressao.appendChild(img);
  });

  setTimeout(() => {
    window.print();
  }, 180);
}


// Bloco 7: Modal Configurar Layout e Cores (Canva Circles + Card 2D + Mockup 3D)
function abrirModalConfigurarLayout() {
  estadoUi.rascunhoLayout = obterLayoutGlobal();
  estadoUi.coresEscolhidasRascunhoLayout = {};

  popularSelectsModalLayout();
  sincronizarCamposModalLayoutComRascunho();

  el('modal-configurar-layout').classList.remove('oculto');
  atualizarPreviasModalLayout();
}

function popularSelectsModalLayout() {
  // Combinacoes rapidas da marca
  el('lista-combinacoes-rapidas').innerHTML = COMBINACOES_RAPIDAS_MARCA.map((comb, idx) => `
    <button type="button" class="chip-combinacao" data-indice-combinacao="${idx}">
      <span class="bolinha-dupla-cor" style="background:linear-gradient(135deg, ${comb.corFundo} 50%, ${comb.corBorda} 50%)"></span>
      <span>${escaparHtml(comb.nome)}</span>
    </button>
  `).join('');

  // Molduras
  const molduras = listarMoldurasDisponiveis();
  el('select-moldura-layout').innerHTML = molduras.map(m => `
    <option value="${escaparHtml(m.id)}">${escaparHtml(m.nome)}</option>
  `).join('');

  // Fontes
  const fontes = listarFontesDisponiveis();
  el('select-fonte-layout').innerHTML = fontes.map(f => `
    <option value="${escaparHtml(f.familia)}">${escaparHtml(f.nome)}</option>
  `).join('');

  // Posicoes da logo (centro + 4 cantos + sem logo)
  el('select-posicao-logo').innerHTML = POSICOES_LOGO.map(p => `
    <option value="${escaparHtml(p.id)}">${escaparHtml(p.nome)}</option>
  `).join('');

  // Prato de amostra para visualizar na previa
  const itensAmostra = obterItensProntosParaImpressao();
  const listaAmostra = itensAmostra.length > 0
    ? itensAmostra
    : [{ nomeFinal: 'Lasanha de Frango', etiquetas_avisos: ['lactose'], categoria_id: obterCategoriaIndefinido().id }];

  el('select-prato-amostra-modal').innerHTML = listaAmostra.map((it, idx) => `
    <option value="${idx}">${escaparHtml(it.nomeFinal || it.nome)}</option>
  `).join('');
}

function sincronizarCamposModalLayoutComRascunho() {
  const r = estadoUi.rascunhoLayout;
  const usandoCategorias = r.modoEstilo === 'categorias';

  // Acinzenta toda a secao definida por categorias quando o modo Categorias esta ativo
  el('secao-estilo-bloqueavel-categoria').classList.toggle('estado-desativado', usandoCategorias);
  el('aviso-bloqueio-categoria').classList.toggle('oculto', !usandoCategorias);

  // Checkbox invertido: desmarcado por padrao (Bordas + textos juntos)
  const separadas = Boolean(r.usarCoresDiferentes);
  el('chk-usar-cores-diferentes').checked = separadas;
  el('rotulo-cor-principal').textContent = separadas ? 'Texto:' : 'Bordas + textos:';
  el('linha-cor-borda').classList.toggle('oculto', !separadas);
  el('linha-cor-logo').classList.toggle('oculto', !separadas);

  renderizarGrupoCirculosCor('circulos-cor-fundo', r.corFundo, 'fundo', 'layout', 'corFundo');
  renderizarGrupoCirculosCor(
    'circulos-cor-texto',
    r.corTexto,
    separadas ? 'texto' : 'unificado',
    'layout',
    'corTexto'
  );
  if (separadas) {
    renderizarGrupoCirculosCor('circulos-cor-borda', r.corBorda, 'borda', 'layout', 'corBorda');
    renderizarGrupoCirculosCor('circulos-cor-logo', r.corLogo, 'logo', 'layout', 'corLogo');
  }

  // Nome da logo ativa
  const logoInfo = listarLogosDisponiveis().find(l => l.id === r.logoId) || listarLogosDisponiveis()[0];
  el('nome-logo-ativa-layout').textContent = logoInfo ? logoInfo.nomeExibicao : 'Logo Matos (Padrão)';

  el('select-moldura-layout').value = r.molduraId;
  el('select-fonte-layout').value = r.fonteFamilia;
  el('select-modelo-fisico').value = r.modeloFisico;
  el('select-posicao-logo').value = r.posicaoLogo;
  el('range-tamanho-fonte').value = r.tamanhoFonteBase;
  el('valor-tamanho-fonte').textContent = `${r.tamanhoFonteBase} pt`;
  el('select-orientacao-folha').value = r.orientacao;
  el('input-margem-folha').value = r.margemMm;
  el('chk-centralizar-folha').checked = r.centralizarFolha !== false;

  // Regra de bloqueio do tamanho: travado em 7x4 ate selecionar "Personalizado"
  el('select-preset-tamanho').value = r.presetTamanho;
  const ehPersonalizado = r.presetTamanho === 'personalizado';
  const usaGrade = ehPersonalizado && Boolean(r.usarGradeQuantidade);

  el('bloco-tamanho-personalizado').classList.toggle('estado-desativado', !ehPersonalizado);
  el('chk-usar-grade-quantidade').disabled = !ehPersonalizado;
  el('chk-usar-grade-quantidade').checked = usaGrade;

  el('campos-medida-cm').classList.toggle('oculto', usaGrade);
  el('campos-grade-quantidade').classList.toggle('oculto', !usaGrade);

  el('input-largura-cm').disabled = !ehPersonalizado || usaGrade;
  el('input-altura-cm').disabled = !ehPersonalizado || usaGrade;
  el('input-colunas-folha').disabled = !ehPersonalizado || !usaGrade;
  el('input-linhas-folha').disabled = !ehPersonalizado || !usaGrade;

  const geo = calcularGeometriaFolhaA4(r);
  el('input-largura-cm').value = r.larguraCm;
  el('input-altura-cm').value = r.alturaCm;
  el('input-colunas-folha').max = geo.maxColunasPermitidas;
  el('input-linhas-folha').max = geo.maxLinhasPermitidas;
  el('input-colunas-folha').value = geo.colunas;
  el('input-linhas-folha').value = geo.linhas;

  el('resumo-calculo-tamanho-modal').textContent =
    `Medida resultante: ${geo.larguraCardCm.toFixed(2).replace('.', ',')} × ${geo.alturaFrenteCardCm.toFixed(2).replace('.', ',')} cm ` +
    `(${geo.colunas} col × ${geo.linhas} lin = ${geo.capacidadePorFolha}/folha)`;
}

function renderizarGrupoCirculosCor(containerId, corAtual, contextoHistorico, escopo, campo) {
  const container = el(containerId);
  if (!container) return;

  const hexAtual = normalizarHex(corAtual);
  const quatroRecentes = obterCoresRecentes(contextoHistorico);

  const htmlCirculos = quatroRecentes.map(hex => `
    <button
      type="button"
      class="circulo-cor ${hex === hexAtual ? 'selecionado' : ''}"
      style="background-color:${hex};"
      title="${hex}"
      data-acao="selecionar-circulo-rapido"
      data-escopo="${escopo}"
      data-campo="${campo}"
      data-contexto="${contextoHistorico}"
      data-cor="${hex}"
    ></button>
  `).join('');

  const foraDosQuatro = !quatroRecentes.includes(hexAtual);
  const quintoCirculo = `
    <button
      type="button"
      class="circulo-cor circulo-cor-personalizada ${foraDosQuatro ? 'selecionado' : ''}"
      title="Mais cores e código hexadecimal"
      data-acao="abrir-picker-personalizado"
      data-escopo="${escopo}"
      data-campo="${campo}"
      data-contexto="${contextoHistorico}"
      data-cor="${hexAtual}"
    >+</button>
  `;

  container.innerHTML = htmlCirculos + quintoCirculo;
}

function aplicarCorNoRascunho(escopo, campo, novaCorHex, contextoHistorico) {
  const hex = normalizarHex(novaCorHex);

  if (escopo === 'layout' && estadoUi.rascunhoLayout) {
    const r = estadoUi.rascunhoLayout;
    if (campo === 'corFundo') {
      r.corFundo = hex;
    } else if (campo === 'corTexto') {
      r.corTexto = hex;
      if (!r.usarCoresDiferentes) {
        r.corBorda = hex;
        r.corLogo = hex;
      }
    } else if (campo === 'corBorda') {
      r.corBorda = hex;
    } else if (campo === 'corLogo') {
      r.corLogo = hex;
    }
    estadoUi.coresEscolhidasRascunhoLayout[contextoHistorico] = hex;
    sincronizarCamposModalLayoutComRascunho();
    atualizarPreviasModalLayout();
  } else if (escopo === 'categoria') {
    const cat = obterCategoriaRascunhoAtiva();
    if (!cat) return;
    if (campo === 'cor_fundo') {
      cat.cor_fundo = hex;
    } else if (campo === 'cor_texto') {
      cat.cor_texto = hex;
      if (!cat.usar_cores_diferentes) {
        cat.cor_borda = hex;
        cat.cor_logo = hex;
      }
    } else if (campo === 'cor_borda') {
      cat.cor_borda = hex;
    } else if (campo === 'cor_logo') {
      cat.cor_logo = hex;
    }
    estadoUi.coresEscolhidasRascunhoCat[contextoHistorico] = hex;
    sincronizarPainelDetalheCategoria();
  }
}

function atualizarPreviasModalLayout() {
  if (!estadoUi.rascunhoLayout) return;
  const itens = obterItensProntosParaImpressao();
  const idxEscolhido = Number(el('select-prato-amostra-modal').value) || 0;
  const pratoAmostra = itens[idxEscolhido] || {
    nomeFinal: 'Lasanha de Frango',
    etiquetas_avisos: ['lactose'],
    categoria_id: obterCategoriaIndefinido().id
  };

  const categorias = listarCategorias();
  const opcoesRender = {
    layoutGlobal: estadoUi.rascunhoLayout,
    categorias,
    ocultarEtiquetasImpressao: estadoUi.ocultarEtiquetasImpressao,
    larguraPx: 560,
    alturaPx: Math.round(560 * (
      calcularGeometriaFolhaA4(estadoUi.rascunhoLayout).alturaFrenteCardMm /
      calcularGeometriaFolhaA4(estadoUi.rascunhoLayout).larguraCardMm
    ))
  };

  desenharCardPlaquinha2D(el('canvas-previa-card-2d'), pratoAmostra, opcoesRender);
  desenharMockupPlaquinha3D(el('canvas-previa-mockup-3d'), pratoAmostra, {
    ...opcoesRender,
    larguraMockupPx: 640,
    alturaMockupPx: 420
  });
}

async function concluirESalvarModalLayout() {
  if (!estadoUi.rascunhoLayout) return;

  // Registra nas 4 recentes apenas as cores efetivamente confirmadas para este contexto
  for (const [ctx, hex] of Object.entries(estadoUi.coresEscolhidasRascunhoLayout)) {
    await registrarCorEscolhida(ctx, hex);
  }

  await salvarLayoutGlobal(estadoUi.rascunhoLayout);
  el('modal-configurar-layout').classList.add('oculto');

  if (estadoUi.etapaAtual === 3) {
    prepararTelaEtapa3();
  } else {
    atualizarPainelFilaInterface();
  }
  exibirNotificacao('Layout e cores salvos!');
}


// Bloco 8: Modal Editar Categorias (Incluindo "Indefinido")
function abrirModalEditarCategorias() {
  estadoUi.categoriasRascunho = listarCategorias();
  estadoUi.coresEscolhidasRascunhoCat = {};
  estadoUi.categoriaEditandoId = estadoUi.categoriasRascunho[0]?.id || null;

  popularSelectsFixosCategoria();
  renderizarListaAbasCategorias();
  sincronizarPainelDetalheCategoria();

  el('modal-editar-categorias').classList.remove('oculto');
}

function popularSelectsFixosCategoria() {
  el('select-cat-moldura').innerHTML = listarMoldurasDisponiveis().map(m => `
    <option value="${escaparHtml(m.id)}">${escaparHtml(m.nome)}</option>
  `).join('');

  el('select-cat-fonte').innerHTML = listarFontesDisponiveis().map(f => `
    <option value="${escaparHtml(f.familia)}">${escaparHtml(f.nome)}</option>
  `).join('');
}

function obterCategoriaRascunhoAtiva() {
  return estadoUi.categoriasRascunho.find(c => c.id === estadoUi.categoriaEditandoId) || null;
}

function renderizarListaAbasCategorias() {
  el('lista-abas-categorias').innerHTML = estadoUi.categoriasRascunho.map(cat => `
    <button
      type="button"
      class="botao-item-categoria ${cat.id === estadoUi.categoriaEditandoId ? 'ativo' : ''}"
      data-selecionar-cat="${escaparHtml(cat.id)}"
    >
      <span class="bolinha-dupla-cor" style="background:linear-gradient(135deg, ${cat.cor_fundo} 50%, ${cat.cor_borda} 50%)"></span>
      <span>${escaparHtml(cat.nome)}</span>
    </button>
  `).join('');
}

function sincronizarPainelDetalheCategoria() {
  const cat = obterCategoriaRascunhoAtiva();
  if (!cat) return;

  const ehIndefinido = cat.slug === 'indefinido';
  el('input-nome-categoria-ativa').value = cat.nome;
  el('input-nome-categoria-ativa').disabled = ehIndefinido;
  el('btn-excluir-categoria-ativa').disabled = ehIndefinido;

  const separadas = Boolean(cat.usar_cores_diferentes);
  el('chk-cat-cores-diferentes').checked = separadas;
  el('rotulo-cat-cor-principal').textContent = separadas ? 'Texto:' : 'Bordas + textos:';
  el('linha-cat-cor-borda').classList.toggle('oculto', !separadas);
  el('linha-cat-cor-logo').classList.toggle('oculto', !separadas);

  // Contexto de cores recentes exclusivo de categorias
  renderizarGrupoCirculosCor('circulos-cat-cor-fundo', cat.cor_fundo, 'categoria-fundo', 'categoria', 'cor_fundo');
  renderizarGrupoCirculosCor(
    'circulos-cat-cor-texto',
    cat.cor_texto,
    separadas ? 'categoria-texto' : 'categoria-unificado',
    'categoria',
    'cor_texto'
  );
  if (separadas) {
    renderizarGrupoCirculosCor('circulos-cat-cor-borda', cat.cor_borda, 'categoria-borda', 'categoria', 'cor_borda');
    renderizarGrupoCirculosCor('circulos-cat-cor-logo', cat.cor_logo, 'categoria-logo', 'categoria', 'cor_logo');
  }

  el('select-cat-moldura').value = cat.moldura_id || 'dupla-classica';
  el('select-cat-fonte').value = cat.fonte_familia || 'Courgette';

  const logoInfo = listarLogosDisponiveis().find(l => l.id === cat.logo_id) || listarLogosDisponiveis()[0];
  el('nome-logo-ativa-cat').textContent = logoInfo ? logoInfo.nomeExibicao : 'Logo Matos (Padrão)';

  renderizarListaAbasCategorias();

  // Atualiza previa 2D exclusiva da categoria ativa
  const layoutTemp = { ...obterLayoutGlobal(), modoEstilo: 'categorias' };
  desenharCardPlaquinha2D(
    el('canvas-previa-categoria-2d'),
    { nomeFinal: `Exemplo ${cat.nome}`, categoria_id: cat.id, etiquetas_avisos: ['lactose'] },
    {
      layoutGlobal: layoutTemp,
      categorias: [cat],
      larguraPx: 490,
      alturaPx: 280
    }
  );
}

async function salvarTodasCategoriasModal() {
  for (const [ctx, hex] of Object.entries(estadoUi.coresEscolhidasRascunhoCat)) {
    await registrarCorEscolhida(ctx, hex);
  }
  for (const cat of estadoUi.categoriasRascunho) {
    await salvarCategoria(cat);
  }
  el('modal-editar-categorias').classList.add('oculto');
  if (estadoUi.etapaAtual === 3) renderizarPreviaFolhasA4();
  if (estadoUi.etapaAtual === 2) renderizarListaCardsRevisao();
  exibirNotificacao('Categorias atualizadas!');
}


// Bloco 9: Modal Picker de Cor Personalizada (5o Circulo + Nomeacao) e Galeria de Logos
function abrirModalPickerCor(escopo, campo, contextoHistorico, corInicial) {
  const hex = normalizarHex(corInicial);
  estadoUi.contextoPickerCor = { escopo, campo, contextoHistorico };
  estadoUi.corTemporariaPicker = hex;

  el('input-cor-nativo').value = hex;
  el('input-cor-hex').value = hex;
  el('amostra-cor-atual').style.backgroundColor = hex;
  el('input-nomear-cor').value = '';

  renderizarListaCoresModalPicker(contextoHistorico);
  el('modal-seletor-cor').classList.remove('oculto');
}

function renderizarListaCoresModalPicker(contextoHistorico) {
  const lista = obterListaCompletaCoresPersonalizado(contextoHistorico);
  el('grade-cores-historico-modal').innerHTML = lista.map(item => `
    <button type="button" class="item-cor-historico" data-escolher-cor-lista="${item.hex}">
      <span>
        <span class="amostra-inline" style="background-color:${item.hex}"></span>
        <strong>${escaparHtml(item.nome)}</strong>
      </span>
      <span class="texto-suave pequeno mono">${item.hex}</span>
    </button>
  `).join('');
}

function atualizarCorTemporariaNoPicker(novoHex) {
  const hex = normalizarHex(novoHex);
  estadoUi.corTemporariaPicker = hex;
  el('input-cor-nativo').value = hex;
  el('input-cor-hex').value = hex;
  el('amostra-cor-atual').style.backgroundColor = hex;
}

async function confirmarEscolhaModalCor() {
  const ctx = estadoUi.contextoPickerCor;
  if (!ctx) return;

  // Grava nos 4 circulos recentes somente a cor efetivamente confirmada
  await registrarCorEscolhida(ctx.contextoHistorico, estadoUi.corTemporariaPicker);
  aplicarCorNoRascunho(ctx.escopo, ctx.campo, estadoUi.corTemporariaPicker, ctx.contextoHistorico);
  el('modal-seletor-cor').classList.add('oculto');
}

function abrirModalGaleriaLogos(alvo) {
  estadoUi.alvoSelecaoLogo = alvo;
  renderizarGaleriaLogos();
  el('modal-selecionar-logo').classList.remove('oculto');
}

function renderizarGaleriaLogos() {
  const logos = listarLogosDisponiveis();
  const logoAtivaId = estadoUi.alvoSelecaoLogo === 'categoria'
    ? (obterCategoriaRascunhoAtiva()?.logo_id || 'padrao')
    : (estadoUi.rascunhoLayout?.logoId || 'padrao');

  el('grade-galeria-logos').innerHTML = logos.map(logo => `
    <button
      type="button"
      class="cartao-opcao-logo ${logo.id === logoAtivaId ? 'selecionado' : ''}"
      data-escolher-logo="${escaparHtml(logo.id)}"
    >
      <div class="miniatura-logo-caixa">
        ${logo.dataUrl ? `<img src="${logo.dataUrl}" alt="${escaparHtml(logo.nomeExibicao)}">` : '<strong>Matos</strong>'}
      </div>
      <span class="pequeno">${escaparHtml(logo.nomeExibicao)}</span>
    </button>
  `).join('');
}

async function aplicarLogoSelecionadaNaGaleria(logoId) {
  // Caso o arquivo no Drive seja grande e ainda nao tenha vindo embutido, baixa sob demanda
  const disponiveis = listarLogosDisponiveis();
  const encontrada = disponiveis.find(l => l.id === logoId);
  if (!encontrada) {
    const baixado = await carregarArquivoDriveSobDemanda(logoId);
    if (baixado) {
      await registrarAtivosCarregados({ logos: [baixado], molduras: [] });
    }
  }

  if (estadoUi.alvoSelecaoLogo === 'categoria') {
    const cat = obterCategoriaRascunhoAtiva();
    if (cat) {
      cat.logo_id = logoId;
      sincronizarPainelDetalheCategoria();
    }
  } else if (estadoUi.rascunhoLayout) {
    estadoUi.rascunhoLayout.logoId = logoId;
    sincronizarCamposModalLayoutComRascunho();
    atualizarPreviasModalLayout();
  }

  el('modal-selecionar-logo').classList.add('oculto');
}


// Bloco 10: Modal Configuracoes (Catalogo, Dicionario da Marca, Historico e Nuvem)
function abrirModalConfiguracoesSistema() {
  alternarAbaConfiguracoes('catalogo');
  renderizarAbaCatalogoPratos();
  renderizarAbaDicionarioMarca();
  renderizarAbaHistoricoAuditoria();
  preencherCamposConexaoNuvem();
  el('modal-configuracoes-sistema').classList.remove('oculto');
}

function alternarAbaConfiguracoes(nomeAba) {
  document.querySelectorAll('.aba-cfg').forEach(btn => {
    btn.classList.toggle('ativo', btn.dataset.abaCfg === nomeAba);
  });
  ['catalogo', 'dicionario', 'historico', 'conexoes'].forEach(aba => {
    el(`painel-cfg-${aba}`).classList.toggle('oculto', aba !== nomeAba);
  });
}

function renderizarAbaCatalogoPratos() {
  const busca = String(el('input-busca-catalogo').value || '').toLowerCase().trim();
  const categorias = listarCategorias();
  const mapaCat = new Map(categorias.map(c => [c.id, c.nome]));

  const pratos = listarPratos().filter(p =>
    !busca || p.nome.toLowerCase().includes(busca)
  );

  const listaEl = el('lista-catalogo-pratos');
  if (pratos.length === 0) {
    listaEl.innerHTML = '<p class="texto-suave pequeno">Nenhum prato encontrado.</p>';
    return;
  }

  listaEl.innerHTML = pratos.map(p => `
    <div class="item-registro-banco">
      <div>
        <strong>${escaparHtml(p.nome)}</strong>
        <span class="texto-suave pequeno"> • ${escaparHtml(mapaCat.get(p.categoria_id) || 'Indefinido')}</span>
        ${p.pendente_ficha_tecnica ? '<span class="selo-status-revisao corrigido" style="margin-left:6px;">Ficha pendente</span>' : ''}
      </div>
      <div class="linha-input-acao">
        <button type="button" class="botao-secundario pequeno" data-editar-prato-banco="${p.id}">Editar</button>
        <button type="button" class="botao-texto-perigo pequeno" data-excluir-prato-banco="${p.id}">Excluir</button>
      </div>
    </div>
  `).join('');
}

function abrirFormularioEditorPratoCatalogo(prato = null) {
  const form = el('form-editor-prato-catalogo');
  const categorias = listarCategorias();

  el('select-cat-prato-categoria').innerHTML = categorias.map(c => `
    <option value="${escaparHtml(c.id)}">${escaparHtml(c.nome)}</option>
  `).join('');

  const avisosAtuais = prato ? (prato.etiquetas_avisos || []) : [];
  el('grade-checks-etiquetas-catalogo').innerHTML = CATALOGO_ETIQUETAS_AVISOS.map(av => `
    <label class="rotulo-checkbox">
      <input type="checkbox" name="chk-etiqueta-cat" value="${av.id}" ${avisosAtuais.includes(av.id) ? 'checked' : ''}>
      <span class="pequeno">${escaparHtml(av.rotulo)}</span>
    </label>
  `).join('');

  el('input-cat-prato-id').value = prato ? prato.id : '';
  el('input-cat-prato-nome').value = prato ? prato.nome : '';
  el('select-cat-prato-categoria').value = prato?.categoria_id || obterCategoriaIndefinido().id;
  el('input-cat-prato-ingredientes').value = prato?.texto_ingredientes || '';
  el('input-cat-prato-descricao').value = prato?.descricao_comercial || '';
  el('chk-cat-prato-subreceita').checked = Boolean(prato?.eh_sub_receita);

  form.classList.remove('oculto');
  el('input-cat-prato-nome').focus();
}

function renderizarAbaDicionarioMarca() {
  const termos = listarDicionarioMarca();
  el('lista-termos-dicionario').innerHTML = termos.map(t => `
    <div class="item-registro-banco">
      <span><em>${escaparHtml(t.termo_digitado)}</em> → <strong>${escaparHtml(t.termo_padrao)}</strong></span>
      <button type="button" class="botao-texto-perigo pequeno" data-excluir-termo-dic="${t.id}">Remover</button>
    </div>
  `).join('');
}

function renderizarAbaHistoricoAuditoria() {
  const historico = listarHistoricoEdicoes();
  const container = el('lista-historico-auditoria');

  if (historico.length === 0) {
    container.innerHTML = '<p class="texto-suave pequeno">Nenhuma edição registrada até o momento.</p>';
    return;
  }

  container.innerHTML = historico.slice(0, 50).map(h => {
    const dataFmt = new Date(h.criado_em).toLocaleString('pt-BR');
    const nomeAlvo = h.dados_novos?.nome || h.dados_anteriores?.nome || h.registro_id.slice(0, 8);
    const camposTxt = Array.isArray(h.campos_alterados) && h.campos_alterados.length
      ? ` (${h.campos_alterados.join(', ')})`
      : '';
    const podeRestaurar = (h.tabela_alvo === 'pratos' || h.tabela_alvo === 'categorias') && (h.dados_anteriores || h.dados_novos);

    return `
      <div class="item-registro-banco">
        <div>
          <strong>[${escaparHtml(h.acao.toUpperCase())}] ${escaparHtml(nomeAlvo)}</strong>
          <span class="texto-suave pequeno">${escaparHtml(camposTxt)}</span>
          <div class="texto-suave pequeno">Por <strong>${escaparHtml(h.usuario)}</strong> em ${escaparHtml(dataFmt)}</div>
        </div>
        ${podeRestaurar ? `<button type="button" class="botao-secundario pequeno" data-restaurar-historico="${h.id}">Restaurar versão</button>` : ''}
      </div>
    `;
  }).join('');
}

function preencherCamposConexaoNuvem() {
  const cfg = obterConfigConexao();
  el('input-cfg-usuario').value = cfg.usuarioAtual || '';
  el('input-cfg-supabase-url').value = cfg.supabaseUrl || '';
  el('input-cfg-supabase-key').value = cfg.supabaseAnonKey || '';
  el('input-cfg-drive-url').value = cfg.urlPonteDrive || '';
  el('input-cfg-github-repo').value = cfg.repoGithub || '';
}


// Bloco 11: Registro Central de Eventos de Clique, Digitação e Teclado
function fecharMenusSuspensosAbertos(excetoElemento = null) {
  document.querySelectorAll('.lista-suspensa-pratos, .menu-etiquetas-suspenso').forEach(menu => {
    if (menu !== excetoElemento) menu.classList.add('oculto');
  });
}

function vincularEventosGlobais() {
  // Fechamento automatico de dropdowns ao clicar fora
  document.addEventListener('click', ev => {
    if (!ev.target.closest('.caixa-combobox') && !ev.target.closest('.caixa-menu-etiquetas')) {
      fecharMenusSuspensosAbertos();
    }
  });

  // Topo e navegacao entre modos e etapas
  el('btn-modo-solicitar').addEventListener('click', () => alternarModoOperacao('solicitar'));
  el('btn-modo-impressao').addEventListener('click', () => alternarModoOperacao('impressao'));
  el('btn-abrir-configuracoes').addEventListener('click', abrirModalConfiguracoesSistema);

  [1, 2, 3].forEach(num => {
    el(`passo-nav-${num}`).addEventListener('click', () => {
      if (!el(`passo-nav-${num}`).disabled) navegarParaEtapa(num);
    });
  });

  // Tela Rapida de Solicitacao Mobile
  el('form-solicitacao-rapida').addEventListener('submit', tratarEnvioSolicitacaoRapida);
  el('btn-ir-para-revisao-da-fila').addEventListener('click', () => {
    alternarModoOperacao('impressao');
    el('chk-incluir-fila-acumulada').checked = true;
    iniciarRevisaoEtapa2();
  });

  // Remocao individual de item da fila (tanto na tela rapida quanto na Etapa 1)
  document.body.addEventListener('click', async ev => {
    const btnRemoverFila = ev.target.closest('[data-remover-fila]');
    if (btnRemoverFila) {
      await cancelarItemDaFila(btnRemoverFila.dataset.removerFila);
      atualizarPainelFilaInterface();
    }
  });

  // Etapa 1
  el('btn-preencher-exemplo').addEventListener('click', preencherExemploComErros);
  el('btn-limpar-fila-etapa1').addEventListener('click', async () => {
    await limparTodaFilaPendente();
    atualizarPainelFilaInterface();
    exibirNotificacao('Fila pendente limpa.');
  });
  el('btn-enviar-digitados-para-fila').addEventListener('click', async () => {
    try {
      const cfg = obterConfigConexao();
      const inseridos = await enviarLoteParaFila({
        textoMultilinha: el('textarea-lista-pratos').value,
        solicitante: cfg.usuarioAtual
      });
      el('textarea-lista-pratos').value = '';
      atualizarPainelFilaInterface();
      exibirNotificacao(`${inseridos.length} prato(s) guardado(s) na fila!`);
    } catch (erro) {
      exibirNotificacao(erro.message);
    }
  });
  el('btn-avancar-etapa-2').addEventListener('click', iniciarRevisaoEtapa2);

  // Etapa 2 (Delegacao de eventos para os cards de revisao)
  el('btn-voltar-etapa-1').addEventListener('click', () => navegarParaEtapa(1));
  el('btn-avancar-etapa-3').addEventListener('click', () => navegarParaEtapa(3));

  const containerRevisao = el('lista-cards-revisao');

  containerRevisao.addEventListener('focusin', ev => {
    if (ev.target.classList.contains('input-nome-revisao')) {
      abrirListaSuspensaCombobox(ev.target.dataset.id);
    }
  });

  containerRevisao.addEventListener('input', ev => {
    const alvo = ev.target;
    const id = alvo.dataset.id;
    const item = estadoUi.sessaoRevisao.find(i => i.itemSessaoId === id);
    if (!item) return;

    if (alvo.classList.contains('input-nome-revisao')) {
      item.nomeFinal = alvo.value;
      const existente = reavaliarExistenciaNoCatalogo(item.nomeFinal, listarPratos());
      item.jaExisteNoCatalogo = Boolean(existente);
      item.pratoCatalogoId = existente ? existente.id : null;
      item.validado = false;
      abrirListaSuspensaCombobox(id);
      atualizarBarraProgressoValidacao();
    } else if (alvo.dataset.acao === 'editar-subtitulo-texto') {
      item[alvo.dataset.campo] = alvo.value;
      item.validado = false;
      atualizarBarraProgressoValidacao();
    } else if (alvo.dataset.acao === 'mudar-copias-item') {
      item.quantidade_copias = Math.max(1, Number(alvo.value) || 1);
    }
  });

  containerRevisao.addEventListener('change', ev => {
    const alvo = ev.target;
    const id = alvo.dataset.id;
    const item = estadoUi.sessaoRevisao.find(i => i.itemSessaoId === id);
    if (!item) return;

    if (alvo.dataset.acao === 'mudar-categoria-item') {
      item.categoria_id = alvo.value;
      item.validado = false;
      reRenderizarCardUnicoRevisao(id);
    } else if (alvo.dataset.acao === 'mudar-tipo-subtitulo') {
      item.tipo_subtitulo = alvo.value;
      item.validado = false;
      reRenderizarCardUnicoRevisao(id);
    } else if (alvo.dataset.acao === 'toggle-etiqueta-item') {
      const conjunto = new Set(item.etiquetas_avisos || []);
      if (alvo.checked) conjunto.add(alvo.value);
      else conjunto.delete(alvo.value);
      item.etiquetas_avisos = Array.from(conjunto);
      item.validado = false;
      reRenderizarCardUnicoRevisao(id);
      el(`menu-etiquetas-${id}`)?.classList.remove('oculto');
    }
  });

  containerRevisao.addEventListener('click', async ev => {
    const botao = ev.target.closest('[data-acao]');
    if (!botao) return;
    const acao = botao.dataset.acao;
    const id = botao.dataset.id;

    if (acao === 'abrir-menu-etiquetas') {
      const menu = el(`menu-etiquetas-${id}`);
      const estavaOculto = menu.classList.contains('oculto');
      fecharMenusSuspensosAbertos();
      if (estavaOculto) menu.classList.remove('oculto');
    } else if (acao === 'escolher-opcao-combobox') {
      await selecionarOpcaoCombobox(id, Number(botao.dataset.indiceOpcao));
    } else if (acao === 'validar-salvar') {
      await validarItemRevisao(id, true);
    } else if (acao === 'validar-apenas-doc') {
      await validarItemRevisao(id, false);
    } else if (acao === 'remover-item-revisao') {
      estadoUi.sessaoRevisao = estadoUi.sessaoRevisao.filter(i => i.itemSessaoId !== id);
      if (estadoUi.sessaoRevisao.length === 0) navegarParaEtapa(1);
      else renderizarListaCardsRevisao();
    }
  });

  // Etapa 3
  el('btn-voltar-etapa-2').addEventListener('click', () => navegarParaEtapa(2));
  el('aba-modo-padrao-unico').addEventListener('click', () => alternarModoEstiloEtapa3('padrao-unico'));
  el('aba-modo-categorias').addEventListener('click', () => alternarModoEstiloEtapa3('categorias'));
  el('btn-abrir-modal-layout').addEventListener('click', abrirModalConfigurarLayout);
  el('btn-abrir-modal-categorias').addEventListener('click', abrirModalEditarCategorias);

  el('chk-retirar-etiquetas-impressao').addEventListener('change', ev => {
    estadoUi.ocultarEtiquetasImpressao = ev.target.checked;
    renderizarPreviaFolhasA4();
  });

  el('btn-baixar-pdf-a4').addEventListener('click', executarDownloadPdf300Dpi);
  el('btn-imprimir-navegador').addEventListener('click', executarImpressaoDiretaNavegador);

  // Modal 1: Configurar Layout e Cores
  el('btn-fechar-modal-layout').addEventListener('click', () => el('modal-configurar-layout').classList.add('oculto'));
  el('btn-concluir-modal-layout').addEventListener('click', concluirESalvarModalLayout);

  el('lista-combinacoes-rapidas').addEventListener('click', ev => {
    const chip = ev.target.closest('[data-indice-combinacao]');
    if (!chip || !estadoUi.rascunhoLayout) return;
    const comb = COMBINACOES_RAPIDAS_MARCA[Number(chip.dataset.indiceCombinacao)];
    if (!comb) return;

    const r = estadoUi.rascunhoLayout;
    r.corFundo = comb.corFundo;
    r.corTexto = comb.corTexto;
    r.corBorda = comb.corBorda;
    r.corLogo = comb.corLogo;
    r.usarCoresDiferentes = comb.separadas;

    estadoUi.coresEscolhidasRascunhoLayout.fundo = comb.corFundo;
    if (comb.separadas) {
      estadoUi.coresEscolhidasRascunhoLayout.texto = comb.corTexto;
      estadoUi.coresEscolhidasRascunhoLayout.borda = comb.corBorda;
      estadoUi.coresEscolhidasRascunhoLayout.logo = comb.corLogo;
    } else {
      estadoUi.coresEscolhidasRascunhoLayout.unificado = comb.corTexto;
    }

    sincronizarCamposModalLayoutComRascunho();
    atualizarPreviasModalLayout();
  });

  el('chk-usar-cores-diferentes').addEventListener('change', ev => {
    if (!estadoUi.rascunhoLayout) return;
    const r = estadoUi.rascunhoLayout;
    r.usarCoresDiferentes = ev.target.checked;
    if (r.usarCoresDiferentes) {
      // Inicia todas as 3 linhas com a mesma pre-selecao ativa antes de marcar
      r.corBorda = r.corTexto;
      r.corLogo = r.corTexto;
    } else {
      r.corBorda = r.corTexto;
      r.corLogo = r.corTexto;
    }
    sincronizarCamposModalLayoutComRascunho();
    atualizarPreviasModalLayout();
  });

  // Cliques nos circulos de cor estilo Canva (tanto no Layout quanto em Categorias)
  document.body.addEventListener('click', ev => {
    const btnRapido = ev.target.closest('[data-acao="selecionar-circulo-rapido"]');
    if (btnRapido) {
      aplicarCorNoRascunho(
        btnRapido.dataset.escopo,
        btnRapido.dataset.campo,
        btnRapido.dataset.cor,
        btnRapido.dataset.contexto
      );
      return;
    }
    const btnCustom = ev.target.closest('[data-acao="abrir-picker-personalizado"]');
    if (btnCustom) {
      abrirModalPickerCor(
        btnCustom.dataset.escopo,
        btnCustom.dataset.campo,
        btnCustom.dataset.contexto,
        btnCustom.dataset.cor
      );
    }
  });

  el('btn-trocar-logo-layout').addEventListener('click', () => abrirModalGaleriaLogos('layout'));
  el('select-moldura-layout').addEventListener('change', ev => {
    estadoUi.rascunhoLayout.molduraId = ev.target.value;
    atualizarPreviasModalLayout();
  });
  el('select-fonte-layout').addEventListener('change', ev => {
    estadoUi.rascunhoLayout.fonteFamilia = ev.target.value;
    atualizarPreviasModalLayout();
  });

  el('btn-upload-moldura').addEventListener('click', () => el('input-upload-moldura').click());
  el('input-upload-moldura').addEventListener('change', async ev => {
    const arq = ev.target.files?.[0];
    if (!arq) return;
    try {
      const nova = await adicionarMolduraUploadLocal(arq);
      popularSelectsModalLayout();
      estadoUi.rascunhoLayout.molduraId = nova.id;
      sincronizarCamposModalLayoutComRascunho();
      atualizarPreviasModalLayout();
      exibirNotificacao('Moldura carregada!');
    } catch (erro) {
      exibirNotificacao(erro.message);
    }
  });

  el('btn-upload-fonte').addEventListener('click', () => el('input-upload-fonte').click());
  el('input-upload-fonte').addEventListener('change', async ev => {
    const arq = ev.target.files?.[0];
    if (!arq) return;
    try {
      const novaFonte = await adicionarFonteUploadLocal(arq);
      popularSelectsModalLayout();
      estadoUi.rascunhoLayout.fonteFamilia = novaFonte.familia;
      sincronizarCamposModalLayoutComRascunho();
      atualizarPreviasModalLayout();
      exibirNotificacao(`Fonte "${novaFonte.nome}" adicionada!`);
    } catch (erro) {
      exibirNotificacao(erro.message);
    }
  });

  // Controles fisicos e de tamanho da folha A4 no Modal Layout
  el('select-modelo-fisico').addEventListener('change', ev => {
    estadoUi.rascunhoLayout.modeloFisico = ev.target.value;
    sincronizarCamposModalLayoutComRascunho();
    atualizarPreviasModalLayout();
  });
  el('select-posicao-logo').addEventListener('change', ev => {
    estadoUi.rascunhoLayout.posicaoLogo = ev.target.value;
    atualizarPreviasModalLayout();
  });
  el('range-tamanho-fonte').addEventListener('input', ev => {
    estadoUi.rascunhoLayout.tamanhoFonteBase = Number(ev.target.value);
    el('valor-tamanho-fonte').textContent = `${ev.target.value} pt`;
    atualizarPreviasModalLayout();
  });
  el('select-orientacao-folha').addEventListener('change', ev => {
    estadoUi.rascunhoLayout.orientacao = ev.target.value;
    sincronizarCamposModalLayoutComRascunho();
    atualizarPreviasModalLayout();
  });
  el('input-margem-folha').addEventListener('input', ev => {
    estadoUi.rascunhoLayout.margemMm = Math.max(0, Number(ev.target.value) || 0);
    sincronizarCamposModalLayoutComRascunho();
    atualizarPreviasModalLayout();
  });
  el('chk-centralizar-folha').addEventListener('change', ev => {
    estadoUi.rascunhoLayout.centralizarFolha = ev.target.checked;
  });
  el('select-preset-tamanho').addEventListener('change', ev => {
    estadoUi.rascunhoLayout.presetTamanho = ev.target.value;
    if (ev.target.value === 'padrao-7x4') {
      estadoUi.rascunhoLayout.larguraCm = 7.0;
      estadoUi.rascunhoLayout.alturaCm = 4.0;
      estadoUi.rascunhoLayout.usarGradeQuantidade = false;
    }
    sincronizarCamposModalLayoutComRascunho();
    atualizarPreviasModalLayout();
  });
  el('chk-usar-grade-quantidade').addEventListener('change', ev => {
    estadoUi.rascunhoLayout.usarGradeQuantidade = ev.target.checked;
    sincronizarCamposModalLayoutComRascunho();
    atualizarPreviasModalLayout();
  });
  el('input-largura-cm').addEventListener('change', ev => {
    estadoUi.rascunhoLayout.larguraCm = Math.max(2.5, Number(ev.target.value) || 7);
    sincronizarCamposModalLayoutComRascunho();
    atualizarPreviasModalLayout();
  });
  el('input-altura-cm').addEventListener('change', ev => {
    estadoUi.rascunhoLayout.alturaCm = Math.max(2.5, Number(ev.target.value) || 4);
    sincronizarCamposModalLayoutComRascunho();
    atualizarPreviasModalLayout();
  });
  el('input-colunas-folha').addEventListener('input', ev => {
    estadoUi.rascunhoLayout.colunasPorFolha = Math.max(1, Number(ev.target.value) || 1);
    sincronizarCamposModalLayoutComRascunho();
    atualizarPreviasModalLayout();
  });
  el('input-linhas-folha').addEventListener('input', ev => {
    estadoUi.rascunhoLayout.linhasPorFolha = Math.max(1, Number(ev.target.value) || 1);
    sincronizarCamposModalLayoutComRascunho();
    atualizarPreviasModalLayout();
  });
  el('select-prato-amostra-modal').addEventListener('change', atualizarPreviasModalLayout);

  // Modal 2: Editar Categorias
  el('btn-fechar-modal-categorias').addEventListener('click', () => el('modal-editar-categorias').classList.add('oculto'));
  el('btn-salvar-fechar-categorias').addEventListener('click', salvarTodasCategoriasModal);

  el('lista-abas-categorias').addEventListener('click', ev => {
    const btn = ev.target.closest('[data-selecionar-cat]');
    if (!btn) return;
    estadoUi.categoriaEditandoId = btn.dataset.selecionarCat;
    sincronizarPainelDetalheCategoria();
  });

  el('btn-nova-categoria').addEventListener('click', () => {
    const nova = {
      id: `nova-cat-${Date.now()}`,
      slug: '',
      nome: 'Nova Categoria',
      cor_fundo: '#FFFFFF',
      cor_borda: '#720709',
      cor_texto: '#720709',
      cor_logo: '#720709',
      usar_cores_diferentes: false,
      moldura_id: 'dupla-classica',
      fonte_familia: 'Courgette',
      logo_id: 'padrao',
      ordem: estadoUi.categoriasRascunho.length
    };
    estadoUi.categoriasRascunho.push(nova);
    estadoUi.categoriaEditandoId = nova.id;
    sincronizarPainelDetalheCategoria();
  });

  el('input-nome-categoria-ativa').addEventListener('input', ev => {
    const cat = obterCategoriaRascunhoAtiva();
    if (cat && cat.slug !== 'indefinido') {
      cat.nome = ev.target.value;
      renderizarListaAbasCategorias();
    }
  });

  el('btn-excluir-categoria-ativa').addEventListener('click', async () => {
    const cat = obterCategoriaRascunhoAtiva();
    if (!cat || cat.slug === 'indefinido') return;
    if (!String(cat.id).startsWith('nova-cat-')) {
      await excluirCategoria(cat.id);
    }
    estadoUi.categoriasRascunho = estadoUi.categoriasRascunho.filter(c => c.id !== cat.id);
    estadoUi.categoriaEditandoId = estadoUi.categoriasRascunho[0]?.id || null;
    sincronizarPainelDetalheCategoria();
  });

  el('chk-cat-cores-diferentes').addEventListener('change', ev => {
    const cat = obterCategoriaRascunhoAtiva();
    if (!cat) return;
    cat.usar_cores_diferentes = ev.target.checked;
    cat.cor_borda = cat.cor_texto;
    cat.cor_logo = cat.cor_texto;
    sincronizarPainelDetalheCategoria();
  });

  el('select-cat-moldura').addEventListener('change', ev => {
    const cat = obterCategoriaRascunhoAtiva();
    if (cat) {
      cat.moldura_id = ev.target.value;
      sincronizarPainelDetalheCategoria();
    }
  });
  el('select-cat-fonte').addEventListener('change', ev => {
    const cat = obterCategoriaRascunhoAtiva();
    if (cat) {
      cat.fonte_familia = ev.target.value;
      sincronizarPainelDetalheCategoria();
    }
  });
  el('btn-trocar-logo-cat').addEventListener('click', () => abrirModalGaleriaLogos('categoria'));

  // Modal 3: Galeria de Logos
  el('btn-fechar-modal-logo').addEventListener('click', () => el('modal-selecionar-logo').classList.add('oculto'));
  el('btn-sincronizar-logos-drive').addEventListener('click', async () => {
    await sincronizarAtivosVisuais();
    renderizarGaleriaLogos();
    exibirNotificacao('Logos sincronizadas com o Google Drive!');
  });
  el('btn-upload-logo-modal').addEventListener('click', () => el('input-upload-logo-modal').click());
  el('input-upload-logo-modal').addEventListener('change', async ev => {
    const arq = ev.target.files?.[0];
    if (!arq) return;
    try {
      const novaLogo = await adicionarLogoUploadLocal(arq);
      await aplicarLogoSelecionadaNaGaleria(novaLogo.id);
      exibirNotificacao('Logo carregada e aplicada!');
    } catch (erro) {
      exibirNotificacao(erro.message);
    }
  });
  el('grade-galeria-logos').addEventListener('click', async ev => {
    const card = ev.target.closest('[data-escolher-logo]');
    if (card) await aplicarLogoSelecionadaNaGaleria(card.dataset.escolherLogo);
  });

  // Modal 4: Picker de Cor Personalizada e Nomeacao
  el('btn-fechar-modal-cor').addEventListener('click', () => el('modal-seletor-cor').classList.add('oculto'));
  el('btn-cancelar-escolha-cor').addEventListener('click', () => el('modal-seletor-cor').classList.add('oculto'));
  el('btn-confirmar-escolha-cor').addEventListener('click', confirmarEscolhaModalCor);

  el('input-cor-nativo').addEventListener('input', ev => atualizarCorTemporariaNoPicker(ev.target.value));
  el('input-cor-hex').addEventListener('input', ev => {
    const val = ev.target.value.trim();
    if (/^#?[0-9A-Fa-f]{6}$/.test(val)) {
      atualizarCorTemporariaNoPicker(val);
    }
  });
  el('grade-cores-historico-modal').addEventListener('click', ev => {
    const item = ev.target.closest('[data-escolher-cor-lista]');
    if (item) atualizarCorTemporariaNoPicker(item.dataset.escolherCorLista);
  });
  el('btn-salvar-nome-cor').addEventListener('click', async () => {
    try {
      await nomearCorPersonalizada(estadoUi.corTemporariaPicker, el('input-nomear-cor').value);
      el('input-nomear-cor').value = '';
      renderizarListaCoresModalPicker(estadoUi.contextoPickerCor?.contextoHistorico || 'fundo');
      exibirNotificacao('Cor nomeada e salva na paleta!');
    } catch (erro) {
      exibirNotificacao(erro.message);
    }
  });

  // Modal 5: Configuracoes do Sistema e Banco de Dados
  el('btn-fechar-modal-configuracoes').addEventListener('click', () => el('modal-configuracoes-sistema').classList.add('oculto'));
  document.querySelectorAll('.aba-cfg').forEach(btn => {
    btn.addEventListener('click', () => alternarAbaConfiguracoes(btn.dataset.abaCfg));
  });

  el('input-busca-catalogo').addEventListener('input', renderizarAbaCatalogoPratos);
  el('btn-novo-prato-catalogo').addEventListener('click', () => abrirFormularioEditorPratoCatalogo(null));
  el('btn-cancelar-prato-catalogo').addEventListener('click', () => el('form-editor-prato-catalogo').classList.add('oculto'));

  el('form-editor-prato-catalogo').addEventListener('submit', async ev => {
    ev.preventDefault();
    const avisosMarcados = Array.from(
      document.querySelectorAll('input[name="chk-etiqueta-cat"]:checked')
    ).map(c => c.value);

    await salvarPrato({
      id: el('input-cat-prato-id').value || undefined,
      nome: el('input-cat-prato-nome').value,
      categoria_id: el('select-cat-prato-categoria').value,
      etiquetas_avisos: avisosMarcados,
      texto_ingredientes: el('input-cat-prato-ingredientes').value,
      descricao_comercial: el('input-cat-prato-descricao').value,
      eh_sub_receita: el('chk-cat-prato-subreceita').checked
    });

    el('form-editor-prato-catalogo').classList.add('oculto');
    renderizarAbaCatalogoPratos();
    renderizarAbaHistoricoAuditoria();
    exibirNotificacao('Prato salvo no catálogo!');
  });

  el('lista-catalogo-pratos').addEventListener('click', async ev => {
    const btnEditar = ev.target.closest('[data-editar-prato-banco]');
    if (btnEditar) {
      const prato = listarPratos().find(p => p.id === btnEditar.dataset.editarPratoBanco);
      if (prato) abrirFormularioEditorPratoCatalogo(prato);
      return;
    }
    const btnExcluir = ev.target.closest('[data-excluir-prato-banco]');
    if (btnExcluir) {
      await excluirPrato(btnExcluir.dataset.excluirPratoBanco);
      renderizarAbaCatalogoPratos();
      renderizarAbaHistoricoAuditoria();
      exibirNotificacao('Prato removido.');
    }
  });

  el('btn-adicionar-termo-dic').addEventListener('click', async () => {
    try {
      await salvarTermoDicionario(el('input-dic-digitado').value, el('input-dic-padrao').value);
      el('input-dic-digitado').value = '';
      el('input-dic-padrao').value = '';
      renderizarAbaDicionarioMarca();
      exibirNotificacao('Regra de grafia adicionada!');
    } catch (erro) {
      exibirNotificacao(erro.message);
    }
  });

  el('lista-termos-dicionario').addEventListener('click', async ev => {
    const btn = ev.target.closest('[data-excluir-termo-dic]');
    if (btn) {
      await excluirTermoDicionario(btn.dataset.excluirTermoDic);
      renderizarAbaDicionarioMarca();
    }
  });

  el('lista-historico-auditoria').addEventListener('click', async ev => {
    const btn = ev.target.closest('[data-restaurar-historico]');
    if (!btn) return;
    try {
      await restaurarVersaoHistorico(btn.dataset.restaurarHistorico);
      renderizarAbaCatalogoPratos();
      renderizarAbaHistoricoAuditoria();
      exibirNotificacao('Versão restaurada com sucesso!');
    } catch (erro) {
      exibirNotificacao(erro.message);
    }
  });

  el('btn-salvar-testar-conexoes').addEventListener('click', async () => {
    salvarConfigConexao({
      usuarioAtual: el('input-cfg-usuario').value,
      supabaseUrl: el('input-cfg-supabase-url').value,
      supabaseAnonKey: el('input-cfg-supabase-key').value,
      urlPonteDrive: el('input-cfg-drive-url').value,
      repoGithub: el('input-cfg-github-repo').value
    });

    await inicializarBancoDados();
    await sincronizarAtivosVisuais();
    atualizarIndicadorConexao();
    atualizarPainelFilaInterface();
    renderizarAbaCatalogoPratos();
    exibirNotificacao('Conexões salvas e sincronizadas!');
  });

  el('btn-exportar-json').addEventListener('click', () => {
    const blob = new Blob([exportarBackupJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `backup-matos-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  });

  el('btn-importar-json').addEventListener('click', () => el('input-importar-json').click());
  el('input-importar-json').addEventListener('change', async ev => {
    const arq = ev.target.files?.[0];
    if (!arq) return;
    try {
      const texto = await arq.text();
      importarBackupJson(texto);
      renderizarAbaCatalogoPratos();
      atualizarPainelFilaInterface();
      exibirNotificacao('Backup importado com sucesso!');
    } catch (erro) {
      exibirNotificacao(erro.message);
    }
  });
}

document.addEventListener('DOMContentLoaded', iniciarAplicacao);