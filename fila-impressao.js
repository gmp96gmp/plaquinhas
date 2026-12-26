/**
 * ============================================================================
 * MODULO: fila-impressao.js
 * Aplicacao: Gerador de Plaquinhas de Buffet - Matos Restaurante
 * Funcao: Gestao da fila acumulada de solicitacoes, calculo de aproveitamento
 *         e geometria centralizada da folha A4, e montagem do lote de revisao.
 * ============================================================================
 */

import {
  gerarUuid,
  listarFilaBanco,
  inserirItemFilaBanco,
  atualizarStatusItensFilaBanco,
  listarPratos,
  listarCategorias,
  obterCategoriaIndefinido,
  listarDicionarioMarca
} from './banco-dados.js';

import {
  corrigirNomePrato,
  normalizarParaComparacao
} from './corretor-ortografico.js';


// Bloco 1: Limites Fisicos e Constantes da Folha A4
export const LIMITE_MINIMO_CARD_MM = 25;
export const LIMITE_MAXIMO_CARACTERES_PRATO = 48;

const DIMENSOES_A4_MM = {
  retrato: { largura: 210, altura: 297 },
  paisagem: { largura: 297, altura: 210 }
};


// Bloco 2: Calculo Geometrico da Folha A4 (Tamanho Fixo, Grade e Centralizacao)
export function calcularGeometriaFolhaA4(layoutGlobal = {}) {
  const orientacao = layoutGlobal.orientacao === 'paisagem' ? 'paisagem' : 'retrato';
  const folha = DIMENSOES_A4_MM[orientacao];

  const margemMaxSegura = Math.floor((Math.min(folha.largura, folha.altura) - LIMITE_MINIMO_CARD_MM) / 2);
  const margemMm = Math.max(0, Math.min(margemMaxSegura, Number(layoutGlobal.margemMm) || 0));

  const larguraUtilMm = Math.max(LIMITE_MINIMO_CARD_MM, folha.largura - margemMm * 2);
  const alturaUtilMm = Math.max(LIMITE_MINIMO_CARD_MM, folha.altura - margemMm * 2);

  const ehPapelDobrado = layoutGlobal.modeloFisico === 'papel-dobrado';
  const fatorAlturaDobra = ehPapelDobrado ? 2 : 1;
  const ehPresetPadrao = layoutGlobal.presetTamanho !== 'personalizado';

  // Limites maximos de colunas e linhas sem violar os 25 mm minimos em cada dimensao
  const maxColunasPermitidas = Math.max(1, Math.floor(larguraUtilMm / LIMITE_MINIMO_CARD_MM));
  const maxLinhasPermitidas = Math.max(
    1,
    Math.floor(alturaUtilMm / (LIMITE_MINIMO_CARD_MM * fatorAlturaDobra))
  );

  let larguraCardMm = 70;
  let alturaFrenteCardMm = 40;
  let colunas = 1;
  let linhas = 1;

  if (ehPresetPadrao) {
    // Padrao travado em 7,0 x 4,0 cm
    larguraCardMm = 70;
    alturaFrenteCardMm = 40;
    const alturaSlotMm = alturaFrenteCardMm * fatorAlturaDobra;

    colunas = Math.max(1, Math.floor((larguraUtilMm + 0.05) / larguraCardMm));
    linhas = Math.max(1, Math.floor((alturaUtilMm + 0.05) / alturaSlotMm));
  } else if (layoutGlobal.usarGradeQuantidade) {
    // Calculo automatico dividindo a area util pela quantidade por linha e coluna
    colunas = Math.max(1, Math.min(maxColunasPermitidas, Math.round(Number(layoutGlobal.colunasPorFolha) || 3)));
    linhas = Math.max(1, Math.min(maxLinhasPermitidas, Math.round(Number(layoutGlobal.linhasPorFolha) || 5)));

    larguraCardMm = Math.max(LIMITE_MINIMO_CARD_MM, Number((larguraUtilMm / colunas).toFixed(2)));
    const alturaSlotBruta = alturaUtilMm / linhas;
    alturaFrenteCardMm = Math.max(
      LIMITE_MINIMO_CARD_MM,
      Number((alturaSlotBruta / fatorAlturaDobra).toFixed(2))
    );
  } else {
    // Medida personalizada livre em centimetros (respeitando minimo de 2,5 cm = 25 mm)
    const largDigitadaMm = (Number(layoutGlobal.larguraCm) || 7) * 10;
    const altDigitadaMm = (Number(layoutGlobal.alturaCm) || 4) * 10;

    larguraCardMm = Math.max(LIMITE_MINIMO_CARD_MM, Math.min(larguraUtilMm, largDigitadaMm));
    alturaFrenteCardMm = Math.max(
      LIMITE_MINIMO_CARD_MM,
      Math.min(alturaUtilMm / fatorAlturaDobra, altDigitadaMm)
    );

    const alturaSlotMm = alturaFrenteCardMm * fatorAlturaDobra;
    colunas = Math.max(1, Math.floor((larguraUtilMm + 0.05) / larguraCardMm));
    linhas = Math.max(1, Math.floor((alturaUtilMm + 0.05) / alturaSlotMm));
  }

  const alturaSlotTotalMm = alturaFrenteCardMm * fatorAlturaDobra;
  const larguraGradeTotalMm = colunas * larguraCardMm;
  const alturaGradeTotalMm = linhas * alturaSlotTotalMm;

  const centralizar = layoutGlobal.centralizarFolha !== false;
  const offsetXMm = centralizar
    ? Math.max(margemMm, (folha.largura - larguraGradeTotalMm) / 2)
    : margemMm;
  const offsetYMm = centralizar
    ? Math.max(margemMm, (folha.altura - alturaGradeTotalMm) / 2)
    : margemMm;

  return {
    orientacao,
    larguraFolhaMm: folha.largura,
    alturaFolhaMm: folha.altura,
    margemMm,
    larguraUtilMm,
    alturaUtilMm,
    ehPapelDobrado,
    ehPresetPadrao,
    larguraCardMm,
    alturaFrenteCardMm,
    alturaSlotTotalMm,
    larguraCardCm: Number((larguraCardMm / 10).toFixed(2)),
    alturaFrenteCardCm: Number((alturaFrenteCardMm / 10).toFixed(2)),
    colunas,
    linhas,
    maxColunasPermitidas,
    maxLinhasPermitidas,
    capacidadePorFolha: colunas * linhas,
    larguraGradeTotalMm,
    alturaGradeTotalMm,
    offsetXMm,
    offsetYMm
  };
}


