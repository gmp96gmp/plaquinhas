/**
 * ============================================================================
 * MODULO: motor-grafico.js
 * Aplicacao: Gerador de Plaquinhas de Buffet - Matos Restaurante
 * Funcao: Renderizacao Canvas 2D em alta definicao (zero corte em cursivas),
 *         recorte vetorial de viewBox SVG + reducao progressiva (mipmap),
 *         carimbos, mockup 3D Verde Ubatuba e exportacao A4 PNG 360 DPI.
 * ============================================================================
 */

import { normalizarHex } from './banco-dados.js';
import { calcularGeometriaFolhaA4, LIMITE_MAXIMO_CARACTERES_PRATO } from './fila-impressao.js';


// Bloco 1: Catalogos Visuais (Etiquetas Carimbo, Molduras, Fontes e Posicoes de Logo)
export const CATALOGO_ETIQUETAS_AVISOS = [
  { id: 'lactose', rotulo: 'CONTÉM LACTOSE', cor: '#0F5E63', formato: 'retangulo-duplo', icone: 'gota' },
  { id: 'camarao', rotulo: 'CONTÉM CAMARÃO', cor: '#B42318', formato: 'pilula', icone: 'camarao' },
  { id: 'gluten', rotulo: 'CONTÉM GLÚTEN', cor: '#8A4B08', formato: 'chanfrado', icone: 'trigo' },
  { id: 'amendoim', rotulo: 'CONTÉM AMENDOIM', cor: '#7C2D12', formato: 'pontilhado', icone: 'alerta' },
  { id: 'castanhas', rotulo: 'CONTÉM CASTANHAS', cor: '#6B3410', formato: 'retangulo-duplo', icone: 'folha' },
  { id: 'ovo', rotulo: 'CONTÉM OVO', cor: '#9A6700', formato: 'pilula', icone: 'gota' },
  { id: 'peixe', rotulo: 'CONTÉM PEIXE', cor: '#1D4ED8', formato: 'chanfrado', icone: 'onda' },
  { id: 'soja', rotulo: 'CONTÉM SOJA', cor: '#3F6212', formato: 'pontilhado', icone: 'folha' },
  { id: 'suino', rotulo: 'CARNE SUÍNA', cor: '#720709', formato: 'retangulo-duplo', icone: 'alerta' },
  { id: 'picante', rotulo: 'PICANTE', cor: '#B91C1C', formato: 'pilula', icone: 'chama' },
  { id: 'zero-lactose', rotulo: 'ZERO LACTOSE', cor: '#047857', formato: 'chanfrado', icone: 'check' },
  { id: 'sem-gluten', rotulo: 'SEM GLÚTEN', cor: '#15803D', formato: 'pilula', icone: 'check' },
  { id: 'vegano', rotulo: 'VEGANO', cor: '#166534', formato: 'retangulo-duplo', icone: 'folha' }
];

export const CATALOGO_MOLDURAS_PADRAO = [
  { id: 'dupla-classica', nome: 'Dupla Clássica Matos', origem: 'padrao' },
  { id: 'floral-aquarela', nome: 'Floral Aquarela Buffet', origem: 'padrao' },
  { id: 'minimalista-fina', nome: 'Minimalista Fina', origem: 'padrao' },
  { id: 'cantos-chanfrados', nome: 'Cantos Chanfrados', origem: 'padrao' },
  { id: 'cantoneira-elegante', nome: 'Cantoneira Elegante', origem: 'padrao' },
  { id: 'pontilhada-bistro', nome: 'Pontilhada Bistrô', origem: 'padrao' },
  { id: 'sem-moldura', nome: 'Sem Moldura (Fundo Limpo)', origem: 'padrao' }
];

export const CATALOGO_FONTES_PADRAO = [
  { familia: 'Courgette', nome: 'Courgette (Cursiva Plaquinha)', categoria: 'cursiva', origem: 'padrao' },
  { familia: 'Dancing Script', nome: 'Dancing Script (Manuscrita)', categoria: 'cursiva', origem: 'padrao' },
  { familia: 'Great Vibes', nome: 'Great Vibes (Caligrafia Fina)', categoria: 'cursiva', origem: 'padrao' },
  { familia: 'Playfair Display', nome: 'Playfair Display (Clássica)', categoria: 'serifada', origem: 'padrao' },
  { familia: 'Cinzel', nome: 'Cinzel (Gastronomia Premium)', categoria: 'serifada', origem: 'padrao' },
  { familia: 'Lora', nome: 'Lora (Editorial Elegante)', categoria: 'serifada', origem: 'padrao' },
  { familia: 'Montserrat', nome: 'Montserrat (Moderna Limpa)', categoria: 'sem-serifa', origem: 'padrao' }
];

export const POSICOES_LOGO = [
  { id: 'rodape-centro', nome: 'Rodapé Centralizado' },
  { id: 'topo-centro', nome: 'Topo Centralizado' },
  { id: 'topo-esquerdo', nome: 'Canto Superior Esquerdo' },
  { id: 'topo-direito', nome: 'Canto Superior Direito' },
  { id: 'rodape-esquerdo', nome: 'Canto Inferior Esquerdo' },
  { id: 'rodape-direito', nome: 'Canto Inferior Direito' },
  { id: 'sem-logo', nome: 'Sem Logo' }
];

const DPI_IMPRESSAO = 300;
const PX_POR_MM_300DPI = DPI_IMPRESSAO / 25.4;
const FATOR_REDUCAO_MINIMA_FONTE = 0.80; // Maximo de 20% de reducao entre normal e menor
const LARGURA_MASTER_LOGO_PX = 2400;


// Bloco 2: Registro em Memoria de Logos, Molduras e Fontes Extras
const registroAtivos = {
  logos: new Map(),    // id -> { id, nomeExibicao, extensao, dataUrl, conteudoSvg, canvasAparado, temRasterEmbutido }
  molduras: new Map(), // id -> { id, nome, extensao, dataUrl, conteudoSvg, imagemCarregada, origem }
  fontesExtras: []     // [{ familia, nome, origem }]
};

const cacheLogosRecoloridas = new Map();
const cacheLogosDimensionadas = new Map();
let texturaFundoMockupCache = null;

function limparCachesDeLogo() {
  cacheLogosRecoloridas.clear();
  cacheLogosDimensionadas.clear();
}

function ativarSuavizacaoMaxima(ctx) {
  if (!ctx) return;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
}

export async function registrarAtivosCarregados({ logos = [], molduras = [] }) {
  limparCachesDeLogo();

  for (const logo of logos) {
    const idLogo = logo.id || logo.nomeBase || `logo-${registroAtivos.logos.size + 1}`;
    const preparado = await prepararImagemLogo(logo);
    if (preparado) {
      const temRasterEmbutido = Boolean(logo.conteudoSvg && /<image\b/i.test(logo.conteudoSvg));
      if (temRasterEmbutido) {
        console.warn(`[Matos] Aviso: O SVG "${logo.nomeExibicao || idLogo}" contem uma imagem rasterizada (<image>) embutida.`);
      }
      registroAtivos.logos.set(idLogo, {
        ...logo,
        id: idLogo,
        nomeExibicao: logo.nomeExibicao || logo.nomeArquivo || 'Logo Matos',
        canvasAparado: preparado,
        temRasterEmbutido
      });
    }
  }

  // Se o slot 'padrao' estiver ocupado por um PNG antigo do repositorio e houver
  // um SVG vetorial carregado (ex: logo-matos.svg do Google Drive), promove o SVG para 'padrao'
  const padraoAtual = registroAtivos.logos.get('padrao');
  if (!padraoAtual || padraoAtual.extensao !== 'svg' || padraoAtual.temRasterEmbutido) {
    const candidatosSvg = Array.from(registroAtivos.logos.values()).filter(
      l => l.id !== 'padrao' && l.extensao === 'svg' && l.canvasAparado
    );
    const melhorSvg =
      candidatosSvg.find(l => !l.temRasterEmbutido && /matos/i.test(`${l.nomeBase || ''} ${l.nomeExibicao || ''}`)) ||
      candidatosSvg.find(l => !l.temRasterEmbutido) ||
      candidatosSvg[0];

    if (melhorSvg) {
      registroAtivos.logos.set('padrao', {
        ...melhorSvg,
        id: 'padrao',
        nomeExibicao: `${melhorSvg.nomeExibicao} (Padrão)`
      });
    }
  }

  for (const moldura of molduras) {
    const idMoldura = `drive-${moldura.id || moldura.nomeBase}`;
    const img = await carregarElementoImagem(moldura.conteudoSvg, moldura.dataUrl);
    if (img) {
      registroAtivos.molduras.set(idMoldura, {
        id: idMoldura,
        nome: `📁 ${moldura.nomeExibicao || moldura.nomeArquivo}`,
        extensao: moldura.extensao,
        dataUrl: moldura.dataUrl,
        conteudoSvg: moldura.conteudoSvg,
        imagemCarregada: img,
        origem: 'drive'
      });
    }
  }
}

