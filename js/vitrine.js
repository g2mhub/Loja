import { CONFIG } from './config.js';
import {
  agruparCategorias,
  compararPorCategoria,
  escapar,
  formatarBRL,
  lerCarrinho,
  lerWhatsApp,
  listarProdutos,
  normalizarTexto,
  precoEfetivo,
  salvarCarrinho,
  temPromocao,
} from './dados.js';

const el = {
  grid: document.getElementById('grid'),
  vazio: document.getElementById('vazio'),
  vazioTitulo: document.getElementById('vazioTitulo'),
  vazioTexto: document.getElementById('vazioTexto'),
  btnRecarregar: document.getElementById('btnRecarregar'),
  status: document.getElementById('status'),
  busca: document.getElementById('busca'),
  ordem: document.getElementById('ordem'),
  chips: document.getElementById('chips'),
  aviso: document.getElementById('lojaAviso'),
  nome: document.getElementById('lojaNome'),
  sub: document.getElementById('lojaSub'),
  rodape: document.getElementById('lojaFoot'),
  btnCarrinho: document.getElementById('btnCarrinho'),
  contador: document.getElementById('cartCount'),
  drawer: document.getElementById('drawer'),
  backdrop: document.getElementById('backdrop'),
  btnFechar: document.getElementById('btnFechar'),
  corpo: document.getElementById('drawerBody'),
  rodapeCarrinho: document.getElementById('drawerFoot'),
  toast: document.getElementById('toast'),
};

let produtos = [];
let carrinho = lerCarrinho();
let termoBusca = '';
let categoriaAtiva = '';
let whatsappLoja = '';
let catalogoCarregado = false;

let temporizadorToast = null;

function mostrarToast(mensagem) {
  el.toast.textContent = mensagem;
  el.toast.hidden = false;
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => {
    el.toast.hidden = true;
  }, 2600);
}

function svgPresente(tamanho = 22) {
  return `<svg viewBox="0 0 24 24" width="${tamanho}" height="${tamanho}" aria-hidden="true">
    <path d="M20 12v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8M3 7h18v5H3zM12 7v14M12 7H8a2.5 2.5 0 1 1 0-5c3 0 4 5 4 5zm0 0h4a2.5 2.5 0 1 0 0-5c-3 0-4 5-4 5z"
      fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
  </svg>`;
}

function svgWhatsApp() {
  return `<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
    <path d="M20.5 3.5A11 11 0 0 0 3 16.8L2 22l5.3-1a11 11 0 0 0 13.2-17.5z"
      fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M8.6 7.4c.4 0 .8.3 1 .9l.7 1.6c.1.3 0 .6-.2.8l-.7.6c.6 1.2 1.6 2.2 2.8 2.8l.6-.7c.2-.2.5-.3.8-.2l1.6.7c.6.2.9.6.9 1 0 1-.8 1.9-1.8 2-3.6.2-7.8-3.9-7.6-7.5 0-1 1-2 2-2z"
      fill="currentColor"/>
  </svg>`;
}

function cartaoHTML(produto) {
  const promo = temPromocao(produto);
  const imagens = produto.imagens;
  const capa = imagens[0] || '';

  const midia = capa
    ? `<img class="card__foto" src="${escapar(capa)}" alt="${escapar(produto.nome)}"
         onerror="this.remove()">`
    : '';

  const miniaturas =
    imagens.length > 1
      ? `<div class="card__miniaturas" role="group" aria-label="Fotos de ${escapar(produto.nome)}">
          ${imagens
            .map(
              (url, indice) => `<button class="card__miniatura" type="button" data-foto="${escapar(url)}"
                aria-pressed="${indice === 0}" aria-label="Foto ${indice + 1} de ${imagens.length}">
                <img src="${escapar(url)}" alt="" onerror="this.parentElement.remove()">
              </button>`,
            )
            .join('')}
        </div>`
      : '';

  const encomenda = produto.sobEncomenda
    ? `<p class="card__encomenda">Sob encomenda${produto.prazo ? ` · ${escapar(produto.prazo)}` : ''}</p>`
    : '';

  const tamanhos = produto.tamanhos.length
    ? `<p class="card__tamanhos" aria-label="Tamanhos disponíveis">${produto.tamanhos
        .map((tamanho) => `<span>${escapar(tamanho)}</span>`)
        .join('')}</p>`
    : '';

  const precos = promo
    ? `<div class="precos precos--promo">
         <span class="precos__de">${formatarBRL(produto.preco)}</span>
         <span class="precos__por">${formatarBRL(produto.precoPromocional)}</span>
       </div>`
    : `<div class="precos">
         <span class="precos__por">${formatarBRL(produto.preco)}</span>
       </div>`;

  return `
    <article class="card">
      <div class="card__img ${capa ? '' : 'card__img--sem'}"
           ${capa ? '' : `role="img" aria-label="${escapar(produto.nome)} sem imagem"`}>
        ${midia}
        ${miniaturas}
        ${capa ? '' : `<span class="card__sem-texto" aria-hidden="true">${svgPresente(30)}<br>Sem imagem</span>`}
        ${promo ? '<span class="card__tag card__tag--promo">Promoção</span>' : ''}
      </div>
      <div class="card__body">
        ${produto.categoria ? `<span class="card__cat">${escapar(produto.categoria)}</span>` : ''}
        <h2 class="card__title">${escapar(produto.nome)}</h2>
        <p class="card__desc">${escapar(produto.descricao)}</p>
        ${encomenda}
        ${tamanhos}
        <div class="card__foot">
          ${precos}
          <button class="btn-add" type="button" data-adicionar="${escapar(produto.id)}"
                  aria-label="Adicionar ${escapar(produto.nome)} ao carrinho">Adicionar</button>
        </div>
      </div>
    </article>`;
}

