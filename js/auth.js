import { CONFIG } from './config.js';
import { MENSAGEM_SEM_BACKEND, supabase } from './supabase.js';

const REGEX_USUARIO = /^[a-z0-9.-]+$/;

export function validarUsuario(usuarioBruto) {
  const usuario = String(usuarioBruto || '').trim();

  if (!usuario) return { valido: false, mensagem: 'Informe o usuário.' };

  if (usuario.includes('@')) {
    return {
      valido: false,
      mensagem: `Digite apenas o usuário, sem @. Ex.: admin (a conta é ${emailDoUsuario('admin')}).`,
    };
  }

  if (/\s/.test(usuario)) {
    return { valido: false, mensagem: 'O usuário não pode conter espaços.' };
  }

  if (usuario !== usuario.toLowerCase()) {
    return { valido: false, mensagem: 'Use apenas letras minúsculas, sem maiúsculas.' };
  }

  if (!REGEX_USUARIO.test(usuario)) {
    return { valido: false, mensagem: 'Use apenas letras minúsculas, números, ponto e hífen.' };
  }

  if (usuario.length > 64) {
    return { valido: false, mensagem: 'O usuário deve ter no máximo 64 caracteres.' };
  }

  if (/^[.-]|[.-]$/.test(usuario)) {
    return { valido: false, mensagem: 'O usuário não pode começar nem terminar com ponto ou hífen.' };
  }

  return { valido: true, usuario };
}

function dominioDeAcesso() {
  const bruto = String(CONFIG.authEmailDomain || '')
    .trim()
    .toLowerCase()
    .replace(/^@/, '');

  return bruto.includes('@') ? bruto.slice(bruto.lastIndexOf('@') + 1) : bruto;
}

export function emailDoUsuario(usuario) {
  const valor = String(usuario || '').trim().toLowerCase();
  if (!valor) return '';

  const dominio = dominioDeAcesso();
  return dominio ? `${valor}@${dominio}` : valor;
}

export function autenticacaoConfigurada() {
  return Boolean(supabase);
}

function traduzErroAuth(erro) {
  const mensagem = String(erro?.message || '');
  if (/invalid login credentials/i.test(mensagem)) {
    return 'Usuário ou senha inválidos.';
  }
  if (/email not confirmed/i.test(mensagem)) {
    return 'Confirme a conta do administrador no painel do Supabase.';
  }
  if (/rate limit|too many/i.test(mensagem)) {
    return 'Muitas tentativas. Aguarde alguns instantes e tente novamente.';
  }
  if (/fetch|network/i.test(mensagem)) {
    return 'Não foi possível conectar ao Supabase. Verifique a internet e a URL do projeto.';
  }
  return mensagem || 'Não foi possível entrar. Tente novamente.';
}

export async function entrar(usuario, senha) {
  if (!supabase) throw new Error(MENSAGEM_SEM_BACKEND);

  const validacao = validarUsuario(usuario);
  if (!validacao.valido) throw new Error(validacao.mensagem);

  const email = emailDoUsuario(validacao.usuario);
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: senha,
  });

  if (error) throw new Error(traduzErroAuth(error));
}

export async function sair() {
  if (supabase) await supabase.auth.signOut();
}

export async function sessaoAtual() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session || null;
}

export function aoMudarSessao(callback) {
  if (!supabase) return () => {};

  const { data } = supabase.auth.onAuthStateChange((_evento, sessao) => {
    callback(sessao);
  });

  return () => data.subscription.unsubscribe();
}
