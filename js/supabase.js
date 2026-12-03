import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { CONFIG } from './config.js';

export const backendConfigurado = Boolean(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);

export const supabase = backendConfigurado
  ? createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey)
  : null;

export const MENSAGEM_SEM_BACKEND =
  'Supabase não configurado. Preencha supabaseUrl e supabaseAnonKey em js/config.js.';