// Bloco 3: Medidor de Aproveitamento e Operacoes da Fila Rapida
export function obterResumoOcupacaoFila(layoutGlobal = {}) {
  const geometria = calcularGeometriaFolhaA4(layoutGlobal);
  const itensPendentes = listarFilaBanco(true);

  const totalPlaquinhas = itensPendentes.reduce(
    (soma, item) => soma + Math.max(1, Number(item.quantidade_copias) || 1),
    0
  );

  const capacidade = geometria.capacidadePorFolha;
  const folhasCompletas = Math.floor(totalPlaquinhas / capacidade);
  const restoUltimaFolha = totalPlaquinhas % capacidade;

  let percentualFolhaAtual = 0;
  if (totalPlaquinhas > 0) {
    percentualFolhaAtual = restoUltimaFolha === 0
      ? 100
      : Math.round((restoUltimaFolha / capacidade) * 100);
  }

  const faltamParaFecharFolha = totalPlaquinhas === 0
    ? capacidade
    : (restoUltimaFolha === 0 ? 0 : capacidade - restoUltimaFolha);

  return {
    itens: itensPendentes,
    quantidadeRegistros: itensPendentes.length,
    totalPlaquinhas,
    capacidadePorFolha: capacidade,
    folhasCompletas,
    restoUltimaFolha,
    folhasNecessarias: totalPlaquinhas === 0 ? 0 : Math.ceil(totalPlaquinhas / capacidade),
    percentualFolhaAtual,
    faltamParaFecharFolha,
    geometria
  };
}