export async function adicionarLogoUploadLocal(arquivo) {
  const lido = await lerArquivoLocal(arquivo);
  const idLogo = `upload-${Date.now()}`;
  const itemBruto = {
    id: idLogo,
    nomeExibicao: arquivo.name.replace(/\.[^.]+$/, ''),
    extensao: lido.extensao,
    conteudoSvg: lido.conteudoSvg,
    dataUrl: lido.dataUrl
  };

  const canvasAparado = await prepararImagemLogo(itemBruto);
  if (!canvasAparado) throw new Error('Nao foi possivel processar a imagem da logo enviada.');

  limparCachesDeLogo();
  const itemFinal = {
    ...itemBruto,
    canvasAparado,
    temRasterEmbutido: Boolean(lido.conteudoSvg && /<image\b/i.test(lido.conteudoSvg))
  };
  registroAtivos.logos.set(idLogo, itemFinal);
  return itemFinal;
}

export async function adicionarMolduraUploadLocal(arquivo) {
  const lido = await lerArquivoLocal(arquivo);
  const img = await carregarElementoImagem(lido.conteudoSvg, lido.dataUrl);
  if (!img) throw new Error('Nao foi possivel carregar a imagem da moldura.');

  const idMoldura = `upload-moldura-${Date.now()}`;
  const item = {
    id: idMoldura,
    nome: `🖼️ ${arquivo.name.replace(/\.[^.]+$/, '')}`,
    extensao: lido.extensao,
    dataUrl: lido.dataUrl,
    conteudoSvg: lido.conteudoSvg,
    imagemCarregada: img,
    origem: 'upload'
  };
  registroAtivos.molduras.set(idMoldura, item);
  return item;
}

export async function adicionarFonteUploadLocal(arquivo) {
  const buffer = await arquivo.arrayBuffer();
  const nomeLimpo = arquivo.name
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  const familia = `FonteLocal_${nomeLimpo.replace(/[^a-zA-Z0-9]/g, '')}`;

  const face = new FontFace(familia, buffer);
  await face.load();
  document.fonts.add(face);

  const registro = { familia, nome: `📁 ${nomeLimpo}`, origem: 'upload' };
  if (!registroAtivos.fontesExtras.some(f => f.familia === familia)) {
    registroAtivos.fontesExtras.unshift(registro);
  }
  return registro;
}

export async function carregarFontesSubpastaGithub(repoGithub = '') {
  let usuarioRepo = String(repoGithub || '').trim();

  if (!usuarioRepo && typeof window !== 'undefined') {
    const host = window.location.hostname;
    const partesPath = window.location.pathname.split('/').filter(Boolean);
    if (host.endsWith('.github.io')) {
      const usuario = host.replace('.github.io', '');
      const repo = partesPath[0] || `${usuario}.github.io`;
      usuarioRepo = `${usuario}/${repo}`;
    }
  }

  if (!usuarioRepo || !usuarioRepo.includes('/')) return [];

  try {
    const urlApi = `https://api.github.com/repos/${usuarioRepo}/contents/fonte`;
    const resp = await fetch(urlApi);
    if (!resp.ok) return [];

    const arquivos = await resp.json();
    if (!Array.isArray(arquivos)) return [];

    const carregadas = [];
    for (const arq of arquivos) {
      if (!/\.(ttf|otf|woff2?)$/i.test(arq.name) || !arq.download_url) continue;
      const nomeExibicao = arq.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
      const familia = `FonteGithub_${nomeExibicao.replace(/[^a-zA-Z0-9]/g, '')}`;

      if (registroAtivos.fontesExtras.some(f => f.familia === familia)) continue;

      try {
        const face = new FontFace(familia, `url(${arq.download_url})`);
        await face.load();
        document.fonts.add(face);
        const itemFonte = { familia, nome: `📁 ${nomeExibicao}`, origem: 'github' };
        registroAtivos.fontesExtras.push(itemFonte);
        carregadas.push(itemFonte);
      } catch (erroFonte) {
        console.warn(`Fonte ${arq.name} ignorada:`, erroFonte);
      }
    }
    return carregadas;
  } catch {
    return [];
  }
}

export function listarLogosDisponiveis() {
  const lista = Array.from(registroAtivos.logos.values()).map(l => ({
    id: l.id,
    nomeExibicao: l.nomeExibicao,
    extensao: l.extensao,
    dataUrl: l.dataUrl
  }));
  if (lista.length === 0) {
    lista.push({
      id: 'padrao',
      nomeExibicao: 'Matos Restaurante (Tipográfica Interna)',
      extensao: 'interno',
      dataUrl: null
    });
  }
  return lista;
}

export function listarMoldurasDisponiveis() {
  const extras = Array.from(registroAtivos.molduras.values()).map(m => ({
    id: m.id,
    nome: m.nome,
    origem: m.origem
  }));
  return [...extras, ...CATALOGO_MOLDURAS_PADRAO];
}

export function listarFontesDisponiveis() {
  return [...registroAtivos.fontesExtras, ...CATALOGO_FONTES_PADRAO];
}