function renderizarChips() {
  const grupos = agruparCategorias(produtos);

  if (grupos.length === 0) {
    categoriaAtiva = '';
    el.chips.hidden = true;
    el.chips.innerHTML = '';
    return;
  }

  if (categoriaAtiva && !grupos.some((grupo) => grupo.chave === categoriaAtiva)) {
    categoriaAtiva = '';
  }

  el.chips.hidden = false;
  el.chips.innerHTML = [{ chave: '', rotulo: 'Todas' }, ...grupos]
    .map(
      ({ chave, rotulo }) => `<button class="chip" type="button" data-categoria="${escapar(chave)}" aria-pressed="${chave === categoriaAtiva}">${escapar(rotulo)}</button>`,
    )
    .join('');
}

function renderizarVitrine() {
  const filtro = normalizarTexto(termoBusca);
  const visiveis = produtos.filter((produto) => {
    if (categoriaAtiva && normalizarTexto(produto.categoria) !== categoriaAtiva) return false;
    if (!filtro) return true;
    return (
      normalizarTexto(produto.nome).includes(filtro) ||
      normalizarTexto(produto.descricao).includes(filtro)
    );
  });

  if (el.ordem.value === 'categoria') visiveis.sort(compararPorCategoria);

  el.grid.innerHTML = visiveis.map(cartaoHTML).join('');

  const catalogoVazio = produtos.length === 0;
  el.grid.hidden = visiveis.length === 0;
  el.vazio.hidden = visiveis.length > 0;
  el.btnRecarregar.hidden = true;

  if (visiveis.length === 0) {
    el.vazioTitulo.textContent = catalogoVazio
      ? 'Nenhum produto cadastrado ainda'
      : 'Nenhum produto encontrado';
    el.vazioTexto.textContent = catalogoVazio
      ? 'Estamos preparando novidades. Volte em breve ou fale com a gente no WhatsApp.'
      : 'Tente outro termo de busca, outra categoria ou limpe os filtros.';
  }

  const total = visiveis.length;
  el.status.textContent =
    total === 0 ? '' : `${total} ${total === 1 ? 'produto encontrado' : 'produtos encontrados'}`;
}

function mostrarErroCatalogo(mensagem) {
  el.grid.hidden = true;
  el.vazio.hidden = false;
  el.vazioTitulo.textContent = 'Não foi possível carregar o catálogo';
  el.vazioTexto.textContent = mensagem;
  el.btnRecarregar.hidden = false;
  el.status.textContent = '';
  atualizarContador();
}

async function carregarCatalogo() {
  el.status.textContent = 'Carregando produtos…';
  el.vazio.hidden = true;
  el.grid.hidden = true;

  try {
    produtos = await listarProdutos();
    sincronizarTamanhos();
    renderizarChips();
    catalogoCarregado = true;
    renderizarVitrine();
  } catch (erro) {
    console.warn(erro);
    catalogoCarregado = false;
    mostrarErroCatalogo(erro.message || 'Verifique sua conexão e tente novamente.');
  }

  renderizarCarrinho();
}

async function atualizarWhatsApp() {
  try {
    whatsappLoja = await lerWhatsApp();
  } catch (erro) {
    console.warn(erro);
    whatsappLoja = '';
  }
}

