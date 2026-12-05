import { CONFIG } from './config.js';
import { MENSAGEM_SEM_BACKEND, supabase } from './supabase.js';

const COLUNAS_PRODUTO =
  'id, nome, descricao, preco, preco_promocional, imagem, imagens, tamanhos, categoria, sob_encomenda, prazo';

export const TAMANHOS = ['P', 'M', 'G', 'GG'];
export const MAX_IMAGENS = 6;

export function formatarBRL(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function paraNumero(texto) {
  if (typeof texto === 'number') return Number.isFinite(texto) ? texto : 0;
  const limpo = String(texto || '')
    .replace(/\./g, '')
    .replace(',', '.')
    .replace(/[^\d.]/g, '');
  const numero = Number(limpo);
  return Number.isFinite(numero) ? numero : 0;
}

export function formatarCampoMoeda(texto) {
  const digitos = String(texto || '').replace(/\D/g, '').slice(0, 11);
  if (!digitos) return '';
  return (Number(digitos) / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function escapar(texto) {
  const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(texto ?? '').replace(/[&<>"']/g, (caractere) => mapa[caractere]);
}

export function imagemSegura(url) {
  const valor = String(url || '').trim();
  if (!valor) return '';
  if (/^(https?:\/\/|data:image\/|assets\/|\.\/|\/)/i.test(valor)) return valor;
  return '';
}

export function normalizarImagens(valor) {
  const linhas = Array.isArray(valor) ? valor : String(valor || '').split(/\r?\n/);
  const urls = [];

  linhas.forEach((linha) => {
    const url = imagemSegura(linha);
    if (url && !urls.includes(url)) urls.push(url);
  });

  return urls.slice(0, MAX_IMAGENS);
}

export function normalizarTexto(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function agruparCategorias(produtos) {
  const grupos = new Map();

  (produtos || []).forEach((produto) => {
    const chave = normalizarTexto(produto.categoria);
    if (chave && !grupos.has(chave)) grupos.set(chave, String(produto.categoria).trim());
  });

  return [...grupos]
    .map(([chave, rotulo]) => ({ chave, rotulo }))
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR', { sensitivity: 'base' }));
}

export function compararPorCategoria(a, b) {
  const categoriaA = normalizarTexto(a.categoria);
  const categoriaB = normalizarTexto(b.categoria);

  if (categoriaA !== categoriaB) {
    if (!categoriaA) return 1;
    if (!categoriaB) return -1;
    return categoriaA.localeCompare(categoriaB, 'pt-BR');
  }

  return normalizarTexto(a.nome).localeCompare(normalizarTexto(b.nome), 'pt-BR');
}

export function temPromocao(produto) {
  return (
    produto &&
    Number(produto.precoPromocional) > 0 &&
    Number(produto.precoPromocional) < Number(produto.preco)
  );
}

export function precoEfetivo(produto) {
  if (!produto) return 0;
  return temPromocao(produto)
    ? Number(produto.precoPromocional)
    : Number(produto.preco);
}

export function apenasDigitos(valor) {
  return String(valor || '').replace(/\D/g, '');
}

export function formatarWhatsApp(numero) {
  const digitos = apenasDigitos(numero);
  if (!digitos) return 'não configurado';

  if (digitos.startsWith('55') && (digitos.length === 12 || digitos.length === 13)) {
    const ddd = digitos.slice(2, 4);
    const resto = digitos.slice(4);
    const corte = resto.length - 4;
    return `+55 (${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
  }

  return `+${digitos}`;
}

export function traduzErro(erro) {
  const mensagem = String(erro?.message || erro || '');
  const codigo = String(erro?.code || '');

  if (codigo === '42P01' || /does not exist/i.test(mensagem)) {
    return 'Tabela não encontrada. Execute o SQL de configuração em supabase/schema.sql.';
  }
  if (codigo === '42501' || /row-level security/i.test(mensagem)) {
    return 'Sem permissão para esta ação. Verifique as políticas de RLS no Supabase.';
  }
  if (codigo === '23514') {
    return 'Os valores não respeitam as regras do banco (promoção menor que o preço).';
  }
  if (/JWT|session/i.test(mensagem)) {
    return 'Sessão expirada. Entre novamente no painel.';
  }
  if (/fetch|network|Failed to fetch/i.test(mensagem)) {
    return 'Não foi possível conectar ao Supabase. Verifique a internet e a URL do projeto.';
  }
  return mensagem || 'Ocorreu um erro inesperado.';
}

function normalizarTamanhos(valor) {
  if (!Array.isArray(valor)) return [];
  return TAMANHOS.filter((tamanho) => valor.includes(tamanho));
}

function normalizarProduto(linha) {
  const imagens = normalizarImagens(linha.imagens || linha.imagem);

  return {
    id: String(linha.id),
    nome: String(linha.nome || ''),
    descricao: String(linha.descricao || ''),
    preco: Number(linha.preco) || 0,
    precoPromocional:
      linha.preco_promocional === null || linha.preco_promocional === undefined
        ? null
        : Number(linha.preco_promocional),
    imagens,
    tamanhos: normalizarTamanhos(linha.tamanhos),
    categoria: String(linha.categoria || '').trim(),
    sobEncomenda: Boolean(linha.sob_encomenda),
    prazo: String(linha.prazo || '').trim(),
  };
}

function dadosDoProduto(produto) {
  const imagens = normalizarImagens(produto.imagens);

  return {
    nome: produto.nome,
    descricao: produto.descricao,
    preco: produto.preco,
    preco_promocional: produto.precoPromocional,
    imagem: imagens[0] || null,
    imagens,
    tamanhos: normalizarTamanhos(produto.tamanhos),
    categoria: String(produto.categoria || '').trim(),
    sob_encomenda: Boolean(produto.sobEncomenda),
    prazo: String(produto.prazo || '').trim(),
  };
}

function exigirCliente() {
  if (!supabase) throw new Error(MENSAGEM_SEM_BACKEND);
  return supabase;
}

export async function listarProdutos() {
  const cliente = exigirCliente();
  const { data, error } = await cliente
    .from('produtos')
    .select(COLUNAS_PRODUTO)
    .order('criado_em', { ascending: true });

  if (error) throw new Error(traduzErro(error));
  return (data || []).map(normalizarProduto);
}

export async function criarProduto(produto) {
  const cliente = exigirCliente();
  const { data, error } = await cliente
    .from('produtos')
    .insert(dadosDoProduto(produto))
    .select(COLUNAS_PRODUTO)
    .single();

  if (error) throw new Error(traduzErro(error));
  return normalizarProduto(data);
}

export async function atualizarProduto(id, produto) {
  const cliente = exigirCliente();
  const { data, error } = await cliente
    .from('produtos')
    .update(dadosDoProduto(produto))
    .eq('id', id)
    .select(COLUNAS_PRODUTO)
    .single();

  if (error) throw new Error(traduzErro(error));
  return normalizarProduto(data);
}

export async function removerProduto(id) {
  const cliente = exigirCliente();
  const { error } = await cliente.from('produtos').delete().eq('id', id);
  if (error) throw new Error(traduzErro(error));
}

export async function lerWhatsApp() {
  if (!supabase) return '';

  const { data, error } = await supabase
    .from('configuracoes')
    .select('whatsapp')
    .eq('id', true)
    .maybeSingle();

  if (error) throw new Error(traduzErro(error));
  return apenasDigitos(data?.whatsapp || '');
}

export async function salvarWhatsApp(numero) {
  const cliente = exigirCliente();
  const { error } = await cliente
    .from('configuracoes')
    .upsert({ id: true, whatsapp: apenasDigitos(numero) }, { onConflict: 'id' });

  if (error) throw new Error(traduzErro(error));
}

export function lerCarrinho() {
  try {
    const lista = JSON.parse(localStorage.getItem(CONFIG.chaveCarrinho) || '[]');
    if (!Array.isArray(lista)) return [];
    return lista
      .map((item) => {
        const tamanho = String(item.tamanho || '').toUpperCase();
        return {
          id: String(item.id || ''),
          tamanho: TAMANHOS.includes(tamanho) ? tamanho : '',
          quantidade: Math.max(1, Math.floor(Number(item.quantidade) || 1)),
        };
      })
      .filter((item) => item.id);
  } catch (erro) {
    console.warn('Não foi possível ler o carrinho salvo.', erro);
    return [];
  }
}

export function salvarCarrinho(itens) {
  try {
    localStorage.setItem(CONFIG.chaveCarrinho, JSON.stringify(itens));
    return true;
  } catch (erro) {
    console.warn('Não foi possível salvar o carrinho.', erro);
    return false;
  }
}