// Bloco 3: Recorte Vetorial de SVG, Remocao Suave de Fundo Branco e Mipmap 2x
function extrairViewBoxSvg(textoSvg) {
  const tagSvgMatch = textoSvg.match(/<svg\b[^>]*>/i);
  const tagSvg = tagSvgMatch ? tagSvgMatch[0] : '';

  const vbMatch = tagSvg.match(
    /viewBox=["']\s*([+-]?\d*\.?\d+)\s*[\s,]+\s*([+-]?\d*\.?\d+)\s*[\s,]+\s*([+-]?\d*\.?\d+)\s*[\s,]+\s*([+-]?\d*\.?\d+)\s*["']/i
  );
  if (vbMatch) {
    return {
      x: parseFloat(vbMatch[1]) || 0,
      y: parseFloat(vbMatch[2]) || 0,
      w: Math.max(1, parseFloat(vbMatch[3]) || 1200),
      h: Math.max(1, parseFloat(vbMatch[4]) || 500)
    };
  }

  const wMatch = tagSvg.match(/\bwidth=["']\s*([\d.]+)\s*(px|pt|mm|cm|in)?\s*["']/i);
  const hMatch = tagSvg.match(/\bheight=["']\s*([\d.]+)\s*(px|pt|mm|cm|in)?\s*["']/i);

  const w = wMatch ? Math.max(1, parseFloat(wMatch[1])) : 1200;
  const h = hMatch ? Math.max(1, parseFloat(hMatch[1])) : 500;
  return { x: 0, y: 0, w, h };
}

function construirDataUrlSvgComViewBox(textoSvg, vb, largPx, altPx, forcarEsticar = false) {
  const preserve = forcarEsticar ? ' preserveAspectRatio="none"' : '';
  const svgAjustado = textoSvg.trim().replace(/<svg\b([^>]*)>/i, (_completo, atributos) => {
    const limpos = atributos
      .replace(/\b(width|height|viewBox|preserveAspectRatio)=["'][^"']*["']/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return `<svg ${limpos} viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" width="${largPx}" height="${altPx}"${preserve}>`;
  });

  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgAjustado)))}`;
}

function normalizarSvgParaAltaDefinicao(textoSvg, largAlvo = LARGURA_MASTER_LOGO_PX) {
  if (!textoSvg || typeof textoSvg !== 'string') return null;
  const vb = extrairViewBoxSvg(textoSvg);
  let larg = largAlvo;
  let alt = Math.max(1, Math.round((vb.h / vb.w) * larg));
  if (alt > largAlvo) {
    alt = largAlvo;
    larg = Math.max(1, Math.round((vb.w / vb.h) * alt));
  }
  return construirDataUrlSvgComViewBox(textoSvg, vb, larg, alt, false);
}

function carregarImagemDeSrc(src) {
  return new Promise(resolve => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function carregarElementoImagem(conteudoSvg, dataUrl) {
  const srcFinal = conteudoSvg ? normalizarSvgParaAltaDefinicao(conteudoSvg) : dataUrl;
  return carregarImagemDeSrc(srcFinal);
}

async function prepararImagemLogo(dadosLogo) {
  // Caminho 1: SVG Vetorial -> Recorta o viewBox antes de rasterizar em 2400px
  if (dadosLogo.conteudoSvg && typeof dadosLogo.conteudoSvg === 'string') {
    const canvasSvg = await rasterizarSvgVetorialComZoomNaArte(dadosLogo.conteudoSvg);
    if (canvasSvg) return canvasSvg;
  }

  // Caminho 2: Imagem raster (PNG, WebP, JPG) ou fallback de SVG
  const img = await carregarElementoImagem(dadosLogo.conteudoSvg, dadosLogo.dataUrl);
  if (!img) return null;
  return apararMargensTransparentesLogo(img);
}

async function rasterizarSvgVetorialComZoomNaArte(textoSvg) {
  const vbOriginal = extrairViewBoxSvg(textoSvg);
  const largScan = 1000;
  const altScan = Math.max(1, Math.min(2000, Math.round((vbOriginal.h / vbOriginal.w) * largScan)));

  const srcScan = construirDataUrlSvgComViewBox(textoSvg, vbOriginal, largScan, altScan, true);
  const imgScan = await carregarImagemDeSrc(srcScan);
  if (!imgScan) return null;

  const canvasScan = document.createElement('canvas');
  canvasScan.width = largScan;
  canvasScan.height = altScan;
  const ctxScan = canvasScan.getContext('2d', { willReadFrequently: true });
  ativarSuavizacaoMaxima(ctxScan);
  ctxScan.drawImage(imgScan, 0, 0, largScan, altScan);

  removerFundoBrancoSuaveSeOpaco(ctxScan, largScan, altScan);
  const limitesScan = detectarCaixaTinta(ctxScan, largScan, altScan);
  if (!limitesScan) return null;

  // Converte a caixa encontrada de volta para coordenadas vetoriais do viewBox
  const folga = 0.01;
  const fx0 = Math.max(0, limitesScan.minX / largScan - folga);
  const fy0 = Math.max(0, limitesScan.minY / altScan - folga);
  const fx1 = Math.min(1, (limitesScan.maxX + 1) / largScan + folga);
  const fy1 = Math.min(1, (limitesScan.maxY + 1) / altScan + folga);

  const vbRecortado = {
    x: vbOriginal.x + fx0 * vbOriginal.w,
    y: vbOriginal.y + fy0 * vbOriginal.h,
    w: Math.max(0.5, (fx1 - fx0) * vbOriginal.w),
    h: Math.max(0.5, (fy1 - fy0) * vbOriginal.h)
  };

  let largMaster = LARGURA_MASTER_LOGO_PX;
  let altMaster = Math.max(1, Math.round((vbRecortado.h / vbRecortado.w) * largMaster));
  if (altMaster > LARGURA_MASTER_LOGO_PX) {
    altMaster = LARGURA_MASTER_LOGO_PX;
    largMaster = Math.max(1, Math.round((vbRecortado.w / vbRecortado.h) * altMaster));
  }

  const srcMaster = construirDataUrlSvgComViewBox(textoSvg, vbRecortado, largMaster, altMaster, false);
  const imgMaster = await carregarImagemDeSrc(srcMaster);
  if (!imgMaster) return apararMargensTransparentesLogo(imgScan);

  return apararMargensTransparentesLogo(imgMaster);
}

function removerFundoBrancoSuaveSeOpaco(ctx, larg, alt) {
  const imgData = ctx.getImageData(0, 0, larg, alt);
  const px = imgData.data;

  const cantos = [0, (larg - 1) * 4, (alt - 1) * larg * 4, ((alt * larg) - 1) * 4];
  const fundoBrancoOpaco = cantos.every(
    i => px[i] > 244 && px[i + 1] > 244 && px[i + 2] > 244 && px[i + 3] > 244
  );

  if (!fundoBrancoOpaco) return;

  // Desmixagem proporcional suave: preserva o anti-aliasing completo das bordas das letras
  for (let i = 0; i < px.length; i += 4) {
    const menorCanal = Math.min(px[i], px[i + 1], px[i + 2]);
    const distanciaDoBranco = 255 - menorCanal;
    if (distanciaDoBranco <= 6) {
      px[i + 3] = 0;
    } else if (distanciaDoBranco < 246) {
      const fatorAlfa = (distanciaDoBranco - 6) / 240;
      px[i + 3] = Math.round(px[i + 3] * fatorAlfa);
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

function detectarCaixaTinta(ctx, larg, alt) {
  const px = ctx.getImageData(0, 0, larg, alt).data;
  let minX = larg;
  let minY = alt;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < alt; y++) {
    for (let x = 0; x < larg; x++) {
      const alfa = px[(y * larg + x) * 4 + 3];
      if (alfa > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return { minX, minY, maxX, maxY };
}

function apararMargensTransparentesLogo(img) {
  const largMax = LARGURA_MASTER_LOGO_PX;
  const largNat = img.naturalWidth || img.width || 1200;
  const altNat = img.naturalHeight || img.height || 500;
  const escala = Math.max(largNat, altNat) > largMax ? largMax / Math.max(largNat, altNat) : 1;

  const larg = Math.max(1, Math.round(largNat * escala));
  const alt = Math.max(1, Math.round(altNat * escala));

  const temp = document.createElement('canvas');
  temp.width = larg;
  temp.height = alt;
  const ctx = temp.getContext('2d', { willReadFrequently: true });
  ativarSuavizacaoMaxima(ctx);
  ctx.drawImage(img, 0, 0, larg, alt);

  removerFundoBrancoSuaveSeOpaco(ctx, larg, alt);
  const caixa = detectarCaixaTinta(ctx, larg, alt);
  if (!caixa) return temp;

  const pad = 4;
  const recX = Math.max(0, caixa.minX - pad);
  const recY = Math.max(0, caixa.minY - pad);
  const recLarg = Math.min(larg - recX, caixa.maxX - caixa.minX + 1 + pad * 2);
  const recAlt = Math.min(alt - recY, caixa.maxY - caixa.minY + 1 + pad * 2);

  const aparado = document.createElement('canvas');
  aparado.width = recLarg;
  aparado.height = recAlt;
  const ctxAparado = aparado.getContext('2d');
  ativarSuavizacaoMaxima(ctxAparado);
  ctxAparado.drawImage(temp, recX, recY, recLarg, recAlt, 0, 0, recLarg, recAlt);
  return aparado;
}

function obterLogoMasterRecolorida(logoId, corHex) {
  const cor = normalizarHex(corHex);
  let entrada = registroAtivos.logos.get(logoId);
  if (!entrada && registroAtivos.logos.size > 0) {
    entrada = registroAtivos.logos.get('padrao') || registroAtivos.logos.values().next().value;
  }
  if (!entrada || !entrada.canvasAparado) return null;

  const chaveCache = `${entrada.id}_${cor}`;
  if (cacheLogosRecoloridas.has(chaveCache)) {
    return cacheLogosRecoloridas.get(chaveCache);
  }

  const base = entrada.canvasAparado;
  const colorido = document.createElement('canvas');
  colorido.width = base.width;
  colorido.height = base.height;
  const ctx = colorido.getContext('2d');
  ativarSuavizacaoMaxima(ctx);

  ctx.drawImage(base, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = cor;
  ctx.fillRect(0, 0, colorido.width, colorido.height);
  ctx.globalCompositeOperation = 'source-over';

  cacheLogosRecoloridas.set(chaveCache, colorido);
  return colorido;
}

// Reduz a logo em passos progressivos de 50% (Mipmap) ate a medida exata em pixels do card
function obterLogoDimensionadaNitida(logoId, corHex, largAlvoPx, altAlvoPx) {
  const master = obterLogoMasterRecolorida(logoId, corHex);
  if (!master) return null;

  const wFinal = Math.max(1, Math.round(largAlvoPx));
  const hFinal = Math.max(1, Math.round(altAlvoPx));
  const chaveDim = `${logoId}_${normalizarHex(corHex)}_${wFinal}x${hFinal}`;

  if (cacheLogosDimensionadas.has(chaveDim)) {
    return cacheLogosDimensionadas.get(chaveDim);
  }

  let atual = master;
  while (atual.width > wFinal * 1.85 && atual.height > hFinal * 1.85) {
    const meioW = Math.max(wFinal, Math.round(atual.width * 0.5));
    const meioH = Math.max(hFinal, Math.round(atual.height * 0.5));
    const etapa = document.createElement('canvas');
    etapa.width = meioW;
    etapa.height = meioH;
    const ctxEtapa = etapa.getContext('2d');
    ativarSuavizacaoMaxima(ctxEtapa);
    ctxEtapa.drawImage(atual, 0, 0, meioW, meioH);
    atual = etapa;
  }

  if (atual.width !== wFinal || atual.height !== hFinal) {
    const destino = document.createElement('canvas');
    destino.width = wFinal;
    destino.height = hFinal;
    const ctxDest = destino.getContext('2d');
    ativarSuavizacaoMaxima(ctxDest);
    ctxDest.drawImage(atual, 0, 0, wFinal, hFinal);
    atual = destino;
  }

  if (cacheLogosDimensionadas.size > 160) {
    cacheLogosDimensionadas.clear();
  }
  cacheLogosDimensionadas.set(chaveDim, atual);
  return atual;
}

function lerArquivoLocal(arquivo) {
  const extensao = (arquivo.name.split('.').pop() || '').toLowerCase();
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onerror = reject;
    if (extensao === 'svg') {
      leitor.onload = () => {
        const textoSvg = String(leitor.result || '');
        resolve({
          extensao: 'svg',
          conteudoSvg: textoSvg,
          dataUrl: normalizarSvgParaAltaDefinicao(textoSvg)
        });
      };
      leitor.readAsText(arquivo, 'UTF-8');
    } else {
      leitor.onload = () => {
        resolve({
          extensao,
          conteudoSvg: null,
          dataUrl: String(leitor.result || '')
        });
      };
      leitor.readAsDataURL(arquivo);
    }
  });
}


// Bloco 4: Resolucao de Estilo Visual (Padrao Unico vs. Categorias + Indefinido)
export function resolverEstiloVisualPrato(itemPrato = {}, layoutGlobal = {}, listaCategorias = []) {
  const usarCategorias = layoutGlobal.modoEstilo === 'categorias';
  let fonteEstilo = null;

  if (usarCategorias && Array.isArray(listaCategorias) && listaCategorias.length > 0) {
    fonteEstilo = listaCategorias.find(c => c.id === itemPrato.categoria_id)
      || listaCategorias.find(c => c.slug === 'indefinido')
      || listaCategorias[0];
  }

  if (fonteEstilo) {
    const coresSeparadas = Boolean(fonteEstilo.usar_cores_diferentes);
    const corBaseFrente = normalizarHex(fonteEstilo.cor_texto || fonteEstilo.cor_borda || '#000000');
    return {
      corFundo: normalizarHex(fonteEstilo.cor_fundo || '#FFFFFF'),
      corTexto: corBaseFrente,
      corBorda: coresSeparadas ? normalizarHex(fonteEstilo.cor_borda || corBaseFrente) : corBaseFrente,
      corLogo: coresSeparadas ? normalizarHex(fonteEstilo.cor_logo || corBaseFrente) : corBaseFrente,
      molduraId: fonteEstilo.moldura_id || layoutGlobal.molduraId || 'dupla-classica',
      fonteFamilia: fonteEstilo.fonte_familia || layoutGlobal.fonteFamilia || 'Courgette',
      logoId: fonteEstilo.logo_id || layoutGlobal.logoId || 'padrao',
      tamanhoFonteBase: Number(layoutGlobal.tamanhoFonteBase) || 24,
      posicaoLogo: layoutGlobal.posicaoLogo || 'rodape-centro',
      nomeCategoria: fonteEstilo.nome
    };
  }

  const coresSeparadasGlobal = Boolean(layoutGlobal.usarCoresDiferentes);
  const corTextoGlobal = normalizarHex(layoutGlobal.corTexto || '#000000');
  return {
    corFundo: normalizarHex(layoutGlobal.corFundo || '#FFFFFF'),
    corTexto: corTextoGlobal,
    corBorda: coresSeparadasGlobal ? normalizarHex(layoutGlobal.corBorda || corTextoGlobal) : corTextoGlobal,
    corLogo: coresSeparadasGlobal ? normalizarHex(layoutGlobal.corLogo || corTextoGlobal) : corTextoGlobal,
    molduraId: layoutGlobal.molduraId || 'dupla-classica',
    fonteFamilia: layoutGlobal.fonteFamilia || 'Courgette',
    logoId: layoutGlobal.logoId || 'padrao',
    tamanhoFonteBase: Number(layoutGlobal.tamanhoFonteBase) || 24,
    posicaoLogo: layoutGlobal.posicaoLogo || 'rodape-centro',
    nomeCategoria: 'Padrão Único'
  };
}

export function obterSubtituloAtivoPrato(itemPrato = {}) {
  const tipo = itemPrato.tipo_subtitulo || itemPrato.tipo_subtitulo_padrao || 'nenhum';
  if (tipo === 'observacao') return String(itemPrato.observacao_padrao || itemPrato.observacao_extra || '').trim();
  if (tipo === 'ingredientes') return String(itemPrato.texto_ingredientes || '').trim();
  if (tipo === 'descricao') return String(itemPrato.descricao_comercial || '').trim();
  return '';
}


// Bloco 5: Desenho Vetorial do Card 2D (Molduras, Logo Nitida, Carimbos e Texto)
export function desenharCardPlaquinha2D(canvas, itemPrato = {}, opcoes = {}) {
  const layoutGlobal = opcoes.layoutGlobal || {};
  const categorias = opcoes.categorias || [];
  const ocultarEtiquetas = Boolean(opcoes.ocultarEtiquetasImpressao);
  const geometria = calcularGeometriaFolhaA4(layoutGlobal);

  // Aplica supersampling para telas Retina / HiDPI nas previas de interface
  const dpr = (!opcoes.desativarEscalaDpr && typeof window !== 'undefined')
    ? Math.min(2, Math.max(1.5, window.devicePixelRatio || 1.5))
    : 1;

  const baseLargPx = opcoes.larguraPx || Math.round(geometria.larguraCardMm * PX_POR_MM_300DPI);
  const baseAltPx = opcoes.alturaPx || Math.round(geometria.alturaFrenteCardMm * PX_POR_MM_300DPI);

  const larguraPx = opcoes.larguraPx ? Math.round(baseLargPx * dpr) : baseLargPx;
  const alturaPx = opcoes.alturaPx ? Math.round(baseAltPx * dpr) : baseAltPx;

  if (canvas.width !== larguraPx || canvas.height !== alturaPx) {
    canvas.width = larguraPx;
    canvas.height = alturaPx;
  }

  const ctx = canvas.getContext('2d');
  ativarSuavizacaoMaxima(ctx);
  desenharCardEmContexto(ctx, 0, 0, larguraPx, alturaPx, itemPrato, {
    layoutGlobal,
    categorias,
    ocultarEtiquetas,
    larguraRefMm: geometria.larguraCardMm
  });
}

function desenharCardEmContexto(ctx, posX, posY, larg, alt, itemPrato, opcoes) {
  const estilo = resolverEstiloVisualPrato(itemPrato, opcoes.layoutGlobal, opcoes.categorias);
  const escalaMm = larg / (opcoes.larguraRefMm || 70);

  ctx.save();
  ativarSuavizacaoMaxima(ctx);
  ctx.translate(posX, posY);

  // Recorte de seguranca nos limites exatos do card
  ctx.beginPath();
  ctx.rect(0, 0, larg, alt);
  ctx.clip();

  // 1. Fundo solido
  ctx.fillStyle = estilo.corFundo;
  ctx.fillRect(0, 0, larg, alt);

  // 2. Moldura escolhida (padrao ou imagem do Drive/Upload)
  desenharMolduraCard(ctx, larg, alt, escalaMm, estilo.molduraId, estilo.corBorda);

  // 3. Calculo de zonas reservadas (Topo e Rodape) para Logo e Carimbos de Avisos
  const recuoInterno = Math.max(larg, alt) * 0.085;
  let reservaTopo = recuoInterno;
  let reservaRodape = recuoInterno;

  // 3.1. Desenha Logo na posicao selecionada com reducao progressiva (mipmap)
  if (estilo.posicaoLogo !== 'sem-logo') {
    const zonasLogo = desenharLogoCard(ctx, larg, alt, recuoInterno, estilo);
    reservaTopo = Math.max(reservaTopo, zonasLogo.ocupacaoTopo);
    reservaRodape = Math.max(reservaRodape, zonasLogo.ocupacaoRodape);
  }

  // 3.2. Desenha Carimbos de Avisos (exceto quando o checkbox de retirar etiquetas estiver marcado)
  const listaAvisos = opcoes.ocultarEtiquetas
    ? []
    : (Array.isArray(itemPrato.etiquetas_avisos) ? itemPrato.etiquetas_avisos : []);

  if (listaAvisos.length > 0) {
    const logoEstaNoTopo = estilo.posicaoLogo.startsWith('topo-');
    const zonaCarimbos = desenharCarimbosAvisos(
      ctx,
      larg,
      alt,
      escalaMm,
      recuoInterno,
      reservaTopo,
      reservaRodape,
      listaAvisos,
      estilo.corFundo,
      logoEstaNoTopo
    );
    reservaTopo = Math.max(reservaTopo, zonaCarimbos.novaReservaTopo);
    reservaRodape = Math.max(reservaRodape, zonaCarimbos.novaReservaRodape);
  }

  // 4. Nome do Prato + Subtitulo opcional (com trava maxima de 20% de reducao e zero corte)
  const areaTextoX = recuoInterno * 1.15;
  const areaTextoLarg = Math.max(20, larg - areaTextoX * 2);
  const areaTextoY = reservaTopo + alt * 0.02;
  const areaTextoAlt = Math.max(20, alt - reservaTopo - reservaRodape - alt * 0.04);

  desenharTipografiaPrato(
    ctx,
    itemPrato,
    estilo,
    escalaMm,
    areaTextoX,
    areaTextoY,
    areaTextoLarg,
    areaTextoAlt
  );

  ctx.restore();
}

function desenharMolduraCard(ctx, larg, alt, escalaMm, molduraId, corBorda) {
  if (molduraId === 'sem-moldura') return;

  if (registroAtivos.molduras.has(molduraId)) {
    const molduraExt = registroAtivos.molduras.get(molduraId);
    if (molduraExt && molduraExt.imagemCarregada) {
      ativarSuavizacaoMaxima(ctx);
      ctx.drawImage(molduraExt.imagemCarregada, 0, 0, larg, alt);
      return;
    }
  }

  const m = Math.min(larg, alt) * 0.055;
  const espessura = Math.max(1.2, 0.42 * escalaMm);

  ctx.save();
  ctx.strokeStyle = corBorda;
  ctx.fillStyle = corBorda;

  if (molduraId === 'minimalista-fina') {
    ctx.lineWidth = espessura;
    ctx.strokeRect(m, m, larg - m * 2, alt - m * 2);
  } else if (molduraId === 'pontilhada-bistro') {
    ctx.lineWidth = espessura * 1.25;
    ctx.setLineDash([espessura * 3.5, espessura * 2.5]);
    ctx.strokeRect(m, m, larg - m * 2, alt - m * 2);
  } else if (molduraId === 'cantos-chanfrados') {
    const c = Math.min(larg, alt) * 0.075;
    ctx.lineWidth = espessura * 1.4;
    tracarRetanguloChanfrado(ctx, m, m, larg - m * 2, alt - m * 2, c);
    ctx.stroke();
    ctx.lineWidth = espessura * 0.75;
    tracarRetanguloChanfrado(ctx, m * 1.45, m * 1.45, larg - m * 2.9, alt - m * 2.9, c * 0.8);
    ctx.stroke();
  } else if (molduraId === 'cantoneira-elegante') {
    ctx.lineWidth = espessura * 1.1;
    ctx.strokeRect(m, m, larg - m * 2, alt - m * 2);
    const tamCanto = Math.min(larg, alt) * 0.11;
    const cantos = [
      [m, m, 1, 1],
      [larg - m, m, -1, 1],
      [m, alt - m, 1, -1],
      [larg - m, alt - m, -1, -1]
    ];
    ctx.lineWidth = espessura * 1.7;
    cantos.forEach(([cx, cy, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * tamCanto);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * tamCanto, cy);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx + dx * (tamCanto * 0.36), cy + dy * (tamCanto * 0.36), espessura * 1.5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (molduraId === 'floral-aquarela') {
    desenharArranjoFloralAquarela(ctx, larg, alt, m);
    ctx.lineWidth = espessura * 0.9;
    ctx.strokeRect(m, m, larg - m * 2, alt - m * 2);
  } else {
    const gap = Math.max(2, 0.85 * escalaMm);
    ctx.lineWidth = espessura * 1.45;
    ctx.strokeRect(m, m, larg - m * 2, alt - m * 2);
    ctx.lineWidth = espessura * 0.75;
    ctx.strokeRect(m + gap, m + gap, larg - (m + gap) * 2, alt - (m + gap) * 2);
  }

  ctx.restore();
}

function tracarRetanguloChanfrado(ctx, x, y, w, h, c) {
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

function desenharArranjoFloralAquarela(ctx, larg, alt, margem) {
  const raioFlor = Math.min(larg, alt) * 0.085;
  const pintarCantoFloral = (cx, cy, dirX, dirY) => {
    ctx.save();
    ctx.fillStyle = 'rgba(74, 103, 65, 0.42)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(
        cx + dirX * raioFlor * (0.6 + i * 0.55),
        cy + dirY * raioFlor * (0.25 + (2 - i) * 0.25),
        raioFlor * 0.52,
        raioFlor * 0.19,
        dirX * dirY * (0.35 + i * 0.25),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(194, 92, 58, 0.55)';
    for (let a = 0; a < 5; a++) {
      const ang = (a / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(
        cx + Math.cos(ang) * raioFlor * 0.34,
        cy + Math.sin(ang) * raioFlor * 0.34,
        raioFlor * 0.42,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(238, 188, 98, 0.8)';
    ctx.beginPath();
    ctx.arc(cx, cy, raioFlor * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  pintarCantoFloral(margem * 1.45, alt * 0.36, 1, -1);
  pintarCantoFloral(larg - margem * 1.45, alt * 0.78, -1, -1);
}

function desenharLogoCard(ctx, larg, alt, recuo, estilo) {
  const pos = estilo.posicaoLogo;
  const ehCanto = pos.endsWith('esquerdo') || pos.endsWith('direito');

  const altMaxLogo = alt * (ehCanto ? 0.155 : 0.175);
  const largMaxLogo = larg * (ehCanto ? 0.28 : 0.36);
  const canvasMaster = obterLogoMasterRecolorida(estilo.logoId, estilo.corLogo);

  let largDesenho = largMaxLogo;
  let altDesenho = altMaxLogo;

  if (canvasMaster) {
    const prop = canvasMaster.width / Math.max(1, canvasMaster.height);
    if (largMaxLogo / altMaxLogo > prop) {
      altDesenho = altMaxLogo;
      largDesenho = altDesenho * prop;
    } else {
      largDesenho = largMaxLogo;
      altDesenho = largDesenho / prop;
    }
  }

  const largInt = Math.max(1, Math.round(largDesenho));
  const altInt = Math.max(1, Math.round(altDesenho));

  let x = (larg - largInt) / 2;
  let y = alt - recuo - altInt;

  if (pos.includes('esquerdo')) x = recuo * 1.15;
  if (pos.includes('direito')) x = larg - recuo * 1.15 - largInt;
  if (pos.startsWith('topo-')) y = recuo * 0.95;
  if (pos.startsWith('rodape-')) y = alt - recuo * 0.95 - altInt;

  const xInt = Math.round(x);
  const yInt = Math.round(y);

  if (canvasMaster) {
    const logoNitida = obterLogoDimensionadaNitida(estilo.logoId, estilo.corLogo, largInt, altInt);
    ativarSuavizacaoMaxima(ctx);
    ctx.drawImage(logoNitida, xInt, yInt, largInt, altInt);
  } else {
    ctx.save();
    ctx.fillStyle = estilo.corLogo;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `italic ${Math.round(altInt * 0.72)}px "Great Vibes", "Courgette", serif`;
    ctx.fillText('Matos', xInt + largInt / 2, yInt + altInt * 0.44);
    ctx.font = `600 ${Math.round(altInt * 0.23)}px "Montserrat", sans-serif`;
    ctx.fillText('RESTAURANTE', xInt + largInt / 2, yInt + altInt * 0.86);
    ctx.restore();
  }

  return {
    ocupacaoTopo: pos.startsWith('topo-') ? (yInt + altInt + alt * 0.02) : recuo,
    ocupacaoRodape: pos.startsWith('rodape-') ? (alt - yInt + alt * 0.02) : recuo
  };
}

function desenharCarimbosAvisos(
  ctx,
  larg,
  alt,
  escalaMm,
  recuo,
  reservaTopoAtual,
  reservaRodapeAtual,
  idsAvisos,
  corFundoCard,
  logoEstaNoTopo
) {
  const itens = idsAvisos
    .map(id => CATALOGO_ETIQUETAS_AVISOS.find(e => e.id === id))
    .filter(Boolean)
    .slice(0, 4);

  if (itens.length === 0) {
    return { novaReservaTopo: reservaTopoAtual, novaReservaRodape: reservaRodapeAtual };
  }

  const fundoEscuro = calcularLuminanciaHex(corFundoCard) < 0.28;
  const altCarimbo = Math.max(12, alt * 0.095);
  const tamFonte = Math.max(7, Math.round(altCarimbo * 0.46));
  const espacoEntre = Math.max(4, larg * 0.018);

  ctx.save();
  ctx.font = `700 ${tamFonte}px "Montserrat", sans-serif`;

  const medidos = itens.map(item => {
    const largTexto = ctx.measureText(item.rotulo).width;
    const largTotal = largTexto + altCarimbo * 1.35;
    return { ...item, largTotal };
  });

  const largDisponivel = larg - recuo * 2.3;
  const somaLarguras = medidos.reduce((acc, m) => acc + m.largTotal, 0) + espacoEntre * (medidos.length - 1);
  const fatorAjuste = somaLarguras > largDisponivel ? largDisponivel / somaLarguras : 1;

  const altFinal = altCarimbo * fatorAjuste;
  const fonteFinal = Math.max(6, tamFonte * fatorAjuste);
  const gapFinal = espacoEntre * fatorAjuste;
  const largLinha = somaLarguras * fatorAjuste;

  const colocarNoRodape = logoEstaNoTopo;
  const posY = colocarNoRodape
    ? (alt - Math.max(recuo, reservaRodapeAtual) - altFinal)
    : Math.max(recuo * 0.95, reservaTopoAtual);

  let cursorX = (larg - largLinha) / 2;

  medidos.forEach((carimbo, idx) => {
    const w = carimbo.largTotal * fatorAjuste;
    const h = altFinal;
    const corTinta = fundoEscuro ? '#F8FAFC' : carimbo.cor;
    const anguloCarimbo = (idx % 2 === 0 ? -0.016 : 0.014);

    ctx.save();
    ctx.translate(cursorX + w / 2, posY + h / 2);
    ctx.rotate(anguloCarimbo);

    if (fundoEscuro) {
      ctx.fillStyle = carimbo.cor;
      tracarContornoCarimbo(ctx, -w / 2, -h / 2, w, h, carimbo.formato);
      ctx.fill();
    }

    ctx.strokeStyle = corTinta;
    ctx.fillStyle = corTinta;
    ctx.lineWidth = Math.max(1, 0.36 * escalaMm * fatorAjuste);

    if (carimbo.formato === 'pontilhado') {
      ctx.setLineDash([ctx.lineWidth * 2.4, ctx.lineWidth * 1.6]);
    }

    tracarContornoCarimbo(ctx, -w / 2, -h / 2, w, h, carimbo.formato);
    ctx.stroke();

    if (carimbo.formato === 'retangulo-duplo' && !fundoEscuro) {
      ctx.setLineDash([]);
      ctx.lineWidth *= 0.55;
      const d = h * 0.12;
      ctx.strokeRect(-w / 2 + d, -h / 2 + d, w - d * 2, h - d * 2);
    }

    ctx.setLineDash([]);
    desenharSimboloCarimbo(ctx, -w / 2 + h * 0.48, 0, h * 0.25, carimbo.icone, corTinta);

    ctx.font = `800 ${fonteFinal.toFixed(1)}px "Montserrat", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(carimbo.rotulo, -w / 2 + h * 0.84, h * 0.03);

    ctx.restore();
    cursorX += w + gapFinal;
  });

  ctx.restore();

  if (colocarNoRodape) {
    return {
      novaReservaTopo: reservaTopoAtual,
      novaReservaRodape: alt - posY + alt * 0.025
    };
  }
  return {
    novaReservaTopo: posY + altFinal + alt * 0.025,
    novaReservaRodape: reservaRodapeAtual
  };
}