export async function enviarSolicitacaoRapida({
  textoPrato,
  quantidadeCopias = 1,
  solicitante = 'Equipe',
  observacaoExtra = ''
}) {
  const nomeLimpo = String(textoPrato || '').replace(/\s+/g, ' ').trim();
  if (!nomeLimpo) {
    throw new Error('Digite o nome do prato para adicionar a fila.');
  }

  const pratos = listarPratos();
  const dicionario = listarDicionarioMarca();
  const analise = corrigirNomePrato(nomeLimpo, pratos, dicionario);
  const pratoExistente = analise.pratoExistente;

  return inserirItemFilaBanco({
    texto_solicitado: nomeLimpo.slice(0, LIMITE_MAXIMO_CARACTERES_PRATO),
    nome_revisado: analise.nomeCorrigido.slice(0, LIMITE_MAXIMO_CARACTERES_PRATO),
    prato_id: pratoExistente ? pratoExistente.id : null,
    categoria_id: pratoExistente ? pratoExistente.categoria_id : null,
    etiquetas_avisos: pratoExistente ? (pratoExistente.etiquetas_avisos || []) : [],
    observacao_extra: String(observacaoExtra || '').trim(),
    tipo_subtitulo: observacaoExtra ? 'observacao' : (pratoExistente?.tipo_subtitulo_padrao || 'nenhum'),
    quantidade_copias: Math.max(1, Math.min(50, Number(quantidadeCopias) || 1)),
    solicitante: String(solicitante || 'Equipe').trim(),
    origem: 'web'
  });
}

export async function enviarLoteParaFila({ textoMultilinha, solicitante = 'Equipe' }) {
  const linhas = extrairLinhasDeTexto(textoMultilinha);
  if (linhas.length === 0) {
    throw new Error('Digite ao menos um prato para enviar a fila.');
  }

  const inseridos = [];
  for (const linha of linhas) {
    const item = await enviarSolicitacaoRapida({
      textoPrato: linha.nome,
      quantidadeCopias: linha.copias,
      solicitante
    });
    inseridos.push(item);
  }
  return inseridos;
}

export async function cancelarItemDaFila(itemId) {
  await atualizarStatusItensFilaBanco([itemId], 'cancelado');
}

export async function limparTodaFilaPendente() {
  const pendentes = listarFilaBanco(true);
  const ids = pendentes.map(i => i.id);
  if (ids.length > 0) {
    await atualizarStatusItensFilaBanco(ids, 'cancelado');
  }
}

export async function concluirImpressaoDaFila(listaIdsFila = []) {
  const idsLimpos = (listaIdsFila || []).filter(Boolean);
  if (idsLimpos.length > 0) {
    await atualizarStatusItensFilaBanco(idsLimpos, 'impresso');
  }
}