function sincronizarTamanhos() {
  let alterado = false;

  carrinho.forEach((item) => {
    const produto = produtos.find((p) => p.id === item.id);
    if (!produto) return;

    if (!produto.tamanhos.includes(item.tamanho) && item.tamanho !== '') {
      item.tamanho = '';
      alterado = true;
    }
  });

  if (alterado) salvarCarrinho(carrinho);
}

function itensDoCarrinho() {
  return carrinho
    .map((item) => {
      const produto = produtos.find((p) => p.id === item.id);
      return produto
        ? { produto, quantidade: item.quantidade, tamanho: item.tamanho || '' }
        : null;
    })
    .filter(Boolean);
}

function calcularTotais(itens) {
  return itens.reduce(
    (total, { produto, quantidade }) => {
      const unitario = precoEfetivo(produto);
      total.quantidade += quantidade;
      total.valor += unitario * quantidade;
      if (temPromocao(produto)) {
        total.economia += (produto.preco - unitario) * quantidade;
      }
      return total;
    },
    { quantidade: 0, valor: 0, economia: 0 },
  );
}

function atualizarContador() {
  const quantidade = carrinho.reduce((soma, item) => soma + item.quantidade, 0);
  el.contador.textContent = quantidade;
  el.contador.hidden = quantidade === 0;
}

function encontrarItem(id, tamanho) {
  return carrinho.find((i) => i.id === id && (i.tamanho || '') === (tamanho || ''));
}

function adicionarAoCarrinho(id) {
  const produto = produtos.find((p) => p.id === id);
  if (!produto) return;

  const tamanho = produto.tamanhos[0] || '';
  const item = encontrarItem(id, tamanho);

  if (item) {
    item.quantidade += 1;
  } else {
    carrinho.push({ id, tamanho, quantidade: 1 });
  }

  salvarCarrinho(carrinho);
  atualizarContador();
  renderizarCarrinho();
  mostrarToast(
    produto.tamanhos.length
      ? `"${produto.nome}" adicionado. Confira o tamanho no carrinho.`
      : `"${produto.nome}" adicionado ao carrinho.`,
  );
}

function alterarQuantidade(id, tamanho, delta) {
  const item = encontrarItem(id, tamanho);
  if (!item) return;

  item.quantidade += delta;

  if (item.quantidade < 1) {
    carrinho = carrinho.filter((i) => i !== item);
  }

  salvarCarrinho(carrinho);
  atualizarContador();
  renderizarCarrinho();
}

function definirTamanho(id, tamanhoAtual, novoTamanho) {
  const item = encontrarItem(id, tamanhoAtual);
  if (!item || item.tamanho === novoTamanho) return;

  const existente = encontrarItem(id, novoTamanho);

  if (existente) {
    existente.quantidade += item.quantidade;
    carrinho = carrinho.filter((i) => i !== item);
  } else {
    item.tamanho = novoTamanho;
  }

  salvarCarrinho(carrinho);
  atualizarContador();
  renderizarCarrinho();
}

function removerDoCarrinho(id, tamanho) {
  const item = encontrarItem(id, tamanho);
  carrinho = carrinho.filter((i) => i !== item);
  salvarCarrinho(carrinho);
  atualizarContador();
  renderizarCarrinho();

  const produto = produtos.find((p) => p.id === id);
  const etiqueta = tamanho ? ` (Tam. ${tamanho})` : '';
  mostrarToast(`"${produto ? produto.nome : 'Produto'}"${etiqueta} removido do carrinho.`);
}