function tracarContornoCarimbo(ctx, x, y, w, h, formato) {
  if (formato === 'pilula') {
    const r = h / 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  } else if (formato === 'chanfrado') {
    tracarRetanguloChanfrado(ctx, x, y, w, h, h * 0.26);
  } else {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h * 0.14);
  }
}

function desenharSimboloCarimbo(ctx, cx, cy, r, tipoIcone, cor) {
  ctx.save();
  ctx.strokeStyle = cor;
  ctx.fillStyle = cor;
  ctx.lineWidth = Math.max(1, r * 0.34);
  ctx.beginPath();

  if (tipoIcone === 'gota') {
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r, cy + r * 0.2, cx, cy + r);
    ctx.quadraticCurveTo(cx - r, cy + r * 0.2, cx, cy - r);
    ctx.stroke();
  } else if (tipoIcone === 'check') {
    ctx.moveTo(cx - r * 0.8, cy);
    ctx.lineTo(cx - r * 0.2, cy + r * 0.65);
    ctx.lineTo(cx + r * 0.9, cy - r * 0.65);
    ctx.stroke();
  } else if (tipoIcone === 'alerta') {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy + r * 0.85);
    ctx.lineTo(cx - r, cy + r * 0.85);
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}


// Bloco 6: Motor Tipografico sem Corte (Trava de 20% de Reducao e Max. 2 Linhas)
function desenharTipografiaPrato(ctx, itemPrato, estilo, escalaMm, areaX, areaY, areaLarg, areaAlt) {
  const nomeBruto = String(itemPrato.nomeFinal || itemPrato.nome || 'Prato do Buffet')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITE_MAXIMO_CARACTERES_PRATO);

  const textoSubtitulo = obterSubtituloAtivoPrato(itemPrato);

  const pxBaseNormal = Math.max(10, (estilo.tamanhoFonteBase * 0.3528) * escalaMm);
  const pxMinimoPermitido = pxBaseNormal * FATOR_REDUCAO_MINIMA_FONTE;

  const pxSubtitulo = Math.max(7, pxBaseNormal * 0.38);
  let linhasSubtitulo = [];
  let altBlocoSubtitulo = 0;

  if (textoSubtitulo) {
    ctx.font = `500 ${pxSubtitulo.toFixed(1)}px "Montserrat", sans-serif`;
    linhasSubtitulo = quebrarTextoEmLinhas(ctx, textoSubtitulo, areaLarg * 0.96, 2);
    altBlocoSubtitulo = linhasSubtitulo.length * (pxSubtitulo * 1.28) + pxSubtitulo * 0.45;
  }

  const altDisponivelTitulo = Math.max(pxMinimoPermitido * 1.5, areaAlt - altBlocoSubtitulo);

  let tamanhoEscolhido = pxMinimoPermitido;
  let linhasEscolhidas = [nomeBruto];

  const passosTeste = 10;
  for (let i = 0; i <= passosTeste; i++) {
    const fator = 1 - (i / passosTeste) * (1 - FATOR_REDUCAO_MINIMA_FONTE);
    const tamTeste = pxBaseNormal * fator;
    ctx.font = `400 ${tamTeste.toFixed(2)}px "${estilo.fonteFamilia}", "Courgette", serif`;

    const tentativa = quebrarTextoSemCortarPalavras(ctx, nomeBruto, areaLarg);
    const cabeEmDuasLinhas = tentativa.length <= 2;
    const maiorLargura = Math.max(...tentativa.map(l => ctx.measureText(l).width));
    const altEstimada = medirBlocoLinhasReais(ctx, tentativa, tamTeste).alturaTotal;

    if (cabeEmDuasLinhas && maiorLargura <= areaLarg && altEstimada <= altDisponivelTitulo) {
      tamanhoEscolhido = tamTeste;
      linhasEscolhidas = tentativa;
      break;
    }

    if (i === passosTeste) {
      tamanhoEscolhido = pxMinimoPermitido;
      linhasEscolhidas = quebrarTextoEmLinhas(ctx, nomeBruto, areaLarg, 2);
    }
  }

  ctx.save();
  ctx.fillStyle = estilo.corTexto;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `400 ${tamanhoEscolhido.toFixed(2)}px "${estilo.fonteFamilia}", "Courgette", serif`;

  const metricasTitulo = medirBlocoLinhasReais(ctx, linhasEscolhidas, tamanhoEscolhido);
  const altConjuntoTotal = metricasTitulo.alturaTotal + altBlocoSubtitulo;

  const topoConjuntoY = areaY + (areaAlt - altConjuntoTotal) / 2;
  const centroX = areaX + areaLarg / 2;

  let cursorBaselineY = topoConjuntoY + metricasTitulo.ascentPrimeiraLinha;
  linhasEscolhidas.forEach((linha, idx) => {
    ctx.fillText(linha, centroX, cursorBaselineY);
    if (idx < linhasEscolhidas.length - 1) {
      cursorBaselineY += metricasTitulo.entrelinhaPx;
    }
  });

  if (linhasSubtitulo.length > 0) {
    ctx.font = `500 ${pxSubtitulo.toFixed(2)}px "Montserrat", sans-serif`;
    ctx.globalAlpha = 0.86;
    let ySub = topoConjuntoY + metricasTitulo.alturaTotal + pxSubtitulo * 1.18;
    linhasSubtitulo.forEach(linhaSub => {
      ctx.fillText(linhaSub, centroX, ySub);
      ySub += pxSubtitulo * 1.26;
    });
  }

  ctx.restore();
}

