import {
  aoMudarSessao,
  autenticacaoConfigurada,
  entrar,
  sair as sairDoSupabase,
  sessaoAtual,
  validarUsuario,
} from './auth.js';
import {
  agruparCategorias,
  apenasDigitos,
  atualizarProduto,
  compararPorCategoria,
  criarProduto,
  escapar,
  formatarBRL,
  formatarCampoMoeda,
  formatarWhatsApp,
  imagemSegura,
  lerWhatsApp,
  listarProdutos,
  MAX_IMAGENS,
  normalizarTexto,
  paraNumero,
  precoEfetivo,
  removerProduto,
  salvarWhatsApp,
  temPromocao,
} from './dados.js';
import { MENSAGEM_SEM_BACKEND } from './supabase.js';

const el = {
  telaLogin: document.getElementById('telaLogin'),
  telaAdmin: document.getElementById('telaAdmin'),
  formLogin: document.getElementById('formLogin'),
  campoUsuario: document.getElementById('campoUsuario'),
  usuario: document.getElementById('usuario'),
  senha: document.getElementById('senha'),
  erroLogin: document.getElementById('erroLogin'),
  btnEntrar: document.getElementById('btnEntrar'),
  btnSair: document.getElementById('btnSair'),

  form: document.getElementById('formProduto'),
  formTitulo: document.getElementById('formTitulo'),
  formSub: document.getElementById('formSub'),
  nome: document.getElementById('nome'),
  descricao: document.getElementById('descricao'),
  categoria: document.getElementById('categoria'),
  listaCategorias: document.getElementById('listaCategorias'),
  preco: document.getElementById('preco'),
  promo: document.getElementById('promo'),
  imagens: document.getElementById('imagens'),
  sobEncomenda: document.getElementById('sobEncomenda'),
  prazo: document.getElementById('prazo'),
  tamanhos: Array.from(document.querySelectorAll('input[name="tamanhos"]')),
  btnSalvar: document.getElementById('btnSalvar'),
  btnCancelar: document.getElementById('btnCancelar'),

  whatsapp: document.getElementById('whatsapp'),
  whatsAtual: document.getElementById('whatsAtual'),
  btnSalvarWhats: document.getElementById('btnSalvarWhats'),

  lista: document.getElementById('lista'),
  contador: document.getElementById('contadorProdutos'),
  ordemLista: document.getElementById('ordemLista'),

  dialog: document.getElementById('dialogExcluir'),
  dialogMsg: document.getElementById('dialogMsg'),
  btnCancelarExclusao: document.getElementById('btnCancelarExclusao'),
  btnConfirmarExclusao: document.getElementById('btnConfirmarExclusao'),

  snacks: document.getElementById('snacks'),
};

let produtos = [];
let rotulosCategoria = new Map();
let idEmEdicao = null;
let idParaExcluir = null;
let salvandoProduto = false;

const ICONES = {
  success: '<svg viewBox="0 0 24 24" width="19" height="19"><path d="M20 6 9 17l-5-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  error: '<svg viewBox="0 0 24 24" width="19" height="19"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v6M12 16.5v.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  warn: '<svg viewBox="0 0 24 24" width="19" height="19"><path d="M12 3 2 21h20L12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10v4M12 17.5v.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  info: '<svg viewBox="0 0 24 24" width="19" height="19"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v6M12 7.5v.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
};

function avisar(mensagem, tipo = 'success') {
  const snack = document.createElement('div');
  snack.className = `snack snack--${tipo}`;
  snack.innerHTML = `<span class="snack__icon">${ICONES[tipo] || ICONES.info}</span><span>${escapar(mensagem)}</span>`;
  el.snacks.appendChild(snack);

  setTimeout(() => {
    snack.classList.add('out');
    setTimeout(() => snack.remove(), 260);
  }, 4200);
}

function campoDe(input) {
  return input.closest('.field');
}