function linhaCarrinhoHTML({ produto, quantidade, tamanho }) {
  const promo = temPromocao(produto);
  const unitario = precoEfetivo(produto);
  const subtotal = unitario * quantidade;
  const imagem = produto.imagens[0] || '';
  const nome = escapar(produto.nome);
  const id = escapar(produto.id);
  const atual = escapar(tamanho);
  const rotulo = tamanho ? `${nome} (tamanho ${escapar(tamanho)})` : nome;

  const seletor = produto.tamanhos.length
    ? `<div class="linha__tamanhos" role="group" aria-label="Tamanho de ${nome}">
         ${produto.tamanhos
           .map(
             (opcao) => `<button type="button"
               class="linha__tam${opcao === tamanho ? ' is-ativo' : ''}"
               data-tam="${escapar(opcao)}" data-id="${id}" data-tam-atual="${atual}"
               aria-pressed="${opcao === tamanho}"
               aria-label="Tamanho ${escapar(opcao)} de ${nome}">${escapar(opcao)}</button>`,
           )
           .join('')}
       </div>`
    : '';

  return `
    <div class="linha" data-id="${id}" data-tamanho="${atual}">
      <div class="linha__thumb">
        ${imagem ? `<img src="${escapar(imagem)}" alt="" onerror="this.remove()">` : svgPresente(20)}
      </div>
      <div class="linha__info">
        <p class="linha__nome">${nome}</p>
        ${seletor}
        <p class="linha__valor">
          ${formatarBRL(unitario)} cada
          ${promo ? `<s>${formatarBRL(produto.preco)}</s>` : ''}
        </p>
        <div class="qtd" role="group" aria-label="Quantidade de ${rotulo}">
          <button type="button" data-menos="${id}" data-tam-atual="${atual}" aria-label="Diminuir quantidade de ${rotulo}">−</button>
          <span aria-live="polite">${quantidade}</span>
          <button type="button" data-mais="${id}" data-tam-atual="${atual}" aria-label="Aumentar quantidade de ${rotulo}">+</button>
        </div>
      </div>
      <div class="linha__dir">
        <strong class="linha__sub">${formatarBRL(subtotal)}</strong>
        <button class="remover" type="button" data-remover="${id}" data-tam-atual="${atual}" aria-label="Remover ${rotulo} do carrinho">remover</button>
      </div>
    </div>`;
}

function montarMensagem(itens, totais) {
  const linhas = itens.map(({ produto, quantidade, tamanho }) => {
    const unitario = precoEfetivo(produto);
    const subtotal = unitario * quantidade;
    const detalhePromo = temPromocao(produto)
      ? ` (promoção, de ${formatarBRL(produto.preco)})`
      : '';
    const detalheTamanho = tamanho ? `Tam. ${tamanho} — ` : '';
    return `• ${produto.nome} — ${detalheTamanho}${quantidade}x ${formatarBRL(unitario)}${detalhePromo} = ${formatarBRL(subtotal)}`;
  });

  const economia = totais.economia > 0 ? `\nEconomia: ${formatarBRL(totais.economia)}` : '';

  return [
    CONFIG.mensagemInicial,
    '',
    ...linhas,
    '',
    `Total: ${formatarBRL(totais.valor)}${economia}`,
    '',
    'Aguardo a confirmação. Obrigado!',
  ].join('\n');
}

function renderizarCarrinho() {
  const itens = itensDoCarrinho();
  const totais = calcularTotais(itens);
  const numero = String(whatsappLoja || '').replace(/\D/g, '');

  if (itens.length === 0) {
    el.corpo.innerHTML = `
      <div class="carrinho-vazio">
        <span class="carrinho-vazio__icon">${svgPresente(34)}</span>
        <strong>Seu carrinho está vazio</strong>
        <p>Adicione produtos da vitrine para montar seu pedido.</p>
      </div>`;

    el.rodapeCarrinho.innerHTML = `
      <a class="btn-wa" aria-disabled="true" tabindex="-1">${svgWhatsApp()} Finalizar no WhatsApp</a>
      <p class="nota">O pedido é enviado por mensagem; o pagamento é combinado na conversa.</p>`;
  } else {
    el.corpo.innerHTML = itens.map(linhaCarrinhoHTML).join('');

    const semTamanho = itens.some(
      ({ produto, tamanho }) => produto.tamanhos.length > 0 && !tamanho,
    );

    const linkWhats =
      numero && !semTamanho
        ? `https://wa.me/${numero}?text=${encodeURIComponent(montarMensagem(itens, totais))}`
        : '';

    el.rodapeCarrinho.innerHTML = `
      <div class="totais">
        <div class="totais__row">
          <span>${totais.quantidade} ${totais.quantidade === 1 ? 'item' : 'itens'}</span>
          <span>${formatarBRL(totais.valor)}</span>
        </div>
        ${
          totais.economia > 0
            ? `<div class="totais__row totais__row--desconto">Economia<span>− ${formatarBRL(totais.economia)}</span></div>`
            : ''
        }
        <div class="totais__row totais__row--total">
          <span>Total</span><span>${formatarBRL(totais.valor)}</span>
        </div>
      </div>
      ${
        semTamanho
          ? `<p class="nota nota--alerta">Escolha o tamanho de cada item para finalizar o pedido.</p>
             <a class="btn-wa" aria-disabled="true" tabindex="-1">${svgWhatsApp()} Finalizar no WhatsApp</a>`
          : linkWhats
            ? `<a class="btn-wa" id="btnWhats" href="${escapar(linkWhats)}" target="_blank" rel="noopener">
                 ${svgWhatsApp()} Finalizar no WhatsApp
               </a>`
            : `<p class="nota">WhatsApp da loja ainda não configurado. Cadastre o número em Administração → WhatsApp da loja.</p>
               <a class="btn-wa" aria-disabled="true" tabindex="-1">${svgWhatsApp()} Finalizar no WhatsApp</a>`
      }
      <button class="btn-sec" type="button" id="btnCopiar">Copiar pedido</button>
      <p class="nota">O pedido é enviado por mensagem; o pagamento é combinado na conversa.</p>`;

    el.rodapeCarrinho.dataset.mensagem = montarMensagem(itens, totais);
  }

  el.contador.textContent = totais.quantidade;
  el.contador.hidden = totais.quantidade === 0;
}