function medirBlocoLinhasReais(ctx, linhas, tamPx) {
  let maxAscent = tamPx * 0.78;
  let maxDescent = tamPx * 0.26;

  linhas.forEach(linha => {
    const m = ctx.measureText(linha || 'Ag');
    if (m.actualBoundingBoxAscent) maxAscent = Math.max(maxAscent, m.actualBoundingBoxAscent);
    if (m.actualBoundingBoxDescent) maxDescent = Math.max(maxDescent, m.actualBoundingBoxDescent);
  });

  const entrelinhaPx = Math.max(tamPx * 1.16, (maxAscent + maxDescent) * 1.04);
  const alturaTotal = linhas.length === 1
    ? (maxAscent + maxDescent)
    : (maxAscent + entrelinhaPx * (linhas.length - 1) + maxDescent);

  return {
    ascentPrimeiraLinha: maxAscent,
    descentUltimaLinha: maxDescent,
    entrelinhaPx,
    alturaTotal
  };
}

function quebrarTextoSemCortarPalavras(ctx, texto, largMax) {
  if (ctx.measureText(texto).width <= largMax) return [texto];

  const palavras = texto.split(/\s+/);
  if (palavras.length === 1) return [texto];

  let melhorPar = null;
  let menorLarguraMaxima = Infinity;

  for (let corte = 1; corte < palavras.length; corte++) {
    const l1 = palavras.slice(0, corte).join(' ');
    const l2 = palavras.slice(corte).join(' ');
    const w1 = ctx.measureText(l1).width;
    const w2 = ctx.measureText(l2).width;
    const maior = Math.max(w1, w2);
    if (w1 <= largMax && w2 <= largMax && maior < menorLarguraMaxima) {
      menorLarguraMaxima = maior;
      melhorPar = [l1, l2];
    }
  }

  if (melhorPar) return melhorPar;
  return quebrarTextoEmLinhas(ctx, texto, largMax, 3);
}

