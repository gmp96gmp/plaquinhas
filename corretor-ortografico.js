/**
 * ============================================================================
 * MODULO: corretor-ortografico.js
 * Aplicacao: Ecossistema Matos Restaurante (Plaquinhas e Cardapio)
 * Funcao: Correcao ortografica gastronomica, padrao de grafia da marca,
 *         aprendizado por palavra do catalogo e geracao da lista suspensa.
 * ============================================================================
 */

// Bloco 1: Vocabulario Gastronomico Base e Regras de Preposicoes/Crases
const PREPOSICOES_MINUSCULAS = new Set([
  'de', 'da', 'do', 'das', 'dos', 'em', 'na', 'no', 'nas', 'nos',
  'ao', 'aos', 'com', 'sem', 'por', 'para', 'sob', 'e', 'ou', 'a', 'à', 'às'
]);

const VOCABULARIO_CULINARIO_BASE = {
  'mussarela': 'Muçarela',
  'mucarela': 'Muçarela',
  'mozarela': 'Muçarela',
  'bufala': 'Búfala',
  'parmesao': 'Parmesão',
  'provolone': 'Provolone',
  'requeijao': 'Requeijão',
  'file': 'Filé',
  'contrafile': 'Contrafilé',
  'contra-file': 'Contrafilé',
  'alcatra': 'Alcatra',
  'maminha': 'Maminha',
  'cupim': 'Cupim',
  'costela': 'Costela',
  'suino': 'Suíno',
  'suina': 'Suína',
  'linguica': 'Linguiça',
  'calabresa': 'Calabresa',
  'camarao': 'Camarão',
  'camaroes': 'Camarões',
  'salmao': 'Salmão',
  'tilapia': 'Tilápia',
  'bacalhau': 'Bacalhau',
  'merluza': 'Merluza',
  'feijao': 'Feijão',
  'baiao': 'Baião',
  'macarrao': 'Macarrão',
  'espaguete': 'Espaguete',
  'talharim': 'Talharim',
  'nhoque': 'Nhoque',
  'lasanha': 'Lasanha',
  'canelone': 'Canelone',
  'rondelli': 'Rondelli',
  'fricasse': 'Fricassê',
  'sufle': 'Suflê',
  'pure': 'Purê',
  'brocolis': 'Brócolis',
  'abobora': 'Abóbora',
  'abobrinha': 'Abobrinha',
  'berinjela': 'Berinjela',
  'chuchu': 'Chuchu',
  'mandioca': 'Mandioca',
  'macaxeira': 'Macaxeira',
  'agriao': 'Agrião',
  'rucula': 'Rúcula',
  'alface': 'Alface',
  'tomate': 'Tomate',
  'cebola': 'Cebola',
  'alho': 'Alho',
  'limao': 'Limão',
  'maracuja': 'Maracujá',
  'abacaxi': 'Abacaxi',
  'pessego': 'Pêssego',
  'maca': 'Maçã',
  'hortela': 'Hortelã',
  'manjericao': 'Manjericão',
  'acafrao': 'Açafrão',
  'champignon': 'Champignon',
  'funghi': 'Funghi',
  'shimeji': 'Shimeji',
  'shitake': 'Shitake',
  'yakisoba': 'Yakisoba',
  'ceviche': 'Ceviche',
  'carpaccio': 'Carpaccio',
  'parmegiana': 'Parmegiana',
  'parmegianna': 'Parmegiana',
  'bolonhesa': 'Bolonhesa',
  'milanesa': 'Milanesa',
  'carbonara': 'Carbonara',
  'alfredo': 'Alfredo',
  'puttanesca': 'Puttanesca',
  'pesto': 'Pesto',
  'gorgonzola': 'Gorgonzola',
  'cheddar': 'Cheddar',
  'catupiry': 'Catupiry',
  'bechamel': 'Bechamel',
  'madeira': 'Madeira',
  'mostarda': 'Mostarda',
  'laranja': 'Laranja',
  'tropeiro': 'Tropeiro',
  'mineira': 'Mineira',
  'brasileira': 'Brasileira',
  'portuguesa': 'Portuguesa',
  'caesar': 'Caesar',
  'caprese': 'Caprese',
  'maionese': 'Maionese',
  'salpicao': 'Salpicão',
  'empadão': 'Empadão',
  'empadao': 'Empadão',
  'escondidinho': 'Escondidinho'
};