function mostrarErro(input, mensagem) {
  const campo = campoDe(input);
  campo.classList.add('field--error');
  const aviso = campo.querySelector('.field__err');
  if (aviso) aviso.textContent = mensagem;
  input.setAttribute('aria-invalid', 'true');
}

function limparErro(input) {
  const campo = campoDe(input);
  campo.classList.remove('field--error');
  input.removeAttribute('aria-invalid');
}

function limparErros() {
  [el.nome, el.descricao, el.categoria, el.preco, el.promo, el.imagens, el.prazo].forEach(limparErro);
}

function validarFormulario() {
  limparErros();

  const nome = el.nome.value.trim();
  const descricao = el.descricao.value.trim();
  const categoria = el.categoria.value.trim();
  const preco = paraNumero(el.preco.value);
  const promoTexto = el.promo.value.trim();
  const promo = promoTexto ? paraNumero(promoTexto) : null;
  const imagens = el.imagens.value
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .filter(Boolean);
  const tamanhos = el.tamanhos.filter((campo) => campo.checked).map((campo) => campo.value);
  let primeiroInvalido = null;

  const invalido = (input, mensagem) => {
    mostrarErro(input, mensagem);
    if (!primeiroInvalido) primeiroInvalido = input;
  };

  if (!nome) invalido(el.nome, 'Informe o nome do produto.');
  if (!descricao) invalido(el.descricao, 'Informe uma descrição curta.');
  if (!preco || preco <= 0) invalido(el.preco, 'Informe um preço maior que zero.');

  if (promoTexto && (!promo || promo <= 0)) {
    invalido(el.promo, 'O valor promocional deve ser maior que zero.');
  } else if (promoTexto && preco > 0 && promo >= preco) {
    invalido(el.promo, 'O valor promocional deve ser menor que o preço.');
  }

  if (imagens.length > MAX_IMAGENS) {
    invalido(el.imagens, `Use no máximo ${MAX_IMAGENS} imagens.`);
  }

  const imagemInvalida = imagens.find((url) => !imagemSegura(url));
  if (imagemInvalida) {
    invalido(el.imagens, `Endereço inválido: ${imagemInvalida}. Use http(s) ou assets/foto.jpg.`);
  }

  if (primeiroInvalido) {
    primeiroInvalido.focus();
    avisar('Revise os campos destacados.', 'error');
    return null;
  }

  return {
    nome,
    descricao,
    categoria,
    preco,
    precoPromocional: promoTexto ? promo : null,
    imagens,
    tamanhos,
    sobEncomenda: el.sobEncomenda.checked,
    prazo: el.prazo.value.trim(),
  };
}

