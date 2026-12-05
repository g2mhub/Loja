create extension if not exists pgcrypto;

create table if not exists public.produtos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(trim(nome)) between 1 and 80),
  descricao text not null check (char_length(trim(descricao)) between 1 and 200),
  preco numeric(10, 2) not null check (preco > 0),
  preco_promocional numeric(10, 2) check (
    preco_promocional is null
    or (preco_promocional > 0 and preco_promocional < preco)
  ),
  imagem text,
  tamanhos text[] not null default '{}',
  categoria text not null default '',
  criado_em timestamptz not null default now()
);

alter table public.produtos add column if not exists tamanhos text[] not null default '{}';

alter table public.produtos add column if not exists categoria text not null default '';

alter table public.produtos drop constraint if exists produtos_tamanhos_validos;
alter table public.produtos add constraint produtos_tamanhos_validos
  check (tamanhos <@ array['P', 'M', 'G', 'GG']::text[]);

alter table public.produtos drop constraint if exists produtos_categoria_valida;
alter table public.produtos add constraint produtos_categoria_valida
  check (char_length(trim(categoria)) <= 40);

alter table public.produtos add column if not exists imagens text[] not null default '{}';

alter table public.produtos add column if not exists sob_encomenda boolean not null default false;

alter table public.produtos add column if not exists prazo text not null default '';

alter table public.produtos drop constraint if exists produtos_imagens_validas;
alter table public.produtos add constraint produtos_imagens_validas
  check (cardinality(imagens) <= 6);

alter table public.produtos drop constraint if exists produtos_prazo_valido;
alter table public.produtos add constraint produtos_prazo_valido
  check (char_length(trim(prazo)) <= 40);

alter table public.produtos enable row level security;

drop policy if exists "produtos leitura publica" on public.produtos;
create policy "produtos leitura publica"
  on public.produtos for select
  using (true);

drop policy if exists "produtos escrita admin" on public.produtos;
create policy "produtos escrita admin"
  on public.produtos for all
  to authenticated
  using (true)
  with check (true);

grant select on public.produtos to anon, authenticated;
grant insert, update, delete on public.produtos to authenticated;

create table if not exists public.configuracoes (
  id boolean primary key default true check (id = true),
  whatsapp text
);

alter table public.configuracoes enable row level security;

drop policy if exists "configuracoes leitura publica" on public.configuracoes;
create policy "configuracoes leitura publica"
  on public.configuracoes for select
  using (true);

drop policy if exists "configuracoes atualizacao admin" on public.configuracoes;
create policy "configuracoes atualizacao admin"
  on public.configuracoes for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "configuracoes insercao admin" on public.configuracoes;
create policy "configuracoes insercao admin"
  on public.configuracoes for insert
  to authenticated
  with check (true);

grant select on public.configuracoes to anon, authenticated;
grant insert, update on public.configuracoes to authenticated;

insert into public.configuracoes (id, whatsapp)
values (true, '5521999999999')
on conflict (id) do nothing;

insert into public.produtos (id, nome, descricao, preco, preco_promocional, imagem, categoria) values
  ('11111111-1111-4111-8111-111111111111', 'Caneca personalizada',
   'Cerâmica 325 ml com estampa exclusiva criada por você.', 49.90, 39.90, 'assets/caneca.jpg', 'Canecas'),
  ('22222222-2222-4222-8222-222222222222', 'Camiseta personalizada',
   'Algodão confortável com estampa frontal de alta durabilidade.', 79.90, 64.90, 'assets/camiseta.jpg', 'Camisetas'),
  ('33333333-3333-4333-8333-333333333333', 'Chaveiro acrílico',
   'Chaveiro com foto, nome ou frase — ótimo para lembrancinhas.', 19.90, null, 'assets/chaveiro.jpg', 'Chaveiros'),
  ('44444444-4444-4444-8444-444444444444', 'Copo térmico 500 ml',
   'Inox com gravação a laser e tampa; mantém a bebida gelada.', 99.90, 84.90, 'assets/copo-termico.jpg', 'Copos'),
  ('55555555-5555-4555-8555-555555555555', 'Kit presente',
   'Caneca + camiseta personalizadas em embalagem de presente.', 129.90, null, 'assets/kit-presente.jpg', 'Kits'),
  ('66666666-6666-4666-8666-666666666666', 'Placa decorativa',
   'Placa em MDF com frase personalizada para presentear.', 34.90, 29.90, 'assets/placa.jpg', 'Decoração')
on conflict (id) do nothing;