const EXPRESSOES_COMPOSTAS_E_CRASE = [
  { regex: /\ba\s+parmegiana\b/gi, substituto: 'à Parmegiana' },
  { regex: /\ba\s+bolonhesa\b/gi, substituto: 'à Bolonhesa' },
  { regex: /\ba\s+milanesa\b/gi, substituto: 'à Milanesa' },
  { regex: /\ba\s+mineira\b/gi, substituto: 'à Mineira' },
  { regex: /\ba\s+brasileira\b/gi, substituto: 'à Brasileira' },
  { regex: /\ba\s+portuguesa\b/gi, substituto: 'à Portuguesa' },
  { regex: /\ba\s+grega\b/gi, substituto: 'à Grega' },
  { regex: /\ba\s+moda\b/gi, substituto: 'à Moda' },
  { regex: /\ba\s+dore\b/gi, substituto: 'à Dorê' },
  { regex: /\ba\s+dorê\b/gi, substituto: 'à Dorê' },
  { regex: /\ba\s+role\b/gi, substituto: 'à Rolê' },
  { regex: /\ba\s+rolê\b/gi, substituto: 'à Rolê' },
  { regex: /\ba\s+campanha\b/gi, substituto: 'à Campanha' },
  { regex: /\ba\s+pizzaiolo\b/gi, substituto: 'à Pizzaiolo' },
  { regex: /\ba\s+belle\s+meuniere\b/gi, substituto: 'à Belle Meunière' },
  { regex: /\bcarne\s+seca\b/gi, substituto: 'Carne-Seca' },
  { regex: /\bcouve\s+flor\b/gi, substituto: 'Couve-Flor' },
  { regex: /\bbatata\s+doce\b/gi, substituto: 'Batata-Doce' },
  { regex: /\bgrao\s+de\s+bico\b/gi, substituto: 'Grão-de-Bico' },
  { regex: /\bgrão\s+de\s+bico\b/gi, substituto: 'Grão-de-Bico' }
];