function quebrarTextoEmLinhas(ctx, texto, largMax, maxLinhas = 2) {
  const palavras = String(texto || '').split(/\s+/).filter(Boolean);
  const linhas = [];
  let atual = '';

  for (let i = 0; i < palavras.length; i++) {
    const teste = atual ? `${atual} ${palavras[i]}` : palavras[i];
    if (ctx.measureText(teste).width <= largMax || !atual) {
      atual = teste;
    } else {
      linhas.push(atual);
      atual = palavras[i];
      if (linhas.length === maxLinhas - 1) {
        const restante = [atual, ...palavras.slice(i + 1)].join(' ');
        atual = apararComReticencias(ctx, restante, largMax);
        break;
      }
    }
  }
  if (atual && linhas.length < maxLinhas) linhas.push(atual);
  return linhas;
}

function apararComReticencias(ctx, texto, largMax) {
  if (ctx.measureText(texto).width <= largMax) return texto;
  let t = texto;
  while (t.length > 3 && ctx.measureText(t + '…').width > largMax) {
    t = t.slice(0, -1).trim();
  }
  return t + '…';
}

function calcularLuminanciaHex(hex) {
  const limpo = normalizarHex(hex).slice(1);
  const r = parseInt(limpo.slice(0, 2), 16) / 255;
  const g = parseInt(limpo.slice(2, 4), 16) / 255;
  const b = parseInt(limpo.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}


// Bloco 7: Mockup 3D na Diagonal (Pedra Verde Ubatuba Preta + Buffet ao Fundo)
export function desenharMockupPlaquinha3D(canvas, itemPrato = {}, opcoes = {}) {
  const dpr = typeof window !== 'undefined'
    ? Math.min(2, Math.max(1.5, window.devicePixelRatio || 1.5))
    : 1.5;

  const larg = Math.round((opcoes.larguraMockupPx || 680) * dpr);
  const alt = Math.round((opcoes.alturaMockupPx || 440) * dpr);

  if (canvas.width !== larg || canvas.height !== alt) {
    canvas.width = larg;
    canvas.height = alt;
  }

  const ctx = canvas.getContext('2d');
  ativarSuavizacaoMaxima(ctx);
  const layoutGlobal = opcoes.layoutGlobal || {};
  const geometria = calcularGeometriaFolhaA4(layoutGlobal);

  // 1. Renderiza o card 2D em alta definicao em buffer proprio
  const propCard = geometria.larguraCardMm / Math.max(25, geometria.alturaFrenteCardMm);
  const cardBuffer = document.createElement('canvas');
  const altBuffer = 560;
  const largBuffer = Math.round(altBuffer * propCard);

  desenharCardPlaquinha2D(cardBuffer, itemPrato, {
    ...opcoes,
    larguraPx: largBuffer,
    alturaPx: altBuffer,
    desativarEscalaDpr: true
  });

  // 2. Desenha cenario (buffet termico desfocado ao fundo + pedra Verde Ubatuba preta polida)
  const cenario = obterTexturaCenarioMockup(larg, alt);
  ctx.drawImage(cenario, 0, 0);

  // 3. Coordenadas em perspectiva diagonal da plaquinha sobre a bancada
  const largProj = Math.min(larg * 0.56, alt * 0.54 * propCard);
  const altProj = largProj / propCard;
  const inclDiagY = altProj * 0.24;
  const recuoTopoX = largProj * 0.08;

  const baseEsqX = larg * 0.24;
  const baseEsqY = alt * 0.69;
  const baseDirX = baseEsqX + largProj;
  const baseDirY = baseEsqY + inclDiagY;

  const topoEsqX = baseEsqX + recuoTopoX;
  const topoEsqY = baseEsqY - altProj * 0.88;
  const topoDirX = baseDirX + recuoTopoX * 0.72;
  const topoDirY = baseDirY - altProj * 0.88;

  // 4. Sombra de contato e reflexo suave na pedra polida
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  ctx.filter = `blur(${Math.round(10 * dpr)}px)`;
  ctx.beginPath();
  ctx.moveTo(baseEsqX - 8 * dpr, baseEsqY + 4 * dpr);
  ctx.lineTo(baseDirX + 26 * dpr, baseDirY + 10 * dpr);
  ctx.lineTo(baseDirX + 54 * dpr, baseDirY - 26 * dpr);
  ctx.lineTo(baseEsqX + 28 * dpr, baseEsqY - 30 * dpr);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const ehPapelDobrado = layoutGlobal.modeloFisico === 'papel-dobrado';

  // 5. Aba traseira (em V para papel dobrado ou apoio em L de aluminio)
  ctx.save();
  if (ehPapelDobrado) {
    const abaTrasDirX = baseDirX + largProj * 0.16;
    const abaTrasDirY = baseDirY - altProj * 0.22;
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.moveTo(topoDirX, topoDirY);
    ctx.lineTo(abaTrasDirX, abaTrasDirY);
    ctx.lineTo(baseDirX, baseDirY);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.moveTo(baseDirX, baseDirY);
    ctx.lineTo(baseDirX + 36 * dpr, baseDirY - 18 * dpr);
    ctx.lineTo(baseDirX + 28 * dpr, baseDirY - 24 * dpr);
    ctx.lineTo(baseDirX - 4 * dpr, baseDirY - 6 * dpr);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 6. Projecao do card 2D em tiras verticais finas com suavizacao alta
  const numTiras = 140;
  for (let i = 0; i < numTiras; i++) {
    const t0 = i / numTiras;
    const t1 = (i + 1.35) / numTiras;

    const sx = t0 * cardBuffer.width;
    const sw = Math.max(1, (t1 - t0) * cardBuffer.width);

    const xTopo = topoEsqX + (topoDirX - topoEsqX) * t0;
    const yTopo = topoEsqY + (topoDirY - topoEsqY) * t0;
    const xBase = baseEsqX + (baseDirX - baseEsqX) * t0;
    const yBase = baseEsqY + (baseDirY - baseEsqY) * t0;

    const xTopoProx = topoEsqX + (topoDirX - topoEsqX) * t1;
    const dxCol = xTopoProx - xTopo;
    const dyIncl = ((topoDirY - topoEsqY) / numTiras) * 1.35;

    const vetX = xBase - xTopo;
    const vetY = yBase - yTopo;

    ctx.save();
    ativarSuavizacaoMaxima(ctx);
    ctx.setTransform(
      Math.max(0.5, dxCol) / sw,
      dyIncl / Math.max(1, dxCol),
      vetX / cardBuffer.height,
      vetY / cardBuffer.height,
      xTopo,
      yTopo
    );
    ctx.drawImage(cardBuffer, sx, 0, sw, cardBuffer.height, 0, 0, sw, cardBuffer.height);
    ctx.restore();
  }

  // 7. Canaletas metalicas caso o modelo seja o Suporte de Aluminio
  if (!ehPapelDobrado) {
    desenharCanaletaAluminio(ctx, topoEsqX, topoEsqY, baseEsqX, baseEsqY, 11 * dpr);
    desenharCanaletaAluminio(ctx, topoDirX, topoDirY, baseDirX, baseDirY, 11 * dpr);
    desenharCanaletaAluminio(ctx, baseEsqX - 2 * dpr, baseEsqY + 1 * dpr, baseDirX + 2 * dpr, baseDirY + 1 * dpr, 8 * dpr);
  }
}

function desenharCanaletaAluminio(ctx, x1, y1, x2, y2, espessura) {
  ctx.save();
  const grad = ctx.createLinearGradient(x1 - espessura, y1, x1 + espessura, y1 + espessura);
  grad.addColorStop(0, '#475569');
  grad.addColorStop(0.38, '#E2E8F0');
  grad.addColorStop(0.65, '#94A3B8');
  grad.addColorStop(1, '#334155');

  ctx.strokeStyle = grad;
  ctx.lineWidth = espessura;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function obterTexturaCenarioMockup(larg, alt) {
  if (
    texturaFundoMockupCache &&
    texturaFundoMockupCache.width === larg &&
    texturaFundoMockupCache.height === alt
  ) {
    return texturaFundoMockupCache;
  }

  const c = document.createElement('canvas');
  c.width = larg;
  c.height = alt;
  const ctx = c.getContext('2d');

  const horizY = alt * 0.43;
  const gradFundo = ctx.createLinearGradient(0, 0, 0, horizY);
  gradFundo.addColorStop(0, '#1C1917');
  gradFundo.addColorStop(0.55, '#443325');
  gradFundo.addColorStop(1, '#78716C');
  ctx.fillStyle = gradFundo;
  ctx.fillRect(0, 0, larg, horizY + 20);

  ctx.save();
  ctx.filter = `blur(${Math.max(10, Math.round(larg * 0.016))}px)`;
  ctx.fillStyle = '#D97706';
  ctx.beginPath();
  ctx.ellipse(larg * 0.72, horizY * 0.62, larg * 0.28, alt * 0.11, -0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.ellipse(larg * 0.36, horizY * 0.52, larg * 0.2, alt * 0.08, 0.04, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, horizY - 26, larg, 22);
  ctx.restore();

  const gradPedra = ctx.createLinearGradient(0, horizY - 10, larg * 0.4, alt);
  gradPedra.addColorStop(0, '#161B18');
  gradPedra.addColorStop(0.35, '#0B0F0D');
  gradPedra.addColorStop(1, '#050706');

  ctx.fillStyle = gradPedra;
  ctx.beginPath();
  ctx.moveTo(0, horizY - 18);
  ctx.lineTo(larg, horizY + 28);
  ctx.lineTo(larg, alt);
  ctx.lineTo(0, alt);
  ctx.closePath();
  ctx.fill();

  let semente = 4219;
  const pseudoRand = () => {
    semente = (semente * 16807) % 2147483647;
    return (semente - 1) / 2147483646;
  };

  for (let i = 0; i < 1400; i++) {
    const px = pseudoRand() * larg;
    const limTopo = (horizY - 14) + (px / larg) * 44;
    const py = limTopo + pseudoRand() * (alt - limTopo);
    const tam = 0.8 + pseudoRand() * 2.8;
    const claro = pseudoRand() > 0.72;

    ctx.fillStyle = claro
      ? `rgba(148, 168, 156, ${(0.06 + pseudoRand() * 0.14).toFixed(2)})`
      : `rgba(22, 46, 33, ${(0.14 + pseudoRand() * 0.22).toFixed(2)})`;
    ctx.fillRect(px, py, tam, tam * 0.75);
  }

  const reflexo = ctx.createLinearGradient(0, horizY, larg, alt * 0.85);
  reflexo.addColorStop(0, 'rgba(255,255,255,0.08)');
  reflexo.addColorStop(0.5, 'rgba(255,255,255,0.015)');
  reflexo.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = reflexo;
  ctx.fillRect(0, horizY, larg, alt - horizY);

  texturaFundoMockupCache = c;
  return c;
}


// Bloco 8: Montagem das Folhas A4 Nitidas (Centralizadas) e Download do PDF em PNG 360 DPI
export function expandirCopiasItensValidados(listaItens = []) {
  const expandida = [];
  listaItens.forEach(item => {
    const copias = Math.max(1, Number(item.quantidade_copias) || 1);
    for (let c = 0; c < copias; c++) {
      expandida.push(item);
    }
  });
  return expandida;
}

export function gerarCanvasesFolhasA4(listaItensValidados = [], opcoes = {}) {
  const layoutGlobal = opcoes.layoutGlobal || {};
  const categorias = opcoes.categorias || [];
  const ocultarEtiquetas = Boolean(opcoes.ocultarEtiquetasImpressao);

  const escalaSolicitada = Number(opcoes.escalaQualidade) || 1;
  const dprTela = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;

  // Eleva automaticamente a nitidez da previa em tela sem pesar dispositivos moveis
  const escalaRender = escalaSolicitada < 1
    ? Math.max(0.8, Math.min(1.1, 0.75 * dprTela))
    : escalaSolicitada;

  const geometria = calcularGeometriaFolhaA4(layoutGlobal);
  const pxPorMm = PX_POR_MM_300DPI * escalaRender;

  const largFolhaPx = Math.round(geometria.larguraFolhaMm * pxPorMm);
  const altFolhaPx = Math.round(geometria.alturaFolhaMm * pxPorMm);

  const cardsExpandidos = expandirCopiasItensValidados(listaItensValidados);
  const totalCards = cardsExpandidos.length;
  const totalPaginas = Math.max(1, Math.ceil(totalCards / geometria.capacidadePorFolha));

  const folhas = [];

  for (let pag = 0; pag < totalPaginas; pag++) {
    const canvasFolha = document.createElement('canvas');
    canvasFolha.width = largFolhaPx;
    canvasFolha.height = altFolhaPx;
    const ctx = canvasFolha.getContext('2d');
    ativarSuavizacaoMaxima(ctx);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, largFolhaPx, altFolhaPx);

    const inicio = pag * geometria.capacidadePorFolha;
    const lotePagina = cardsExpandidos.slice(inicio, inicio + geometria.capacidadePorFolha);

    const largCardPx = geometria.larguraCardMm * pxPorMm;
    const altFrentePx = geometria.alturaFrenteCardMm * pxPorMm;
    const altSlotPx = geometria.alturaSlotTotalMm * pxPorMm;
    const inicioXPx = geometria.offsetXMm * pxPorMm;
    const inicioYPx = geometria.offsetYMm * pxPorMm;

    lotePagina.forEach((item, idxLocal) => {
      const col = idxLocal % geometria.colunas;
      const lin = Math.floor(idxLocal / geometria.colunas);

      const slotX = Math.round(inicioXPx + col * largCardPx);
      const slotY = Math.round(inicioYPx + lin * altSlotPx);
      const largCardInt = Math.round(largCardPx);
      const altFrenteInt = Math.round(altFrentePx);
      const altSlotInt = Math.round(altSlotPx);

      if (geometria.ehPapelDobrado) {
        const estiloCard = resolverEstiloVisualPrato(item, layoutGlobal, categorias);
        ctx.fillStyle = estiloCard.corFundo;
        ctx.fillRect(slotX, slotY, largCardInt, altFrenteInt);

        ctx.save();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = Math.max(1, 0.22 * pxPorMm);
        ctx.setLineDash([4 * escalaRender, 4 * escalaRender]);
        ctx.beginPath();
        ctx.moveTo(slotX, slotY + altFrenteInt);
        ctx.lineTo(slotX + largCardInt, slotY + altFrenteInt);
        ctx.stroke();
        ctx.restore();

        desenharCardEmContexto(ctx, slotX, slotY + altFrenteInt, largCardInt, altFrenteInt, item, {
          layoutGlobal,
          categorias,
          ocultarEtiquetas,
          larguraRefMm: geometria.larguraCardMm
        });
      } else {
        desenharCardEmContexto(ctx, slotX, slotY, largCardInt, altFrenteInt, item, {
          layoutGlobal,
          categorias,
          ocultarEtiquetas,
          larguraRefMm: geometria.larguraCardMm
        });
      }

      ctx.save();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = Math.max(1, 0.18 * pxPorMm);
      ctx.setLineDash([5 * escalaRender, 4 * escalaRender]);
      ctx.strokeRect(slotX, slotY, largCardInt, altSlotInt);
      ctx.restore();
    });

    folhas.push(canvasFolha);
  }

  return { folhas, geometria };
}

export async function baixarPdfFolhasA4(listaItensValidados = [], opcoes = {}) {
  const JsPdfConstrutor = window.jspdf && window.jspdf.jsPDF;
  if (!JsPdfConstrutor) {
    throw new Error('Biblioteca jsPDF nao encontrada na pagina.');
  }

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  // Renderiza a 360 DPI (1.2x de 300 DPI) e exporta em PNG sem perdas para nitidez total da logo
  const { folhas, geometria } = gerarCanvasesFolhasA4(listaItensValidados, {
    ...opcoes,
    escalaQualidade: 1.2
  });

  const orientacaoJsPdf = geometria.orientacao === 'paisagem' ? 'landscape' : 'portrait';
  const pdf = new JsPdfConstrutor({
    orientation: orientacaoJsPdf,
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  folhas.forEach((canvasFolha, indice) => {
    if (indice > 0) {
      pdf.addPage('a4', orientacaoJsPdf);
    }
    const imgPngSemPerda = canvasFolha.toDataURL('image/png');
    pdf.addImage(
      imgPngSemPerda,
      'PNG',
      0,
      0,
      geometria.larguraFolhaMm,
      geometria.alturaFolhaMm,
      undefined,
      'FAST'
    );
  });

  const dataHoje = new Date().toISOString().slice(0, 10);
  const nomeArquivo = opcoes.nomeArquivo || `plaquinhas-matos-${dataHoje}.pdf`;
  pdf.save(nomeArquivo);

  return {
    totalFolhas: folhas.length,
    nomeArquivo
  };
}