async function abrirCarrinho() {

  await atualizarWhatsApp();
  renderizarCarrinho();
  el.drawer.hidden = false;
  el.backdrop.hidden = false;
  el.btnCarrinho.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
  el.btnFechar.focus();
}

function fecharCarrinho() {
  el.drawer.hidden = true;
  el.backdrop.hidden = true;
  el.btnCarrinho.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
  el.btnCarrinho.focus();
}

async function copiarPedido() {
  const mensagem = el.rodapeCarrinho.dataset.mensagem || '';
  if (!mensagem) return;

  try {
    await navigator.clipboard.writeText(mensagem);
    mostrarToast('Pedido copiado. Envie no WhatsApp da loja.');
  } catch {
    const area = document.createElement('textarea');
    area.value = mensagem;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
    mostrarToast('Pedido copiado. Envie no WhatsApp da loja.');
  }
}

el.busca.addEventListener('input', (evento) => {
  termoBusca = evento.target.value;
  if (catalogoCarregado) renderizarVitrine();
});

el.ordem.addEventListener('change', () => {
  if (catalogoCarregado) renderizarVitrine();
});

el.chips.addEventListener('click', (evento) => {
  const chip = evento.target.closest('[data-categoria]');
  if (!chip) return;

  categoriaAtiva = chip.dataset.categoria || '';
  renderizarChips();
  renderizarVitrine();
});

el.grid.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-adicionar]');
  if (botao) adicionarAoCarrinho(botao.dataset.adicionar);

  const miniatura = evento.target.closest('[data-foto]');
  if (!miniatura) return;

  const cartao = miniatura.closest('.card');
  const principal = cartao.querySelector('.card__foto');
  if (principal) principal.src = miniatura.dataset.foto;

  cartao.querySelectorAll('[data-foto]').forEach((outra) => {
    outra.setAttribute('aria-pressed', String(outra === miniatura));
  });
});

el.corpo.addEventListener('click', (evento) => {
  const mais = evento.target.closest('[data-mais]');
  const menos = evento.target.closest('[data-menos]');
  const remover = evento.target.closest('[data-remover]');
  const tamanho = evento.target.closest('[data-tam]');

  if (mais) alterarQuantidade(mais.dataset.mais, mais.dataset.tamAtual, 1);
  if (menos) alterarQuantidade(menos.dataset.menos, menos.dataset.tamAtual, -1);
  if (remover) removerDoCarrinho(remover.dataset.remover, remover.dataset.tamAtual);
  if (tamanho) definirTamanho(tamanho.dataset.id, tamanho.dataset.tamAtual, tamanho.dataset.tam);
});

el.rodapeCarrinho.addEventListener('click', (evento) => {
  if (evento.target.closest('#btnCopiar')) copiarPedido();
});

el.btnRecarregar.addEventListener('click', carregarCatalogo);
el.btnCarrinho.addEventListener('click', abrirCarrinho);
el.btnFechar.addEventListener('click', fecharCarrinho);
el.backdrop.addEventListener('click', fecharCarrinho);

document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape' && !el.drawer.hidden) fecharCarrinho();
});

window.addEventListener('storage', (evento) => {
  if (evento.key === CONFIG.chaveCarrinho) {
    carrinho = lerCarrinho();
    sincronizarTamanhos();
    atualizarContador();
    renderizarCarrinho();
  }
});

el.nome.textContent = CONFIG.nome;
el.sub.textContent = CONFIG.subtitulo;
el.rodape.textContent = CONFIG.rodape;
el.aviso.textContent = CONFIG.aviso;
el.aviso.hidden = !CONFIG.aviso;
document.title = `${CONFIG.nome} — ${CONFIG.subtitulo}`;

atualizarContador();
renderizarCarrinho();
carregarCatalogo();
atualizarWhatsApp().then(renderizarCarrinho);