// Bloco 2: Funcoes de Normalizacao e Distancia de Levenshtein
export function normalizarParaComparacao(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function calcularDistanciaLevenshtein(a, b) {
  const s1 = String(a || '');
  const s2 = String(b || '');
  if (s1 === s2) return 0;
  if (!s1.length) return s2.length;
  if (!s2.length) return s1.length;

  const matriz = Array.from({ length: s1.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= s2.length; j++) matriz[0][j] = j;

  for (let i = 1; i <= s1.length; i++) {
    for (let j = 1; j <= s2.length; j++) {
      const custo = s1[i - 1] === s2[j - 1] ? 0 : 1;
      matriz[i][j] = Math.min(
        matriz[i - 1][j] + 1,
        matriz[i][j - 1] + 1,
        matriz[i - 1][j - 1] + custo
      );
    }
  }
  return matriz[s1.length][s2.length];
}

export function calcularSimilaridade(textoA, textoB) {
  const normA = normalizarParaComparacao(textoA);
  const normB = normalizarParaComparacao(textoB);
  if (!normA && !normB) return 1;
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const maior = Math.max(normA.length, normB.length);
  const distancia = calcularDistanciaLevenshtein(normA, normB);
  return (maior - distancia) / maior;
}


// Bloco 3: Aprendizado Dinamico de Palavras a partir do Catalogo da Casa
function extrairVocabularioAprendidoDoCatalogo(listaPratos) {
  const mapaPalavras = new Map();
  (listaPratos || []).forEach(prato => {
    const palavras = String(prato.nome || '').split(/\s+/);
    palavras.forEach(palavraReal => {
      const limpa = palavraReal.replace(/[(),.]/g, '').trim();
      const chave = normalizarParaComparacao(limpa);
      if (chave.length >= 4 && !PREPOSICOES_MINUSCULAS.has(chave)) {
        mapaPalavras.set(chave, limpa);
      }
    });
  });
  return mapaPalavras;
}

function criarMapaDicionarioMarca(dicionarioMarca) {
  const mapa = new Map();
  (dicionarioMarca || []).forEach(item => {
    const chave = normalizarParaComparacao(item.termo_digitado);
    if (chave && item.termo_padrao) {
      mapa.set(chave, String(item.termo_padrao).trim());
    }
  });
  return mapa;
}

function palavrasDeConteudoEquivalentes(nomeDigitado, nomeCandidato) {
  const extrairConteudo = txt =>
    normalizarParaComparacao(txt)
      .split(/\s+/)
      .filter(p => p.length >= 3 && !PREPOSICOES_MINUSCULAS.has(p));

  const palavrasA = extrairConteudo(nomeDigitado);
  const palavrasB = extrairConteudo(nomeCandidato);
  if (palavrasA.length !== palavrasB.length || palavrasA.length === 0) return false;

  for (let i = 0; i < palavrasA.length; i++) {
    const sim = calcularSimilaridade(palavrasA[i], palavrasB[i]);
    if (sim < 0.78) return false;
  }
  return true;
}


// Bloco 4: Pipeline Principal de Correcao em 3 Niveis
export function corrigirNomePrato(textoBruto, listaPratos = [], dicionarioMarca = []) {
  const nomeOriginal = String(textoBruto || '').replace(/\s+/g, ' ').trim();
  if (!nomeOriginal) {
    return {
      nomeOriginal: '',
      nomeCorrigido: '',
      foiAlterado: false,
      pratoExistente: null,
      origemCorrecao: 'vazio'
    };
  }

  const chaveInput = normalizarParaComparacao(nomeOriginal);

  // Nivel 1: Busca de prato inteiro no catalogo validado (exato ou erro leve de digitacao)
  let pratoExato = listaPratos.find(p => normalizarParaComparacao(p.nome) === chaveInput);
  if (pratoExato) {
    return {
      nomeOriginal,
      nomeCorrigido: pratoExato.nome,
      foiAlterado: pratoExato.nome !== nomeOriginal,
      pratoExistente: pratoExato,
      origemCorrecao: 'catalogo-exato'
    };
  }

  let melhorCandidato = null;
  let melhorScore = 0;
  for (const prato of listaPratos) {
    const score = calcularSimilaridade(nomeOriginal, prato.nome);
    if (score >= 0.86 && score > melhorScore && palavrasDeConteudoEquivalentes(nomeOriginal, prato.nome)) {
      melhorCandidato = prato;
      melhorScore = score;
    }
  }

  if (melhorCandidato) {
    return {
      nomeOriginal,
      nomeCorrigido: melhorCandidato.nome,
      foiAlterado: melhorCandidato.nome !== nomeOriginal,
      pratoExistente: melhorCandidato,
      origemCorrecao: 'catalogo-aproximado'
    };
  }

  // Nivel 2: Analise palavra por palavra (Dicionario da Marca + Aprendizado + Culinario)
  const mapaMarca = criarMapaDicionarioMarca(dicionarioMarca);
  const mapaCatalogo = extrairVocabularioAprendidoDoCatalogo(listaPratos);

  const tokens = nomeOriginal.split(/\s+/);
  const tokensCorrigidos = tokens.map((tokenBruto, indice) => {
    const tokenMinusculo = tokenBruto.toLowerCase();
    const chaveToken = normalizarParaComparacao(tokenBruto);

    if (!chaveToken) return tokenBruto;

    // Preposicoes permanecem minusculas (exceto se forem a primeira palavra do prato)
    if (indice > 0 && PREPOSICOES_MINUSCULAS.has(tokenMinusculo)) {
      return tokenMinusculo;
    }

    // 2.1. Correspondencia direta no Dicionario da Marca (ex: estrogonofe -> Strogonoff)
    if (mapaMarca.has(chaveToken)) {
      return mapaMarca.get(chaveToken);
    }

    // 2.2. Correspondencia aproximada no Dicionario da Marca (ex: estragonofe -> Strogonoff)
    if (chaveToken.length >= 5) {
      for (const [termoChave, termoPadrao] of mapaMarca.entries()) {
        if (calcularSimilaridade(chaveToken, termoChave) >= 0.82) {
          return termoPadrao;
        }
      }
    }

    // 2.3. Palavra ja existente no catalogo validado da casa
    if (mapaCatalogo.has(chaveToken)) {
      return mapaCatalogo.get(chaveToken);
    }

    // 2.4. Aprendizado por aproximacao de palavras do catalogo (ex: risoto -> Risotto)
    if (chaveToken.length >= 5) {
      for (const [palavraChave, palavraReal] of mapaCatalogo.entries()) {
        const mesmaTerminacao = chaveToken.slice(-1) === palavraChave.slice(-1) ||
          (chaveToken.endsWith('fe') && palavraChave.endsWith('ff'));
        if (mesmaTerminacao && calcularSimilaridade(chaveToken, palavraChave) >= 0.81) {
          return palavraReal;
        }
      }
    }

    // 2.5. Vocabulario culinario em portugues
    if (VOCABULARIO_CULINARIO_BASE[chaveToken]) {
      return VOCABULARIO_CULINARIO_BASE[chaveToken];
    }

    // 2.6. Capitalizacao padrao (suporta palavras hifenizadas como Carne-Seca)
    return capitalizarPalavraComHifen(tokenMinusculo);
  });

  // Nivel 3: Gramatica gastronomica (expressoes compostas e crases)
  let fraseFinal = tokensCorrigidos.join(' ');
  EXPRESSOES_COMPOSTAS_E_CRASE.forEach(({ regex, substituto }) => {
    fraseFinal = fraseFinal.replace(regex, substituto);
  });

  // Garante inicial maiuscula no primeiro caractere do prato
  fraseFinal = fraseFinal.charAt(0).toUpperCase() + fraseFinal.slice(1);

  // Revalida se apos a correcao por palavras o nome bateu com algum prato do catalogo
  const pratoPosCorrecao = listaPratos.find(
    p => normalizarParaComparacao(p.nome) === normalizarParaComparacao(fraseFinal)
  ) || null;

  const nomeFinal = pratoPosCorrecao ? pratoPosCorrecao.nome : fraseFinal;

  return {
    nomeOriginal,
    nomeCorrigido: nomeFinal,
    foiAlterado: nomeFinal !== nomeOriginal,
    pratoExistente: pratoPosCorrecao,
    origemCorrecao: pratoPosCorrecao ? 'catalogo-pos-correcao' : 'gramatica-e-marca'
  };
}

function capitalizarPalavraComHifen(palavra) {
  return palavra
    .split('-')
    .map(parte => {
      if (!parte) return '';
      if (PREPOSICOES_MINUSCULAS.has(parte)) return parte;
      return parte.charAt(0).toUpperCase() + parte.slice(1);
    })
    .join('-');
}


// Bloco 5: Gerador de Opcoes da Lista Suspensa Editavel (Combobox de Revisao)
export function gerarOpcoesListaSuspensa({
  textoCampoAtual = '',
  textoInputInicial = '',
  nomeCorrigidoInicial = '',
  foiCorrigidoInicialmente = false,
  listaPratos = []
}) {
  const digitadoLimpo = String(textoCampoAtual || '').replace(/\s+/g, ' ').trim();
  const inicialLimpo = String(textoInputInicial || '').replace(/\s+/g, ' ').trim();
  const corrigidoLimpo = String(nomeCorrigidoInicial || '').replace(/\s+/g, ' ').trim();

  // Define qual grafia aparece na 1a opcao fixa de adicionar ao banco
  let grafiaParaAdicionar = digitadoLimpo;
  if (!grafiaParaAdicionar) {
    grafiaParaAdicionar = foiCorrigidoInicialmente ? corrigidoLimpo : inicialLimpo;
  } else if (
    digitadoLimpo === corrigidoLimpo &&
    !foiCorrigidoInicialmente &&
    inicialLimpo
  ) {
    grafiaParaAdicionar = inicialLimpo;
  }

  const opcoes = [];

  if (grafiaParaAdicionar) {
    opcoes.push({
      tipo: 'adicionar-banco',
      rotulo: `Adicionar "${grafiaParaAdicionar}" ao banco de dados`,
      valorNome: grafiaParaAdicionar,
      prato: null
    });
  }

  const termoFiltro = normalizarParaComparacao(digitadoLimpo || corrigidoLimpo || inicialLimpo);
  const candidatos = (listaPratos || [])
    .map(prato => {
      const normPrato = normalizarParaComparacao(prato.nome);
      const contemTrecho = termoFiltro && normPrato.includes(termoFiltro);
      const score = termoFiltro ? calcularSimilaridade(termoFiltro, normPrato) : 0.5;
      return {
        prato,
        relevancia: contemTrecho ? score + 0.5 : score
      };
    })
    .filter(item => !termoFiltro || item.relevancia >= 0.42)
    .sort((a, b) => b.relevancia - a.relevancia)
    .slice(0, 7);

  candidatos.forEach(({ prato }) => {
    opcoes.push({
      tipo: 'selecionar-existente',
      rotulo: prato.nome,
      valorNome: prato.nome,
      prato
    });
  });

  return opcoes;
}