function preencherFormulario(produto) {
  idEmEdicao = produto.id;
  el.nome.value = produto.nome;
  el.descricao.value = produto.descricao;
  el.categoria.value = produto.categoria || '';
  el.preco.value = formatarCampoMoeda(Math.round(produto.preco * 100).toString());
  el.promo.value =
    produto.precoPromocional != null
      ? formatarCampoMoeda(Math.round(produto.precoPromocional * 100).toString())
      : '';
  el.imagens.value = produto.imagens.join('\n');
  el.sobEncomenda.checked = produto.sobEncomenda;
  el.prazo.value = produto.prazo || '';
  el.tamanhos.forEach((campo) => {
    campo.checked = produto.tamanhos.includes(campo.value);
  });

  el.formTitulo.textContent = 'Editar produto';
  el.formSub.textContent = 'Atualize os dados e salve para publicar na vitrine.';
  el.btnSalvar.textContent = 'Salvar alterações';
  el.btnCancelar.hidden = false;

  document.getElementById('formCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.nome.focus({ preventScroll: true });
}

function limparFormulario() {
  idEmEdicao = null;
  el.form.reset();
  limparErros();
  el.formTitulo.textContent = 'Novo produto';
  el.formSub.textContent = 'Os produtos salvos aparecem na vitrine imediatamente.';
  el.btnSalvar.textContent = 'Salvar produto';
  el.btnCancelar.hidden = true;
}

async function salvarProduto(evento) {
  evento.preventDefault();
  if (salvandoProduto) return;

  const produto = validarFormulario();
  if (!produto) return;

  const editando = Boolean(idEmEdicao);
  salvandoProduto = true;
  el.btnSalvar.disabled = true;
  el.btnSalvar.textContent = 'Salvando…';

  try {
    if (editando) {
      await atualizarProduto(idEmEdicao, produto);
    } else {
      await criarProduto(produto);
    }

    await carregarProdutos();
    limparFormulario();
    avisar(editando ? 'Produto atualizado com sucesso.' : 'Produto cadastrado com sucesso.');
  } catch (erro) {
    console.warn(erro);
    avisar(erro.message || 'Não foi possível salvar o produto.', 'error');
  } finally {
    salvandoProduto = false;
    el.btnSalvar.disabled = false;
    el.btnSalvar.textContent = idEmEdicao ? 'Salvar alterações' : 'Salvar produto';
  }
}

async function preencherWhatsApp() {
  try {
    const numero = await lerWhatsApp();
    el.whatsapp.value = numero;
    el.whatsAtual.textContent = formatarWhatsApp(numero);
    limparErro(el.whatsapp);
  } catch (erro) {
    console.warn(erro);
    el.whatsAtual.textContent = 'não configurado';
  }
}

async function salvarConfigWhatsApp() {
  const digitos = apenasDigitos(el.whatsapp.value);

  if (digitos.length < 10 || digitos.length > 15) {
    mostrarErro(el.whatsapp, 'Informe DDI + DDD + número (10 a 15 dígitos).');
    el.whatsapp.focus();
    avisar('Número de WhatsApp inválido.', 'error');
    return;
  }

  el.btnSalvarWhats.disabled = true;
  el.btnSalvarWhats.textContent = 'Salvando…';

  try {
    await salvarWhatsApp(digitos);
    el.whatsapp.value = digitos;
    el.whatsAtual.textContent = formatarWhatsApp(digitos);
    limparErro(el.whatsapp);
    avisar(`Pedidos serão enviados para ${formatarWhatsApp(digitos)}.`);
  } catch (erro) {
    console.warn(erro);
    avisar(erro.message || 'Não foi possível salvar o número.', 'error');
  } finally {
    el.btnSalvarWhats.disabled = false;
    el.btnSalvarWhats.textContent = 'Salvar número';
  }
}

function produtoHTML(produto) {
  const promo = temPromocao(produto);
  const imagem = produto.imagens[0] || '';

  return `
    <div class="prod-row" data-id="${escapar(produto.id)}">
      <div class="prod-row__thumb">
        ${imagem ? `<img src="${escapar(imagem)}" alt="" onerror="this.remove()">` : ''}
      </div>
      <div class="prod-row__body">
        <p class="prod-row__nome">${escapar(produto.nome)}</p>
        <p class="prod-row__desc">${escapar(produto.descricao)}</p>
        ${produto.categoria ? `<p class="prod-row__cat">${escapar(rotuloCategoria(produto.categoria))}</p>` : ''}
        ${
          produto.sobEncomenda
            ? `<p class="prod-row__encomenda">Sob encomenda${produto.prazo ? ` · ${escapar(produto.prazo)}` : ''}</p>`
            : ''
        }
        ${
          produto.tamanhos.length
            ? `<p class="prod-row__tamanhos">${produto.tamanhos.map((tamanho) => `<span>${escapar(tamanho)}</span>`).join('')}</p>`
            : ''
        }
        <div class="prod-row__precos">
          ${promo ? `<s>${formatarBRL(produto.preco)}</s><b>${formatarBRL(precoEfetivo(produto))}</b><span class="pill-promo">Promoção</span>` : `<b>${formatarBRL(produto.preco)}</b>`}
        </div>
      </div>
      <div class="prod-row__acoes">
        <button class="icon-btn icon-btn--ok" type="button" data-editar="${escapar(produto.id)}"
                aria-label="Editar ${escapar(produto.nome)}" title="Editar">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M13.5 5.5 18.5 10.5" stroke="currentColor" stroke-width="1.8"/></svg>
        </button>
        <button class="icon-btn danger" type="button" data-excluir="${escapar(produto.id)}"
                aria-label="Remover ${escapar(produto.nome)}" title="Remover">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
      </div>
    </div>`;
}

function renderizarLista() {
  el.contador.textContent = `${produtos.length} ${produtos.length === 1 ? 'produto' : 'produtos'}`;

  if (produtos.length === 0) {
    el.lista.innerHTML = `
      <div class="lista-vazia">
        <p class="fw-600">Nenhum produto cadastrado</p>
        <p>Cadastre o primeiro produto no formulário para ele aparecer na vitrine.</p>
      </div>`;
    return;
  }

  const lista = el.ordemLista.value === 'categoria' ? [...produtos].sort(compararPorCategoria) : produtos;
  el.lista.innerHTML = lista.map(produtoHTML).join('');
}

function rotuloCategoria(categoria) {
  return rotulosCategoria.get(normalizarTexto(categoria)) || String(categoria || '').trim();
}

function atualizarCategorias() {
  const grupos = agruparCategorias(produtos);
  rotulosCategoria = new Map(grupos.map((grupo) => [grupo.chave, grupo.rotulo]));

  el.listaCategorias.innerHTML = grupos
    .map((grupo) => `<option value="${escapar(grupo.rotulo)}"></option>`)
    .join('');
}

async function carregarProdutos() {
  try {
    produtos = await listarProdutos();
    atualizarCategorias();
    renderizarLista();
  } catch (erro) {
    console.warn(erro);
    el.contador.textContent = '—';
    el.lista.innerHTML = `
      <div class="lista-vazia">
        <p class="fw-600">Não foi possível carregar o catálogo</p>
        <p>${escapar(erro.message || 'Tente novamente.')}</p>
      </div>`;
    avisar(erro.message || 'Não foi possível carregar o catálogo.', 'error');
  }
}

function abrirDialogoExclusao(id) {
  const produto = produtos.find((p) => p.id === id);
  if (!produto) return;

  idParaExcluir = id;
  el.dialogMsg.innerHTML = `Tem certeza que deseja remover <strong>${escapar(produto.nome)}</strong>? Essa ação não pode ser desfeita.`;
  el.dialog.hidden = false;
  requestAnimationFrame(() => el.dialog.classList.add('open'));
  el.btnConfirmarExclusao.focus();
}

function fecharDialogoExclusao() {
  el.dialog.classList.remove('open');
  idParaExcluir = null;
  setTimeout(() => {
    el.dialog.hidden = true;
  }, 200);
}

async function confirmarExclusao() {
  if (!idParaExcluir) return;

  const produto = produtos.find((p) => p.id === idParaExcluir);
  const id = idParaExcluir;

  el.btnConfirmarExclusao.disabled = true;

  try {
    await removerProduto(id);
    if (idEmEdicao === id) limparFormulario();
    fecharDialogoExclusao();
    await carregarProdutos();
    avisar(`"${produto ? produto.nome : 'Produto'}" removido com sucesso.`);
  } catch (erro) {
    console.warn(erro);
    avisar(erro.message || 'Não foi possível remover o produto.', 'error');
  } finally {
    el.btnConfirmarExclusao.disabled = false;
  }
}

function mostrarErroLogin(mensagem) {
  el.erroLogin.querySelector('span').textContent = mensagem;
  el.erroLogin.classList.add('show');
  el.formLogin.classList.remove('shake');

  void el.formLogin.offsetWidth;
  el.formLogin.classList.add('shake');
}

function mostrarLogin() {
  el.telaAdmin.hidden = true;
  el.telaLogin.hidden = false;
  document.body.classList.add('auth-mode');
  el.usuario.focus();
}

async function abrirPainel() {
  el.telaLogin.hidden = true;
  el.telaAdmin.hidden = false;
  document.body.classList.remove('auth-mode');

  preencherWhatsApp();
  await carregarProdutos();
}

async function autenticar(evento) {
  evento.preventDefault();

  const senha = el.senha.value;
  const validacao = validarUsuario(el.usuario.value);

  el.erroLogin.classList.remove('show');

  if (!validacao.valido) {
    el.campoUsuario.classList.add('auth-input--erro');
    mostrarErroLogin(validacao.mensagem);
    el.usuario.focus();
    return;
  }

  el.usuario.value = validacao.usuario;

  if (!senha) {
    mostrarErroLogin('Informe a senha.');
    el.senha.focus();
    return;
  }

  el.btnEntrar.disabled = true;
  el.btnEntrar.textContent = 'Entrando…';

  try {
    await entrar(validacao.usuario, senha);
    el.senha.value = '';
    await abrirPainel();
    avisar('Acesso liberado.');
  } catch (erro) {
    console.warn(erro);
    mostrarErroLogin(erro.message || 'Não foi possível entrar.');
  } finally {
    el.btnEntrar.disabled = false;
    el.btnEntrar.textContent = 'Entrar no painel';
  }
}

async function sair() {
  try {
    await sairDoSupabase();
  } finally {
    limparFormulario();
    mostrarLogin();
  }
}

el.formLogin.addEventListener('submit', autenticar);
el.btnSair.addEventListener('click', sair);

el.usuario.addEventListener('input', () => {
  el.campoUsuario.classList.remove('auth-input--erro');
});

el.btnSalvarWhats.addEventListener('click', salvarConfigWhatsApp);

el.whatsapp.addEventListener('input', () => {
  const apenasNumeros = apenasDigitos(el.whatsapp.value).slice(0, 15);
  if (el.whatsapp.value !== apenasNumeros) el.whatsapp.value = apenasNumeros;
  limparErro(el.whatsapp);
});
el.whatsapp.addEventListener('keydown', (evento) => {
  if (evento.key === 'Enter') {
    evento.preventDefault();
    salvarConfigWhatsApp();
  }
});

el.form.addEventListener('submit', salvarProduto);
el.btnCancelar.addEventListener('click', () => {
  limparFormulario();
  avisar('Edição cancelada.', 'info');
});

[el.preco, el.promo].forEach((input) => {
  input.addEventListener('input', () => {
    input.value = formatarCampoMoeda(input.value);
    limparErro(input);
  });
});

[el.nome, el.descricao, el.categoria, el.imagens, el.prazo].forEach((input) => {
  input.addEventListener('input', () => limparErro(input));
});

el.lista.addEventListener('click', (evento) => {
  const editar = evento.target.closest('[data-editar]');
  const excluir = evento.target.closest('[data-excluir]');

  if (editar) {
    const produto = produtos.find((p) => p.id === editar.dataset.editar);
    if (produto) preencherFormulario(produto);
  }

  if (excluir) abrirDialogoExclusao(excluir.dataset.excluir);
});

el.ordemLista.addEventListener('change', renderizarLista);

el.btnCancelarExclusao.addEventListener('click', fecharDialogoExclusao);
el.btnConfirmarExclusao.addEventListener('click', confirmarExclusao);

document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape' && !el.dialog.hidden) fecharDialogoExclusao();
});

aoMudarSessao((sessao) => {
  if (!sessao && !el.telaAdmin.hidden) {
    limparFormulario();
    mostrarLogin();
  }
});

(async () => {
  if (!autenticacaoConfigurada()) {
    mostrarLogin();
    mostrarErroLogin(MENSAGEM_SEM_BACKEND);
    el.btnEntrar.disabled = true;
    return;
  }

  try {
    const sessao = await sessaoAtual();
    if (sessao) {
      await abrirPainel();
      return;
    }
  } catch (erro) {
    console.warn(erro);
  }

  mostrarLogin();
})();