// Bloco 4: Montagem do Lote de Revisao (Tela 1 -> Tela 2)
export function criarSessaoRevisao({
  textoListaManual = '',
  incluirFilaAcumulada = true
}) {
  const pratosCatalogo = listarPratos();
  const categorias = listarCategorias();
  const catIndefinido = obterCategoriaIndefinido();
  const dicionario = listarDicionarioMarca();

  const entradasBrutas = [];

  if (incluirFilaAcumulada) {
    const itensFila = listarFilaBanco(true);
    itensFila.forEach(itemFila => {
      entradasBrutas.push({
        filaId: itemFila.id,
        textoOriginal: itemFila.texto_solicitado,
        copias: Math.max(1, Number(itemFila.quantidade_copias) || 1),
        observacaoInicial: itemFila.observacao_extra || '',
        solicitante: itemFila.solicitante || 'Fila',
        origem: itemFila.origem || 'fila'
      });
    });
  }

  const linhasManuais = extrairLinhasDeTexto(textoListaManual);
  linhasManuais.forEach(linha => {
    entradasBrutas.push({
      filaId: null,
      textoOriginal: linha.nome,
      copias: linha.copias,
      observacaoInicial: '',
      solicitante: 'Lista Manual',
      origem: 'manual'
    });
  });

  if (entradasBrutas.length === 0) {
    throw new Error('Adicione pratos na lista ou puxe solicitacoes pendentes da fila.');
  }

  const idsCategoriasValidas = new Set(categorias.map(c => c.id));

  return entradasBrutas.map((entrada, indice) => {
    const resultadoCorrecao = corrigirNomePrato(entrada.textoOriginal, pratosCatalogo, dicionario);
    const pratoBase = resultadoCorrecao.pratoExistente;

    const categoriaResolvida = (pratoBase && idsCategoriasValidas.has(pratoBase.categoria_id))
      ? pratoBase.categoria_id
      : catIndefinido.id;

    const observacaoInicial = entrada.observacaoInicial || pratoBase?.observacao_padrao || '';
    const tipoSubtituloInicial = entrada.observacaoInicial
      ? 'observacao'
      : (pratoBase?.tipo_subtitulo_padrao || 'nenhum');

    return {
      itemSessaoId: gerarUuid(),
      ordem: indice + 1,
      filaId: entrada.filaId,
      solicitante: entrada.solicitante,
      origem: entrada.origem,
      nomeInputInicial: resultadoCorrecao.nomeOriginal,
      nomeSugeridoCorretor: resultadoCorrecao.nomeCorrigido.slice(0, LIMITE_MAXIMO_CARACTERES_PRATO),
      nomeFinal: resultadoCorrecao.nomeCorrigido.slice(0, LIMITE_MAXIMO_CARACTERES_PRATO),
      foiCorrigidoAutomaticamente: resultadoCorrecao.foiAlterado,
      origemCorrecao: resultadoCorrecao.origemCorrecao,
      pratoCatalogoId: pratoBase ? pratoBase.id : null,
      jaExisteNoCatalogo: Boolean(pratoBase),
      categoria_id: categoriaResolvida,
      etiquetas_avisos: pratoBase ? [...(pratoBase.etiquetas_avisos || [])] : [],
      observacao_padrao: observacaoInicial,
      texto_ingredientes: pratoBase?.texto_ingredientes || '',
      descricao_comercial: pratoBase?.descricao_comercial || '',
      tipo_subtitulo: tipoSubtituloInicial,
      quantidade_copias: entrada.copias,
      validado: false,
      modoValidacao: null // 'salvo-catalogo' | 'apenas-documento'
    };
  });
}

export function reavaliarExistenciaNoCatalogo(nomeDigitado, listaPratos = []) {
  const chave = normalizarParaComparacao(nomeDigitado);
  if (!chave) return null;
  return listaPratos.find(p => normalizarParaComparacao(p.nome) === chave) || null;
}


// Bloco 5: Analisador de Linhas Digitadas ou Coladas (Suporta "2x Lasanha" ou "Lasanha (2)")
function extrairLinhasDeTexto(textoMultilinha) {
  const bruto = String(textoMultilinha || '');
  if (!bruto.trim()) return [];

  return bruto
    .split(/\r?\n|;/)
    .map(linha => linha.replace(/^[\s•\-*]+/, '').trim())
    .filter(Boolean)
    .map(linha => {
      let copias = 1;
      let nome = linha;

      const prefixoQtd = linha.match(/^(\d{1,2})\s*[xX]\s+(.+)$/);
      const sufixoQtd = linha.match(/^(.+?)\s*\((\d{1,2})x?\)$/);

      if (prefixoQtd) {
        copias = Math.max(1, Number(prefixoQtd[1]));
        nome = prefixoQtd[2].trim();
      } else if (sufixoQtd) {
        nome = sufixoQtd[1].trim();
        copias = Math.max(1, Number(sufixoQtd[2]));
      }

      return {
        nome: nome.slice(0, LIMITE_MAXIMO_CARACTERES_PRATO),
        copias
      };
    })
    .filter(item => item.nome.length > 0);
}