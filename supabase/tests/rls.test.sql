-- Testes de segurança e regras do banco. Cada bloco falha com exceção se a regra não for respeitada.
\set QUIET on
\o /dev/null
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@a'),   -- admin da empresa A
  ('00000000-0000-0000-0000-00000000000b', 'bob@b'),     -- admin da empresa B
  ('00000000-0000-0000-0000-00000000000c', 'carol@a'),   -- leitura na empresa A
  ('00000000-0000-0000-0000-00000000000d', 'davi@a');    -- orçamentista na empresa A

create function pg_temp.como(u text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', u, false);
  execute 'set role authenticated';
end $$;
create function pg_temp.deve_falhar(sql text, rotulo text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then return; end;
  raise exception 'FALHOU: % (deveria ter sido bloqueado)', rotulo;
end $$;
create function pg_temp.confere(cond boolean, rotulo text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FALHOU: %', rotulo; end if; end $$;
create function pg_temp.erro_de(sql text) returns text language plpgsql as $$
begin execute sql; return null; exception when others then return sqlerrm; end $$;
-- as funções auxiliares do teste são chamadas pelos papéis de teste (funções novas não nascem mais executáveis por PUBLIC)
grant execute on function pg_temp.como(text), pg_temp.deve_falhar(text, text), pg_temp.confere(boolean, text), pg_temp.erro_de(text) to public;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated, service_role;

-- 1) Cada admin cria sua empresa
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into ids values ('A', public.criar_empresa('Empresa A'));
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
insert into ids values ('B', public.criar_empresa('Empresa B'));
insert into public.clientes (empresa_id, nome) select v, 'Cliente secreto B' from ids where k = 'B';
reset role;
-- os testes abaixo (1 a 29) usam várias pessoas, projetos e linhas: as empresas A e B ficam em "ilimitado"; os limites do Grátis têm bloco próprio (30)
update public.empresas set plano = 'ilimitado';

-- 2) Alice só enxerga a própria empresa e seus parâmetros padrão
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.confere((select count(*) from public.empresas) = 1, 'Alice vê só 1 empresa');
select pg_temp.confere((select count(*) from public.clientes) = 0, 'Alice não vê clientes da B');
select pg_temp.confere((select count(*) from public.moedas) = 3, 'parâmetros padrão: 3 moedas');
select pg_temp.confere((select count(*) from public.tributos) = 7, 'tributos padrão: 7');
select pg_temp.confere((select aliquota from public.tributos where nome = 'COFINS') = 0.076, 'COFINS padrão 7,6%');
select pg_temp.confere((select string_agg(nome, ',') from public.modelos where empresa_id is null) = 'Mapa Padrão', 'só o modelo Mapa Padrão do sistema');

-- 3) Alice não escreve na empresa B
select pg_temp.deve_falhar(format($q$insert into public.clientes (empresa_id, nome) values (%L, 'invasor')$q$, (select v from ids where k='B')), 'Alice criar cliente na B');
select pg_temp.deve_falhar(format($q$insert into public.membros (empresa_id, usuario_id, papel) values (%L, '00000000-0000-0000-0000-00000000000a', 'admin')$q$, (select v from ids where k='B')), 'Alice se colocar como admin da B');
update public.empresas set nome = 'hack' where id = (select v from ids where k = 'B');
reset role;
select pg_temp.confere((select nome from public.empresas where id = (select v from ids where k='B')) = 'Empresa B', 'Alice não renomeia a B');

-- 4) Alice monta a equipe da A
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-00000000000c', 'leitura' from ids where k='A';
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-00000000000d', 'orcamentista' from ids where k='A';
-- (os blocos 1 a 30 testam os papéis da empresa toda: estas pessoas têm acesso total, como quem já estava na equipe; o acesso por projeto tem o bloco 31)
update public.membros set acesso_total = true where usuario_id in ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d');
with x as (insert into public.clientes (empresa_id, nome) select v, 'Cliente A1' from ids where k='A' returning id) insert into ids select 'cliA', id from x;
reset role;

-- 5) Orçamentista: não cria cliente, cria projeto e PX
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
select pg_temp.deve_falhar(format($q$insert into public.clientes (empresa_id, nome) values (%L, 'x')$q$, (select v from ids where k='A')), 'orçamentista criar cliente');
with x as (insert into public.projetos (empresa_id, cliente_id, nome)
  select (select v from ids where k='A'), (select v from ids where k='cliA'), 'Planta Piloto' returning id) insert into ids select 'projA', id from x;
insert into ids values ('px1', public.criar_px((select v from ids where k='projA'), 'Estimativa', 'PX Padrão v1', array['seq','desc','qtd','preco','ger','chk']));
insert into ids values ('px2', public.criar_px((select v from ids where k='projA'), 'Segunda', 'PX Padrão v1', array['seq','desc']));
select pg_temp.confere((select codigo from public.pxs where id = (select v from ids where k='px1')) = 'PX-0001', 'primeira PX = PX-0001');
select pg_temp.confere((select codigo from public.pxs where id = (select v from ids where k='px2')) = 'PX-0002', 'segunda PX = PX-0002');
select pg_temp.confere((select count(*) from public.revisoes where px_id = (select v from ids where k='px1') and numero = 0 and emitida_em is null) = 1, 'PX nasce com Rev 0 em edição');
reset role;

-- 6) Leitura: lê, mas não escreve
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.confere((select count(*) from public.pxs) = 2, 'leitura vê as PX');
select pg_temp.deve_falhar(format($q$insert into public.projetos (empresa_id, cliente_id, nome) values (%L, %L, 'x')$q$, (select v from ids where k='A'), (select v from ids where k='cliA')), 'leitura criar projeto');
select pg_temp.deve_falhar(format($q$select public.criar_px(%L, 'x', 'm', array['seq'])$q$, (select v from ids where k='projA')), 'leitura criar PX');
reset role;

-- 7) Numeração é por empresa: a B começa em PX-0001
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
with x as (insert into public.projetos (empresa_id, cliente_id, nome)
  select (select v from ids where k='B'), (select id from public.clientes limit 1), 'Projeto B' returning id) insert into ids select 'projB', id from x;
insert into ids values ('pxB', public.criar_px((select v from ids where k='projB'), 'B1', 'PX Padrão v1', array['seq']));
select pg_temp.confere((select codigo from public.pxs where id = (select v from ids where k='pxB')) = 'PX-0001', 'B começa em PX-0001');
-- B não consegue criar projeto apontando para cliente da A
select pg_temp.deve_falhar(format($q$insert into public.projetos (empresa_id, cliente_id, nome) values (%L, %L, 'x')$q$, (select v from ids where k='B'), (select v from ids where k='cliA')), 'projeto da B com cliente da A');
-- nem criar PX em projeto da A
select pg_temp.deve_falhar(format($q$select public.criar_px(%L, 'x', 'm', array['seq'])$q$, (select v from ids where k='projA')), 'B criar PX no projeto da A');
reset role;

-- 8) Revisões: emitir congela itens; a revisão nova é editável
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
insert into ids select 'rev0', id from public.revisoes where px_id = (select v from ids where k='px1');
insert into public.itens (empresa_id, revisao_id, posicao, seq, titulo, descricao)
  select (select v from ids where k='A'), (select v from ids where k='rev0'), 1, 1, true, 'OBRAS CIVIS';
insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, quantidade, preco, pacote, tipo, natureza, moeda)
  select (select v from ids where k='A'), (select v from ids where k='rev0'), 2, 2, 'Concreto', 10, 100, 'SERV-CIV-1', 'C', 'N', 'BRL';
insert into ids values ('rev1', public.emitir_revisao((select v from ids where k='px1'), 1234.56));
select pg_temp.confere((select count(*) from public.itens where revisao_id = (select v from ids where k='rev1')) = 2, 'Rev 1 recebe cópia dos itens');
select pg_temp.confere((select numero from public.revisoes where id = (select v from ids where k='rev1')) = 1, 'nova revisão = Rev 1');
select pg_temp.confere((select total from public.revisoes where id = (select v from ids where k='rev0')) = 1234.56, 'total congelado na Rev 0');
select pg_temp.deve_falhar(format($q$update public.itens set quantidade = 99 where revisao_id = %L$q$, (select v from ids where k='rev0')), 'editar item de revisão emitida');
select pg_temp.deve_falhar(format($q$delete from public.itens where revisao_id = %L$q$, (select v from ids where k='rev0')), 'excluir item de revisão emitida');
select pg_temp.deve_falhar(format($q$update public.revisoes set emitida_em = null where id = %L$q$, (select v from ids where k='rev0')), 'reabrir revisão emitida');
update public.itens set quantidade = 20 where revisao_id = (select v from ids where k='rev1') and not titulo;
select pg_temp.confere((select quantidade from public.itens where revisao_id = (select v from ids where k='rev0') and not titulo) = 10, 'Rev 0 mantém valor original');
reset role;

-- 9) Excluir PX com revisão emitida apaga tudo em cascata
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
delete from public.pxs where id = (select v from ids where k='px1');
reset role;
select pg_temp.confere((select count(*) from public.itens where revisao_id in (select v from ids where k in ('rev0','rev1'))) = 0, 'itens removidos em cascata');

-- 10) Storage: só a pasta da própria empresa
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
insert into storage.objects (bucket_id, name) select 'biblioteca', v || '/pq.xlsx' from ids where k='A';
select pg_temp.deve_falhar(format($q$insert into storage.objects (bucket_id, name) values ('biblioteca', %L)$q$, (select v from ids where k='B') || '/x.xlsx'), 'enviar arquivo na pasta da B');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.confere((select count(*) from storage.objects) = 0, 'B não vê arquivos da A');
reset role;

-- 11) Anônimo não lê nada
set role anon;
select pg_temp.deve_falhar('select * from public.empresas', 'anônimo ler empresas');
select pg_temp.deve_falhar('select public.criar_empresa(''x'')', 'anônimo criar empresa');
reset role;

-- 12) Usuário sem empresa não vê nada
insert into auth.users values ('00000000-0000-0000-0000-0000000000ee', 'eve@x');
select pg_temp.como('00000000-0000-0000-0000-0000000000ee');
select pg_temp.confere((select count(*) from public.pxs) + (select count(*) from public.itens) + (select count(*) from public.membros) = 0, 'estranho não vê nada');
reset role;

-- 13) Equipe: admin adiciona por e-mail; orçamentista não; empresa não fica sem admin
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
reset role;
insert into public.membros (empresa_id, usuario_id, papel) select (select v from ids where k='A'), id, 'gerencia' from auth.users where lower(email) = 'eve@x';
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.confere((select papel::text from public.listar_membros((select v from ids where k='A')) where email = 'eve@x') = 'gerencia', 'o membro adicionado aparece na lista da equipe');
select pg_temp.confere((select count(*) from public.listar_membros((select v from ids where k='B'))) = 0, 'não lista membros de outra empresa');
select pg_temp.confere(to_regprocedure('public.adicionar_membro(uuid,text,public.papel)') is null, 'adicionar_membro não existe mais: nada revela se um e-mail tem conta');
select pg_temp.deve_falhar(format($q$delete from public.membros where empresa_id = %L and usuario_id = '00000000-0000-0000-0000-00000000000a'$q$, (select v from ids where k='A')), 'remover o único admin');
reset role;
-- (migração 25) convidado em empresa 'ilimitado' começa SEM projetos; os blocos antigos assumem acesso total
select pg_temp.confere((select not acesso_total from public.membros where usuario_id = '00000000-0000-0000-0000-0000000000ee'), 'convidado novo começa sem acesso total');
update public.membros set acesso_total = true where usuario_id = '00000000-0000-0000-0000-0000000000ee';
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
select pg_temp.deve_falhar(format($q$insert into public.membros (empresa_id, usuario_id, papel) select %L, id, 'admin' from auth.users where lower(email) = 'eve@x' on conflict (empresa_id, usuario_id) do update set papel = 'admin'$q$, (select v from ids where k='A')), 'orçamentista tornar alguém administrador direto na tabela');
reset role;
-- excluir a empresa inteira continua possível (cascata)
delete from public.empresas where id = (select v from ids where k='B');
select pg_temp.confere((select count(*) from public.membros where empresa_id = (select v from ids where k='B')) = 0, 'excluir empresa remove membros');

-- 14) Convites: lista mostra pendentes; consulta de contas por e-mail é só do servidor
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.confere((select pendente from public.listar_membros((select v from ids where k='A')) where email = 'eve@x'), 'membro que nunca entrou aparece como pendente');
select pg_temp.deve_falhar('select * from public.conta_por_email(''eve@x'')', 'usuário logado consultar contas por e-mail');
reset role;
set role service_role;
select pg_temp.confere((select not ja_entrou from public.conta_por_email('EVE@X')), 'servidor encontra a conta pelo e-mail');
reset role;

-- 15) Código da PX no padrão da empresa
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update public.empresas set padrao_codigo = 'PX-{campo:Área}-{campo:Projeto}-{campo:Disciplina}-{campo:Sigla}-{seq:4}' where id = (select v from ids where k='A');
insert into ids values ('pxc', public.criar_px((select v from ids where k='projA'), 'Com padrão', 'PX Padrão v1', array['seq'], '',
  '{"Área":"a2","Projeto":"1000","Disciplina":"G","Sigla":"PB"}'::jsonb));
select pg_temp.confere((select codigo from public.pxs where id = (select v from ids where k='pxc')) = 'PX-A2-1000-G-PB-0003', 'código montado pelo padrão (3ª PX da empresa)');
insert into ids values ('pxm', public.criar_px((select v from ids where k='projA'), 'Manual', 'PX Padrão v1', array['seq'], '', '{}'::jsonb, 'PX-ESPECIAL-01'));
select pg_temp.confere((select codigo from public.pxs where id = (select v from ids where k='pxm')) = 'PX-ESPECIAL-01', 'código digitado manualmente');
select pg_temp.deve_falhar(format($q$select public.criar_px(%L, 'x', 'm', array['seq'], '', '{}'::jsonb, 'PX-ESPECIAL-01')$q$, (select v from ids where k='projA')), 'código repetido');
select pg_temp.deve_falhar(format($q$update public.empresas set padrao_codigo = 'PX-{campo:A}' where id = %L$q$, (select v from ids where k='A')), 'padrão sem sequencial');
select pg_temp.confere(public.proximo_px_previsto((select v from ids where k='A')) = 4, 'prévia do próximo sequencial');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
update public.empresas set padrao_codigo = 'X-{seq}' where id = (select v from ids where k='A');
reset role;
select pg_temp.confere((select padrao_codigo from public.empresas where id = (select v from ids where k='A')) like 'PX-{campo:Área}%', 'orçamentista não altera o padrão');

-- 16) Código livre: qualquer texto até 250 caracteres, sem repetir na empresa
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into ids values ('pxl', public.criar_px((select v from ids where k='projA'), 'Livre', 'PX Padrão v1', array['seq'], '', '{}'::jsonb, 'ORÇ 2026/15 – rev. cliente'));
select pg_temp.confere((select codigo from public.pxs where id = (select v from ids where k='pxl')) = 'ORÇ 2026/15 – rev. cliente', 'código livre com espaços e símbolos');
select pg_temp.deve_falhar(format($q$select public.criar_px(%L, 'x', 'm', array['seq'], '', '{}'::jsonb, %L)$q$, (select v from ids where k='projA'), repeat('A', 251)), 'código com mais de 250 caracteres');
select pg_temp.deve_falhar(format($q$update public.pxs set codigo = '' where id = %L$q$, (select v from ids where k='pxl')), 'código vazio na edição');
reset role;

-- 17) Tributos detalhados: isolamento, só admin altera, revisão copia ligados/desligados
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into public.tributos (empresa_id, nome, aliquota) select v, 'Taxa municipal X', 0.02 from ids where k='A';
select pg_temp.confere((select count(*) from public.tributos where projeto_id is null) = 8, 'admin cria tributo personalizado');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
select pg_temp.deve_falhar(format($q$insert into public.tributos (empresa_id, nome, aliquota) values (%L, 'y', 0.1)$q$, (select v from ids where k='A')), 'orçamentista criar tributo');
update public.tributos set aliquota = 0.5 where nome = 'PIS' and projeto_id is null;
reset role;
select pg_temp.confere((select aliquota from public.tributos where nome = 'PIS' and projeto_id is null and empresa_id = (select v from ids where k='A')) = 0.0165, 'orçamentista não altera alíquota');
insert into auth.users values ('00000000-0000-0000-0000-0000000000ff', 'zed@x');
select pg_temp.como('00000000-0000-0000-0000-0000000000ff');
select pg_temp.confere((select count(*) from public.tributos) = 0, 'estranho não vê tributos');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
insert into ids values ('pxt', public.criar_px((select v from ids where k='projA'), 'Tributos', 'PX Padrão', array['seq'], '', '{}'::jsonb, 'PX-TRIB-01'));
insert into ids select 'revt', id from public.revisoes where px_id = (select v from ids where k='pxt');
insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, tributos_ligados)
  select (select v from ids where k='A'), (select v from ids where k='revt'), 1, 1, 'Com ISS desligado', '{"abc": false}'::jsonb;
select public.emitir_revisao((select v from ids where k='pxt'), 0);
select pg_temp.confere((select tributos_ligados ->> 'abc' from public.itens i join public.revisoes r on r.id = i.revisao_id
  where r.px_id = (select v from ids where k='pxt') and r.emitida_em is null) = 'false', 'revisão nova copia tributos ligados/desligados');
reset role;

-- 18) Fretes: só admin cadastra, isolados por empresa, item só usa frete da própria empresa, revisão copia
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
with f as (insert into public.fretes (empresa_id, tipo, nome, local, criterio, valor)
  values ((select v from ids where k='A'), 'nacional', 'Rodoviário SP-MG', 'MG', 'valor', 500) returning id)
insert into ids select 'frA', id from f;
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
select pg_temp.deve_falhar(format($q$insert into public.fretes (empresa_id, tipo, nome) values (%L, 'nacional', 'x')$q$, (select v from ids where k='A')), 'orçamentista cadastrar frete');
insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, frete_nacional)
  select (select v from ids where k='A'), r.id, 2, 2, 'Com frete', (select v from ids where k='frA')
    from public.revisoes r where r.px_id = (select v from ids where k='pxt') and r.emitida_em is null;
select pg_temp.deve_falhar(format($q$insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, frete_internacional) select %L, r.id, 3, 3, 'x', %L from public.revisoes r where r.px_id = %L and r.emitida_em is null$q$,
  (select v from ids where k='A'), (select v from ids where k='frA'), (select v from ids where k='pxt')), 'frete nacional usado como internacional');
select public.emitir_revisao((select v from ids where k='pxt'), 0);
select pg_temp.confere((select count(*) from public.itens i join public.revisoes r on r.id = i.revisao_id
  where r.px_id = (select v from ids where k='pxt') and r.emitida_em is null and i.frete_nacional = (select v from ids where k='frA')) = 1, 'revisão copia o frete escolhido');
reset role;
select pg_temp.como('00000000-0000-0000-0000-0000000000ff');
select pg_temp.confere((select count(*) from public.fretes) = 0, 'estranho não vê fretes');
reset role;
-- excluir o frete não impede emitir a próxima revisão (o item fica sem frete)
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
delete from public.fretes where id = (select v from ids where k='frA');
select public.emitir_revisao((select v from ids where k='pxt'), 0);
select pg_temp.confere((select count(*) from public.itens i join public.revisoes r on r.id = i.revisao_id
  where r.px_id = (select v from ids where k='pxt') and r.emitida_em is null and i.descricao = 'Com frete' and i.frete_nacional is null) = 1, 'frete excluído: item copiado sem frete');
reset role;

-- 19) BDIs: Administrador e Orçamentista cadastram, leitura não; isolados por empresa;
--     item só usa BDI da própria empresa; emitir guarda a foto dos BDIs e a revisão nova copia o BDI
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
with b as (insert into public.bdis (empresa_id, nome, administracao, lucro)
  values ((select v from ids where k='A'), 'BDI Obras Civis', 0.04, 0.074) returning id)
insert into ids select 'bdiA', id from b;
update public.bdis set riscos = 0.0127 where id = (select v from ids where k='bdiA');
select pg_temp.confere((select riscos from public.bdis where id = (select v from ids where k='bdiA')) = 0.0127, 'orçamentista altera BDI');
insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, bdi_id)
  select (select v from ids where k='A'), r.id, 4, 4, 'Com BDI', (select v from ids where k='bdiA')
    from public.revisoes r where r.px_id = (select v from ids where k='pxt') and r.emitida_em is null;
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.deve_falhar(format($q$insert into public.bdis (empresa_id, nome) values (%L, 'x')$q$, (select v from ids where k='A')), 'leitura cadastrar BDI');
update public.bdis set lucro = 0.5 where id = (select v from ids where k='bdiA');
reset role;
select pg_temp.confere((select lucro from public.bdis where id = (select v from ids where k='bdiA')) = 0.074, 'leitura não altera BDI');
select pg_temp.como('00000000-0000-0000-0000-0000000000ff');
select pg_temp.confere((select count(*) from public.bdis) = 0, 'estranho não vê BDIs da A');
reset role;
with e as (insert into public.empresas (nome) values ('Empresa C') returning id) insert into ids select 'C', id from e;
with b as (insert into public.bdis (empresa_id, nome) values ((select v from ids where k='C'), 'BDI da C') returning id)
insert into ids select 'bdiB', id from b;
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
-- BDI de outra empresa: invisível para quem edita, então o item não fica ligado a ele
insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, bdi_id)
  select (select v from ids where k='A'), r.id, 5, 5, 'BDI alheio', (select v from ids where k='bdiB')
    from public.revisoes r where r.px_id = (select v from ids where k='pxt') and r.emitida_em is null;
select pg_temp.confere((select bdi_id from public.itens where descricao = 'BDI alheio') is null, 'item não usa BDI de outra empresa');
delete from public.itens where descricao = 'BDI alheio';
select public.emitir_revisao((select v from ids where k='pxt'), 0);
select pg_temp.confere((select count(*) from public.itens i join public.revisoes r on r.id = i.revisao_id
  where r.px_id = (select v from ids where k='pxt') and r.emitida_em is null and i.bdi_id = (select v from ids where k='bdiA')) = 1, 'revisão nova copia o BDI escolhido');
select pg_temp.confere((select bdis_congelados -> 0 ->> 'nome' from public.revisoes r where r.px_id = (select v from ids where k='pxt')
  and r.emitida_em is not null order by numero desc limit 1) = 'BDI Obras Civis', 'emissão guarda a foto do BDI usado');
-- alterar o BDI depois não muda a foto da revisão emitida
update public.bdis set lucro = 0.2 where id = (select v from ids where k='bdiA');
select pg_temp.confere((select (bdis_congelados -> 0 ->> 'lucro')::numeric from public.revisoes r where r.px_id = (select v from ids where k='pxt')
  and r.emitida_em is not null order by numero desc limit 1) = 0.074, 'foto da revisão emitida não muda');
-- excluir o BDI: a revisão em edição continua emitindo (item fica sem BDI)
delete from public.bdis where id = (select v from ids where k='bdiA');
select public.emitir_revisao((select v from ids where k='pxt'), 0);
select pg_temp.confere((select count(*) from public.itens i join public.revisoes r on r.id = i.revisao_id
  where r.px_id = (select v from ids where k='pxt') and r.emitida_em is null and i.descricao = 'Com BDI' and i.bdi_id is null) = 1, 'BDI excluído: item copiado sem BDI');
reset role;

-- 20) Maturidade: classe e fase no projeto (orçamentista edita), origem do preço validada e copiada na revisão
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
update public.projetos set fase = 'Projeto Básico', classe = 3 where id = (select v from ids where k='projA');
select pg_temp.confere((select classe from public.projetos where id = (select v from ids where k='projA')) = 3, 'orçamentista define classe e fase');
select pg_temp.deve_falhar(format($q$update public.projetos set classe = 6 where id = %L$q$, (select v from ids where k='projA')), 'classe AACE fora de 1 a 5');
select pg_temp.deve_falhar(format($q$update public.itens set origem = 'chute' where revisao_id in (select id from public.revisoes where px_id = %L and emitida_em is null)$q$, (select v from ids where k='pxt')), 'origem do preço inválida');
update public.itens set origem = 'firme' where descricao = 'Com frete' and revisao_id in (select id from public.revisoes where px_id = (select v from ids where k='pxt') and emitida_em is null);
select public.emitir_revisao((select v from ids where k='pxt'), 0);
select pg_temp.confere((select origem from public.itens i join public.revisoes r on r.id = i.revisao_id
  where r.px_id = (select v from ids where k='pxt') and r.emitida_em is null and i.descricao = 'Com frete') = 'firme', 'revisão nova copia a origem do preço');
reset role;

-- 21) Viabilidade: orçamentista cria estudo e linhas; leitura só consulta; isolamento entre empresas
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
with e as (insert into public.estudos (empresa_id, projeto_id, nome, tipo) values ((select v from ids where k='A'), (select v from ids where k='projA'), 'Alternativa A', 'receita') returning id)
insert into ids select 'estA', id from e;
insert into public.estudo_linhas (empresa_id, estudo_id, secao, descricao, quantidade, preco) values
  ((select v from ids where k='A'), (select v from ids where k='estA'), 'opex', 'Energia', 1, 1000);
select pg_temp.deve_falhar(format($q$insert into public.estudo_linhas (empresa_id, estudo_id, secao, descricao) values (%L, %L, 'capex', 'x')$q$,
  (select v from ids where k='A'), (select v from ids where k='estA')), 'seção inválida na linha do estudo');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.confere((select count(*) from public.estudos) = 1, 'leitura vê o estudo');
select pg_temp.deve_falhar(format($q$insert into public.estudos (empresa_id, projeto_id, nome) values (%L, %L, 'x')$q$,
  (select v from ids where k='A'), (select v from ids where k='projA')), 'leitura criar estudo');
update public.estudos set nome = 'hack' where id = (select v from ids where k='estA');
reset role;
select pg_temp.confere((select nome from public.estudos where id = (select v from ids where k='estA')) = 'Alternativa A', 'leitura não altera estudo');
select pg_temp.como('00000000-0000-0000-0000-0000000000ff');
select pg_temp.confere((select count(*) from public.estudos) = 0 and (select count(*) from public.estudo_linhas) = 0, 'estranho não vê estudos');
reset role;
select pg_temp.deve_falhar(format($q$insert into public.estudos (empresa_id, projeto_id, nome) values (%L, %L, 'x')$q$,
  (select v from ids where k='C'), (select v from ids where k='projA')), 'estudo de outra empresa no projeto da A');

-- 22) Parâmetros por projeto: projeto novo recebe cópia do padrão; copiar entre projetos sem vínculo; permissões
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into public.bdis (empresa_id, nome, lucro) select v, 'BDI padrão', 0.1 from ids where k='A';
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
with x as (insert into public.projetos (empresa_id, cliente_id, nome) values ((select v from ids where k='A'), (select v from ids where k='cliA'), 'Projeto copia 1') returning id)
insert into ids select 'pc1', id from x;
with x as (insert into public.projetos (empresa_id, cliente_id, nome) values ((select v from ids where k='A'), (select v from ids where k='cliA'), 'Projeto copia 2') returning id)
insert into ids select 'pc2', id from x;
select pg_temp.confere((select count(*) from public.tributos where projeto_id = (select v from ids where k='pc1')) = 8, 'projeto novo recebe os tributos do padrão');
select pg_temp.confere((select count(*) from public.bdis where projeto_id = (select v from ids where k='pc1') and nome = 'BDI padrão') = 1, 'projeto novo recebe os BDIs do padrão');
select pg_temp.confere((select count(*) from public.moedas where projeto_id = (select v from ids where k='pc1')) = 3, 'projeto novo recebe as moedas do padrão');
-- orçamentista altera parâmetros do PROJETO, mas não o padrão da empresa
update public.tributos set aliquota = 0.99 where nome = 'ISS' and projeto_id = (select v from ids where k='pc1');
select pg_temp.confere((select aliquota from public.tributos where nome = 'ISS' and projeto_id = (select v from ids where k='pc1')) = 0.99, 'orçamentista altera tributo do projeto');
select pg_temp.deve_falhar(format($q$insert into public.moedas (empresa_id, codigo, nome, simbolo, cambio_brl) values (%L, 'GBP', 'Libra', '£', 7)$q$, (select v from ids where k='A')), 'orçamentista criar moeda no padrão da empresa');
-- copiar do projeto 1 para o 2: atualiza no lugar, sem vínculo depois
select public.copiar_parametros((select v from ids where k='pc2'), (select v from ids where k='pc1'), array['tributos']);
select pg_temp.confere((select aliquota from public.tributos where nome = 'ISS' and projeto_id = (select v from ids where k='pc2')) = 0.99, 'copiar de outro projeto traz os valores');
update public.tributos set aliquota = 0.07 where nome = 'ISS' and projeto_id = (select v from ids where k='pc2');
select pg_temp.confere((select aliquota from public.tributos where nome = 'ISS' and projeto_id = (select v from ids where k='pc1')) = 0.99, 'sem vínculo: mudar a cópia não altera o original');
select pg_temp.confere((select count(*) from public.tributos where projeto_id = (select v from ids where k='pc2')) = 8, 'copiar não duplica linhas de mesmo nome');
reset role;
-- outra empresa não copia nem vê
select pg_temp.como('00000000-0000-0000-0000-0000000000ff');
select pg_temp.confere((select count(*) from public.tributos where projeto_id is not null) = 0, 'estranho não vê parâmetros de projeto');
select pg_temp.deve_falhar(format($q$select public.copiar_parametros(%L, %L, array['bdis'])$q$, (select v from ids where k='pc2'), (select v from ids where k='pc1')), 'estranho copiar parâmetros');
reset role;
-- excluir o projeto leva os parâmetros dele
delete from public.projetos where id = (select v from ids where k='pc1');
select pg_temp.confere((select count(*) from public.tributos where projeto_id = (select v from ids where k='pc1')) = 0, 'excluir projeto apaga os parâmetros dele');

-- 23) Orçamentos de OpEx do projeto: orçamentista monta; leitura só vê; outra empresa não vê nem insere; cascata
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
with x as (insert into public.opex_orcamentos (empresa_id, projeto_id, nome) values ((select v from ids where k='A'), (select v from ids where k='pc2'), 'OpEx base') returning id)
insert into ids select 'orc1', id from x;
insert into public.opex_linhas (empresa_id, orcamento_id, posicao, item, descricao, quantidade, preco, origem)
  values ((select v from ids where k='A'), (select v from ids where k='orc1'), 1, '1', 'Energia elétrica', 12, 50000, 'cpu');
select pg_temp.confere((select count(*) from public.opex_linhas where orcamento_id = (select v from ids where k='orc1')) = 1, 'orçamentista monta o OpEx do projeto');
select pg_temp.confere((select opex from public.estudos where id = (select v from ids where k='estA')) = '{}'::jsonb, 'estudo sem orçamentos de OpEx por padrão');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.confere((select count(*) from public.opex_orcamentos) = 1 and (select count(*) from public.opex_linhas) = 1, 'leitura vê os orçamentos de OpEx');
update public.opex_linhas set preco = 1;
update public.opex_orcamentos set nome = 'hack';
delete from public.opex_linhas;
select pg_temp.deve_falhar(format($q$insert into public.opex_orcamentos (empresa_id, projeto_id, nome) values (%L, %L, 'x')$q$, (select v from ids where k='A'), (select v from ids where k='pc2')), 'leitura criar orçamento de OpEx');
reset role;
select pg_temp.confere((select preco from public.opex_linhas limit 1) = 50000 and (select nome from public.opex_orcamentos limit 1) = 'OpEx base'
  and (select count(*) from public.opex_linhas) = 1, 'leitura não altera nem apaga OpEx');
select pg_temp.como('00000000-0000-0000-0000-0000000000ff');
select pg_temp.confere((select count(*) from public.opex_orcamentos) = 0 and (select count(*) from public.opex_linhas) = 0, 'estranho não vê OpEx');
reset role;
select pg_temp.deve_falhar(format($q$insert into public.opex_orcamentos (empresa_id, projeto_id, nome) values (%L, %L, 'x')$q$, (select v from ids where k='C'), (select v from ids where k='pc2')), 'orçamento de OpEx de outra empresa no projeto da A');
select pg_temp.deve_falhar(format($q$insert into public.opex_linhas (empresa_id, orcamento_id, item) values (%L, %L, 'x')$q$, (select v from ids where k='C'), (select v from ids where k='orc1')), 'linha de OpEx de outra empresa no orçamento da A');
select pg_temp.deve_falhar(format($q$insert into public.opex_linhas (empresa_id, orcamento_id, origem) values (%L, %L, 'inventada')$q$, (select v from ids where k='A'), (select v from ids where k='orc1')), 'origem inválida na linha de OpEx');
-- excluir o projeto leva os orçamentos e as linhas
delete from public.projetos where id = (select v from ids where k='pc2');
select pg_temp.confere((select count(*) from public.opex_orcamentos) = 0 and (select count(*) from public.opex_linhas) = 0, 'excluir projeto apaga os orçamentos de OpEx e as linhas');

-- 24) Cronograma: orçamentista monta a EAP; leitura só vê; sem ciclos; dependências só dentro do projeto; outra empresa não vê nem insere
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
select pg_temp.confere((select data_partida from public.projetos where id = (select v from ids where k='projA')) = current_date, 'data de partida nasce com a data de hoje');
update public.projetos set data_partida = '2027-03-01' where id = (select v from ids where k='projA');
select pg_temp.confere((select data_partida from public.projetos where id = (select v from ids where k='projA')) = date '2027-03-01', 'orçamentista altera a data de partida');
insert into public.cronograma_itens (id, empresa_id, projeto_id, posicao, nivel, tipo, nome, duracao) select 'aaaaaaaa-0000-0000-0000-000000000001', (select v from ids where k='A'), (select v from ids where k='projA'), 1, 1, 'pacote', 'Engenharia', 0;
insert into public.cronograma_itens (id, empresa_id, projeto_id, posicao, nivel, tipo, nome, duracao, custo_modo, mapa_id, area, pct)
  values ('aaaaaaaa-0000-0000-0000-000000000002', (select v from ids where k='A'), (select v from ids where k='projA'), 2, 2, 'atividade', 'Projeto básico', 60, 'mapa', (select v from ids where k='pxt'), 'Engenharia', 0.5);
insert into public.cronograma_itens (id, empresa_id, projeto_id, posicao, nivel, tipo, nome, duracao)
  values ('aaaaaaaa-0000-0000-0000-000000000003', (select v from ids where k='A'), (select v from ids where k='projA'), 3, 2, 'atividade', 'Projeto executivo', 90),
         ('aaaaaaaa-0000-0000-0000-000000000004', (select v from ids where k='A'), (select v from ids where k='projA'), 4, 2, 'atividade', 'Revisão final', 10);
select pg_temp.confere((select count(*) from public.cronograma_itens where projeto_id = (select v from ids where k='projA')) = 4, 'orçamentista monta a EAP');
insert into public.cronograma_deps (empresa_id, projeto_id, atividade_id, predecessora_id, defasagem)
  values ((select v from ids where k='A'), (select v from ids where k='projA'), 'aaaaaaaa-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000002', 5),
         ((select v from ids where k='A'), (select v from ids where k='projA'), 'aaaaaaaa-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000003', 0);
select pg_temp.confere((select count(*) from public.cronograma_deps) = 2, 'dependências término → início gravadas');
-- ciclos: direto, indireto e em si mesma
select pg_temp.deve_falhar(format($q$insert into public.cronograma_deps (empresa_id, projeto_id, atividade_id, predecessora_id) values (%L, %L, 'aaaaaaaa-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000003')$q$, (select v from ids where k='A'), (select v from ids where k='projA')), 'dependência em círculo (direta)');
select pg_temp.deve_falhar(format($q$insert into public.cronograma_deps (empresa_id, projeto_id, atividade_id, predecessora_id) values (%L, %L, 'aaaaaaaa-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000004')$q$, (select v from ids where k='A'), (select v from ids where k='projA')), 'dependência em círculo (indireta)');
select pg_temp.deve_falhar(format($q$insert into public.cronograma_deps (empresa_id, projeto_id, atividade_id, predecessora_id) values (%L, %L, 'aaaaaaaa-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002')$q$, (select v from ids where k='A'), (select v from ids where k='projA')), 'atividade depender dela mesma');
select pg_temp.deve_falhar(format($q$insert into public.cronograma_deps (empresa_id, projeto_id, atividade_id, predecessora_id) values (%L, %L, 'aaaaaaaa-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000002')$q$, (select v from ids where k='A'), (select v from ids where k='projA')), 'dependência duplicada');
select pg_temp.deve_falhar(format($q$insert into public.cronograma_deps (empresa_id, projeto_id, atividade_id, predecessora_id) values (%L, %L, 'aaaaaaaa-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001')$q$, (select v from ids where k='A'), (select v from ids where k='projA')), 'dependência ligada a pacote');
-- itens de outro projeto
with x as (insert into public.projetos (empresa_id, cliente_id, nome) values ((select v from ids where k='A'), (select v from ids where k='cliA'), 'Outro projeto') returning id) insert into ids select 'projA2', id from x;
select pg_temp.deve_falhar(format($q$insert into public.cronograma_itens (empresa_id, projeto_id, nome, custo_modo, mapa_id) values (%L, %L, 'x', 'mapa', %L)$q$, (select v from ids where k='A'), (select v from ids where k='projA2'), (select v from ids where k='pxt')), 'custo de Mapa de outro projeto');
insert into public.cronograma_itens (id, empresa_id, projeto_id, nome) values ('bbbbbbbb-0000-0000-0000-000000000001', (select v from ids where k='A'), (select v from ids where k='projA2'), 'Item do outro projeto');
select pg_temp.deve_falhar(format($q$insert into public.cronograma_deps (empresa_id, projeto_id, atividade_id, predecessora_id) values (%L, %L, 'bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002')$q$, (select v from ids where k='A'), (select v from ids where k='projA2')), 'dependência entre projetos diferentes');
select pg_temp.deve_falhar(format($q$insert into public.cronograma_itens (empresa_id, projeto_id, nome, tipo) values (%L, %L, 'x', 'inventado')$q$, (select v from ids where k='A'), (select v from ids where k='projA')), 'tipo de linha inválido');
select pg_temp.deve_falhar(format($q$insert into public.cronograma_itens (empresa_id, projeto_id, nome, pct) values (%L, %L, 'x', 1.5)$q$, (select v from ids where k='A'), (select v from ids where k='projA')), 'parte da área acima de 100%');
reset role;
-- leitura vê mas não altera
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.confere((select count(*) from public.cronograma_itens) = 5 and (select count(*) from public.cronograma_deps) = 2, 'leitura vê o cronograma');
update public.cronograma_itens set nome = 'hack';
delete from public.cronograma_deps;
update public.projetos set data_partida = '2000-01-01';
select pg_temp.deve_falhar(format($q$insert into public.cronograma_itens (empresa_id, projeto_id, nome) values (%L, %L, 'x')$q$, (select v from ids where k='A'), (select v from ids where k='projA')), 'leitura criar linha do cronograma');
reset role;
select pg_temp.confere((select count(*) from public.cronograma_itens where nome = 'hack') = 0 and (select count(*) from public.cronograma_deps) = 2
  and (select data_partida from public.projetos where id = (select v from ids where k='projA')) = date '2027-03-01', 'leitura não altera nem apaga o cronograma');
-- outra empresa
select pg_temp.como('00000000-0000-0000-0000-0000000000ff');
select pg_temp.confere((select count(*) from public.cronograma_itens) = 0 and (select count(*) from public.cronograma_deps) = 0, 'estranho não vê o cronograma');
reset role;
select pg_temp.deve_falhar(format($q$insert into public.cronograma_itens (empresa_id, projeto_id, nome) values (%L, %L, 'x')$q$, (select v from ids where k='C'), (select v from ids where k='projA')), 'linha de cronograma de outra empresa no projeto da A');
-- excluir uma atividade leva as dependências dela; excluir o Mapa só limpa o vínculo; excluir o projeto leva tudo
delete from public.cronograma_itens where id = 'aaaaaaaa-0000-0000-0000-000000000003';
select pg_temp.confere((select count(*) from public.cronograma_deps) = 0, 'excluir atividade apaga as dependências dela');
select pg_temp.confere((select mapa_id from public.cronograma_itens where id = 'aaaaaaaa-0000-0000-0000-000000000002') is not null, 'atividade guarda o Mapa do custo');
delete from public.projetos where id = (select v from ids where k='projA2');
select pg_temp.confere((select count(*) from public.cronograma_itens where projeto_id = (select v from ids where k='projA2')) = 0, 'excluir projeto apaga o cronograma dele');

-- 25) Carteira da empresa: só o Administrador grava; Administrador e Gerência veem; Orçamentista e Somente leitura não enxergam; uma por empresa
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into public.carteiras (empresa_id, orcamento, taxa_unica, decisoes)
  values ((select v from ids where k='A'), '{"2027": 45000000, "2028": 30000000}', 0.10, '{"x": "forcar"}');
select pg_temp.confere((select count(*) from public.carteiras) = 1, 'administrador salva a carteira');
update public.carteiras set orcamento = '{"2027": 50000000}' where empresa_id = (select v from ids where k='A');
select pg_temp.confere((select orcamento->>'2027' from public.carteiras) = '50000000', 'administrador altera o orçamento');
select pg_temp.deve_falhar(format($q$insert into public.carteiras (empresa_id) values (%L)$q$, (select v from ids where k='A')), 'segunda carteira da mesma empresa');
select pg_temp.deve_falhar(format($q$insert into public.carteiras (empresa_id, taxa_unica) values (%L, 9)$q$, (select v from ids where k='B')), 'taxa única fora do limite (e empresa alheia)');
reset role;
-- orçamentista não enxerga nem grava
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
select pg_temp.confere((select count(*) from public.carteiras) = 0, 'orçamentista não vê a carteira');
update public.carteiras set taxa_unica = 0.5;
delete from public.carteiras;
select pg_temp.deve_falhar(format($q$insert into public.carteiras (empresa_id) values (%L)$q$, (select v from ids where k='B')), 'orçamentista gravar carteira');
reset role;
-- somente leitura não enxerga nem grava
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.confere((select count(*) from public.carteiras) = 0, 'somente leitura não vê a carteira');
update public.carteiras set taxa_unica = 0.5;
delete from public.carteiras;
reset role;
-- gerência vê, mas não altera
select pg_temp.como('00000000-0000-0000-0000-0000000000ee');
select pg_temp.confere((select count(*) from public.carteiras) = 1 and (select taxa_unica from public.carteiras) = 0.10, 'gerência vê a carteira');
update public.carteiras set taxa_unica = 0.5;
delete from public.carteiras;
select pg_temp.deve_falhar(format($q$insert into public.carteiras (empresa_id) values (%L)$q$, (select v from ids where k='B')), 'gerência gravar carteira');
reset role;
select pg_temp.confere((select count(*) from public.carteiras) = 1 and (select taxa_unica from public.carteiras) = 0.10 and (select orcamento->>'2027' from public.carteiras) = '50000000', 'ninguém além do administrador altera ou apaga a carteira');
select pg_temp.como('00000000-0000-0000-0000-0000000000ff');
select pg_temp.confere((select count(*) from public.carteiras) = 0, 'estranho não vê a carteira');
select pg_temp.deve_falhar(format($q$insert into public.carteiras (empresa_id) values (%L)$q$, (select v from ids where k='A')), 'estranho gravar carteira de outra empresa');
reset role;

-- 26) OpEx por grupo/área e montador: orçamentista grava; valores inválidos são barrados; leitura e estranho não gravam
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
insert into public.opex_orcamentos (id, empresa_id, projeto_id, nome, montador)
  values ('cccccccc-0000-0000-0000-000000000001', (select v from ids where k='A'), (select v from ids where k='projA'), 'Mão de obra', '{"tipo": "mao_de_obra", "cargos": []}');
insert into public.opex_linhas (empresa_id, orcamento_id, descricao, grupo, area, montador, quantidade, preco)
  values ((select v from ids where k='A'), 'cccccccc-0000-0000-0000-000000000001', 'Mão de obra própria · Planta', 'Mão de obra própria', 'Planta', 'mo_proprio', 1, 1000000);
select pg_temp.confere((select count(*) from public.opex_linhas where grupo = 'Mão de obra própria' and area = 'Planta' and montador = 'mo_proprio') = 1, 'orçamentista grava linha com grupo, área e montador');
select pg_temp.confere((select montador->>'tipo' from public.opex_orcamentos where id = 'cccccccc-0000-0000-0000-000000000001') = 'mao_de_obra', 'orçamento guarda a configuração do montador');
select pg_temp.deve_falhar(format($q$insert into public.opex_linhas (empresa_id, orcamento_id, montador) values (%L, 'cccccccc-0000-0000-0000-000000000001', 'inventado')$q$, (select v from ids where k='A')), 'montador de linha inválido');
select pg_temp.deve_falhar(format($q$insert into public.opex_linhas (empresa_id, orcamento_id, grupo) values (%L, 'cccccccc-0000-0000-0000-000000000001', repeat('x', 81))$q$, (select v from ids where k='A')), 'grupo grande demais');
select pg_temp.deve_falhar($q$update public.opex_orcamentos set montador = '[1,2]' where id = 'cccccccc-0000-0000-0000-000000000001'$q$, 'montador que não é objeto');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.confere((select count(*) from public.opex_linhas where grupo <> '') = 1, 'leitura vê grupo e área');
update public.opex_linhas set grupo = 'hack';
update public.opex_orcamentos set montador = '{}';
reset role;
select pg_temp.confere((select count(*) from public.opex_linhas where grupo = 'hack') = 0 and (select montador->>'tipo' from public.opex_orcamentos where id = 'cccccccc-0000-0000-0000-000000000001') = 'mao_de_obra', 'leitura não altera grupo nem montador');
select pg_temp.como('00000000-0000-0000-0000-0000000000ff');
select pg_temp.confere((select count(*) from public.opex_linhas where grupo <> '') = 0, 'estranho não vê grupo e área do OpEx');
reset role;
delete from public.opex_orcamentos where id = 'cccccccc-0000-0000-0000-000000000001';
select pg_temp.confere((select count(*) from public.opex_linhas where montador = 'mo_proprio') = 0, 'excluir o orçamento apaga as linhas do montador');

-- 27) Montador de frota: linhas de locação e diesel geradas pelo montador são aceitas; marca inventada continua barrada
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
insert into public.opex_orcamentos (id, empresa_id, projeto_id, nome, montador)
  values ('cccccccc-0000-0000-0000-000000000002', (select v from ids where k='A'), (select v from ids where k='projA'), 'Frota', '{"tipo": "frota", "equipamentos": []}');
insert into public.opex_linhas (empresa_id, orcamento_id, descricao, grupo, area, montador, comportamento, quantidade, preco)
  values ((select v from ids where k='A'), 'cccccccc-0000-0000-0000-000000000002', 'Locação de equipamentos · Mina', 'Locação de equipamentos', 'Mina', 'frota_locacao', 'fixo', 1, 2000000),
         ((select v from ids where k='A'), 'cccccccc-0000-0000-0000-000000000002', 'Diesel dos equipamentos · Mina', 'Diesel (equipamentos móveis)', 'Mina', 'frota_diesel', 'variavel', 60000, 5);
select pg_temp.confere((select count(*) from public.opex_linhas where montador in ('frota_locacao', 'frota_diesel')) = 2, 'orçamentista grava as linhas do montador de frota');
select pg_temp.deve_falhar(format($q$insert into public.opex_linhas (empresa_id, orcamento_id, montador) values (%L, 'cccccccc-0000-0000-0000-000000000002', 'frota_inventada')$q$, (select v from ids where k='A')), 'marca de montador inventada');
reset role;
delete from public.opex_orcamentos where id = 'cccccccc-0000-0000-0000-000000000002';
select pg_temp.confere((select count(*) from public.opex_linhas where montador like 'frota%') = 0, 'excluir o orçamento da frota apaga as linhas dele');

-- 28) Montador de energia: a linha de energia gerada pelo montador é aceita; marca inventada continua barrada
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
insert into public.opex_orcamentos (id, empresa_id, projeto_id, nome, montador)
  values ('cccccccc-0000-0000-0000-000000000003', (select v from ids where k='A'), (select v from ids where k='projA'), 'Energia', '{"tipo": "energia", "cargas": []}');
insert into public.opex_linhas (empresa_id, orcamento_id, descricao, grupo, area, montador, comportamento, unidade, quantidade, preco)
  values ((select v from ids where k='A'), 'cccccccc-0000-0000-0000-000000000003', 'Energia elétrica · Processo principal', 'Energia elétrica', 'Processo principal', 'energia', 'variavel', 'MWh', 4431.36, 340);
select pg_temp.confere((select count(*) from public.opex_linhas where montador = 'energia') = 1, 'orçamentista grava a linha do montador de energia');
select pg_temp.deve_falhar(format($q$insert into public.opex_linhas (empresa_id, orcamento_id, montador) values (%L, 'cccccccc-0000-0000-0000-000000000003', 'energia_inventada')$q$, (select v from ids where k='A')), 'marca de energia inventada');
reset role;
delete from public.opex_orcamentos where id = 'cccccccc-0000-0000-0000-000000000003';
select pg_temp.confere((select count(*) from public.opex_linhas where montador = 'energia') = 0, 'excluir o orçamento de energia apaga as linhas dele');


-- 29) Pedidos de contato da página inicial: nem visitantes (anon) nem usuários logados leem, gravam, alteram ou apagam; só a chave de serviço
reset role;
set role service_role;
insert into public.contatos_comerciais (nome, email, interesse) values ('Maria Teste', 'maria@teste.dev', 'individual');
select pg_temp.confere((select count(*) from public.contatos_comerciais) = 1, 'a chave de serviço grava e lê os contatos');
reset role;
set role anon;
select pg_temp.deve_falhar($q$select * from public.contatos_comerciais$q$, 'visitante lê os contatos');
select pg_temp.deve_falhar($q$insert into public.contatos_comerciais (nome, email, interesse) values ('Robô', 'robo@x.dev', 'outro')$q$, 'visitante grava direto na tabela');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.deve_falhar($q$select * from public.contatos_comerciais$q$, 'usuário logado lê os contatos');
select pg_temp.deve_falhar($q$insert into public.contatos_comerciais (nome, email, interesse) values ('Alice', 'alice@x.dev', 'outro')$q$, 'usuário logado grava direto na tabela');
select pg_temp.deve_falhar($q$delete from public.contatos_comerciais$q$, 'usuário logado apaga contatos');
reset role;
set role service_role;
select pg_temp.deve_falhar($q$insert into public.contatos_comerciais (nome, email, interesse) values ('X', 'x@x.dev', 'invalido')$q$, 'interesse fora da lista');
select pg_temp.deve_falhar($q$insert into public.contatos_comerciais (nome, email, interesse, usuarios) values ('Xy', 'x@x.dev', 'empresa', 0)$q$, 'número de usuários zero');
reset role;
delete from public.contatos_comerciais;


-- 30) Planos e limites: empresa nova nasce no Grátis (1 projeto, 30 linhas por Mapa, 1 usuário); travas só impedem criar o excedente
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000e', 'ester@g'), ('00000000-0000-0000-0000-00000000000f', 'fabio@g'),
  ('00000000-0000-0000-0000-000000000010', 'gina@g'),  ('00000000-0000-0000-0000-000000000011', 'hugo@g');
select pg_temp.como('00000000-0000-0000-0000-00000000000e');
insert into ids values ('G', public.criar_empresa('Empresa Grátis'));
select pg_temp.confere((select plano from public.empresas where id = (select v from ids where k='G')) = 'gratis', 'empresa nova nasce no plano Grátis');
select pg_temp.confere((select criada_por from public.empresas where id = (select v from ids where k='G')) = '00000000-0000-0000-0000-00000000000e', 'registra quem criou a empresa');
select pg_temp.confere(pg_temp.erro_de($q$select public.criar_empresa('Outra grátis')$q$) like 'LIMITE_PLANO:%', 'só uma empresa Grátis por pessoa');
select pg_temp.confere((select count(*) from public.empresas) = 1, 'a segunda empresa Grátis não foi criada');
-- o administrador não consegue trocar o próprio plano pelo navegador
select pg_temp.deve_falhar(format($q$update public.empresas set plano = 'ilimitado' where id = %L$q$, (select v from ids where k='G')), 'administrador troca o plano');
select pg_temp.deve_falhar(format($q$update public.empresas set usuarios_contratados = 50 where id = %L$q$, (select v from ids where k='G')), 'administrador altera usuários contratados');
update public.empresas set nome = 'Empresa Grátis Ltda' where id = (select v from ids where k='G');
select pg_temp.confere((select nome from public.empresas where id = (select v from ids where k='G')) = 'Empresa Grátis Ltda', 'administrador ainda renomeia a empresa');
select pg_temp.deve_falhar($q$update public.limites_plano set max_projetos = 99$q$, 'usuário altera a tabela de limites');
select pg_temp.confere((select count(*) from public.limites_plano) = 4, 'usuário logado lê a tabela de limites');
-- 1 projeto
insert into public.clientes (empresa_id, nome) select v, 'Cliente G' from ids where k='G';
insert into public.projetos (empresa_id, cliente_id, nome) select v, (select id from public.clientes where empresa_id = v), 'Projeto 1' from ids where k='G';
select pg_temp.confere(pg_temp.erro_de(format($q$insert into public.projetos (empresa_id, cliente_id, nome) select %L, (select id from public.clientes limit 1), 'Projeto 2'$q$, (select v from ids where k='G'))) like 'LIMITE_PLANO: O plano Grátis permite 1 projeto%', 'segundo projeto no Grátis é recusado, com mensagem clara');
-- 30 linhas por Mapa, 1 usuário
insert into ids values ('pxG', public.criar_px((select id from public.projetos limit 1), 'Mapa G', 'PX Padrão v1', array['seq','desc']));
insert into ids values ('revG', (select id from public.revisoes where px_id = (select v from ids where k='pxG')));
insert into public.itens (empresa_id, revisao_id, posicao, seq) select (select v from ids where k='G'), (select v from ids where k='revG'), g, g from generate_series(1, 30) g;
select pg_temp.confere((select count(*) from public.itens where revisao_id = (select v from ids where k='revG')) = 30, 'o Grátis aceita exatamente 30 linhas');
select pg_temp.confere(pg_temp.erro_de(format($q$insert into public.itens (empresa_id, revisao_id, posicao, seq) values (%L, %L, 31, 31)$q$, (select v from ids where k='G'), (select v from ids where k='revG'))) like 'LIMITE_PLANO: O plano Grátis permite até 30 linhas%', 'a 31ª linha é recusada');
insert into ids values ('pxG2', public.criar_px((select id from public.projetos limit 1), 'Mapa G2', 'PX Padrão v1', array['seq','desc']));
select pg_temp.confere(pg_temp.erro_de(format($q$insert into public.itens (empresa_id, revisao_id, posicao, seq) select %L, (select id from public.revisoes where px_id = %L), g, g from generate_series(1, 31) g$q$, (select v from ids where k='G'), (select v from ids where k='pxG2'))) like 'LIMITE_PLANO:%', 'importação de 31 linhas é recusada');
select pg_temp.confere((select count(*) from public.itens where revisao_id = (select id from public.revisoes where px_id = (select v from ids where k='pxG2'))) = 0, 'importação recusada não deixa linhas pela metade');
select pg_temp.confere(pg_temp.erro_de(format($q$insert into public.membros (empresa_id, usuario_id, papel) values (%L, '00000000-0000-0000-0000-00000000000f', 'leitura')$q$, (select v from ids where k='G'))) like 'LIMITE_PLANO: O plano Grátis permite 1 usuário%', 'segundo usuário no Grátis é recusado');
-- reenviar convite / trocar papel de quem já é membro não é bloqueado
insert into public.membros (empresa_id, usuario_id, papel) values ((select v from ids where k='G'), '00000000-0000-0000-0000-00000000000e', 'admin')
  on conflict (empresa_id, usuario_id) do update set papel = excluded.papel;
-- situação do plano
select pg_temp.confere((public.situacao_plano((select v from ids where k='G'))->>'nome') = 'Grátis'
  and (public.situacao_plano((select v from ids where k='G'))->>'projetos')::int = 1
  and (public.situacao_plano((select v from ids where k='G'))->>'usuarios')::int = 1
  and (public.situacao_plano((select v from ids where k='G'))->>'maior_mapa')::int = 30, 'situacao_plano mostra plano e uso');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000f');
select pg_temp.deve_falhar(format($q$select public.situacao_plano(%L)$q$, (select v from ids where k='G')), 'quem não é membro vê a situação do plano');
reset role;

-- sem limites: tudo liberado
update public.empresas set plano = 'ilimitado' where id = (select v from ids where k='G');
select pg_temp.como('00000000-0000-0000-0000-00000000000e');
insert into public.itens (empresa_id, revisao_id, posicao, seq) values ((select v from ids where k='G'), (select v from ids where k='revG'), 31, 31);
insert into public.projetos (empresa_id, cliente_id, nome) select v, (select id from public.clientes where empresa_id = v), 'Projeto 2' from ids where k='G';
insert into public.membros (empresa_id, usuario_id, papel) values ((select v from ids where k='G'), '00000000-0000-0000-0000-00000000000f', 'leitura');
select pg_temp.confere((select count(*) from public.projetos) = 2 and (select count(*) from public.membros) = 2, 'sem limites: segundo projeto e segundo usuário entram');
reset role;

-- Individual: 1 projeto, até 4 pessoas, uma por papel; quem já passou do limite não perde nada
update public.empresas set plano = 'individual' where id = (select v from ids where k='G');
select pg_temp.como('00000000-0000-0000-0000-00000000000e');
select pg_temp.confere(pg_temp.erro_de(format($q$insert into public.projetos (empresa_id, cliente_id, nome) select %L, (select id from public.clientes limit 1), 'Projeto 3'$q$, (select v from ids where k='G'))) like 'LIMITE_PLANO: O plano Individual permite 1 projeto%', 'Individual: projeto além do limite é recusado');
select pg_temp.confere((select count(*) from public.projetos) = 2, 'nada é apagado de quem já passou do limite');
select pg_temp.confere(pg_temp.erro_de(format($q$insert into public.membros (empresa_id, usuario_id, papel) values (%L, '00000000-0000-0000-0000-000000000010', 'leitura')$q$, (select v from ids where k='G'))) like 'LIMITE_PLANO: O plano Individual permite uma pessoa em cada papel%', 'Individual: dois usuários no mesmo papel é recusado');
insert into public.membros (empresa_id, usuario_id, papel) values ((select v from ids where k='G'), '00000000-0000-0000-0000-000000000010', 'orcamentista');
select pg_temp.confere(pg_temp.erro_de(format($q$update public.membros set papel = 'leitura' where empresa_id = %L and usuario_id = '00000000-0000-0000-0000-000000000010'$q$, (select v from ids where k='G'))) like 'LIMITE_PLANO:%', 'Individual: trocar para um papel já ocupado é recusado');
select pg_temp.confere((select count(*) from public.itens where revisao_id = (select v from ids where k='revG')) = 31, 'Individual: linhas ilimitadas e nada apagado');
reset role;

-- Empresa: limite de usuários = contratados
update public.empresas set plano = 'empresa', usuarios_contratados = 3 where id = (select v from ids where k='G');
select pg_temp.como('00000000-0000-0000-0000-00000000000e');
select pg_temp.confere(pg_temp.erro_de(format($q$insert into public.membros (empresa_id, usuario_id, papel) values (%L, '00000000-0000-0000-0000-000000000011', 'leitura')$q$, (select v from ids where k='G'))) like 'LIMITE_PLANO: O plano Empresa permite 3 usuários%', 'Empresa: usuário além do contratado é recusado');
reset role;
update public.empresas set usuarios_contratados = 4 where id = (select v from ids where k='G');
select pg_temp.como('00000000-0000-0000-0000-00000000000e');
insert into public.membros (empresa_id, usuario_id, papel) values ((select v from ids where k='G'), '00000000-0000-0000-0000-000000000011', 'gerencia');
select pg_temp.confere((select count(*) from public.membros) = 4, 'Empresa: aumentar os usuários contratados libera a vaga');
reset role;

-- verificação antes de convidar (usada pela função de servidor "convidar"): só a chave de serviço chama
set role service_role;
select pg_temp.confere(public.verifica_vaga_equipe((select v from ids where k='G'), 'ester@g', 'admin') is null, 'quem já é membro não ocupa vaga nova');
select pg_temp.confere(public.verifica_vaga_equipe((select v from ids where k='G'), 'novo@g', 'leitura') like 'O plano Empresa permite 4 usuários%', 'convite além do contratado é barrado antes de mandar o e-mail');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000e');
select pg_temp.deve_falhar(format($q$select public.verifica_vaga_equipe(%L, 'x@g', 'leitura')$q$, (select v from ids where k='G')), 'usuário logado chama a verificação interna');
reset role;

-- 31) Acesso por projeto (plano Empresa): cada pessoa só vê/edita os projetos que o administrador liberou
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000020', 'hugo@h'),    -- administrador da empresa H
  ('00000000-0000-0000-0000-000000000021', 'rita@h'),    -- orçamentista (empresa), acesso por projeto
  ('00000000-0000-0000-0000-000000000022', 'tiago@h'),   -- leitura (empresa), acesso por projeto
  ('00000000-0000-0000-0000-000000000023', 'gabi@h'),    -- gerência (empresa), acesso por projeto
  ('00000000-0000-0000-0000-000000000024', 'otto@h');    -- orçamentista (empresa) com acesso total
select pg_temp.como('00000000-0000-0000-0000-000000000020');
insert into ids values ('H', public.criar_empresa('Empresa H'));
reset role;
update public.empresas set plano = 'empresa', usuarios_contratados = 10 where id = (select v from ids where k='H');

select pg_temp.como('00000000-0000-0000-0000-000000000020');
select pg_temp.confere((select acesso_total from public.membros where usuario_id = '00000000-0000-0000-0000-000000000020'), 'administrador tem acesso total');
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000021', 'orcamentista' from ids where k='H';
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000022', 'leitura' from ids where k='H';
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000023', 'gerencia' from ids where k='H';
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000024', 'orcamentista' from ids where k='H';
select pg_temp.confere((select count(*) from public.membros where empresa_id = (select v from ids where k='H') and not acesso_total) = 4, 'convidados no plano Empresa começam sem acesso a nenhum projeto');
-- dois clientes, dois projetos, um Mapa em cada, com itens, estudo, OpEx e cronograma no primeiro
with c as (insert into public.clientes (empresa_id, nome) select v, 'Cliente H1' from ids where k='H' returning id) insert into ids select 'cH1', id from c;
with c as (insert into public.clientes (empresa_id, nome) select v, 'Cliente H2' from ids where k='H' returning id) insert into ids select 'cH2', id from c;
with p as (insert into public.projetos (empresa_id, cliente_id, nome) select (select v from ids where k='H'), (select v from ids where k='cH1'), 'Projeto H1' returning id) insert into ids select 'pH1', id from p;
with p as (insert into public.projetos (empresa_id, cliente_id, nome) select (select v from ids where k='H'), (select v from ids where k='cH2'), 'Projeto H2' returning id) insert into ids select 'pH2', id from p;
insert into ids values ('xH1', public.criar_px((select v from ids where k='pH1'), 'Mapa H1', 'PX Padrão v1', array['seq','desc','qtd','preco']));
insert into ids values ('xH2', public.criar_px((select v from ids where k='pH2'), 'Mapa H2', 'PX Padrão v1', array['seq','desc','qtd','preco']));
insert into ids select 'rH1', id from public.revisoes where px_id = (select v from ids where k='xH1');
insert into ids select 'rH2', id from public.revisoes where px_id = (select v from ids where k='xH2');
insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, quantidade, preco, pacote, tipo, natureza, moeda)
  select (select v from ids where k='H'), (select v from ids where k='rH1'), 1, 1, 'Item do H1', 1, 100, 'P1', 'C', 'N', 'BRL';
insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, quantidade, preco, pacote, tipo, natureza, moeda)
  select (select v from ids where k='H'), (select v from ids where k='rH2'), 1, 1, 'Item do H2', 1, 200, 'P1', 'C', 'N', 'BRL';
with e as (insert into public.estudos (empresa_id, projeto_id, nome, tipo) values ((select v from ids where k='H'), (select v from ids where k='pH1'), 'Estudo H1', 'receita') returning id) insert into ids select 'eH1', id from e;
insert into public.estudo_linhas (empresa_id, estudo_id, secao, descricao, quantidade, preco) values ((select v from ids where k='H'), (select v from ids where k='eH1'), 'opex', 'Energia', 1, 10);
with o as (insert into public.opex_orcamentos (empresa_id, projeto_id, nome) values ((select v from ids where k='H'), (select v from ids where k='pH1'), 'OpEx H1') returning id) insert into ids select 'oH1', id from o;
insert into public.cronograma_itens (empresa_id, projeto_id, nome) values ((select v from ids where k='H'), (select v from ids where k='pH1'), 'Atividade H1');
insert into public.cronograma_itens (empresa_id, projeto_id, nome) values ((select v from ids where k='H'), (select v from ids where k='pH2'), 'Atividade H2');
insert into public.carteiras (empresa_id, orcamento) select v, '{"2027": 1}' from ids where k='H';
select pg_temp.confere((select count(*) from public.projetos) = 2 and (select count(*) from public.clientes) = 2, 'administrador vê todos os projetos e clientes');
-- só o administrador mexe no acesso; a tabela de acesso não aceita escrita direta
select pg_temp.deve_falhar(format($q$insert into public.membros_projetos (empresa_id, usuario_id, projeto_id, papel) values (%L, '00000000-0000-0000-0000-000000000021', %L, 'leitura')$q$, (select v from ids where k='H'), (select v from ids where k='pH1')), 'escrever o acesso direto na tabela');
reset role;

-- Rita (orçamentista, sem projetos liberados): não enxerga nada da empresa, a não ser o que é compartilhado
select pg_temp.como('00000000-0000-0000-0000-000000000021');
select pg_temp.confere((select count(*) from public.projetos) = 0, 'sem acesso: não vê projetos');
select pg_temp.confere((select count(*) from public.clientes) = 0, 'sem acesso: não vê clientes');
select pg_temp.confere((select count(*) from public.pxs) + (select count(*) from public.revisoes) + (select count(*) from public.itens) = 0, 'sem acesso: não vê Mapas, revisões nem itens');
select pg_temp.confere((select count(*) from public.estudos) + (select count(*) from public.estudo_linhas) + (select count(*) from public.opex_orcamentos) + (select count(*) from public.cronograma_itens) = 0, 'sem acesso: não vê estudos, OpEx nem cronograma');
select pg_temp.confere((select count(*) from public.carteiras) = 0, 'sem acesso: não vê a carteira');
select pg_temp.confere((select count(*) from public.moedas where projeto_id is null) = 3 and (select count(*) from public.modelos) >= 1, 'sem acesso: vê os padrões da empresa (moedas, modelos)');
select pg_temp.deve_falhar(format($q$select public.criar_px(%L, 'x', 'PX Padrão v1', array['seq'])$q$, (select v from ids where k='pH1')), 'sem acesso: criar Mapa em projeto alheio');
select pg_temp.deve_falhar(format($q$select public.emitir_revisao(%L, 100)$q$, (select v from ids where k='xH1')), 'sem acesso: emitir revisão de projeto alheio');
select pg_temp.deve_falhar(format($q$select public.definir_acesso_equipe(%L, '00000000-0000-0000-0000-000000000021', true, '[]')$q$, (select v from ids where k='H')), 'não-administrador define acesso (a si mesma)');
reset role;

-- Hugo libera P1 como Leitura e P2 como Orçamentista para Rita
select pg_temp.como('00000000-0000-0000-0000-000000000020');
select public.definir_acesso_equipe((select v from ids where k='H'), '00000000-0000-0000-0000-000000000021', false,
  format('[{"projeto_id":"%s","papel":"leitura"},{"projeto_id":"%s","papel":"orcamentista"}]', (select v from ids where k='pH1'), (select v from ids where k='pH2'))::jsonb);
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000021');
select pg_temp.confere((select count(*) from public.projetos) = 2 and (select count(*) from public.clientes) = 2, 'com os dois projetos: vê os dois e seus clientes');
select pg_temp.confere((select count(*) from public.carteiras) = 0, 'restrita não vê a carteira (nem como orçamentista)');
-- P1 é Leitura: lê, mas não escreve; P2 é Orçamentista: edita
select pg_temp.confere((select count(*) from public.itens where revisao_id = (select v from ids where k='rH1')) = 1, 'lê itens do projeto de leitura');
select pg_temp.deve_falhar(format($q$insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao) values (%L, %L, 2, 2, 'x')$q$, (select v from ids where k='H'), (select v from ids where k='rH1')), 'leitura no projeto: inserir item');
update public.itens set descricao = 'hack' where revisao_id = (select v from ids where k='rH1');
select pg_temp.confere((select descricao from public.itens where revisao_id = (select v from ids where k='rH1')) = 'Item do H1', 'leitura no projeto: não altera item');
select pg_temp.deve_falhar(format($q$select public.criar_px(%L, 'x', 'PX Padrão v1', array['seq'])$q$, (select v from ids where k='pH1')), 'leitura no projeto: criar Mapa');
select pg_temp.deve_falhar(format($q$select public.emitir_revisao(%L, 100)$q$, (select v from ids where k='xH1')), 'leitura no projeto: emitir revisão');
select pg_temp.deve_falhar(format($q$insert into public.estudos (empresa_id, projeto_id, nome) values (%L, %L, 'x')$q$, (select v from ids where k='H'), (select v from ids where k='pH1')), 'leitura no projeto: criar estudo');
select pg_temp.deve_falhar(format($q$insert into public.cronograma_itens (empresa_id, projeto_id, nome) values (%L, %L, 'x')$q$, (select v from ids where k='H'), (select v from ids where k='pH1')), 'leitura no projeto: criar atividade');
select pg_temp.deve_falhar(format($q$insert into public.opex_orcamentos (empresa_id, projeto_id, nome) values (%L, %L, 'x')$q$, (select v from ids where k='H'), (select v from ids where k='pH1')), 'leitura no projeto: criar OpEx');
select pg_temp.deve_falhar(format($q$insert into public.bdis (empresa_id, projeto_id, nome) values (%L, %L, 'x')$q$, (select v from ids where k='H'), (select v from ids where k='pH1')), 'leitura no projeto: criar BDI do projeto');
insert into ids values ('xH2b', public.criar_px((select v from ids where k='pH2'), 'Outro Mapa H2', 'PX Padrão v1', array['seq','desc']));
select pg_temp.confere((select count(*) from public.pxs where projeto_id = (select v from ids where k='pH2')) = 2, 'orçamentista no projeto: cria Mapa');
insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao) select (select v from ids where k='H'), (select v from ids where k='rH2'), 2, 2, 'Novo item';
update public.itens set descricao = 'Alterado' where revisao_id = (select v from ids where k='rH2') and seq = 2;
select pg_temp.confere((select descricao from public.itens where revisao_id = (select v from ids where k='rH2') and seq = 2) = 'Alterado', 'orçamentista no projeto: edita item');
select public.emitir_revisao((select v from ids where k='xH2'), 200);
select pg_temp.confere((select count(*) from public.revisoes where px_id = (select v from ids where k='xH2') and emitida_em is not null) = 1, 'orçamentista no projeto: emite revisão');
-- copiar parâmetros: lê a origem (P1, só leitura) e grava no destino (P2); o inverso não pode
select public.copiar_parametros((select v from ids where k='pH2'), (select v from ids where k='pH1'), array['moedas','bdis']);
select pg_temp.confere(pg_temp.erro_de(format($q$select public.copiar_parametros(%L, %L, array['moedas'])$q$, (select v from ids where k='pH1'), (select v from ids where k='pH2'))) like '%Sem permiss%', 'copiar parâmetros para projeto só de leitura');
reset role;

-- papel do projeto vale dentro do projeto: Tiago é Leitura na empresa, mas Orçamentista no P1
select pg_temp.como('00000000-0000-0000-0000-000000000020');
select public.definir_acesso_equipe((select v from ids where k='H'), '00000000-0000-0000-0000-000000000022', false,
  format('[{"projeto_id":"%s","papel":"orcamentista"}]', (select v from ids where k='pH1'))::jsonb);
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000022');
select pg_temp.confere((select count(*) from public.projetos) = 1 and (select nome from public.projetos) = 'Projeto H1', 'liberado só no P1: não vê o P2');
select pg_temp.confere((select count(*) from public.clientes) = 1 and (select nome from public.clientes) = 'Cliente H1', 'liberado só no P1: vê só o cliente dele');
select pg_temp.confere((select count(*) from public.pxs) = 1 and (select count(*) from public.itens) = 1 and (select count(*) from public.estudos) = 1
  and (select count(*) from public.opex_orcamentos) = 1 and (select count(*) from public.cronograma_itens) = 1, 'liberado só no P1: vê só o conteúdo do P1');
update public.itens set descricao = 'Tiago editou';
select pg_temp.confere((select descricao from public.itens) = 'Tiago editou', 'papel do projeto (orçamentista) vale no projeto');
select pg_temp.deve_falhar(format($q$select public.criar_px(%L, 'x', 'PX Padrão v1', array['seq'])$q$, (select v from ids where k='pH2')), 'sem acesso ao P2: criar Mapa');
select pg_temp.deve_falhar(format($q$insert into public.clientes (empresa_id, nome) values (%L, 'x')$q$, (select v from ids where k='H')), 'o papel da empresa (leitura) continua valendo para criar cliente');
select pg_temp.deve_falhar(format($q$insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao) values (%L, %L, 9, 9, 'x')$q$, (select v from ids where k='H'), (select v from ids where k='rH2')), 'sem acesso ao P2: inserir item (mesmo com empresa_id certo)');
reset role;

-- Gerência restrita: não vê a Carteira; com acesso total passa a ver
select pg_temp.como('00000000-0000-0000-0000-000000000020');
select public.definir_acesso_equipe((select v from ids where k='H'), '00000000-0000-0000-0000-000000000023', false,
  format('[{"projeto_id":"%s","papel":"gerencia"}]', (select v from ids where k='pH2'))::jsonb);
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000023');
select pg_temp.confere((select count(*) from public.projetos) = 1, 'gerência restrita vê só o projeto dela');
select pg_temp.confere((select count(*) from public.carteiras) = 0, 'gerência restrita não vê a carteira');
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000020');
select public.definir_acesso_equipe((select v from ids where k='H'), '00000000-0000-0000-0000-000000000023', true, '[]');
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000023');
select pg_temp.confere((select count(*) from public.projetos) = 2 and (select count(*) from public.carteiras) = 1, 'gerência com acesso total vê tudo, inclusive a carteira');
reset role;

-- Quem cria um projeto ganha acesso a ele (como Orçamentista), mesmo restrito
select pg_temp.como('00000000-0000-0000-0000-000000000021');
insert into public.projetos (empresa_id, cliente_id, nome) values ((select v from ids where k='H'), (select v from ids where k='cH2'), 'Projeto da Rita');
select pg_temp.confere((select count(*) from public.projetos) = 3, 'quem cria o projeto passa a enxergá-lo');
select pg_temp.confere((select papel::text from public.membros_projetos where projeto_id = (select id from public.projetos where nome = 'Projeto da Rita')) = 'orcamentista', 'criador entra como orçamentista no projeto');
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000022');
select pg_temp.confere((select count(*) from public.projetos where nome = 'Projeto da Rita') = 0, 'o projeto novo não aparece para quem não tem acesso');
reset role;

-- Retirar o acesso esconde o projeto, mas nada é apagado
select pg_temp.como('00000000-0000-0000-0000-000000000020');
select public.definir_acesso_equipe((select v from ids where k='H'), '00000000-0000-0000-0000-000000000021', false, '[]');
select pg_temp.confere((select count(*) from public.projetos) = 3 and (select count(*) from public.itens) >= 2, 'administrador continua vendo tudo');
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000021');
select pg_temp.confere((select count(*) from public.projetos) + (select count(*) from public.pxs) + (select count(*) from public.itens) + (select count(*) from public.clientes) = 0, 'sem projetos de novo: não vê nada');
reset role;

-- Acesso total (como era antes desta regra)
select pg_temp.como('00000000-0000-0000-0000-000000000020');
select public.definir_acesso_equipe((select v from ids where k='H'), '00000000-0000-0000-0000-000000000024', true, '[]');
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000024');
select pg_temp.confere((select count(*) from public.projetos) = 3 and (select count(*) from public.clientes) = 2, 'acesso total: vê todos os projetos');
select pg_temp.confere((select count(*) from public.carteiras) = 0, 'orçamentista com acesso total continua sem a carteira');
reset role;

-- Validações da função de administração
select pg_temp.como('00000000-0000-0000-0000-000000000020');
select pg_temp.deve_falhar(format($q$select public.definir_acesso_equipe(%L, '00000000-0000-0000-0000-000000000020', false, '[]')$q$, (select v from ids where k='H')), 'definir acesso do administrador');
select pg_temp.deve_falhar(format($q$select public.definir_acesso_equipe(%L, '00000000-0000-0000-0000-00000000000c', false, '[]')$q$, (select v from ids where k='H')), 'definir acesso de quem não é da empresa');
select pg_temp.deve_falhar(format($q$select public.definir_acesso_equipe(%L, '00000000-0000-0000-0000-000000000021', false, '[{"projeto_id":"%s","papel":"leitura"}]')$q$, (select v from ids where k='H'), (select v from ids where k='projA')), 'liberar projeto de outra empresa');
select pg_temp.deve_falhar(format($q$select public.definir_acesso_equipe(%L, '00000000-0000-0000-0000-000000000021', false, '[{"projeto_id":"%s","papel":"admin"}]')$q$, (select v from ids where k='H'), (select v from ids where k='pH1')), 'papel Administrador dentro do projeto');
reset role;
-- amarração entre empresas no próprio banco: projeto de outra empresa não entra na lista
select pg_temp.confere(pg_temp.erro_de(format($q$insert into public.membros_projetos (empresa_id, usuario_id, projeto_id, papel) values (%L, '00000000-0000-0000-0000-000000000021', %L, 'leitura')$q$, (select v from ids where k='H'), (select v from ids where k='projA'))) is not null, 'amarração: projeto de outra empresa');
-- virar administrador libera tudo; mudar para outro papel não tira o acesso
update public.membros set papel = 'admin' where usuario_id = '00000000-0000-0000-0000-000000000021';
select pg_temp.confere((select acesso_total from public.membros where usuario_id = '00000000-0000-0000-0000-000000000021'), 'promovido a administrador: acesso total');
update public.membros set papel = 'orcamentista', acesso_total = false where usuario_id = '00000000-0000-0000-0000-000000000021';
-- listar_membros informa o acesso
select pg_temp.como('00000000-0000-0000-0000-000000000020');
select pg_temp.confere((select acesso_total from public.listar_membros((select v from ids where k='H')) where email = 'otto@h'), 'listar_membros informa o acesso total');
select pg_temp.confere((select not acesso_total from public.listar_membros((select v from ids where k='H')) where email = 'rita@h'), 'listar_membros informa o acesso restrito');
reset role;

-- Planos sem acesso por projeto (Grátis/Individual): a equipe toda vê tudo e restringir é barrado
update public.empresas set plano = 'individual' where id = (select v from ids where k='H');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000025', 'ivo@h');
delete from public.membros where usuario_id in ('00000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000023', '00000000-0000-0000-0000-000000000024', '00000000-0000-0000-0000-000000000021');
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000025', 'leitura' from ids where k='H';
select pg_temp.confere((select acesso_total from public.membros where usuario_id = '00000000-0000-0000-0000-000000000025'), 'Individual: convidado entra com acesso total');
select pg_temp.como('00000000-0000-0000-0000-000000000020');
select pg_temp.confere(pg_temp.erro_de(format($q$select public.definir_acesso_equipe(%L, '00000000-0000-0000-0000-000000000025', false, '[]')$q$, (select v from ids where k='H'))) like 'LIMITE_PLANO:%', 'Individual: restringir por projeto é barrado');
select public.definir_acesso_equipe((select v from ids where k='H'), '00000000-0000-0000-0000-000000000025', true, '[]');
reset role;

-- 31) Emitir revisão congela câmbio, tributos, fretes, taxas de escalation e datas padrão (revisoes.parametros_congelados)
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update public.moedas set cambio_brl = 5 where projeto_id = (select v from ids where k='projA') and codigo = 'USD';
update public.tributos set aliquota = 0.05 where projeto_id = (select v from ids where k='projA') and nome = 'ISS';
insert into public.escalations (empresa_id, projeto_id, nome, taxa) select (select v from ids where k='A'), (select v from ids where k='projA'), 'Mão de obra', 0.06;
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
insert into ids values ('pxcong', public.criar_px((select v from ids where k='projA'), 'Congela', 'PX Padrão', array['seq'], '', '{}'::jsonb, 'PX-CONG-01'));
update public.pxs set data_base = '2026-01-01', data_gasto = '2027-06-30' where id = (select v from ids where k='pxcong');
select pg_temp.confere((select parametros_congelados is null from public.revisoes where px_id = (select v from ids where k='pxcong') and numero = 0), 'revisão em edição ainda não tem foto dos parâmetros');
select public.emitir_revisao((select v from ids where k='pxcong'), 0);
select pg_temp.confere((select (parametros_congelados -> 'cambio' ->> 'USD')::numeric from public.revisoes where px_id = (select v from ids where k='pxcong') and numero = 0) = 5, 'foto guarda o câmbio do dólar');
select pg_temp.confere((select (t ->> 'aliquota')::numeric from public.revisoes r, jsonb_array_elements(r.parametros_congelados -> 'tributos') t
  where r.px_id = (select v from ids where k='pxcong') and r.numero = 0 and t ->> 'nome' = 'ISS') = 0.05, 'foto guarda a alíquota do ISS');
select pg_temp.confere((select jsonb_array_length(parametros_congelados -> 'tributos') from public.revisoes where px_id = (select v from ids where k='pxcong') and numero = 0)
  = (select count(*) from public.tributos where projeto_id = (select v from ids where k='projA')), 'foto guarda todos os tributos do projeto');
select pg_temp.confere((select (parametros_congelados -> 'escalations' -> 0 ->> 'taxa')::numeric from public.revisoes where px_id = (select v from ids where k='pxcong') and numero = 0) = 0.06, 'foto guarda a taxa de escalation');
select pg_temp.confere((select parametros_congelados -> 'datas' ->> 'gasto' from public.revisoes where px_id = (select v from ids where k='pxcong') and numero = 0) = '2027-06-30', 'foto guarda a data do gasto do Mapa');
select pg_temp.confere((select parametros_congelados is null from public.revisoes where px_id = (select v from ids where k='pxcong') and numero = 1), 'a revisão nova (em edição) não tem foto');
reset role;
-- mudar os parâmetros depois não altera a foto da Rev 0; a Rev 1, emitida depois, guarda os valores novos
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update public.moedas set cambio_brl = 6 where projeto_id = (select v from ids where k='projA') and codigo = 'USD';
update public.tributos set aliquota = 0.09 where projeto_id = (select v from ids where k='projA') and nome = 'ISS';
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
select pg_temp.confere((select (parametros_congelados -> 'cambio' ->> 'USD')::numeric from public.revisoes where px_id = (select v from ids where k='pxcong') and numero = 0) = 5, 'mudar o dólar depois não altera a foto da Rev 0');
select public.emitir_revisao((select v from ids where k='pxcong'), 0);
select pg_temp.confere((select (parametros_congelados -> 'cambio' ->> 'USD')::numeric from public.revisoes where px_id = (select v from ids where k='pxcong') and numero = 1) = 6, 'a Rev 1 guarda o dólar do dia da sua emissão');
select pg_temp.deve_falhar(format($q$update public.revisoes set parametros_congelados = '{}'::jsonb where px_id = %L and numero = 0$q$, (select v from ids where k='pxcong')), 'alterar a foto de uma revisão emitida');
reset role;

-- 32) Fim do plano: somente leitura depois de empresas.plano_fim e avisos de 30, 7 e 1 dia
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000030', 'admin@p'),   -- administrador da empresa P (plano Individual)
  ('00000000-0000-0000-0000-000000000031', 'orc@p');     -- orçamentista da empresa P
select pg_temp.como('00000000-0000-0000-0000-000000000030');
insert into ids values ('P', public.criar_empresa('Empresa P'));
reset role;
update public.empresas set plano = 'individual' where id = (select v from ids where k='P');
select pg_temp.como('00000000-0000-0000-0000-000000000030');
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000031', 'orcamentista' from ids where k='P';
with c as (insert into public.clientes (empresa_id, nome) select v, 'Cliente P' from ids where k='P' returning id) insert into ids select 'cP', id from c;
with p as (insert into public.projetos (empresa_id, cliente_id, nome) select (select v from ids where k='P'), (select v from ids where k='cP'), 'Projeto P' returning id) insert into ids select 'pP', id from p;
insert into ids values ('xP', public.criar_px((select v from ids where k='pP'), 'Mapa P', 'PX Padrão v1', array['seq','desc','qtd','preco']));
insert into ids select 'rP', id from public.revisoes where px_id = (select v from ids where k='xP');
insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, quantidade, preco, pacote, tipo, natureza, moeda)
  select (select v from ids where k='P'), (select v from ids where k='rP'), 1, 1, 'Item P', 1, 100, 'P1', 'C', 'N', 'BRL';
select pg_temp.confere((public.situacao_plano((select v from ids where k='P')) ->> 'somente_leitura')::boolean = false, 'sem plano_fim: não está em somente leitura');
select pg_temp.confere(public.situacao_plano((select v from ids where k='P')) -> 'plano_fim' = 'null'::jsonb, 'sem plano_fim: a situação mostra prazo nulo');
-- o navegador não altera o prazo do plano
select pg_temp.deve_falhar(format($q$update public.empresas set plano_fim = now() - interval '1 day' where id = %L$q$, (select v from ids where k='P')), 'cliente alterar o plano_fim');
reset role;

-- prazo longe: tudo segue editável e ninguém é avisado ainda
update public.empresas set plano_fim = now() + interval '40 days' where id = (select v from ids where k='P');
select pg_temp.como('00000000-0000-0000-0000-000000000030');
insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, quantidade, preco, pacote, tipo, natureza, moeda)
  select (select v from ids where k='P'), (select v from ids where k='rP'), 2, 2, 'Item P2', 1, 50, 'P1', 'C', 'N', 'BRL';
select pg_temp.confere((public.situacao_plano((select v from ids where k='P')) ->> 'somente_leitura')::boolean = false, 'prazo futuro: ainda edita');
select pg_temp.confere((public.situacao_plano((select v from ids where k='P')) ->> 'exclusao_prevista') is not null, 'Individual com prazo: a situação traz a exclusão prevista');
reset role;
select pg_temp.confere((select count(*) from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='P')) = 0, 'com 40 dias de folga ainda não há aviso');

-- 5 dias para o início do somente leitura: sai só o aviso de 7 dias (o menor marco que cobre os dias que faltam)
update public.empresas set plano_fim = now() + interval '5 days' where id = (select v from ids where k='P');
select pg_temp.confere((select count(*) from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='P')) = 1, 'com 5 dias: um aviso pendente');
select pg_temp.confere((select dias from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='P')) = 7 and
  (select tipo from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='P')) = 'leitura', 'com 5 dias o aviso é o de 7 dias, do somente leitura');
select pg_temp.confere((select emails from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='P')) = array['admin@p'], 'o aviso vai para o administrador, não para o orçamentista');
insert into public.avisos_plano (empresa_id, tipo, dias, referencia) select empresa_id, tipo, dias, data_evento from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='P');
select pg_temp.confere((select count(*) from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='P')) = 0, 'aviso registrado não se repete');
-- faltando 1 dia sai o aviso de 1 dia
update public.empresas set plano_fim = now() + interval '1 day' where id = (select v from ids where k='P');
select pg_temp.confere((select dias from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='P') and tipo = 'leitura') = 1, 'com 1 dia sai o aviso de 1 dia');
-- novo prazo = avisos recomeçam (a referência é a data do evento)
update public.empresas set plano_fim = now() + interval '6 days' where id = (select v from ids where k='P');
select pg_temp.confere((select count(*) from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='P') and tipo = 'leitura') = 1, 'em outra data, o mesmo marco avisa de novo');
-- plano Grátis ou sem prazo não recebe aviso
select pg_temp.confere((select count(*) from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='A')) = 0, 'empresa sem prazo não recebe aviso');

-- passou do prazo: somente leitura em todos os caminhos de gravação
update public.empresas set plano_fim = now() - interval '1 day' where id = (select v from ids where k='P');
select pg_temp.como('00000000-0000-0000-0000-000000000030');
select pg_temp.confere((public.situacao_plano((select v from ids where k='P')) ->> 'somente_leitura')::boolean, 'passou do prazo: a situação diz somente leitura');
select pg_temp.confere((select count(*) from public.itens where revisao_id = (select v from ids where k='rP')) = 2, 'somente leitura: continua vendo os dados');
select pg_temp.deve_falhar(format($q$insert into storage.objects (bucket_id, name) values ('biblioteca', '%s/arquivo.xlsx')$q$, (select v from ids where k='P')), 'somente leitura: enviar arquivo para a biblioteca');
select pg_temp.confere(left(coalesce(pg_temp.erro_de(format($q$insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, quantidade, preco, pacote, tipo, natureza, moeda)
  values (%L, %L, 3, 3, 'Novo', 1, 1, 'P1', 'C', 'N', 'BRL')$q$, (select v from ids where k='P'), (select v from ids where k='rP'))), ''), 12) = 'PLANO_ENCERR', 'somente leitura: não insere item (mensagem PLANO_ENCERRADO)');
select pg_temp.deve_falhar(format($q$update public.itens set preco = 999 where revisao_id = %L$q$, (select v from ids where k='rP')), 'somente leitura: alterar item');
select pg_temp.deve_falhar(format($q$delete from public.itens where revisao_id = %L$q$, (select v from ids where k='rP')), 'somente leitura: excluir item');
select pg_temp.deve_falhar(format($q$insert into public.projetos (empresa_id, nome) values (%L, 'Outro')$q$, (select v from ids where k='P')), 'somente leitura: criar projeto');
select pg_temp.deve_falhar(format($q$select public.criar_px(%L, 'Mapa 2', 'PX Padrão v1', array['seq'])$q$, (select v from ids where k='pP')), 'somente leitura: criar Mapa');
select pg_temp.deve_falhar(format($q$select public.emitir_revisao(%L, 100)$q$, (select v from ids where k='xP')), 'somente leitura: emitir revisão');
select pg_temp.deve_falhar(format($q$update public.moedas set cambio_brl = 9 where empresa_id = %L and codigo = 'USD'$q$, (select v from ids where k='P')), 'somente leitura: alterar câmbio');
select pg_temp.deve_falhar(format($q$insert into public.clientes (empresa_id, nome) values (%L, 'Cliente novo')$q$, (select v from ids where k='P')), 'somente leitura: criar cliente');
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000031');
select pg_temp.deve_falhar(format($q$update public.itens set preco = 999 where revisao_id = %L$q$, (select v from ids where k='rP')), 'somente leitura: a pessoa da equipe também não altera');
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000030');
-- a equipe continua organizável
update public.membros set papel = 'leitura' where empresa_id = (select v from ids where k='P') and usuario_id = '00000000-0000-0000-0000-000000000031';
select pg_temp.confere((select papel from public.membros where empresa_id = (select v from ids where k='P') and usuario_id = '00000000-0000-0000-0000-000000000031') = 'leitura', 'somente leitura: o administrador ainda organiza a equipe');
reset role;
-- pedidos do painel/servidor (sem usuário logado) não são barrados: é assim que se exporta, reativa ou exclui
select set_config('request.jwt.claim.sub', '', false);
update public.itens set preco = 100 where revisao_id = (select v from ids where k='rP');
select pg_temp.confere((select count(*) from public.itens where revisao_id = (select v from ids where k='rP') and preco = 100) = 2, 'painel/servidor ainda grava na empresa em somente leitura');
-- avisos da exclusão (Individual): 3 meses depois do início do somente leitura
update public.empresas set plano_fim = now() - interval '2 months 25 days' where id = (select v from ids where k='P');
select pg_temp.confere((select count(*) from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='P') and tipo = 'exclusao') = 1, 'exclusão chegando: um aviso pendente');
select pg_temp.confere((select dias from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='P') and tipo = 'exclusao') = 7, 'faltando uns 5 dias para a exclusão sai o aviso de 7 dias');
select pg_temp.confere((select count(*) from public.empresas_para_exclusao() where empresa_id = (select v from ids where k='P')) = 0, 'ainda dentro dos 3 meses: não entra na lista de exclusão');
update public.empresas set plano_fim = now() - interval '4 months' where id = (select v from ids where k='P');
select pg_temp.confere((select count(*) from public.empresas_para_exclusao() where empresa_id = (select v from ids where k='P')) = 1, 'passou dos 3 meses: entra na lista para exclusão manual');
-- reativação: sem plano_fim a empresa volta a editar
update public.empresas set plano_fim = null where id = (select v from ids where k='P');
select pg_temp.como('00000000-0000-0000-0000-000000000030');
update public.itens set preco = 120 where revisao_id = (select v from ids where k='rP') and seq = 1;
select pg_temp.confere((select preco from public.itens where revisao_id = (select v from ids where k='rP') and seq = 1) = 120, 'reativada: volta a editar');
reset role;
-- o Plano Empresa também respeita o prazo, mas sem exclusão prevista
update public.empresas set plano = 'empresa', usuarios_contratados = 5, plano_fim = now() + interval '20 days' where id = (select v from ids where k='P');
select pg_temp.confere((select tipo from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='P')) = 'leitura' and
  (select count(*) from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='P')) = 1, 'plano Empresa: só aviso do somente leitura, sem aviso de exclusão');
select pg_temp.como('00000000-0000-0000-0000-000000000030');
select pg_temp.confere(public.situacao_plano((select v from ids where k='P')) -> 'exclusao_prevista' = 'null'::jsonb, 'plano Empresa não tem exclusão prevista');
reset role;

-- 33) Escalation E2: data do gasto vinda do Cronograma (pxs.gasto_do_cronograma) congelada na emissão
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
insert into ids values ('pxcr', public.criar_px((select v from ids where k='projA'), 'Cronograma', 'PX Padrão', array['seq'], '', '{}'::jsonb, 'PX-CRON-01'));
select pg_temp.confere((select gasto_do_cronograma is null from public.pxs where id = (select v from ids where k='pxcr')), 'a opção do Cronograma começa desligada');
update public.pxs set gasto_do_cronograma = 'meio' where id = (select v from ids where k='pxcr');
select pg_temp.confere((select gasto_do_cronograma from public.pxs where id = (select v from ids where k='pxcr')) = 'meio', 'liga a opção (meio)');
select pg_temp.deve_falhar(format($q$update public.pxs set gasto_do_cronograma = 'depois' where id = %L$q$, (select v from ids where k='pxcr')), 'ponto inválido do Cronograma');
update public.pxs set data_base = '2026-01-01', data_gasto = '2027-12-31' where id = (select v from ids where k='pxcr');
-- datas inválidas (não é objeto) são recusadas e nada é emitido
select pg_temp.deve_falhar(format($q$select public.emitir_revisao(%L, 0, '["2027-03-15"]'::jsonb)$q$, (select v from ids where k='pxcr')), 'datas do Cronograma que não são um objeto');
select pg_temp.confere((select emitida_em is null from public.revisoes where px_id = (select v from ids where k='pxcr') and numero = 0), 'emissão recusada não emite');
select public.emitir_revisao((select v from ids where k='pxcr'), 0, '{"10": "2027-03-15", "20": "2027-09-01"}'::jsonb);
select pg_temp.confere((select parametros_congelados -> 'datas' -> 'gasto_por_area' ->> '10' from public.revisoes where px_id = (select v from ids where k='pxcr') and numero = 0) = '2027-03-15', 'a foto guarda a data do Cronograma da Área 10');
select pg_temp.confere((select parametros_congelados -> 'datas' -> 'gasto_por_area' ->> '20' from public.revisoes where px_id = (select v from ids where k='pxcr') and numero = 0) = '2027-09-01', 'a foto guarda a data do Cronograma da Área 20');
select pg_temp.confere((select parametros_congelados -> 'datas' ->> 'gasto' from public.revisoes where px_id = (select v from ids where k='pxcr') and numero = 0) = '2027-12-31', 'a data padrão do Mapa continua na foto');
-- chamada antiga (2 argumentos): sem datas do Cronograma na foto
select public.emitir_revisao((select v from ids where k='pxcr'), 0);
select pg_temp.confere((select parametros_congelados -> 'datas' ? 'gasto_por_area' from public.revisoes where px_id = (select v from ids where k='pxcr') and numero = 1) = false, 'sem datas do Cronograma a foto não traz gasto_por_area');
select pg_temp.confere((select count(*) from pg_proc where proname = 'emitir_revisao') = 1, 'só existe uma emitir_revisao (sem sobrecarga ambígua)');
reset role;
-- só quem está logado executa (visitante anônimo não)
select pg_temp.confere(not has_function_privilege('anon', 'public.emitir_revisao(uuid, numeric, jsonb)', 'execute'), 'anônimo não executa emitir_revisao');

-- 34) Escalation E4/E1: taxa por ano e série mensal (escalations.por_ano / serie): validação, cópia e foto da revisão
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
insert into public.escalations (empresa_id, projeto_id, nome, taxa, por_ano, serie)
  select (select v from ids where k='A'), (select v from ids where k='projA'), 'Curva INCC', 0.05,
         '{"2027": 0.06, "2028": 0.04}'::jsonb, '{"2026-01": 0.0045, "2026-02": -0.001}'::jsonb;
select pg_temp.confere((select (por_ano ->> '2027')::numeric from public.escalations where nome = 'Curva INCC') = 0.06, 'guarda a taxa por ano');
select pg_temp.confere((select (serie ->> '2026-02')::numeric from public.escalations where nome = 'Curva INCC') = -0.001, 'guarda a série mensal');
select pg_temp.confere((select count(*) from public.escalations where nome = 'Mão de obra' and por_ano is null and serie is null) = 1, 'taxa antiga segue sem curvas');
select pg_temp.deve_falhar(format($q$update public.escalations set por_ano = '{"27": 0.06}' where id = %L$q$, (select id from public.escalations where nome = 'Curva INCC')), 'ano da taxa por ano precisa ter 4 dígitos');
select pg_temp.deve_falhar(format($q$update public.escalations set por_ano = '{"2027": 9}' where id = %L$q$, (select id from public.escalations where nome = 'Curva INCC')), 'taxa por ano fora do limite');
select pg_temp.deve_falhar(format($q$update public.escalations set serie = '{"2026-13": 0.01}' where id = %L$q$, (select id from public.escalations where nome = 'Curva INCC')), 'mês inválido na série');
select pg_temp.deve_falhar(format($q$update public.escalations set serie = '{"2026-01": 0.9}' where id = %L$q$, (select id from public.escalations where nome = 'Curva INCC')), 'variação mensal fora do limite');
select pg_temp.deve_falhar(format($q$update public.escalations set serie = '[1]' where id = %L$q$, (select id from public.escalations where nome = 'Curva INCC')), 'série que não é objeto');
select pg_temp.deve_falhar(format($q$update public.escalations set serie = '{"2026-01": "x"}' where id = %L$q$, (select id from public.escalations where nome = 'Curva INCC')), 'variação que não é número');
-- cópia item a item (copiar parâmetros) leva as curvas
with x as (insert into public.projetos (empresa_id, cliente_id, nome) values ((select v from ids where k='A'), (select v from ids where k='cliA'), 'Projeto Curvas') returning id) insert into ids select 'projCurva', id from x;
select public.copiar_parametros((select v from ids where k='projCurva'), (select v from ids where k='projA'), array['escalations']);
select pg_temp.confere((select (serie ->> '2026-01')::numeric from public.escalations where nome = 'Curva INCC' and projeto_id = (select v from ids where k='projCurva')) = 0.0045, 'a cópia leva a série mensal');
select pg_temp.confere((select (por_ano ->> '2028')::numeric from public.escalations where nome = 'Curva INCC' and projeto_id = (select v from ids where k='projCurva')) = 0.04, 'a cópia leva a taxa por ano');
-- foto da revisão leva as curvas
insert into ids values ('pxcurva', public.criar_px((select v from ids where k='projA'), 'Curva', 'PX Padrão', array['seq'], '', '{}'::jsonb, 'PX-CURVA-01'));
select public.emitir_revisao((select v from ids where k='pxcurva'), 0);
select pg_temp.confere((select e ->> 'por_ano' is not null and e -> 'serie' ->> '2026-01' = '0.0045' from public.revisoes r, jsonb_array_elements(r.parametros_congelados -> 'escalations') e
                          where r.px_id = (select v from ids where k='pxcurva') and r.numero = 0 and e ->> 'nome' = 'Curva INCC'), 'a foto da revisão guarda as curvas');
reset role;

-- 35) Escalation E7: taxa por insumo da CPU (cpu_insumos.escalation_id): vínculo, cópia por nome e foto da revisão
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
insert into public.cpus (id, empresa_id, projeto_id, nome, unidade)
  values ('cccccccc-0000-0000-0000-0000000000e7', (select v from ids where k='A'), (select v from ids where k='projA'), 'Laje E7', 'm²');
insert into public.cpu_insumos (cpu_id, ordem, tipo, descricao, unidade, coeficiente, preco, moeda, perda, fonte, escalation_id)
  select 'cccccccc-0000-0000-0000-0000000000e7', 0, 'material', 'Cimento', 'sc', 1, 300, 'BRL', 0, '',
         (select id from public.escalations where nome = 'Mão de obra' and projeto_id = (select v from ids where k='projA'));
select pg_temp.confere((select escalation_id is not null from public.cpu_insumos where cpu_id = 'cccccccc-0000-0000-0000-0000000000e7' and descricao = 'Cimento'), 'o insumo guarda a taxa');
-- taxa que não existe: o insumo fica sem taxa (não quebra)
update public.cpu_insumos set escalation_id = gen_random_uuid() where cpu_id = 'cccccccc-0000-0000-0000-0000000000e7';
select pg_temp.confere((select escalation_id is null from public.cpu_insumos where cpu_id = 'cccccccc-0000-0000-0000-0000000000e7' and descricao = 'Cimento'), 'taxa inexistente vira nulo');
update public.cpu_insumos set escalation_id = (select id from public.escalations where nome = 'Mão de obra' and projeto_id = (select v from ids where k='projA')) where cpu_id = 'cccccccc-0000-0000-0000-0000000000e7';
-- copiar para outro projeto: a taxa do insumo vira a taxa de mesmo nome do destino
with x as (insert into public.projetos (empresa_id, cliente_id, nome) values ((select v from ids where k='A'), (select v from ids where k='cliA'), 'Projeto Insumo') returning id) insert into ids select 'projIns', id from x;
select public.copiar_parametros((select v from ids where k='projIns'), (select v from ids where k='projA'), array['escalations', 'cpus']);
select pg_temp.confere((select i.escalation_id = (select id from public.escalations where nome = 'Mão de obra' and projeto_id = (select v from ids where k='projIns'))
                          from public.cpu_insumos i join public.cpus c on c.id = i.cpu_id where c.projeto_id = (select v from ids where k='projIns') and c.nome = 'Laje E7'),
                       'a cópia troca a taxa do insumo pela de mesmo nome do destino');
-- foto da revisão guarda as CPUs usadas pelos itens (com a taxa do insumo)
insert into ids values ('pxe7', public.criar_px((select v from ids where k='projA'), 'Insumo', 'PX Padrão', array['seq'], '', '{}'::jsonb, 'PX-INS-01'));
insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, cpu_id)
  select (select v from ids where k='A'), r.id, 1, 1, 'Laje', 'cccccccc-0000-0000-0000-0000000000e7' from public.revisoes r where r.px_id = (select v from ids where k='pxe7') and r.emitida_em is null;
select public.emitir_revisao((select v from ids where k='pxe7'), 0);
select pg_temp.confere((select parametros_congelados -> 'cpus' -> 0 -> 'insumos' -> 0 ->> 'escalation_id' is not null from public.revisoes where px_id = (select v from ids where k='pxe7') and numero = 0), 'a foto guarda a CPU usada e a taxa do insumo');
select pg_temp.confere((select jsonb_array_length(parametros_congelados -> 'cpus') = 1 from public.revisoes where px_id = (select v from ids where k='pxe7') and numero = 0), 'a foto traz só as CPUs usadas');
select pg_temp.confere((select jsonb_array_length(parametros_congelados -> 'cpus') = 0 from public.revisoes where px_id = (select v from ids where k='pxcurva') and numero = 0), 'revisão sem CPU: foto sem CPUs');
reset role;

-- 36) Escalation E6: câmbio projetado por ano (moedas.cambio_por_ano): validação, cópia e foto da revisão
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
update public.moedas set cambio_brl = 5.00, cambio_por_ano = '{"2027": 5.5, "2028": 6}'::jsonb
 where codigo = 'USD' and projeto_id = (select v from ids where k='projA');
select pg_temp.confere((select (cambio_por_ano ->> '2028')::numeric = 6 from public.moedas where codigo = 'USD' and projeto_id = (select v from ids where k='projA')), 'guarda o câmbio por ano');
select pg_temp.confere((select count(*) from public.moedas where codigo = 'BRL' and cambio_por_ano is null) >= 1, 'moeda sem projeção segue sem câmbio por ano');
select pg_temp.deve_falhar(format($q$update public.moedas set cambio_por_ano = '{"27": 5}' where id = %L$q$, (select id from public.moedas where codigo = 'USD' and projeto_id = (select v from ids where k='projA'))), 'ano com 4 dígitos');
select pg_temp.deve_falhar(format($q$update public.moedas set cambio_por_ano = '{"2027": 0}' where id = %L$q$, (select id from public.moedas where codigo = 'USD' and projeto_id = (select v from ids where k='projA'))), 'câmbio zero');
select pg_temp.deve_falhar(format($q$update public.moedas set cambio_por_ano = '{"2027": -1}' where id = %L$q$, (select id from public.moedas where codigo = 'USD' and projeto_id = (select v from ids where k='projA'))), 'câmbio negativo');
select pg_temp.deve_falhar(format($q$update public.moedas set cambio_por_ano = '{"2027": "x"}' where id = %L$q$, (select id from public.moedas where codigo = 'USD' and projeto_id = (select v from ids where k='projA'))), 'câmbio que não é número');
select pg_temp.deve_falhar(format($q$update public.moedas set cambio_por_ano = '[1]' where id = %L$q$, (select id from public.moedas where codigo = 'USD' and projeto_id = (select v from ids where k='projA'))), 'projeção que não é objeto');
-- cópia item a item leva a projeção
with x as (insert into public.projetos (empresa_id, cliente_id, nome) values ((select v from ids where k='A'), (select v from ids where k='cliA'), 'Projeto Câmbio') returning id) insert into ids select 'projCamb', id from x;
select public.copiar_parametros((select v from ids where k='projCamb'), (select v from ids where k='projA'), array['moedas']);
select pg_temp.confere((select (cambio_por_ano ->> '2027')::numeric = 5.5 from public.moedas where codigo = 'USD' and projeto_id = (select v from ids where k='projCamb')), 'a cópia leva o câmbio por ano');
-- foto da revisão leva a projeção
insert into ids values ('pxcamb', public.criar_px((select v from ids where k='projA'), 'Câmbio', 'PX Padrão', array['seq'], '', '{}'::jsonb, 'PX-CAMB-01'));
select public.emitir_revisao((select v from ids where k='pxcamb'), 0);
select pg_temp.confere((select m -> 'cambio_por_ano' ->> '2028' = '6' from public.revisoes r, jsonb_array_elements(r.parametros_congelados -> 'moedas') m
                          where r.px_id = (select v from ids where k='pxcamb') and r.numero = 0 and m ->> 'codigo' = 'USD'), 'a foto da revisão guarda o câmbio por ano');
-- a coluna Efeito cambial entra no modelo Mapa Padrão, logo antes do Total com escalation
select pg_temp.confere((select array_position(colunas, 'camv') = array_position(colunas, 'totesc') - 1 from public.modelos where empresa_id is null and nome = 'Mapa Padrão'), 'o modelo Mapa Padrão tem a coluna Efeito cambial antes do total com escalation');
reset role;

-- 37) Empresas vencidas (migração 56): a lista de vencidas é só do servidor, a empresa vencida NÃO é apagada sozinha
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000040', 'admin@q');   -- administrador da empresa Q (só ela): a conta fica órfã
-- o orçamentista da empresa P (…31) também entra na Q: a conta dele continua, porque ainda tem a P
select pg_temp.como('00000000-0000-0000-0000-000000000040');
insert into ids values ('Q', public.criar_empresa('Empresa Q'));
reset role;
update public.empresas set plano = 'individual' where id = (select v from ids where k='Q');
select pg_temp.como('00000000-0000-0000-0000-000000000040');
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000031', 'orcamentista' from ids where k='Q';
with c as (insert into public.clientes (empresa_id, nome) select v, 'Cliente Q' from ids where k='Q' returning id) insert into ids select 'cQ', id from c;
with p as (insert into public.projetos (empresa_id, cliente_id, nome) select (select v from ids where k='Q'), (select v from ids where k='cQ'), 'Projeto Q' returning id) insert into ids select 'pQ', id from p;
insert into ids values ('xQ', public.criar_px((select v from ids where k='pQ'), 'Mapa Q', 'PX Padrão v1', array['seq','desc','qtd','preco']));
insert into ids select 'rQ', id from public.revisoes where px_id = (select v from ids where k='xQ');
insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, quantidade, preco, pacote, tipo, natureza, moeda)
  select (select v from ids where k='Q'), (select v from ids where k='rQ'), 1, 1, 'Item Q', 1, 100, 'Q1', 'C', 'N', 'BRL';
select public.emitir_revisao((select v from ids where k='xQ'), 0);            -- revisão emitida: a exclusão em cascata também tem de passar por ela
reset role;
insert into storage.objects (bucket_id, name) select 'biblioteca', v || '/arquivo.xlsx' from ids where k='Q';
insert into storage.objects (bucket_id, name) select 'biblioteca', v || '/outro.xlsx' from ids where k='P';

-- Q com plano em dia: ativa, fora da lista de vencidas
update public.empresas set plano_fim = now() + interval '30 days' where id = (select v from ids where k='Q');
select pg_temp.confere((select public.situacao_empresa(e) from public.empresas e where e.id = (select v from ids where k='Q')) = 'ativas', 'plano em dia: a empresa é ativa');
select pg_temp.confere((select count(*) from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='Q')) = 0, 'plano em dia: fora da lista de vencidas');
-- plano terminado (há 3 meses e 3 dias): entra na lista, com quantos dias faz e, no Individual, a data do fim do prazo de 3 meses
update public.empresas set plano_fim = now() - interval '3 months 3 days' where id = (select v from ids where k='Q');
select pg_temp.confere((select public.situacao_empresa(e) from public.empresas e where e.id = (select v from ids where k='Q')) = 'vencidas', 'plano terminado: a empresa é vencida');
select pg_temp.confere((select count(*) from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='Q')) = 1, 'plano terminado: entra na lista de vencidas, mesmo sem aviso nenhum');
select pg_temp.confere((select dias_vencida from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='Q')) >= 90
  and (select vencida_desde from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='Q')) = (select (plano_fim at time zone 'America/Sao_Paulo')::date from public.empresas where id = (select v from ids where k='Q')), 'a lista diz há quantos dias o plano terminou e desde quando');
select pg_temp.confere((select exclusao_prevista from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='Q'))
  = (select ((plano_fim + interval '3 months') at time zone 'America/Sao_Paulo')::date from public.empresas where id = (select v from ids where k='Q')), 'Individual: traz o fim do prazo de 3 meses em somente leitura');
select pg_temp.confere((select avisos_enviados from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='Q')) = 0, 'sem aviso enviado: conta 0');
insert into public.avisos_plano (empresa_id, tipo, dias, referencia, enviado_em)
  select v, 'exclusao', 1, ((plano_fim + interval '3 months') at time zone 'America/Sao_Paulo')::date, now() - interval '5 days' from ids, public.empresas e where k='Q' and e.id = v;
select pg_temp.confere((select avisos_enviados from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='Q')) = 1, 'a lista conta os avisos enviados');
-- plano Empresa também fica vencido (e não tem fim de prazo de exclusão); sem data de fim, nunca vence
update public.empresas set plano = 'empresa' where id = (select v from ids where k='Q');
select pg_temp.confere((select count(*) from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='Q')) = 1
  and (select exclusao_prevista from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='Q')) is null, 'plano Empresa vencido também entra na lista, sem data de exclusão');
update public.empresas set plano = 'ilimitado', plano_fim = null where id = (select v from ids where k='Q');
select pg_temp.confere((select count(*) from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='Q')) = 0, 'sem data de fim do plano: nunca vence');
update public.empresas set plano = 'individual', plano_fim = now() - interval '3 months 3 days' where id = (select v from ids where k='Q');
-- empresa movida para Excluídas sai da lista (já foi decidida); ao restaurar, volta
update public.empresas set excluida_em = now() where id = (select v from ids where k='Q');
select pg_temp.confere((select public.situacao_empresa(e) from public.empresas e where e.id = (select v from ids where k='Q')) = 'excluidas'
  and (select count(*) from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='Q')) = 0, 'excluída: sai da lista de vencidas');
update public.empresas set excluida_em = null where id = (select v from ids where k='Q');
select pg_temp.confere((select count(*) from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='Q')) = 1, 'restaurada: volta para a lista de vencidas');
-- renovou: sai da lista na hora
update public.empresas set plano_fim = now() + interval '12 months' where id = (select v from ids where k='Q');
select pg_temp.confere((select count(*) from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='Q')) = 0, 'renovou o plano: sai da lista de vencidas');
update public.empresas set plano_fim = now() - interval '3 months 3 days' where id = (select v from ids where k='Q');
-- outra empresa: só entra se o plano dela já terminou
select pg_temp.confere((select count(*) from public.empresas_vencidas_aguardando() where empresa_id = (select v from ids where k='P'))
  = (select count(*) from public.empresas where id = (select v from ids where k='P') and plano_fim <= now()), 'outra empresa só entra se o plano dela terminou');
-- a lista é só do servidor: nem o administrador da empresa chama
select pg_temp.como('00000000-0000-0000-0000-000000000040');
select pg_temp.deve_falhar('select * from public.empresas_vencidas_aguardando()', 'cliente consultar a lista de vencidas');
select pg_temp.deve_falhar(format($q$select public.situacao_empresa(e) from public.empresas e where e.id = %L$q$, (select v from ids where k='Q')), 'cliente chamar a situação da empresa');
select pg_temp.deve_falhar('select * from public.exclusoes_plano', 'cliente ler as exclusões registradas');
reset role;
-- NADA É APAGADO SOZINHO: as funções da exclusão automática não existem mais, e a empresa vencida segue inteira
select pg_temp.confere(to_regprocedure('public.excluir_empresa_vencida(uuid, integer)') is null
  and to_regprocedure('public.empresas_vencidas_para_exclusao()') is null, 'as funções da exclusão automática foram removidas');
select pg_temp.confere((select count(*) from public.empresas where id = (select v from ids where k='Q')) = 1
  and (select count(*) from public.projetos where empresa_id = (select v from ids where k='Q')) = 1
  and (select count(*) from storage.objects where bucket_id = 'biblioteca' and name like (select v from ids where k='Q') || '/%') = 1, 'a empresa vencida segue inteira (dados e arquivos)');
-- a empresa Q fica vencida e com os dados, para o teste de "Apagar de vez" (bloco 47b, depois que o operador existe)

-- 38) Registro de acessos (Marco Civil, art. 15): fechado a clientes; o servidor grava; 6 meses e depois a limpeza apaga
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.deve_falhar('select * from public.registros_acesso', 'cliente ler os registros de acesso');
select pg_temp.deve_falhar($q$insert into public.registros_acesso (usuario_id, ip) values ('00000000-0000-0000-0000-00000000000a', '1.2.3.4')$q$, 'cliente gravar um registro de acesso');
select pg_temp.deve_falhar('select public.limpar_registros_acesso()', 'cliente chamar a limpeza dos registros de acesso');
reset role;
set role service_role;
insert into public.registros_acesso (usuario_id, ip, agente) values ('00000000-0000-0000-0000-00000000000a', '200.1.2.3', 'teste');
insert into public.registros_acesso (usuario_id, ip, criado_em) values ('00000000-0000-0000-0000-00000000000a', '200.1.2.4', now() - interval '5 months 25 days');
insert into public.registros_acesso (usuario_id, ip, criado_em) values ('00000000-0000-0000-0000-00000000000a', '200.1.2.5', now() - interval '6 months 1 day');
select pg_temp.confere((select count(*) from public.registros_acesso where usuario_id = '00000000-0000-0000-0000-00000000000a') = 3, 'o servidor grava e lê os registros de acesso');
select pg_temp.confere(public.limpar_registros_acesso() = 1, 'a limpeza apaga só o que passou de 6 meses');
select pg_temp.confere((select count(*) from public.registros_acesso where usuario_id = '00000000-0000-0000-0000-00000000000a') = 2, 'o registro de 5 meses e 25 dias fica');
reset role;
-- o registro sobrevive à exclusão da conta pelo prazo legal (sem chave estrangeira)
delete from public.registros_acesso;

-- 39) Pedidos de contato do site: guardados por 30 dias; a limpeza só roda no servidor
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.deve_falhar('select public.limpar_contatos_comerciais()', 'cliente chamar a limpeza dos contatos do site');
reset role;
set role service_role;
insert into public.contatos_comerciais (nome, email, interesse, criado_em) values ('Contato novo', 'novo@exemplo.com.br', 'outro', now() - interval '29 days');
insert into public.contatos_comerciais (nome, email, interesse, criado_em) values ('Contato antigo', 'antigo@exemplo.com.br', 'outro', now() - interval '31 days');
select pg_temp.confere(public.limpar_contatos_comerciais() = 1, 'a limpeza apaga só o contato com mais de 30 dias');
select pg_temp.confere((select count(*) from public.contatos_comerciais where email = 'novo@exemplo.com.br') = 1
  and (select count(*) from public.contatos_comerciais where email = 'antigo@exemplo.com.br') = 0, 'o contato de 29 dias fica e o de 31 dias sai');
delete from public.contatos_comerciais where email in ('novo@exemplo.com.br', 'antigo@exemplo.com.br');
reset role;

-- 40) Plano Grátis inativo: aviso aos 23 dias sem acesso (a exclusão deixou de ser automática); qualquer acesso reinicia a contagem
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000050', 'gratis-r@exemplo'),
  ('00000000-0000-0000-0000-000000000051', 'gratis-s@exemplo');
select pg_temp.como('00000000-0000-0000-0000-000000000050');
insert into ids values ('R', public.criar_empresa('Empresa Grátis R'));
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000051');
insert into ids values ('S', public.criar_empresa('Empresa Grátis S'));
reset role;
select pg_temp.confere((select plano from public.empresas where id = (select v from ids where k='R')) = 'gratis', 'a empresa nova nasce no plano Grátis');
-- clientes não chamam nenhuma das funções
select pg_temp.como('00000000-0000-0000-0000-000000000050');
select pg_temp.deve_falhar('select public.ultimo_acesso_empresa(gen_random_uuid())', 'cliente consultar o último acesso');
select pg_temp.deve_falhar('select * from public.avisos_inatividade_pendentes()', 'cliente listar os avisos de inatividade');
reset role;
-- R: último login há 10 dias; S: há 24 dias (as duas empresas existem há 60 dias)
update public.empresas set criado_em = now() - interval '60 days' where id in ((select v from ids where k='R'), (select v from ids where k='S'));
update auth.users set last_sign_in_at = now() - interval '10 days' where id = '00000000-0000-0000-0000-000000000050';
update auth.users set last_sign_in_at = now() - interval '24 days' where id = '00000000-0000-0000-0000-000000000051';
select pg_temp.confere((select count(*) from public.avisos_inatividade_pendentes() where empresa_id = (select v from ids where k='R')) = 0, '10 dias sem acesso: sem aviso');
select pg_temp.confere((select count(*) from public.avisos_inatividade_pendentes() where empresa_id = (select v from ids where k='S')
   and tipo = 'inatividade' and dias = 7 and dias_sem_acesso = 24 and dias_restantes = 7 and emails = array['gratis-s@exemplo']) = 1,
   '24 dias sem acesso: aviso pendente com 7 dias de folga, para o administrador');
-- aviso enviado: some da lista de pendentes; ainda não pode excluir
insert into public.avisos_plano (empresa_id, tipo, dias, referencia)
  select v, 'inatividade', 7, (public.ultimo_acesso_empresa(v) at time zone 'America/Sao_Paulo')::date from ids where k='S';
select pg_temp.confere((select count(*) from public.avisos_inatividade_pendentes() where empresa_id = (select v from ids where k='S')) = 0, 'avisada: não repete o aviso');
-- 40 dias sem acesso, aviso enviado há 3 dias: precisa de 7 dias de aviso, então ainda não
update auth.users set last_sign_in_at = now() - interval '40 days' where id = '00000000-0000-0000-0000-000000000051';
update public.empresas set criado_em = now() - interval '60 days' where id = (select v from ids where k='S');
delete from public.avisos_plano where empresa_id = (select v from ids where k='S');
insert into public.avisos_plano (empresa_id, tipo, dias, referencia, enviado_em)
  select v, 'inatividade', 7, (public.ultimo_acesso_empresa(v) at time zone 'America/Sao_Paulo')::date, now() - interval '3 days' from ids where k='S';
-- acessar de novo cancela: registro de acesso recente muda o último acesso, e o aviso antigo deixa de valer
insert into public.registros_acesso (usuario_id, ip) values ('00000000-0000-0000-0000-000000000051', '200.1.2.9');
select pg_temp.confere((select count(*) from public.avisos_inatividade_pendentes() where empresa_id = (select v from ids where k='S')) = 0, 'acesso recente: sem aviso');
delete from public.registros_acesso where usuario_id = '00000000-0000-0000-0000-000000000051';
-- sessão renovada também conta como acesso
insert into auth.sessions (user_id, created_at, refreshed_at) values ('00000000-0000-0000-0000-000000000051', now() - interval '40 days', (now() - interval '1 day') at time zone 'UTC');
select pg_temp.confere((select count(*) from public.avisos_inatividade_pendentes() where empresa_id = (select v from ids where k='S')) = 0, 'sessão renovada ontem: conta como acesso');
delete from auth.sessions where user_id = '00000000-0000-0000-0000-000000000051';
-- aviso enviado há 8 dias e 40 dias sem acesso: entra e é excluída
insert into public.empresas (id, nome, plano) values ('00000000-0000-0000-0000-0000000000f1', 'Empresa ilimitada', 'ilimitado');
select pg_temp.confere((select count(*) from public.avisos_inatividade_pendentes() where empresa_id = '00000000-0000-0000-0000-0000000000f1') = 0, 'plano ilimitado nunca entra');
delete from public.empresas where id = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.confere((select count(*) from public.empresas where id = (select v from ids where k='R')) = 1, 'a outra empresa Grátis não foi tocada');

-- 41) Endurecimento (migração 20261214112002): visitantes não executam as funções auxiliares; usuários logados sim; search_path fixo
select pg_temp.confere(not has_function_privilege('anon', 'public.eh_membro_total(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.listar_membros(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.limite_projetos()', 'execute')
  and not has_function_privilege('anon', 'public.projeto_dono()', 'execute'), 'anônimo não executa as funções auxiliares');
select pg_temp.confere(has_function_privilege('authenticated', 'public.eh_membro_total(uuid)', 'execute')
  and has_function_privilege('service_role', 'public.limite_projetos()', 'execute'), 'usuário logado e servidor continuam executando');
select pg_temp.confere((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('eh_admin', 'pode_editar', 'pode_ver_projeto', 'checa_mesma_empresa', 'protege_revisao', 'checa_cronograma')
     and coalesce(p.proconfig::text, '') like '%search_path=public%') = 6, 'search_path fixo nas funções endurecidas');

-- 42) Privilégios mínimos (migração 20261215000039): visitante sem acesso a nenhuma tabela; usuário logado sem TRUNCATE/REFERENCES/TRIGGER;
--     o que o sistema usa continua funcionando; tabelas novas já nascem assim
select pg_temp.confere((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and (has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate, references, trigger')
          or has_any_column_privilege('anon', c.oid, 'select, insert, update, references'))) = 0, 'anônimo não tem privilégio em nenhuma tabela');
select pg_temp.confere((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and has_table_privilege('authenticated', c.oid, 'truncate, references, trigger')) = 0, 'usuário logado não tem TRUNCATE, REFERENCES nem TRIGGER');
select pg_temp.confere(has_table_privilege('authenticated', 'public.projetos', 'select, insert, update, delete')
  and has_table_privilege('authenticated', 'public.itens', 'select, insert, update, delete')
  and has_table_privilege('authenticated', 'public.limites_plano', 'select')
  and has_table_privilege('authenticated', 'public.membros_projetos', 'select')
  and has_column_privilege('authenticated', 'public.empresas', 'nome', 'update')
  and has_column_privilege('authenticated', 'public.empresas', 'padrao_codigo', 'update'), 'usuário logado continua lendo e gravando o que o sistema usa');
select pg_temp.confere(has_table_privilege('service_role', 'public.contatos_comerciais', 'select, insert')
  and has_table_privilege('service_role', 'public.registros_acesso', 'select, insert, delete')
  and has_table_privilege('service_role', 'public.avisos_plano', 'select, insert')
  and has_table_privilege('service_role', 'public.exclusoes_plano', 'select, insert'), 'o servidor (service_role) continua com acesso às tabelas internas');
select pg_temp.confere(not has_sequence_privilege('anon', 'public.registros_acesso_id_seq', 'usage, select, update')
  and not has_sequence_privilege('authenticated', 'public.registros_acesso_id_seq', 'usage, select, update')
  and has_sequence_privilege('service_role', 'public.registros_acesso_id_seq', 'usage'), 'sequência do registro de acessos: só o servidor');
-- tabela nova (como as próximas migrações vão criar): já nasce sem acesso para o visitante e sem TRUNCATE para o usuário logado
create table public.zz_tabela_nova (id int);
select pg_temp.confere(not has_table_privilege('anon', 'public.zz_tabela_nova', 'select, insert, update, delete, truncate, references, trigger'), 'tabela nova: visitante sem acesso');
select pg_temp.confere(has_table_privilege('authenticated', 'public.zz_tabela_nova', 'select, insert, update, delete')
  and not has_table_privilege('authenticated', 'public.zz_tabela_nova', 'truncate, references, trigger'), 'tabela nova: usuário logado só lê e grava (RLS decide as linhas)');
drop table public.zz_tabela_nova;


-- 43) Privilégios mínimos nas funções (migração 20261216000040): visitante e PUBLIC não executam nada; gatilhos não são chamáveis por
--     usuário logado; o que o app e as políticas usam continua; funções novas já nascem assim
select pg_temp.confere((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' and has_function_privilege('anon', p.oid, 'execute')) = 0, 'anônimo não executa nenhuma função do sistema');
select pg_temp.confere((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
   where n.nspname = 'public' and p.prokind = 'f' and a.grantee = 0 and a.privilege_type = 'EXECUTE') = 0, 'nenhuma função do sistema é executável por PUBLIC');
select pg_temp.confere((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' and p.prorettype = 'trigger'::regtype
     and has_function_privilege('authenticated', p.oid, 'execute')) = 0, 'usuário logado não executa funções de gatilho');
select pg_temp.confere((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('criar_empresa', 'copiar_parametros', 'criar_px', 'definir_acesso_equipe',
         'emitir_revisao', 'listar_membros', 'situacao_plano', 'eh_membro', 'eh_admin', 'pode_editar', 'pode_ver_projeto', 'pode_editar_projeto',
         'pode_ver_carteira', 'pode_ver_cliente', 'pode_ver_cpu', 'pode_editar_cpu', 'papel_no_projeto', 'tem_papel', 'proximo_px_seq',
         'proximo_px_previsto', 'projeto_do_px', 'projeto_da_revisao', 'empresa_somente_leitura')
     and has_function_privilege('authenticated', p.oid, 'execute')) = 23, 'usuário logado continua executando as 23 funções que o app e as políticas usam');
select pg_temp.confere(not has_function_privilege('authenticated', 'public.conta_por_email(text)', 'execute')
  and not has_function_privilege('authenticated', 'public.empresas_vencidas_aguardando()', 'execute')
  and not has_function_privilege('authenticated', 'public.situacao_empresa(public.empresas)', 'execute')
  and not has_function_privilege('authenticated', 'public.avisos_plano_pendentes()', 'execute')
  and not has_function_privilege('authenticated', 'public.limites_da_empresa(uuid)', 'execute'), 'funções só do servidor continuam fechadas para usuário logado');
select pg_temp.confere(has_function_privilege('service_role', 'public.avisos_plano_pendentes()', 'execute')
  and has_function_privilege('service_role', 'public.empresas_vencidas_aguardando()', 'execute')
  and has_function_privilege('service_role', 'public.pode_ver_projeto(uuid)', 'execute'), 'o servidor (service_role) continua executando');
-- função nova (como as próximas migrações vão criar): sem acesso para visitante e PUBLIC; usuário logado e servidor executam
create function public.zz_funcao_nova() returns int language sql as $$ select 1 $$;
select pg_temp.confere(not has_function_privilege('anon', 'public.zz_funcao_nova()', 'execute')
  and not exists (select 1 from pg_proc p cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                   where p.proname = 'zz_funcao_nova' and a.grantee = 0), 'função nova: visitante e PUBLIC sem acesso');
select pg_temp.confere(has_function_privilege('authenticated', 'public.zz_funcao_nova()', 'execute')
  and has_function_privilege('service_role', 'public.zz_funcao_nova()', 'execute'), 'função nova: usuário logado e servidor executam');
drop function public.zz_funcao_nova();

-- 44) Desempenho (migração 20261216000041): toda chave estrangeira tem índice; a política mp_ler usa (select auth.uid())
select pg_temp.confere((select count(*) from pg_constraint c
   where c.contype = 'f' and c.connamespace = 'public'::regnamespace
     and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] = c.conkey)) = 0,
  'toda chave estrangeira do esquema public tem índice');
select pg_temp.confere((select qual from pg_policies where schemaname = 'public' and tablename = 'membros_projetos' and policyname = 'mp_ler') ~ 'SELECT auth\.uid\(\)',
  'mp_ler calcula auth.uid() uma vez por consulta');

-- 45) Usuário mestre (migração 20261216000042): enxerga e edita tudo em todas as empresas sem ser membro; ninguém mais vira mestre
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000fa', 'mestre@x');   -- não é membro de nenhuma empresa
insert into public.administradores_plataforma (usuario_id) values ('00000000-0000-0000-0000-0000000000fa');
-- a tabela é fechada para a aplicação
select pg_temp.confere(not has_table_privilege('anon', 'public.administradores_plataforma', 'select')
  and not has_table_privilege('authenticated', 'public.administradores_plataforma', 'select')
  and not has_table_privilege('authenticated', 'public.administradores_plataforma', 'insert')
  and has_table_privilege('service_role', 'public.administradores_plataforma', 'select'), 'tabela de mestres: só o servidor lê; ninguém da aplicação lê ou grava');
select pg_temp.confere(not has_function_privilege('anon', 'public.eh_operador()', 'execute') and has_function_privilege('authenticated', 'public.eh_operador()', 'execute'),
  'eh_operador: visitante não executa; usuário logado sim');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.confere(public.eh_operador() = false, 'Alice (admin da A) não é mestre');
select pg_temp.deve_falhar($q$insert into public.administradores_plataforma (usuario_id) values ('00000000-0000-0000-0000-00000000000a')$q$, 'Alice se tornar mestre');
select pg_temp.deve_falhar($q$select * from public.administradores_plataforma$q$, 'Alice ler a tabela de mestres');
reset role;
-- o mestre vê tudo e tem papel de administrador, mesmo sem ser membro
insert into public.clientes (empresa_id, nome) select v, 'Cliente secreto P' from ids where k='P';
select pg_temp.confere((select count(*) from public.membros where usuario_id = '00000000-0000-0000-0000-0000000000fa') = 0, 'o mestre do teste não é membro de nenhuma empresa');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere(public.eh_operador(), 'mestre é mestre');
select pg_temp.confere((select count(*) from public.empresas where id in ((select v from ids where k='A'), (select v from ids where k='P'))) = 2, 'mestre vê a empresa A e a P (sem ser membro de nenhuma)');
select pg_temp.confere((select count(*) from public.clientes where nome = 'Cliente secreto P') = 1, 'mestre vê o cliente da empresa P');
select pg_temp.confere((select count(*) from public.projetos where id = (select v from ids where k='projA')) = 1, 'mestre vê o projeto da A');
select pg_temp.confere((select count(*) from public.itens where empresa_id = (select v from ids where k='A')) >= 2, 'mestre vê os itens da A');
select pg_temp.confere(public.eh_admin((select v from ids where k='A')) and public.pode_editar((select v from ids where k='P')) and public.pode_ver_carteira((select v from ids where k='A')),
  'mestre vale como administrador com acesso total em qualquer empresa');
select pg_temp.confere(public.papel_no_projeto((select v from ids where k='projA')) = 'admin', 'mestre é administrador de qualquer projeto');
select pg_temp.confere(public.papel_no_projeto('00000000-0000-0000-0000-00000000dead') is null, 'projeto inexistente continua sem papel');
select pg_temp.confere((select count(*) from public.listar_membros((select v from ids where k='P'))) >= 1, 'mestre lista a equipe de qualquer empresa');
select pg_temp.confere((public.situacao_plano((select v from ids where k='P')) ->> 'plano') is not null, 'mestre lê a situação do plano de qualquer empresa');
-- edita: cliente (cria, altera, exclui) e nome da empresa
insert into public.clientes (empresa_id, nome) select v, 'Cliente do mestre' from ids where k='P';
update public.clientes set nome = 'Cliente do mestre 2' where nome = 'Cliente do mestre';
select pg_temp.confere((select count(*) from public.clientes where nome = 'Cliente do mestre 2') = 1, 'mestre cria e altera cliente em empresa alheia');
delete from public.clientes where nome = 'Cliente do mestre 2';
update public.empresas set nome = 'Empresa P (mestre)' where id = (select v from ids where k='P');
select pg_temp.confere((select nome from public.empresas where id = (select v from ids where k='P')) = 'Empresa P (mestre)', 'mestre altera a empresa');
-- a revisão emitida continua imutável, até para o mestre
create temp table item_emitido as
  select i.id from public.itens i join public.revisoes r on r.id = i.revisao_id where r.emitida_em is not null and not i.titulo limit 1;
grant select on item_emitido to authenticated;
select pg_temp.confere((select count(*) from item_emitido) = 1, 'existe um item de revisão emitida para o teste do mestre');
select pg_temp.deve_falhar(format($q$update public.itens set quantidade = 99 where id = %L$q$, (select id from item_emitido)), 'mestre editar item de revisão emitida');
reset role;
update public.empresas set nome = 'Empresa P' where id = (select v from ids where k='P');
-- os outros usuários continuam isolados
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.confere((select count(*) from public.clientes where empresa_id = (select v from ids where k='A')) = 0, 'Bob continua sem ver a empresa A com um mestre existindo');
select pg_temp.confere(public.eh_admin((select v from ids where k='A')) = false, 'Bob continua sem ser admin da A');
reset role;
-- fim do plano: a empresa vira somente leitura para a equipe, mas não para o mestre
update public.empresas set plano_fim = now() - interval '1 day' where id = (select v from ids where k='A');
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
select pg_temp.confere((public.situacao_plano((select v from ids where k='A')) ->> 'somente_leitura')::boolean, 'plano encerrado: a equipe vê somente leitura');
select pg_temp.deve_falhar(format($q$insert into public.clientes (empresa_id, nome) values (%L, 'bloqueado')$q$, (select v from ids where k='A')), 'plano encerrado: orçamentista gravar');
reset role;
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere((public.situacao_plano((select v from ids where k='A')) ->> 'somente_leitura')::boolean = false, 'plano encerrado: o mestre não fica em somente leitura');
insert into public.clientes (empresa_id, nome) select v, 'Cliente do mestre (plano encerrado)' from ids where k='A';
select pg_temp.confere((select count(*) from public.clientes where nome = 'Cliente do mestre (plano encerrado)') = 1, 'plano encerrado: o mestre grava');
reset role;
delete from public.clientes where nome = 'Cliente do mestre (plano encerrado)';
update public.empresas set plano_fim = null where id = (select v from ids where k='A');

-- 46) Painel da plataforma (migração 20261216000043): lista as empresas em cards e exclui projetos, clientes e empresas inteiras. Só o operador.
reset role;
select pg_temp.confere(not has_function_privilege('anon', 'public.painel_empresas(text,text,text,integer,integer)', 'execute')
  and has_function_privilege('authenticated', 'public.painel_empresas(text,text,text,integer,integer)', 'execute'), 'painel_empresas: visitante não executa; usuário logado sim');
select pg_temp.confere(not has_function_privilege('anon', 'public.excluir_empresa(uuid,boolean)', 'execute')
  and has_function_privilege('authenticated', 'public.excluir_empresa(uuid,boolean)', 'execute'), 'excluir_empresa: visitante não executa; usuário logado sim');
select pg_temp.confere(not has_function_privilege('anon', 'public.restaurar_empresa(uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.restaurar_empresa(uuid)', 'execute'), 'restaurar_empresa: visitante não executa; usuário logado sim');
select pg_temp.confere(to_regprocedure('public.excluir_empresa_inteira(uuid)') is null, 'a função antiga que apagava qualquer empresa não existe mais');
-- quem não é operador não lista nem apaga nada (nem o administrador de uma empresa)
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.deve_falhar($q$select public.painel_empresas()$q$, 'Alice listar o painel');
select pg_temp.deve_falhar(format($q$select public.excluir_empresa(%L)$q$, (select v from ids where k='A')), 'Alice excluir a própria empresa pela função do painel');
select pg_temp.deve_falhar(format($q$select public.excluir_empresa(%L, true)$q$, (select v from ids where k='A')), 'Alice apagar de vez a própria empresa pela função do painel');
select pg_temp.deve_falhar(format($q$select public.restaurar_empresa(%L)$q$, (select v from ids where k='A')), 'Alice restaurar empresa');
reset role;
select pg_temp.confere((select count(*) from public.empresas where id = (select v from ids where k='A')) = 1, 'a empresa A continua existindo');
-- o operador lê o painel: totais, uma página, plano, uso e responsável
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere((public.painel_empresas() ->> 'total_empresas')::int + (public.painel_empresas() ->> 'total_vencidas')::int + (public.painel_empresas() ->> 'total_excluidas')::int = (select count(*) from public.empresas), 'painel: ativas + vencidas + excluídas = todas as empresas');
select pg_temp.confere((public.painel_empresas() ->> 'total')::int = (public.painel_empresas() ->> 'total_empresas')::int, 'painel: sem filtro, a lista é a aba Ativas');
select pg_temp.confere((select count(*) from jsonb_array_elements(public.painel_empresas() -> 'itens') x where x ->> 'id' = (select v::text from ids where k='A')) = 1, 'painel: a empresa A está nos cards');
select pg_temp.confere((select (x ->> 'projetos')::int from jsonb_array_elements(public.painel_empresas() -> 'itens') x where x ->> 'id' = (select v::text from ids where k='A')) >= 1, 'painel: conta os projetos da empresa A');
select pg_temp.confere((select x ->> 'responsavel' from jsonb_array_elements(public.painel_empresas() -> 'itens') x where x ->> 'id' = (select v::text from ids where k='A')) = 'alice@a', 'painel: responsável = quem criou a empresa');
select pg_temp.confere((select x ->> 'plano_nome' from jsonb_array_elements(public.painel_empresas() -> 'itens') x where x ->> 'id' = (select v::text from ids where k='A')) is not null, 'painel: traz o nome do plano');
select pg_temp.confere((public.painel_empresas() -> 'por_plano') is not null and (select sum(value::int) from jsonb_each_text(public.painel_empresas() -> 'por_plano')) = (public.painel_empresas() ->> 'total_empresas')::int, 'painel: por_plano soma as empresas da aba aberta');
-- busca por nome (sem curinga) e por e-mail do responsável, filtro de plano, paginação
select pg_temp.confere((public.painel_empresas(busca => 'alice@a') ->> 'total')::int >= 1, 'painel: busca pelo e-mail do responsável');
select pg_temp.confere((public.painel_empresas(busca => '%') ->> 'total')::int = 0, 'painel: % não vira curinga');
select pg_temp.confere((public.painel_empresas(busca => 'empresa a') ->> 'total')::int >= 1, 'painel: busca pelo nome sem diferenciar maiúsculas');
select pg_temp.confere((public.painel_empresas(filtro_plano => 'plano-que-nao-existe') ->> 'total')::int = 0, 'painel: filtro de plano sem resultado');
select pg_temp.confere(jsonb_array_length(public.painel_empresas(limite => 1) -> 'itens') = 1 and (public.painel_empresas(limite => 1) ->> 'total')::int >= 2, 'painel: limite de 1 card por página');
select pg_temp.confere(jsonb_array_length(public.painel_empresas(limite => 1, deslocamento => 100000) -> 'itens') = 0, 'painel: página além do fim vem vazia');
reset role;

-- exclusão: projeto (com revisão emitida) e cliente pelo operador, e a empresa inteira, mesmo com plano encerrado
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids values ('EQ', public.criar_empresa('Empresa Q (a excluir)'));
reset role;
update public.empresas set plano = 'ilimitado' where id = (select v from ids where k='EQ');   -- sem o limite de 1 projeto do Grátis
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
with x as (insert into public.clientes (empresa_id, nome) select v, 'Cliente Q' from ids where k='EQ' returning id) insert into ids select 'cliQ', id from x;
with x as (insert into public.projetos (empresa_id, cliente_id, nome) select (select v from ids where k='EQ'), (select v from ids where k='cliQ'), 'Projeto Q1' returning id) insert into ids select 'projQ1', id from x;
with x as (insert into public.projetos (empresa_id, cliente_id, nome) select (select v from ids where k='EQ'), (select v from ids where k='cliQ'), 'Projeto Q2' returning id) insert into ids select 'projQ2', id from x;
insert into ids values ('pxQ1', public.criar_px((select v from ids where k='projQ1'), 'Mapa Q', 'PX Padrão v1', array['seq','desc','qtd','preco']));
insert into ids values ('pxQ2', public.criar_px((select v from ids where k='projQ2'), 'Mapa Q2', 'PX Padrão v1', array['seq','desc']));
insert into public.itens (empresa_id, revisao_id, posicao, seq, descricao, quantidade, preco, pacote, tipo, natureza, moeda)
  select (select v from ids where k='EQ'), r.id, 1, 1, 'Item Q', 1, 10, 'SERV-CIV-1', 'C', 'N', 'BRL' from public.revisoes r where r.px_id = (select v from ids where k='pxQ1');
insert into ids values ('revQ', public.emitir_revisao((select v from ids where k='pxQ1'), 10));
-- excluir um projeto que tem revisão emitida (não é "editar" a revisão: o projeto inteiro sai)
delete from public.projetos where id = (select v from ids where k='projQ1');
select pg_temp.confere((select count(*) from public.projetos where id = (select v from ids where k='projQ1')) = 0, 'operador exclui projeto com revisão emitida');
select pg_temp.confere((select count(*) from public.itens where empresa_id = (select v from ids where k='EQ')) = 0, 'os itens do projeto excluído saíram junto');
-- excluir o cliente leva os projetos dele
delete from public.clientes where id = (select v from ids where k='cliQ');
select pg_temp.confere((select count(*) from public.projetos where empresa_id = (select v from ids where k='EQ')) = 0, 'excluir o cliente leva os projetos dele');
reset role;

-- 47) Empresas excluídas (migração 20261216000044): excluir empresa com plano contratado NÃO apaga; vai para "Excluídas", a equipe perde o acesso
-- e o operador restaura. Só o plano Grátis pode ser apagado de vez.
-- EQ (plano ilimitado) tem uma pessoa na equipe (f1) e um cliente.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f1', 'equipeq@q');
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-0000000000f1', 'admin' from ids where k='EQ';
update public.empresas set plano_fim = now() - interval '1 day' where id = (select v from ids where k='EQ');
insert into public.clientes (empresa_id, nome) select v, 'Cliente Q2' from ids where k='EQ';
select pg_temp.como('00000000-0000-0000-0000-0000000000f1');
select pg_temp.confere(public.eh_membro((select v from ids where k='EQ')) and (select count(*) from public.empresas where id = (select v from ids where k='EQ')) = 1
  and (select count(*) from public.clientes where empresa_id = (select v from ids where k='EQ')) = 1, 'antes: a equipe vê a empresa Q e o cliente');
-- a empresa com plano contratado nunca é apagada de vez por aqui
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.deve_falhar(format($q$select public.excluir_empresa(%L, true)$q$, (select v from ids where k='EQ')), 'apagar de vez uma empresa com plano contratado');
select pg_temp.confere(public.excluir_empresa((select v from ids where k='EQ')) = 'excluida', 'excluir empresa com plano contratado: vai para Excluídas');
reset role;
select pg_temp.confere((select excluida_em is not null from public.empresas where id = (select v from ids where k='EQ')), 'a empresa Q continua existindo, marcada como excluída');
select pg_temp.confere((select count(*) from public.clientes where empresa_id = (select v from ids where k='EQ')) = 1
  and (select count(*) from public.membros where empresa_id = (select v from ids where k='EQ')) >= 1, 'nada foi apagado: cliente e equipe seguem no banco');
-- a equipe perde o acesso, inclusive de leitura
select pg_temp.como('00000000-0000-0000-0000-0000000000f1');
select pg_temp.confere(not public.eh_membro((select v from ids where k='EQ')) and not public.eh_admin((select v from ids where k='EQ')), 'excluída: a equipe não é mais membro nem administradora');
select pg_temp.confere((select count(*) from public.empresas where id = (select v from ids where k='EQ')) = 0, 'excluída: a equipe não vê a empresa');
select pg_temp.confere((select count(*) from public.clientes where empresa_id = (select v from ids where k='EQ')) = 0, 'excluída: a equipe não vê os clientes');
select pg_temp.confere((select count(*) from public.membros where empresa_id = (select v from ids where k='EQ')) = 0, 'excluída: a equipe não vê a lista de pessoas');
select pg_temp.deve_falhar(format($q$insert into public.clientes (empresa_id, nome) values (%L, 'não pode')$q$, (select v from ids where k='EQ')), 'excluída: a equipe gravar');
select pg_temp.deve_falhar(format($q$select public.excluir_empresa(%L)$q$, (select v from ids where k='EQ')), 'excluída: a equipe excluir ou apagar a empresa');
select pg_temp.deve_falhar(format($q$select public.restaurar_empresa(%L)$q$, (select v from ids where k='EQ')), 'excluída: a equipe restaurar a empresa');
-- o operador continua vendo tudo e o painel separa as seções
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere((select count(*) from public.clientes where empresa_id = (select v from ids where k='EQ')) = 1 and public.eh_membro((select v from ids where k='EQ')), 'excluída: o operador continua vendo a empresa');
select pg_temp.confere((select count(*) from jsonb_array_elements(public.painel_empresas() -> 'itens') x where x ->> 'id' = (select v::text from ids where k='EQ')) = 0, 'painel: excluída fora de Ativas');
select pg_temp.confere((select count(*) from jsonb_array_elements(public.painel_empresas(situacao => 'excluidas') -> 'itens') x where x ->> 'id' = (select v::text from ids where k='EQ') and x ->> 'excluida_em' is not null) = 1, 'painel: excluída aparece em Excluídas, com a data');
select pg_temp.confere((public.painel_empresas() ->> 'total_excluidas')::int = 1, 'painel: conta as excluídas');
select pg_temp.confere((public.painel_empresas() ->> 'total_empresas')::int = (select count(*) from public.empresas where excluida_em is null and not coalesce(plano_fim <= now(), false)), 'painel: total de ativas não conta as excluídas nem as vencidas');
select pg_temp.confere((public.painel_empresas(situacao => 'excluidas') ->> 'total')::int = 1 and (public.painel_empresas(situacao => 'excluidas', busca => 'equipeq@q') ->> 'total')::int = 1, 'painel: Excluídas lista e busca pelo e-mail da equipe');
select pg_temp.confere((select (x ->> 'clientes')::int from jsonb_array_elements(public.painel_empresas(situacao => 'excluidas') -> 'itens') x limit 1) = 1, 'painel: a empresa excluída mantém a contagem de clientes');
-- as rotinas automáticas ignoram empresa excluída (aviso por e-mail e exclusão por vencimento)
reset role;
update public.empresas set plano = 'individual', plano_fim = now() + interval '5 days' where id = (select v from ids where k='EQ');
select pg_temp.confere((select count(*) from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='EQ')) = 0, 'excluída: sem e-mail de aviso do fim do plano');
update public.empresas set excluida_em = null where id = (select v from ids where k='EQ');
select pg_temp.confere((select count(*) from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='EQ')) >= 1, 'sem estar excluída, o aviso do fim do plano sai (prova de que o teste anterior vale)');
update public.empresas set plano = 'ilimitado', plano_fim = now() - interval '1 day', excluida_em = now() where id = (select v from ids where k='EQ');
-- restaurar devolve o acesso à equipe
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select public.restaurar_empresa((select v from ids where k='EQ'));
reset role;
select pg_temp.confere((select excluida_em is null from public.empresas where id = (select v from ids where k='EQ')), 'restaurada: sai da seção Excluídas');
select pg_temp.como('00000000-0000-0000-0000-0000000000f1');
select pg_temp.confere(public.eh_membro((select v from ids where k='EQ')) and (select count(*) from public.clientes where empresa_id = (select v from ids where k='EQ')) = 1, 'restaurada: a equipe volta a ver a empresa e os dados');
-- plano Grátis pode ser apagado de vez
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids values ('EG', public.criar_empresa('Empresa G (grátis)'));
select pg_temp.confere((select plano from public.empresas where id = (select v from ids where k='EG')) = 'gratis', 'empresa nova nasce no plano Grátis');
select pg_temp.confere(public.excluir_empresa((select v from ids where k='EG'), true) = 'apagada', 'plano Grátis: apagada de vez');
reset role;
select pg_temp.confere((select count(*) from public.empresas where id = (select v from ids where k='EG')) = 0, 'a empresa Grátis saiu do banco');
select pg_temp.confere((select count(*) from auth.users where email = 'equipeq@q') = 1, 'a conta da pessoa continua existindo');
-- limpeza da empresa Q (feita pelo dono do banco; o painel nunca apaga empresa paga)
delete from public.empresas where id = (select v from ids where k='EQ');
select pg_temp.confere((select count(*) from public.empresas where id in ((select v from ids where k='A'))) = 1, 'outras empresas continuam existindo');

-- 47b) Empresas vencidas no painel e "Apagar de vez" (migração 56): só o operador; só empresa de plano terminado; só com o nome digitado
reset role;
insert into ids select 'VENC1', id from public.empresas e where public.situacao_empresa(e) = 'vencidas' order by plano_fim, id limit 1;
select pg_temp.confere((select count(*) from ids where k = 'VENC1') = 1, 'há empresa vencida para o teste');
insert into storage.objects (bucket_id, name) select 'biblioteca', v || '/extra.xlsx' from ids where k='Q';
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere((select count(*) from jsonb_array_elements(public.painel_empresas(situacao => 'vencidas') -> 'itens') x where x ->> 'id' = (select v::text from ids where k='Q')) = 1, 'painel: a empresa de plano terminado está na aba Vencidas');
select pg_temp.confere((select count(*) from jsonb_array_elements(public.painel_empresas() -> 'itens') x where x ->> 'id' = (select v::text from ids where k='Q')) = 0, 'painel: e não está mais em Ativas');
select pg_temp.confere((public.painel_empresas() ->> 'total_vencidas')::int = (public.painel_empresas(situacao => 'vencidas') ->> 'total')::int
  and (public.painel_empresas() ->> 'total_vencidas')::int >= 1, 'painel: conta as vencidas');
select pg_temp.confere((select (x ->> 'dias_vencida')::int >= 90 and x ->> 'vencida_desde' is not null and (x ->> 'avisos_enviados')::int = 1 and x ->> 'exclusao_prevista' is not null
   from jsonb_array_elements(public.painel_empresas(situacao => 'vencidas') -> 'itens') x where x ->> 'id' = (select v::text from ids where k='Q')), 'painel: o card traz há quantos dias venceu, os avisos enviados e o fim do prazo');
select pg_temp.confere((public.painel_empresas(situacao => 'vencidas') -> 'itens' -> 0 ->> 'id')::uuid = (select v from ids where k = 'VENC1'), 'painel: a que venceu há mais tempo vem primeiro');
select pg_temp.confere((public.painel_empresas(situacao => 'vencidas', busca => 'admin@q') ->> 'total')::int = 1, 'painel: busca em Vencidas pelo e-mail da equipe');
select pg_temp.confere((public.painel_visao_geral() -> 'empresas' ->> 'vencidas')::int = (public.painel_empresas() ->> 'total_vencidas')::int
  and (public.painel_visao_geral() -> 'empresas' ->> 'ativas')::int = (public.painel_empresas() ->> 'total_empresas')::int, 'visão geral: ativas e vencidas batem com o painel');
-- renovar o contrato (nova data de fim) é o jeito de "restaurar": a empresa volta para Ativas na hora
select public.definir_contrato_empresa((select v from ids where k='Q'), 'individual', null, now() - interval '1 year', now() + interval '1 year', 1, null, null);
select pg_temp.confere((select count(*) from jsonb_array_elements(public.painel_empresas() -> 'itens') x where x ->> 'id' = (select v::text from ids where k='Q')) = 1
  and (select count(*) from jsonb_array_elements(public.painel_empresas(situacao => 'vencidas') -> 'itens') x where x ->> 'id' = (select v::text from ids where k='Q')) = 0, 'renovar o contrato: a empresa volta para Ativas e sai de Vencidas');
select pg_temp.deve_falhar(format($q$select public.apagar_empresa_vencida(%L, 'Empresa Q')$q$, (select v from ids where k='Q')), 'apagar de vez empresa com plano em dia');
reset role;
update public.empresas set plano_fim = now() - interval '3 months 3 days' where id = (select v from ids where k='Q');
-- a equipe de uma empresa vencida não apaga arquivos da biblioteca; o operador sim
select pg_temp.como('00000000-0000-0000-0000-000000000040');
delete from storage.objects where bucket_id = 'biblioteca' and name = (select v || '/extra.xlsx' from ids where k='Q');
reset role;
select pg_temp.confere((select count(*) from storage.objects where bucket_id = 'biblioteca' and name = (select v || '/extra.xlsx' from ids where k='Q')) = 1, 'empresa vencida: a equipe não apaga arquivo da biblioteca');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
delete from storage.objects where bucket_id = 'biblioteca' and name = (select v || '/extra.xlsx' from ids where k='Q');
reset role;
select pg_temp.confere((select count(*) from storage.objects where bucket_id = 'biblioteca' and name = (select v || '/extra.xlsx' from ids where k='Q')) = 0, 'empresa vencida: o operador apaga arquivo da biblioteca');
-- cliente (nem o administrador da empresa) apaga de vez
select pg_temp.como('00000000-0000-0000-0000-000000000040');
select pg_temp.deve_falhar(format($q$select public.apagar_empresa_vencida(%L, 'Empresa Q')$q$, (select v from ids where k='Q')), 'cliente apagar de vez a própria empresa vencida');
reset role;
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.deve_falhar(format($q$select public.apagar_empresa_vencida(%L, 'outro nome')$q$, (select v from ids where k='Q')), 'apagar de vez com o nome errado');
select pg_temp.deve_falhar(format($q$select public.apagar_empresa_vencida(%L, '')$q$, (select v from ids where k='Q')), 'apagar de vez sem digitar o nome');
select pg_temp.deve_falhar(format($q$select public.apagar_empresa_vencida(%L, 'Empresa Q')$q$, gen_random_uuid()), 'apagar de vez empresa que não existe');
reset role;
select pg_temp.confere((select count(*) from public.empresas where id = (select v from ids where k='Q')) = 1, 'nenhuma recusa apagou a empresa');
-- o operador confirma com o nome exato (espaços nas pontas não contam): apaga tudo em cascata e deixa o registro
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
create temp table res_apagar (j jsonb);
insert into res_apagar select public.apagar_empresa_vencida((select v from ids where k='Q'), '  Empresa Q ');
reset role;
select pg_temp.confere((select count(*) from public.empresas where id = (select v from ids where k='Q')) = 0, 'apagar de vez: a empresa foi apagada');
select pg_temp.confere((select count(*) from public.projetos where empresa_id = (select v from ids where k='Q')) = 0
  and (select count(*) from public.itens where empresa_id = (select v from ids where k='Q')) = 0
  and (select count(*) from public.revisoes where px_id = (select v from ids where k='xQ')) = 0, 'projetos, Mapas, revisões emitidas e itens foram junto');
select pg_temp.confere((select count(*) from public.avisos_plano where empresa_id = (select v from ids where k='Q')) = 0, 'os avisos da empresa também');
select pg_temp.confere((select (j ->> 'contas_sem_empresa')::int from res_apagar) = 1, 'só a conta sem outra empresa é apontada como sem empresa');
select pg_temp.confere((select count(*) from auth.users where email = 'admin@q') = 1, 'as contas de acesso não são apagadas');
select pg_temp.confere((select (j ->> 'arquivos_restantes')::int from res_apagar) = 1, 'informa os arquivos que o navegador do operador ainda deve apagar');
select pg_temp.confere((select count(*) from public.exclusoes_plano where empresa_id = (select v from ids where k='Q')
   and empresa_nome = 'Empresa Q' and plano = 'individual' and projetos = 1 and mapas = 1 and usuarios = 2 and arquivos = 1 and avisos_enviados = 1
   and exclusao_prevista = (now() at time zone 'America/Sao_Paulo')::date) = 1, 'a exclusão ficou registrada com as quantidades');
select pg_temp.confere((select count(*) from public.auditoria_operador where acao = 'apagar_empresa' and empresa_nome = 'Empresa Q'
   and operador_email = 'mestre@x') = 1, 'a auditoria registra quem apagou');
select pg_temp.confere((select count(*) from public.empresas where id = (select v from ids where k='P')) = 1
  and (select count(*) from public.itens where revisao_id = (select v from ids where k='rP')) > 0, 'a outra empresa não foi tocada');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.deve_falhar(format($q$select public.apagar_empresa_vencida(%L, 'Empresa Q')$q$, (select v from ids where k='Q')), 'apagar de vez a mesma empresa duas vezes');
reset role;
delete from storage.objects where bucket_id = 'biblioteca';
-- privilégios: visitante não executa; usuário logado sim (o servidor é quem decide: só operador passa)
select pg_temp.confere(not has_function_privilege('anon', 'public.apagar_empresa_vencida(uuid,text)', 'execute')
  and has_function_privilege('authenticated', 'public.apagar_empresa_vencida(uuid,text)', 'execute'), 'apagar_empresa_vencida: visitante não executa; usuário logado sim');

-- 48) Contrato da empresa, usuários padrão e premium, congelar e avisos por ciclo (migração 20261218000045)
reset role;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0'))::uuid, 'u' || i || '@c' from generate_series(1, 20) i;
-- só o operador cria empresa contratada, congela e define contrato
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.deve_falhar($q$select public.criar_empresa_contratada('Invasora', 'empresa', 'anual', now(), now() + interval '1 year', 1, 5, 5)$q$, 'cliente criar empresa contratada');
select pg_temp.deve_falhar(format($q$select public.congelar_empresa(%L, 'x')$q$, (select v from ids where k='A')), 'cliente congelar a própria empresa');
select pg_temp.deve_falhar($q$select * from public.empresas_congelamento$q$, 'cliente ler os motivos de congelamento');
-- o plano Empresa exige no mínimo 10 usuários (padrão + premium); precisa de ciclo e de ao menos 1 administrador
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere(pg_temp.erro_de($q$select public.criar_empresa_contratada('X', 'empresa', 'anual', now(), now() + interval '1 year', 1, 4, 5)$q$) like '%no mínimo 10%', 'contrato com 9 usuários é recusado');
select pg_temp.deve_falhar($q$select public.criar_empresa_contratada('X', 'empresa', null, now(), now() + interval '1 year', 1, 5, 5)$q$, 'contrato sem ciclo');
select pg_temp.deve_falhar($q$select public.criar_empresa_contratada('X', 'empresa', 'anual', now(), now() + interval '1 year', 0, 5, 5)$q$, 'contrato sem administrador');
select pg_temp.deve_falhar($q$select public.criar_empresa_contratada('X', 'gratis', 'anual', now(), now() + interval '1 year', 1, 5, 5)$q$, 'plano Grátis não se cria por contrato');
select pg_temp.deve_falhar($q$select public.criar_empresa_contratada('X', 'empresa', 'anual', now(), now() - interval '1 day', 1, 5, 5)$q$, 'fim antes do início');
select pg_temp.confere((select count(*) from public.empresas where nome = 'X') = 0, 'contratos recusados não deixam empresa pela metade');
insert into ids values ('EC', public.criar_empresa_contratada('Contratada Ltda', 'empresa', 'anual', now(), now() + interval '1 year', 1, 5, 5));
reset role;
select pg_temp.confere((select plano = 'empresa' and ciclo = 'anual' and usuarios_admin = 1 and usuarios_padrao = 5 and usuarios_premium = 5 and usuarios_contratados = 11
  and criada_por is null and plano_inicio is not null and plano_fim is not null from public.empresas where id = (select v from ids where k='EC')), 'empresa contratada: contrato gravado');
select pg_temp.confere((select count(*) from public.moedas where empresa_id = (select v from ids where k='EC')) = 3, 'empresa contratada nasce com as 3 moedas');
-- cotas por tipo (o convite é feito pelo servidor; aqui entra direto, como a função de convite faz)
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000101', 'admin' from ids where k='EC';
select pg_temp.confere(pg_temp.erro_de(format($q$insert into public.membros (empresa_id, usuario_id, papel) values (%L, '00000000-0000-0000-0000-000000000112', 'orcamentista')$q$, (select v from ids where k='EC'))) like '%Escolha o tipo%', 'convidar sem escolher padrão ou premium é recusado');
insert into public.membros (empresa_id, usuario_id, papel, licenca) select (select v from ids where k='EC'), ('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0'))::uuid, 'orcamentista', 'premium' from generate_series(2, 6) i;
insert into public.membros (empresa_id, usuario_id, papel, licenca) select (select v from ids where k='EC'), ('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0'))::uuid, 'leitura', 'padrao' from generate_series(7, 11) i;
select pg_temp.confere(pg_temp.erro_de(format($q$insert into public.membros (empresa_id, usuario_id, papel, licenca) values (%L, '00000000-0000-0000-0000-000000000112', 'leitura', 'padrao')$q$, (select v from ids where k='EC'))) like '%usuário padrão do contrato (5)%', '6º usuário padrão é recusado');
select pg_temp.confere(pg_temp.erro_de(format($q$insert into public.membros (empresa_id, usuario_id, papel, licenca) values (%L, '00000000-0000-0000-0000-000000000112', 'orcamentista', 'premium')$q$, (select v from ids where k='EC'))) like '%usuário premium do contrato (5)%', '6º usuário premium é recusado');
select pg_temp.confere(pg_temp.erro_de(format($q$insert into public.membros (empresa_id, usuario_id, papel) values (%L, '00000000-0000-0000-0000-000000000113', 'admin')$q$, (select v from ids where k='EC'))) like '%1 administrador%', '2º administrador é recusado');
select pg_temp.confere((select count(*) from public.membros where empresa_id = (select v from ids where k='EC')) = 11, 'a equipe ficou com 1 administrador, 5 premium e 5 padrão');
-- verificação antes de convidar (a função de servidor usa esta)
select pg_temp.confere(public.verifica_vaga_equipe((select v from ids where k='EC'), 'novo@x', 'leitura', 'padrao') like '%usuário padrão%', 'verifica: sem vaga de padrão');
select pg_temp.confere(public.verifica_vaga_equipe((select v from ids where k='EC'), 'novo@x', 'leitura', null) like '%Escolha o tipo%', 'verifica: convite sem tipo');
select pg_temp.confere(public.verifica_vaga_equipe((select v from ids where k='EC'), 'u7@c', 'leitura', null) is null, 'verifica: reenviar convite a quem já está na equipe mantém o tipo e passa');
-- usuário padrão acessa um único projeto; premium, quantos quiser
insert into public.clientes (empresa_id, nome) select v, 'Cli EC' from ids where k='EC';
with x as (insert into public.projetos (empresa_id, cliente_id, nome) select (select v from ids where k='EC'), (select id from public.clientes where nome = 'Cli EC'), 'P1' returning id) insert into ids select 'pEC1', id from x;
with x as (insert into public.projetos (empresa_id, cliente_id, nome) select (select v from ids where k='EC'), (select id from public.clientes where nome = 'Cli EC'), 'P2' returning id) insert into ids select 'pEC2', id from x;
select pg_temp.como('00000000-0000-0000-0000-000000000101');
select pg_temp.confere(pg_temp.erro_de(format($q$select public.definir_acesso_equipe(%L, '00000000-0000-0000-0000-000000000107', false, %L::jsonb)$q$, (select v from ids where k='EC'),
  jsonb_build_array(jsonb_build_object('projeto_id', (select v from ids where k='pEC1'), 'papel', 'leitura'), jsonb_build_object('projeto_id', (select v from ids where k='pEC2'), 'papel', 'leitura')))) like '%único projeto%', 'usuário padrão com 2 projetos é recusado');
select pg_temp.deve_falhar(format($q$select public.definir_acesso_equipe(%L, '00000000-0000-0000-0000-000000000107', true)$q$, (select v from ids where k='EC')), 'usuário padrão com todos os projetos');
select public.definir_acesso_equipe((select v from ids where k='EC'), '00000000-0000-0000-0000-000000000107', false,
  jsonb_build_array(jsonb_build_object('projeto_id', (select v from ids where k='pEC1'), 'papel', 'leitura')));
select pg_temp.confere((select count(*) from public.membros_projetos where usuario_id = '00000000-0000-0000-0000-000000000107') = 1, 'usuário padrão com 1 projeto: aceito');
select public.definir_acesso_equipe((select v from ids where k='EC'), '00000000-0000-0000-0000-000000000102', false,
  jsonb_build_array(jsonb_build_object('projeto_id', (select v from ids where k='pEC1'), 'papel', 'leitura'), jsonb_build_object('projeto_id', (select v from ids where k='pEC2'), 'papel', 'orcamentista')));
select public.definir_acesso_equipe((select v from ids where k='EC'), '00000000-0000-0000-0000-000000000103', true);
select pg_temp.confere((select count(*) from public.membros_projetos where usuario_id = '00000000-0000-0000-0000-000000000102') = 2, 'usuário premium com 2 projetos: aceito');
select pg_temp.confere((select acesso_total from public.membros where usuario_id = '00000000-0000-0000-0000-000000000103'), 'usuário premium com todos os projetos: aceito');
-- tela da equipe e do plano: tipo de cada pessoa e vagas em uso
select pg_temp.confere((select licenca from public.listar_membros((select v from ids where k='EC')) where email = 'u7@c') = 'padrao', 'a lista da equipe traz o tipo');
select pg_temp.confere((public.situacao_plano((select v from ids where k='EC')) -> 'vagas' -> 'padrao' ->> 'usado')::int = 5
  and (public.situacao_plano((select v from ids where k='EC')) -> 'vagas' -> 'premium' ->> 'total')::int = 5
  and (public.situacao_plano((select v from ids where k='EC')) -> 'vagas' -> 'admin' ->> 'usado')::int = 1
  and public.situacao_plano((select v from ids where k='EC')) ->> 'ciclo' = 'anual', 'situacao_plano traz ciclo e vagas por tipo');
reset role;
-- alterar o contrato: não pode ficar abaixo do que está em uso; precisa manter o mínimo de 10
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere(pg_temp.erro_de(format($q$select public.definir_contrato_empresa(%L, 'empresa', 'anual', null, null, 1, 6, 4)$q$, (select v from ids where k='EC'))) like '%premium em uso%', 'contrato abaixo do uso é recusado');
select public.definir_contrato_empresa((select v from ids where k='EC'), 'empresa', 'anual', now(), now() + interval '1 year', 1, 5, 6);
reset role;
select pg_temp.confere((select usuarios_premium = 6 and usuarios_contratados = 12 from public.empresas where id = (select v from ids where k='EC')), 'contrato ampliado');
insert into public.membros (empresa_id, usuario_id, papel, licenca) select v, '00000000-0000-0000-0000-000000000112', 'orcamentista', 'premium' from ids where k='EC';
-- empresa que já tinha equipe sem tipo: ao definir o contrato, a equipe vira premium (ou o contrato é recusado inteiro)
with x as (insert into public.empresas (nome, plano) values ('Antiga Ltda', 'ilimitado') returning id) insert into ids select 'ED', id from x;
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000114', 'admin' from ids where k='ED';
insert into public.membros (empresa_id, usuario_id, papel, acesso_total) select v, '00000000-0000-0000-0000-000000000115', 'orcamentista', true from ids where k='ED';
insert into public.membros (empresa_id, usuario_id, papel, acesso_total) select v, '00000000-0000-0000-0000-000000000116', 'leitura', false from ids where k='ED';
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.deve_falhar(format($q$select public.definir_contrato_empresa(%L, 'empresa', 'mensal', null, null, 1, 10, 0)$q$, (select v from ids where k='ED')), 'quem vê todos os projetos precisa de vaga premium');
select pg_temp.confere((select plano from public.empresas where id = (select v from ids where k='ED')) = 'ilimitado', 'contrato recusado não muda a empresa');
select public.definir_contrato_empresa((select v from ids where k='ED'), 'empresa', 'mensal', null, null, 1, 0, 10);
reset role;
select pg_temp.confere((select count(*) from public.membros where empresa_id = (select v from ids where k='ED') and papel <> 'admin' and licenca = 'premium') = 2, 'a equipe antiga virou premium ao receber o contrato');
-- congelar: somente leitura, sem alterar nada (nem equipe) e sem baixar arquivo; o operador segue editando; o motivo é só do operador
insert into storage.objects (bucket_id, name) select 'biblioteca', v || '/a.xlsx' from ids where k='EC';
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select public.congelar_empresa((select v from ids where k='EC'), 'pendência de teste');
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000101');
select pg_temp.confere(public.empresa_congelada((select v from ids where k='EC')) and (public.situacao_plano((select v from ids where k='EC')) ->> 'congelada')::boolean
  and (public.situacao_plano((select v from ids where k='EC')) ->> 'somente_leitura')::boolean, 'congelada: a empresa se vê congelada e em somente leitura');
select pg_temp.confere(pg_temp.erro_de(format($q$insert into public.clientes (empresa_id, nome) values (%L, 'não pode')$q$, (select v from ids where k='EC'))) like 'EMPRESA_CONGELADA:%', 'congelada: gravar dado é recusado com a mensagem certa');
select pg_temp.confere(pg_temp.erro_de(format($q$update public.projetos set nome = 'x' where id = %L$q$, (select v from ids where k='pEC1'))) like 'EMPRESA_CONGELADA:%', 'congelada: editar projeto é recusado');
select pg_temp.confere((select nome from public.projetos where id = (select v from ids where k='pEC1')) = 'P1', 'congelada: o projeto não mudou');
select pg_temp.confere(pg_temp.erro_de(format($q$update public.empresas set nome = 'Renomeada' where id = %L$q$, (select v from ids where k='EC'))) like 'EMPRESA_CONGELADA:%', 'congelada: renomear a empresa é recusado');
select pg_temp.deve_falhar(format($q$select public.definir_acesso_equipe(%L, '00000000-0000-0000-0000-000000000103', true)$q$, (select v from ids where k='EC')), 'congelada: mexer no acesso da equipe');
select pg_temp.deve_falhar(format($q$delete from public.membros where empresa_id = %L and usuario_id = '00000000-0000-0000-0000-000000000111'$q$, (select v from ids where k='EC')), 'congelada: remover pessoa da equipe');
select pg_temp.confere((select count(*) from public.clientes where empresa_id = (select v from ids where k='EC')) = 1 and (select count(*) from public.projetos where empresa_id = (select v from ids where k='EC')) = 2, 'congelada: continua consultando os dados');
select pg_temp.confere((select count(*) from storage.objects where name like (select v::text from ids where k='EC') || '/%') = 0, 'congelada: não baixa arquivo da biblioteca');
select pg_temp.deve_falhar($q$select * from public.empresas_congelamento$q$, 'congelada: a equipe lê o motivo') ;
reset role;
select pg_temp.confere((select nome from public.empresas where id = (select v from ids where k='EC')) = 'Contratada Ltda', 'congelada: o nome da empresa não mudou');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere(not public.empresa_congelada((select v from ids where k='EC')) and not (public.situacao_plano((select v from ids where k='EC')) ->> 'somente_leitura')::boolean, 'congelada: o operador não fica congelado');
insert into public.clientes (empresa_id, nome) select v, 'Cli do operador' from ids where k='EC';
select pg_temp.confere((select count(*) from storage.objects where name like (select v::text from ids where k='EC') || '/%') = 1, 'congelada: o operador baixa o arquivo');
select pg_temp.confere((select x ->> 'congelada_motivo' from jsonb_array_elements(public.painel_empresas(busca => 'Contratada') -> 'itens') x limit 1) = 'pendência de teste'
  and (select x ->> 'congelada_em' from jsonb_array_elements(public.painel_empresas(busca => 'Contratada') -> 'itens') x limit 1) is not null, 'painel: mostra o motivo e a data do congelamento');
select pg_temp.confere((select (x ->> 'padrao_usado')::int from jsonb_array_elements(public.painel_empresas(busca => 'Contratada') -> 'itens') x limit 1) = 5, 'painel: mostra as vagas em uso');
-- descongelar devolve tudo
select public.descongelar_empresa((select v from ids where k='EC'));
reset role;
select pg_temp.confere((select count(*) from public.empresas_congelamento) = 0, 'descongelada: o motivo é apagado');
select pg_temp.como('00000000-0000-0000-0000-000000000101');
select pg_temp.confere(not public.empresa_congelada((select v from ids where k='EC')) and not (public.situacao_plano((select v from ids where k='EC')) ->> 'somente_leitura')::boolean, 'descongelada: a empresa volta ao normal');
insert into public.clientes (empresa_id, nome) select v, 'Cli depois' from ids where k='EC';
select pg_temp.confere((select count(*) from storage.objects where name like (select v::text from ids where k='EC') || '/%') = 1, 'descongelada: baixa o arquivo de novo');
reset role;
-- avisos de fim de plano por ciclo: anual 30/7/1; mensal só 7/1
update public.empresas set ciclo = 'mensal', plano_fim = now() + interval '20 days' where id = (select v from ids where k='EC');
select pg_temp.confere((select count(*) from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='EC')) = 0, 'mensal a 20 dias: sem aviso');
update public.empresas set ciclo = 'anual' where id = (select v from ids where k='EC');
select pg_temp.confere((select dias from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='EC')) = 30, 'anual a 20 dias: aviso de 30 dias');
update public.empresas set ciclo = 'mensal', plano_fim = now() + interval '6 days' where id = (select v from ids where k='EC');
select pg_temp.confere((select dias from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='EC')) = 7, 'mensal a 6 dias: aviso de 7 dias');
update public.empresas set plano_fim = now() + interval '1 day' where id = (select v from ids where k='EC');
select pg_temp.confere((select dias from public.avisos_plano_pendentes() where empresa_id = (select v from ids where k='EC')) = 1, 'mensal a 1 dia: aviso de 1 dia');
update public.empresas set plano_fim = null where id = (select v from ids where k='EC');
-- administrador acima da cota e rebaixamento sem vaga
select pg_temp.confere(pg_temp.erro_de(format($q$update public.membros set papel = 'admin' where empresa_id = %L and usuario_id = '00000000-0000-0000-0000-000000000102'$q$, (select v from ids where k='EC'))) like '%1 administrador%', 'promover a 2º administrador é recusado');
-- com 2 administradores no contrato, a promoção passa e o administrador rebaixado ocupa uma vaga de usuário
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select public.definir_contrato_empresa((select v from ids where k='EC'), 'empresa', 'anual', null, null, 2, 5, 6);
reset role;
update public.membros set papel = 'admin' where empresa_id = (select v from ids where k='EC') and usuario_id = '00000000-0000-0000-0000-000000000102';
select pg_temp.confere((select licenca is null from public.membros where empresa_id = (select v from ids where k='EC') and usuario_id = '00000000-0000-0000-0000-000000000102'), 'quem vira administrador deixa de ter tipo de usuário');
update public.membros set papel = 'leitura' where empresa_id = (select v from ids where k='EC') and usuario_id = '00000000-0000-0000-0000-000000000101';
select pg_temp.confere((select licenca from public.membros where empresa_id = (select v from ids where k='EC') and usuario_id = '00000000-0000-0000-0000-000000000101') = 'premium', 'administrador rebaixado vira premium quando há vaga');
-- limpeza
delete from public.empresas where id in ((select v from ids where k='EC'), (select v from ids where k='ED'));
delete from storage.objects where name like '%/a.xlsx';
delete from auth.users where email ~ '^u[0-9]+@c$';

-- ---------------------------------------------------------------------------
-- 49) Pessoa física (Excel só após 7 dias) e chamados (migração 20261218000046)
-- ---------------------------------------------------------------------------
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000201', 'pf@x'), ('00000000-0000-0000-0000-000000000202', 'adm2@x'), ('00000000-0000-0000-0000-000000000203', 'colega@x');
with x as (insert into public.empresas (nome, plano, plano_inicio, plano_fim) values ('Pessoa Fisica', 'individual', now() - interval '2 days', now() + interval '363 days') returning id) insert into ids select 'PF', id from x;
with x as (insert into public.empresas (nome, plano) values ('Outra Empresa', 'individual') returning id) insert into ids select 'OE', id from x;
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000201', 'admin' from ids where k='PF';
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000202', 'admin' from ids where k='OE';
-- só o operador marca pessoa física
select pg_temp.como('00000000-0000-0000-0000-000000000201');
select pg_temp.deve_falhar(format($q$select public.definir_pessoa_fisica(%L, true)$q$, (select v from ids where k='PF')), 'cliente marcar a própria empresa como pessoa física');
select pg_temp.deve_falhar(format($q$update public.empresas set pessoa_fisica = true where id = %L$q$, (select v from ids where k='PF')), 'cliente editar pessoa_fisica direto na tabela');
select pg_temp.confere(public.situacao_plano((select v from ids where k='PF')) ->> 'excel_liberado_em' is null, 'sem marcar pessoa física o Excel está liberado');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select public.definir_pessoa_fisica((select v from ids where k='PF'), true);
select pg_temp.confere((select (x ->> 'pessoa_fisica')::boolean from jsonb_array_elements(public.painel_empresas(busca => 'Pessoa Fisica') -> 'itens') x limit 1), 'painel: mostra pessoa física');
-- o operador nunca é barrado
select pg_temp.confere(public.situacao_plano((select v from ids where k='PF')) ->> 'excel_liberado_em' is null, 'operador: Excel sempre liberado');
select pg_temp.como('00000000-0000-0000-0000-000000000201');
select pg_temp.confere((public.situacao_plano((select v from ids where k='PF')) ->> 'excel_liberado_em')::timestamptz > now() + interval '4 days 23 hours'
  and (public.situacao_plano((select v from ids where k='PF')) ->> 'excel_liberado_em')::timestamptz < now() + interval '5 days 1 hour', 'pessoa física com 2 dias de plano: Excel libera em 5 dias (7 dias do início)');
reset role;
update public.empresas set plano_inicio = now() - interval '8 days' where id = (select v from ids where k='PF');
select pg_temp.como('00000000-0000-0000-0000-000000000201');
select pg_temp.confere((public.situacao_plano((select v from ids where k='PF')) ->> 'excel_liberado_em')::timestamptz < now(), 'depois de 7 dias a data de liberação já passou');
reset role;
update public.empresas set plano_inicio = null, criado_em = now() - interval '1 day' where id = (select v from ids where k='PF');
select pg_temp.como('00000000-0000-0000-0000-000000000201');
select pg_temp.confere((public.situacao_plano((select v from ids where k='PF')) ->> 'excel_liberado_em')::timestamptz > now() + interval '5 days', 'sem início do plano, conta 7 dias da criação');
reset role;

-- chamados: a função de servidor grava (aqui, direto); o cliente só lê; quem opera lista e resolve
insert into public.chamados (empresa_id, usuario_id, email, assunto, mensagem)
  select v, '00000000-0000-0000-0000-000000000201', 'pf@x.com', 'Dúvida sobre o Excel', 'Quando libera?' from ids where k='PF';
insert into public.chamados (empresa_id, usuario_id, email, assunto, mensagem)
  select v, '00000000-0000-0000-0000-000000000202', 'adm2@x.com', 'Outro assunto', 'Mensagem da outra empresa' from ids where k='OE';
select pg_temp.confere((select count(*) from public.chamados) = 2 and (select min(numero) from public.chamados) < (select max(numero) from public.chamados), 'chamados ganham número sequencial');
select pg_temp.como('00000000-0000-0000-0000-000000000201');
select pg_temp.confere((select count(*) from public.chamados) = 1 and (select assunto from public.chamados) = 'Dúvida sobre o Excel', 'cliente lê só os chamados da própria empresa');
select pg_temp.deve_falhar(format($q$insert into public.chamados (empresa_id, usuario_id, email, assunto, mensagem) values (%L, '00000000-0000-0000-0000-000000000201', 'pf@x.com', 'Forjado', 'não deveria gravar')$q$, (select v from ids where k='PF')), 'cliente gravar chamado direto na tabela');
select pg_temp.deve_falhar($q$update public.chamados set status = 'resolvido'$q$, 'cliente resolver o próprio chamado');
select pg_temp.deve_falhar($q$select public.listar_chamados()$q$, 'cliente listar todos os chamados');
select pg_temp.deve_falhar(format($q$select public.resolver_chamado(%L)$q$, (select id from public.chamados limit 1)), 'cliente resolver chamado pela função');
reset role;
-- colega comum da empresa não vê o chamado de outro colega; administrador da empresa vê
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000203', 'leitura' from ids where k='PF';
select pg_temp.como('00000000-0000-0000-0000-000000000203');
select pg_temp.confere((select count(*) from public.chamados) = 0, 'colega sem ser administrador não lê chamado de outra pessoa');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere((public.listar_chamados() ->> 'abertos')::int = 2 and jsonb_array_length(public.listar_chamados() -> 'itens') = 2, 'operador lista os 2 chamados abertos');
select pg_temp.confere((select x ->> 'empresa_nome' from jsonb_array_elements(public.listar_chamados() -> 'itens') x where x ->> 'assunto' = 'Outro assunto') = 'Outra Empresa', 'a lista traz a empresa de cada chamado');
select pg_temp.confere((select (x ->> 'chamados_abertos')::int from jsonb_array_elements(public.painel_empresas(busca => 'Pessoa Fisica') -> 'itens') x limit 1) = 1
  and (public.painel_empresas() ->> 'chamados_abertos')::int = 2, 'painel conta os chamados abertos');
select public.resolver_chamado((select id from public.chamados where assunto = 'Outro assunto'));
select pg_temp.confere((public.listar_chamados() ->> 'abertos')::int = 1 and (public.listar_chamados() ->> 'resolvidos')::int = 1, 'chamado resolvido sai dos abertos');
select pg_temp.confere((select status = 'resolvido' and resolvido_em is not null and resolvido_por = '00000000-0000-0000-0000-0000000000fa' from public.chamados where assunto = 'Outro assunto'), 'resolver grava quem e quando');
select public.resolver_chamado((select id from public.chamados where assunto = 'Outro assunto'), false);
select pg_temp.confere((select status = 'aberto' and resolvido_em is null and resolvido_por is null from public.chamados where assunto = 'Outro assunto'), 'reabrir limpa a resolução');
select pg_temp.deve_falhar($q$select public.listar_chamados('qualquer')$q$, 'situação de chamado inválida');
reset role;
-- empresa congelada ou com plano encerrado ainda abre chamado (a função de servidor grava sem o gatilho de plano encerrado)
update public.empresas set plano_fim = now() - interval '1 day', congelada_em = now() where id = (select v from ids where k='PF');
insert into public.chamados (empresa_id, usuario_id, email, assunto, mensagem) select v, '00000000-0000-0000-0000-000000000201', 'pf@x.com', 'Preciso falar', 'Empresa congelada' from ids where k='PF';
select pg_temp.confere((select count(*) from public.chamados where empresa_id = (select v from ids where k='PF')) = 2, 'empresa congelada com plano encerrado ainda registra chamado');
-- apagar a empresa leva os chamados; apagar a conta preserva o chamado sem a pessoa
delete from public.empresas where id = (select v from ids where k='PF');
select pg_temp.confere((select count(*) from public.chamados where assunto in ('Dúvida sobre o Excel', 'Preciso falar')) = 0, 'apagar a empresa apaga os chamados');
delete from public.empresas where id = (select v from ids where k='OE');
delete from auth.users where id in ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000203');

-- ---------------------------------------------------------------------------
-- 50) Auditoria de quem opera a plataforma e visão geral (migração 20261221000047)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', false);   -- o servidor age sem usuário logado
delete from public.auditoria_operador;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000211', 'cli@x.com'), ('00000000-0000-0000-0000-000000000212', 'outro@x.com');
-- cliente cria e altera a própria empresa: nada entra no registro do operador
with x as (insert into public.empresas (nome, plano) values ('Cliente Auditado', 'gratis') returning id) insert into ids select 'AU', id from x;
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000211', 'admin' from ids where k='AU';
update public.empresas set plano = 'individual', plano_fim = now() + interval '20 days' where id = (select v from ids where k='AU');
select pg_temp.confere((select count(*) from public.auditoria_operador) = 0, 'ações do cliente e do servidor não entram no registro do operador');
-- o cliente não vê nem chama nada da auditoria
select pg_temp.como('00000000-0000-0000-0000-000000000211');
select pg_temp.deve_falhar($q$select count(*) from public.auditoria_operador$q$, 'cliente ler a tabela de auditoria');
select pg_temp.deve_falhar($q$insert into public.auditoria_operador (acao) values ('contrato')$q$, 'cliente gravar na auditoria');
select pg_temp.deve_falhar($q$select public.listar_auditoria()$q$, 'cliente listar a auditoria');
select pg_temp.deve_falhar($q$select public.painel_visao_geral()$q$, 'cliente abrir a visão geral');
select pg_temp.deve_falhar(format($q$select public.registrar_acesso_operador(%L)$q$, (select v from ids where k='AU')), 'cliente registrar acesso de operador');
select pg_temp.deve_falhar($q$select public.registrar_auditoria('contrato', null, 'x')$q$, 'cliente chamar a função interna de registro');
reset role;
-- operador: cada ação deixa um registro
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select public.congelar_empresa((select v from ids where k='AU'), 'Pendência de pagamento');
select public.descongelar_empresa((select v from ids where k='AU'));
select public.definir_pessoa_fisica((select v from ids where k='AU'), true);
select public.definir_contrato_empresa((select v from ids where k='AU'), 'individual', 'anual', now(), now() + interval '365 days', 1, 0, 0);
select public.excluir_empresa((select v from ids where k='AU'));
select public.restaurar_empresa((select v from ids where k='AU'));
select pg_temp.confere((select string_agg(x ->> 'acao', ',' order by (x ->> 'id')::bigint) from jsonb_array_elements(public.listar_auditoria() -> 'itens') x)
  = 'congelar,descongelar,pessoa_fisica,contrato,excluir_empresa,restaurar_empresa', 'cada ação do operador gera um registro');
select pg_temp.confere((public.listar_auditoria() -> 'itens' -> 0 ->> 'acao') = 'restaurar_empresa', 'a lista vem da mais recente para a mais antiga');
select pg_temp.confere((select x -> 'detalhes' ->> 'motivo' from jsonb_array_elements(public.listar_auditoria(p_acao => 'congelar') -> 'itens') x) = 'Pendência de pagamento', 'congelar guarda o motivo');
select pg_temp.confere((select x ->> 'operador_email' from jsonb_array_elements(public.listar_auditoria(p_acao => 'congelar') -> 'itens') x) = 'mestre@x', 'o registro guarda quem agiu');
select pg_temp.confere((select (x -> 'detalhes') ? 'plano_fim' from jsonb_array_elements(public.listar_auditoria(p_acao => 'contrato') -> 'itens') x), 'contrato guarda antes e depois do que mudou (fim do plano)');
select pg_temp.confere((select x -> 'detalhes' -> 'ciclo' ->> 'para' from jsonb_array_elements(public.listar_auditoria(p_acao => 'contrato') -> 'itens') x) = 'anual'
  and not ((select x -> 'detalhes' from jsonb_array_elements(public.listar_auditoria(p_acao => 'contrato') -> 'itens') x) ? 'plano'), 'contrato: plano não mudou, então não aparece');
select pg_temp.confere((select (x -> 'detalhes' ->> 'pessoa_fisica')::boolean from jsonb_array_elements(public.listar_auditoria(p_acao => 'pessoa_fisica') -> 'itens') x), 'pessoa física guarda o valor novo');
-- abrir empresa de cliente: registra uma vez dentro de 10 minutos
select public.registrar_acesso_operador((select v from ids where k='AU'));
select public.registrar_acesso_operador((select v from ids where k='AU'));
select pg_temp.confere((public.listar_auditoria(p_acao => 'abrir_empresa') ->> 'total')::int = 1, 'abrir a mesma empresa duas vezes em seguida registra uma vez');
select pg_temp.deve_falhar($q$select public.registrar_acesso_operador('00000000-0000-0000-0000-00000000dead')$q$, 'acesso a empresa que não existe');
-- filtro por empresa e por ação; ação inválida simplesmente não acha nada
select pg_temp.confere((public.listar_auditoria(p_empresa => (select v from ids where k='AU')) ->> 'total')::int = 7, 'filtro por empresa traz as 7 ações dela');
select pg_temp.confere((public.listar_auditoria(p_empresa => '00000000-0000-0000-0000-00000000dead') ->> 'total')::int = 0, 'filtro por empresa sem registro volta vazio');
select pg_temp.confere((public.listar_auditoria(limite => 3) -> 'itens') is not null and jsonb_array_length(public.listar_auditoria(limite => 3) -> 'itens') = 3, 'limite respeitado');
-- operador cria empresa contratada: um registro de criação, sem repetir o contrato
select public.criar_empresa_contratada('Contratada Auditada', 'individual', null, now(), now() + interval '365 days', 1, 0, 0) as id \gset novo_
reset role;
select pg_temp.confere((select count(*) from public.auditoria_operador where empresa_nome = 'Contratada Auditada' and acao = 'criar_empresa') = 1
  and (select count(*) from public.auditoria_operador where empresa_nome = 'Contratada Auditada' and acao = 'contrato') = 0, 'nova empresa contratada: 1 registro de criação e nenhum de contrato repetido');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
-- chamado resolvido e reaberto
reset role;
select set_config('request.jwt.claim.sub', '', false);
insert into public.chamados (empresa_id, usuario_id, email, assunto, mensagem) select v, '00000000-0000-0000-0000-000000000211', 'cli@x.com', 'Assunto auditado', 'Mensagem' from ids where k='AU';
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select public.resolver_chamado((select id from public.chamados where assunto = 'Assunto auditado'));
select public.resolver_chamado((select id from public.chamados where assunto = 'Assunto auditado'), false);
select pg_temp.confere((public.listar_auditoria(p_acao => 'resolver_chamado') ->> 'total')::int = 1 and (public.listar_auditoria(p_acao => 'reabrir_chamado') ->> 'total')::int = 1, 'resolver e reabrir chamado ficam registrados');
select pg_temp.confere((select x -> 'detalhes' ->> 'assunto' from jsonb_array_elements(public.listar_auditoria(p_acao => 'resolver_chamado') -> 'itens') x) = 'Assunto auditado', 'o registro do chamado diz o assunto');
-- ninguém altera nem apaga o registro (nem o operador, pela API)
select pg_temp.deve_falhar($q$update public.auditoria_operador set acao = 'contrato'$q$, 'operador alterar registro de auditoria');
select pg_temp.deve_falhar($q$delete from public.auditoria_operador$q$, 'operador apagar registro de auditoria');
-- apagar de vez (plano Grátis): o registro sobrevive à empresa
reset role;
with x as (insert into public.empresas (nome, plano) values ('Gratis Auditada', 'gratis') returning id) insert into ids select 'GA', id from x;
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select public.excluir_empresa((select v from ids where k='GA'), true);
reset role;
select pg_temp.confere((select count(*) from public.auditoria_operador where empresa_nome = 'Gratis Auditada' and acao = 'apagar_empresa') = 1
  and (select x ->> 'empresa_existe' from jsonb_array_elements(public.listar_auditoria(p_acao => 'apagar_empresa') -> 'itens') x where x ->> 'empresa_nome' = 'Gratis Auditada') = 'false', 'apagar a empresa deixa o registro, marcado como empresa que não existe mais');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
-- visão geral
select pg_temp.confere((public.painel_visao_geral() -> 'empresas' ->> 'ativas')::int = (select count(*) from public.empresas where excluida_em is null), 'visão geral: empresas ativas batem com a tabela');
reset role;
select set_config('request.jwt.claim.sub', '', false);
create temp table vg_contas as select count(*)::int as n from auth.users;
grant select on vg_contas to authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere((public.painel_visao_geral() -> 'contas' ->> 'total')::int = (select n from vg_contas), 'visão geral: total de contas');
select pg_temp.confere(jsonb_array_length(public.painel_visao_geral() -> 'por_mes') = 6 and (public.painel_visao_geral() -> 'por_mes' -> 5 ->> 'mes') = to_char(now(), 'YYYY-MM'), 'visão geral: seis meses, o último é o atual');
select pg_temp.confere((public.painel_visao_geral() -> 'por_mes' -> 5 ->> 'empresas')::int >= 2, 'visão geral: cadastros do mês atual');
reset role;
update public.empresas set plano_fim = now() + interval '10 days' where id = (select v from ids where k='AU');
update public.empresas set plano_fim = now() - interval '5 days', criado_em = now() - interval '400 days' where nome = 'Contratada Auditada';
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere((select count(*) from jsonb_array_elements(public.painel_visao_geral() -> 'a_vencer' -> 'itens') x where x ->> 'nome' = 'Cliente Auditado') = 1, 'visão geral: contrato que vence em 10 dias aparece em "a vencer"');
select pg_temp.confere((select x ->> 'exclusao_prevista' is not null from jsonb_array_elements(public.painel_visao_geral() -> 'encerradas' -> 'itens') x where x ->> 'nome' = 'Contratada Auditada'), 'visão geral: plano Individual encerrado mostra a exclusão prevista');
select pg_temp.confere((public.painel_visao_geral() ->> 'chamados_abertos')::int = (select count(*) from public.chamados where status = 'aberto'), 'visão geral: chamados em aberto');
reset role;
-- limpeza
delete from public.empresas where id in (select v from ids where k in ('AU')) or nome = 'Contratada Auditada';
delete from auth.users where id in ('00000000-0000-0000-0000-000000000211', '00000000-0000-0000-0000-000000000212');

-- ---------------------------------------------------------------------------
-- 51) Teto de empresas por conta e fim do adicionar_membro (migração 20261221000048)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', false);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000221', 'conta5@x.com'), ('00000000-0000-0000-0000-000000000222', 'conta6@x.com');
select pg_temp.confere(to_regprocedure('public.adicionar_membro(uuid,text,public.papel)') is null, 'adicionar_membro foi removida');
select pg_temp.confere(not has_function_privilege('authenticated', 'public.max_empresas_por_conta()', 'execute') and public.max_empresas_por_conta() = 5, 'o teto é 5 e a função auxiliar não é executável por usuário logado');
select pg_temp.como('00000000-0000-0000-0000-000000000221');
select public.criar_empresa('Conta5 Emp 1');
select pg_temp.deve_falhar($q$select public.criar_empresa('Conta5 Gratis 2')$q$, 'segunda empresa no plano Grátis (regra que já existia)');
reset role;
update public.empresas set plano = 'individual' where nome = 'Conta5 Emp 1';
select pg_temp.como('00000000-0000-0000-0000-000000000221');
select public.criar_empresa('Conta5 Emp 2');
reset role; update public.empresas set plano = 'individual' where nome = 'Conta5 Emp 2';
select pg_temp.como('00000000-0000-0000-0000-000000000221');
select public.criar_empresa('Conta5 Emp 3');
reset role; update public.empresas set plano = 'individual' where nome = 'Conta5 Emp 3';
select pg_temp.como('00000000-0000-0000-0000-000000000221');
select public.criar_empresa('Conta5 Emp 4');
reset role; update public.empresas set plano = 'individual' where nome = 'Conta5 Emp 4';
select pg_temp.como('00000000-0000-0000-0000-000000000221');
select public.criar_empresa('Conta5 Emp 5');
reset role; update public.empresas set plano = 'individual' where nome = 'Conta5 Emp 5';
select pg_temp.como('00000000-0000-0000-0000-000000000221');
select pg_temp.deve_falhar($q$select public.criar_empresa('Conta5 Emp 6')$q$, 'sexta empresa da mesma conta');
select pg_temp.confere(position('máximo permitido' in pg_temp.erro_de($q$select public.criar_empresa('Conta5 Emp 6')$q$)) > 0
  and position('LIMITE_PLANO:' in pg_temp.erro_de($q$select public.criar_empresa('Conta5 Emp 6')$q$)) > 0, 'a recusa usa a mensagem de limite que a tela já mostra');
-- outra conta não é afetada
select pg_temp.como('00000000-0000-0000-0000-000000000222');
select public.criar_empresa('Conta6 Emp 1');
select pg_temp.confere((select count(*) from public.empresas where nome like 'Conta6%') = 1, 'outra conta cria a sua empresa normalmente');
-- empresa excluída (seção Excluídas) deixa de contar
reset role;
update public.empresas set excluida_em = now() where nome = 'Conta5 Emp 5';
select pg_temp.como('00000000-0000-0000-0000-000000000221');
select public.criar_empresa('Conta5 Emp 6');
select pg_temp.confere((select count(*) from public.empresas where nome like 'Conta5 Emp %' and excluida_em is null) = 5, 'depois de excluir uma, a conta volta ao teto de 5 ativas');
reset role;
update public.empresas set plano = 'individual' where nome = 'Conta5 Emp 6';
-- quem opera a plataforma cria empresas contratadas sem ser barrado
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select public.criar_empresa_contratada('Contratada ' || g, 'individual', null, now(), now() + interval '365 days', 1, 0, 0) from generate_series(1, 7) g;
select pg_temp.confere((select count(*) from public.empresas where nome like 'Contratada %') = 7, 'o operador cria 7 empresas contratadas seguidas');
reset role;
delete from public.empresas where nome like 'Conta5 Emp %' or nome like 'Conta6 Emp %' or nome like 'Contratada %';
delete from auth.users where id in ('00000000-0000-0000-0000-000000000221', '00000000-0000-0000-0000-000000000222');

-- ---------------------------------------------------------------------------
-- 52) Cobrança: pedidos, pagamentos do Mercado Pago e liberação do plano (migração 20261222000049)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', false);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000231', 'cobranca@x.com');
select pg_temp.como('00000000-0000-0000-0000-000000000231');
insert into ids values ('CB', public.criar_empresa('Cliente Cobranca'));
-- cliente comum não gera, não cancela, não lista e não registra pagamento; as tabelas são fechadas
select pg_temp.deve_falhar(format($q$select public.criar_pedido(%L, 'empresa', 'anual', 1, 5, 5, 100000, 1, 'tentativa')$q$, (select v from ids where k='CB')), 'cliente gerar cobrança');
select pg_temp.deve_falhar($q$select public.listar_pedidos(gen_random_uuid())$q$, 'cliente listar cobranças');
select pg_temp.deve_falhar($q$select public.cancelar_pedido(gen_random_uuid())$q$, 'cliente cancelar cobrança');
select pg_temp.deve_falhar($q$select public.resolver_pendencia_pedido(gen_random_uuid())$q$, 'cliente resolver pendência');
select pg_temp.deve_falhar($q$select public.registrar_pagamento_mp(gen_random_uuid(), 'x', 'approved', 100, null, 1)$q$, 'cliente registrar pagamento');
select pg_temp.deve_falhar($q$select public.aplicar_pedido(gen_random_uuid())$q$, 'cliente aplicar pedido');
select pg_temp.deve_falhar($q$select public.aplicar_contrato(gen_random_uuid(), 'empresa', 'anual', now(), now() + interval '1 year', 1, 5, 5)$q$, 'cliente aplicar contrato direto');
select pg_temp.deve_falhar($q$select * from public.pedidos$q$, 'cliente ler pedidos');
select pg_temp.deve_falhar($q$select * from public.pagamentos$q$, 'cliente ler pagamentos');
select pg_temp.deve_falhar($q$insert into public.pedidos (empresa_id, empresa_nome, plano, ciclo, meses, usuarios_admin, usuarios_padrao, usuarios_premium, valor_centavos, descricao) values (gen_random_uuid(), 'x', 'empresa', 'anual', 12, 1, 5, 5, 100, 'abc')$q$, 'cliente inserir pedido');
reset role;
select pg_temp.confere(not has_function_privilege('authenticated', 'public.registrar_pagamento_mp(uuid,text,text,bigint,text,integer)', 'execute')
  and has_function_privilege('service_role', 'public.registrar_pagamento_mp(uuid,text,text,bigint,text,integer)', 'execute')
  and not has_function_privilege('anon', 'public.criar_pedido(uuid,text,text,integer,integer,integer,bigint,integer,text,boolean)', 'execute'), 'privilégios das funções de cobrança');
select pg_temp.confere(to_regclass('public.pedidos') is not null and (select relrowsecurity from pg_class where oid = 'public.pedidos'::regclass)
  and (select relrowsecurity from pg_class where oid = 'public.pagamentos'::regclass), 'tabelas de cobrança com RLS');

-- o operador gera cobranças; as regras do contrato valem também para o pedido
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.deve_falhar(format($q$select public.criar_pedido(%L, 'empresa', 'anual', 1, 4, 5, 100000, 1, 'poucos usuários')$q$, (select v from ids where k='CB')), 'pedido Empresa com menos de 10 usuários');
select pg_temp.deve_falhar(format($q$select public.criar_pedido(%L, 'empresa', 'anual', 0, 5, 5, 100000, 1, 'sem administrador')$q$, (select v from ids where k='CB')), 'pedido sem administrador');
select pg_temp.deve_falhar(format($q$select public.criar_pedido(%L, 'empresa', null, 1, 5, 5, 100000, 1, 'sem ciclo')$q$, (select v from ids where k='CB')), 'pedido Empresa sem ciclo');
select pg_temp.deve_falhar(format($q$select public.criar_pedido(%L, 'empresa', 'anual', 1, 5, 5, 0, 1, 'valor zero')$q$, (select v from ids where k='CB')), 'pedido de valor zero');
select pg_temp.deve_falhar(format($q$select public.criar_pedido(%L, 'gratis', null, null, null, null, 100000, 1, 'plano gratis')$q$, (select v from ids where k='CB')), 'pedido de plano Grátis');
select pg_temp.deve_falhar($q$select public.criar_pedido(gen_random_uuid(), 'individual', null, null, null, null, 149000, 1, 'empresa inexistente')$q$, 'pedido para empresa inexistente');
select pg_temp.deve_falhar(format($q$select public.criar_pedido(%L, 'individual', null, null, null, null, 149000, 1, '  ')$q$, (select v from ids where k='CB')), 'pedido sem descrição');
insert into ids select 'P1', public.criar_pedido((select v from ids where k='CB'), 'empresa', 'anual', 1, 6, 5, 4200000, 12, 'Plano Empresa anual');
insert into ids select 'P2', public.criar_pedido((select v from ids where k='CB'), 'empresa', 'mensal', 1, 6, 5, 420000, 12, 'Plano Empresa mensal');
reset role;
select pg_temp.confere((select parcelas_max from public.pedidos where id = (select v from ids where k='P1')) = 12 and (select meses from public.pedidos where id = (select v from ids where k='P1')) = 12, 'anual: 12 meses e até 12 parcelas');
select pg_temp.confere((select parcelas_max from public.pedidos where id = (select v from ids where k='P2')) = 1 and (select meses from public.pedidos where id = (select v from ids where k='P2')) = 1, 'mensal: 1 mês e parcela única');
select pg_temp.confere((select status from public.pedidos where id = (select v from ids where k='P1')) = 'aberto' and (select plano from public.empresas where id = (select v from ids where k='CB')) = 'gratis', 'gerar a cobrança não muda o contrato');
select pg_temp.confere((select count(*) from public.auditoria_operador where acao = 'gerar_cobranca' and empresa_id = (select v from ids where k='CB')) = 2, 'gerar cobrança fica na auditoria do operador');

-- pagamento: só a chave de serviço registra
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
select pg_temp.confere(public.registrar_pagamento_mp((select v from ids where k='P1'), 'mp-1', 'pending', 4200000, 'pix', 1) ->> 'resultado' = 'registrado', 'pagamento pendente é registrado');
select pg_temp.confere((select status from public.pedidos where id = (select v from ids where k='P1')) = 'aberto', 'pendente não libera o plano');
select pg_temp.confere(public.registrar_pagamento_mp((select v from ids where k='P1'), 'mp-2', 'approved', 4199999, 'credit_card', 3) ->> 'resultado' = 'valor_divergente', 'valor diferente do pedido não libera');
select pg_temp.confere((select status from public.pedidos where id = (select v from ids where k='P1')) = 'aberto' and (select pendencia from public.pedidos where id = (select v from ids where k='P1')) like '%valor diferente%', 'valor diferente deixa pendência e o pedido aberto');
select pg_temp.confere(public.registrar_pagamento_mp((select v from ids where k='P1'), 'mp-1', 'approved', 4200000, 'pix', 1) ->> 'resultado' = 'aplicado', 'pagamento aprovado aplica o contrato');
reset role;
select pg_temp.confere((select plano from public.empresas where id = (select v from ids where k='CB')) = 'empresa'
  and (select ciclo from public.empresas where id = (select v from ids where k='CB')) = 'anual'
  and (select usuarios_padrao from public.empresas where id = (select v from ids where k='CB')) = 6
  and (select usuarios_premium from public.empresas where id = (select v from ids where k='CB')) = 5, 'contrato aplicado: plano, ciclo e vagas');
select pg_temp.confere(((select plano_fim from public.empresas where id = (select v from ids where k='CB')) at time zone 'America/Sao_Paulo')::date
  = ((now() at time zone 'America/Sao_Paulo')::date + interval '12 months')::date
  and ((select plano_fim from public.empresas where id = (select v from ids where k='CB')) at time zone 'America/Sao_Paulo')::time = '23:59:59', 'o plano vale 12 meses, até o fim do dia');
select pg_temp.confere((select status from public.pedidos where id = (select v from ids where k='P1')) = 'pago' and (select pendencia from public.pedidos where id = (select v from ids where k='P1')) is null
  and (select aplicado_em from public.pedidos where id = (select v from ids where k='P1')) is not null, 'pedido pago, sem pendência');
create temp table cb_fim as select plano_fim as f from public.empresas where id = (select v from ids where k='CB');
-- o mesmo aviso repetido não duplica nem estende de novo
set role service_role;
select pg_temp.confere(public.registrar_pagamento_mp((select v from ids where k='P1'), 'mp-1', 'approved', 4200000, 'pix', 1) ->> 'resultado' = 'ja_aplicado', 'aviso repetido: já aplicado');
reset role;
select pg_temp.confere((select count(*) from public.pagamentos where pedido_id = (select v from ids where k='P1')) = 2, 'o mesmo identificador do Mercado Pago não duplica linha');
select pg_temp.confere((select plano_fim from public.empresas where id = (select v from ids where k='CB')) = (select f from cb_fim), 'aviso repetido não estende o plano outra vez');
-- um segundo pagamento aprovado para o mesmo pedido é sinalizado
set role service_role;
select pg_temp.confere(public.registrar_pagamento_mp((select v from ids where k='P1'), 'mp-9', 'approved', 4200000, 'credit_card', 1) ->> 'resultado' = 'duplicado', 'segundo pagamento do mesmo pedido: duplicado');
reset role;
select pg_temp.confere((select pendencia from public.pedidos where id = (select v from ids where k='P1')) like '%duplicado%' and (select plano_fim from public.empresas where id = (select v from ids where k='CB')) = (select f from cb_fim), 'duplicado deixa pendência e não estende');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select public.resolver_pendencia_pedido((select v from ids where k='P1'));
reset role;
select pg_temp.confere((select pendencia from public.pedidos where id = (select v from ids where k='P1')) is null, 'o operador resolve a pendência');

-- renovação antecipada: soma ao fim atual
insert into ids select 'P3', public.criar_pedido((select v from ids where k='CB'), 'empresa', 'anual', 1, 6, 5, 4200000, 1, 'Renovação');
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
select public.registrar_pagamento_mp((select v from ids where k='P3'), 'mp-3', 'approved', 4200000, 'boleto', 1);
reset role;
select pg_temp.confere(((select plano_fim from public.empresas where id = (select v from ids where k='CB')) at time zone 'America/Sao_Paulo')
  = ((select f from cb_fim) at time zone 'America/Sao_Paulo') + interval '12 months', 'renovação antecipada soma 12 meses ao fim atual');

-- pedido que não é renovação (primeira contratação): conta a partir do pagamento, sem somar ao que já estava contratado
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'PR', public.criar_pedido((select v from ids where k='CB'), 'empresa', 'anual', 1, 6, 5, 4200000, 1, 'Primeira contratação', false);
reset role;
select pg_temp.confere((select not renovacao from public.pedidos where id = (select v from ids where k='PR')), 'pedido marcado como primeira contratação');
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
select public.registrar_pagamento_mp((select v from ids where k='PR'), 'mp-7', 'approved', 4200000, 'pix', 1);
reset role;
select pg_temp.confere(((select plano_fim from public.empresas where id = (select v from ids where k='CB')) at time zone 'America/Sao_Paulo')::date
  = ((now() at time zone 'America/Sao_Paulo')::date + interval '12 months')::date, 'sem renovação: 12 meses a partir de hoje, não soma ao plano vigente');

-- cobrança cancelada: paga depois, vira pendência e não mexe no contrato
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select public.cancelar_pedido((select v from ids where k='P2'));
select pg_temp.deve_falhar(format($q$select public.cancelar_pedido(%L)$q$, (select v from ids where k='P2')), 'cancelar de novo');
select pg_temp.deve_falhar(format($q$select public.cancelar_pedido(%L)$q$, (select v from ids where k='P1')), 'cancelar cobrança já paga');
reset role;
create temp table cb_fim2 as select plano_fim as f from public.empresas where id = (select v from ids where k='CB');
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
select pg_temp.confere(public.registrar_pagamento_mp((select v from ids where k='P2'), 'mp-4', 'approved', 420000, 'credit_card', 1) ->> 'resultado' = 'pago_apos_cancelar', 'pagamento depois de cancelar');
reset role;
select pg_temp.confere((select plano_fim from public.empresas where id = (select v from ids where k='CB')) = (select f from cb_fim2)
  and (select pendencia from public.pedidos where id = (select v from ids where k='P2')) like '%cancelada%', 'pago depois de cancelar: contrato intacto e pendência para o operador');

-- estorno
set role service_role;
select pg_temp.confere(public.registrar_pagamento_mp((select v from ids where k='P3'), 'mp-3', 'refunded', 4200000, 'boleto', 1) ->> 'resultado' = 'estornado', 'pagamento devolvido');
reset role;
select pg_temp.confere((select status from public.pedidos where id = (select v from ids where k='P3')) = 'estornado' and (select pendencia from public.pedidos where id = (select v from ids where k='P3')) is not null, 'estorno marca o pedido e avisa o operador');

-- um pagamento já ligado a um pedido não passa para outro
set role service_role;
select pg_temp.confere(public.registrar_pagamento_mp((select v from ids where k='P2'), 'mp-3', 'approved', 420000, 'pix', 1) ->> 'resultado' = 'pagamento_de_outro_pedido', 'o mesmo pagamento do Mercado Pago não vale para dois pedidos');
reset role;
select pg_temp.confere((select pedido_id from public.pagamentos where mp_pagamento_id = 'mp-3') = (select v from ids where k='P3'), 'o pagamento continua ligado ao pedido original');

-- pedido de pagamento para pedido desconhecido não quebra
set role service_role;
select pg_temp.confere(public.registrar_pagamento_mp(gen_random_uuid(), 'mp-x', 'approved', 100, null, 1) ->> 'resultado' = 'pedido_desconhecido', 'pagamento de pedido desconhecido é ignorado');
reset role;

-- Individual: contrato de 12 meses sem ciclo nem vagas
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'PI', public.criar_pedido((select v from ids where k='CB'), 'individual', 'anual', 9, 9, 9, 149000, 3, 'Individual');
reset role;
select pg_temp.confere((select ciclo is null and usuarios_padrao is null and parcelas_max = 3 and meses = 12 from public.pedidos where id = (select v from ids where k='PI')), 'pedido Individual: sem ciclo nem vagas');
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
select public.registrar_pagamento_mp((select v from ids where k='PI'), 'mp-5', 'approved', 149000, 'pix', 1);
reset role;
select pg_temp.confere((select plano from public.empresas where id = (select v from ids where k='CB')) = 'individual' and (select ciclo is null and usuarios_padrao is null from public.empresas where id = (select v from ids where k='CB')), 'Individual aplicado');
select pg_temp.confere(((select plano_fim from public.empresas where id = (select v from ids where k='CB')) at time zone 'America/Sao_Paulo')::date = ((now() at time zone 'America/Sao_Paulo')::date + interval '12 months')::date,
  'mudar de plano conta 12 meses a partir de hoje (não soma ao plano anterior)');

-- pago, mas o contrato não pode ser aplicado (empresa apagada): o pedido fica pago com a pendência escrita
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'PX', public.criar_pedido((select v from ids where k='CB'), 'individual', null, null, null, null, 149000, 1, 'Empresa que some');
reset role;
create temp table cb_empresa_id as select v from ids where k = 'CB';
grant select on cb_empresa_id to authenticated;
delete from public.empresas where id = (select v from ids where k='CB');
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
select pg_temp.confere(public.registrar_pagamento_mp((select v from ids where k='PX'), 'mp-6', 'approved', 149000, 'pix', 1) ->> 'resultado' = 'pago_sem_contrato', 'contrato impossível: pagamento mesmo assim registrado');
reset role;
select pg_temp.confere((select status from public.pedidos where id = (select v from ids where k='PX')) = 'pago' and (select pendencia from public.pedidos where id = (select v from ids where k='PX')) like '%não foi aplicado%', 'o pedido fica pago e com pendência');
-- a lista do operador traz os pagamentos e o registro de auditoria sobrevive
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere(jsonb_array_length(public.listar_pedidos((select v from cb_empresa_id))) = 6, 'o operador lista as 6 cobranças da empresa');
select pg_temp.confere((select jsonb_array_length(x -> 'pagamentos') from jsonb_array_elements(public.listar_pedidos((select v from cb_empresa_id))) x where x ->> 'descricao' = 'Plano Empresa anual') = 3, 'a lista traz os pagamentos de cada cobrança');
select pg_temp.confere((public.listar_auditoria(p_acao => 'cancelar_cobranca') ->> 'total')::int = 1, 'cancelar cobrança fica na auditoria');
reset role;
delete from public.pagamentos; delete from public.pedidos;
delete from auth.users where id = '00000000-0000-0000-0000-000000000231';

-- ---------------------------------------------------------------------------
-- 53) Cobrança pelo administrador da empresa (migração 20261222000050): contratar e renovar pela página Plano
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', false);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000232', 'dono-cobranca@x.com'), ('00000000-0000-0000-0000-000000000233', 'membro-cobranca@x.com'), ('00000000-0000-0000-0000-000000000234', 'estranho-cobranca@x.com');
select pg_temp.como('00000000-0000-0000-0000-000000000232');
insert into ids values ('CC', public.criar_empresa('Empresa Autoatendimento'));
reset role;
update public.empresas set plano = 'ilimitado' where id = (select v from ids where k = 'CC');   -- só para caber o 2º membro; volta ao Grátis logo abaixo
insert into public.membros (empresa_id, usuario_id, papel) select v, '00000000-0000-0000-0000-000000000233', 'orcamentista' from ids where k = 'CC';
update public.empresas set plano = 'gratis' where id = (select v from ids where k = 'CC');
-- tabelas e funções fechadas
select pg_temp.confere(not has_table_privilege('authenticated', 'public.plataforma_config', 'select')
  and not has_function_privilege('authenticated', 'public.preco_cobranca(text,text,integer,integer)', 'execute')
  and not has_function_privilege('anon', 'public.cobranca_disponivel()', 'execute')
  and not has_function_privilege('anon', 'public.criar_pedido_cliente(uuid,text,text,integer,integer,integer,boolean)', 'execute')
  and has_function_privilege('authenticated', 'public.pode_gerar_link(uuid)', 'execute'), 'privilégios do autoatendimento de cobrança');
select pg_temp.confere((select valor from public.plataforma_config where chave = 'autoatendimento_cobranca') = 'desligado', 'o autoatendimento nasce desligado');
select pg_temp.confere(public.preco_cobranca('empresa', 'anual', 6, 5) = 5350000 and public.preco_cobranca('empresa', 'mensal', 6, 5) = 535000
  and public.preco_cobranca('individual', null, null, null) = 199000 and public.preco_cobranca('empresa', 'anual', 10, 0) = 3500000, 'preço calculado no banco: R$ 350 padrão, R$ 650 premium, ano = 10 meses');

-- desligado: o administrador não contrata; quem opera a plataforma sim
select pg_temp.como('00000000-0000-0000-0000-000000000232');
select pg_temp.confere(not public.cobranca_disponivel(), 'administrador: autoatendimento desligado');
select pg_temp.confere(pg_temp.erro_de(format($q$select public.criar_pedido_cliente(%L, 'empresa', 'anual', 6, 5, 12)$q$, (select v from ids where k='CC'))) like '%ainda não está disponível%', 'desligado: administrador não cria cobrança');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere(public.cobranca_disponivel(), 'operador: sempre disponível');
insert into ids select 'CO', public.criar_pedido_cliente((select v from ids where k='CC'), 'individual', null, null, null, 1);
reset role;
select pg_temp.confere((select valor_centavos = 199000 and status = 'aberto' from public.pedidos where id = (select v from ids where k='CO')), 'operador cria pela mesma função');
update public.pedidos set status = 'cancelado' where id = (select v from ids where k='CO');

-- ligado
update public.plataforma_config set valor = 'ligado' where chave = 'autoatendimento_cobranca';
select pg_temp.como('00000000-0000-0000-0000-000000000232');
select pg_temp.confere(public.cobranca_disponivel(), 'ligado: administrador vê');
select pg_temp.como('00000000-0000-0000-0000-000000000233');
select pg_temp.deve_falhar(format($q$select public.criar_pedido_cliente(%L, 'empresa', 'anual', 6, 5, 12)$q$, (select v from ids where k='CC')), 'membro que não é administrador contratar');
select pg_temp.deve_falhar(format($q$select public.listar_pedidos_cliente(%L)$q$, (select v from ids where k='CC')), 'membro que não é administrador listar cobranças');
select pg_temp.como('00000000-0000-0000-0000-000000000234');
select pg_temp.deve_falhar(format($q$select public.criar_pedido_cliente(%L, 'empresa', 'anual', 6, 5, 12)$q$, (select v from ids where k='CC')), 'estranho contratar para empresa alheia');
select pg_temp.deve_falhar(format($q$select public.listar_pedidos_cliente(%L)$q$, (select v from ids where k='CC')), 'estranho listar cobranças alheias');

select pg_temp.como('00000000-0000-0000-0000-000000000232');
select pg_temp.deve_falhar(format($q$select public.criar_pedido_cliente(%L, 'empresa', 'anual', 4, 5, 12)$q$, (select v from ids where k='CC')), 'Empresa com 9 usuários');
select pg_temp.deve_falhar(format($q$select public.criar_pedido_cliente(%L, 'empresa', null, 6, 5, 12)$q$, (select v from ids where k='CC')), 'Empresa sem ciclo');
select pg_temp.deve_falhar(format($q$select public.criar_pedido_cliente(%L, 'empresa', 'anual', -1, 15, 12)$q$, (select v from ids where k='CC')), 'vagas negativas');
select pg_temp.deve_falhar(format($q$select public.criar_pedido_cliente(%L, 'ilimitado', 'anual', 6, 5, 12)$q$, (select v from ids where k='CC')), 'plano ilimitado não se compra');
select pg_temp.deve_falhar(format($q$select public.criar_pedido_cliente(%L, 'gratis', null, null, null, 1)$q$, (select v from ids where k='CC')), 'plano grátis não se compra');
select pg_temp.deve_falhar($q$select public.criar_pedido_cliente(gen_random_uuid(), 'individual', null, null, null, 1)$q$, 'empresa inexistente');
insert into ids select 'C1', public.criar_pedido_cliente((select v from ids where k='CC'), 'empresa', 'anual', 6, 5, 12, true);
insert into ids select 'C2', public.criar_pedido_cliente((select v from ids where k='CC'), 'empresa', 'mensal', 6, 5, 12);
insert into ids select 'C3', public.criar_pedido_cliente((select v from ids where k='CC'), 'individual', 'mensal', 9, 9, 3);
reset role;
select pg_temp.confere((select valor_centavos = 5350000 and parcelas_max = 12 and meses = 12 and usuarios_admin = 1 and usuarios_padrao = 6 and usuarios_premium = 5 and not renovacao
  and criado_por = '00000000-0000-0000-0000-000000000232' from public.pedidos where id = (select v from ids where k='C1')), 'anual: valor do banco (R$ 53.500), 12x, vagas e quem criou');
select pg_temp.confere((select valor_centavos = 535000 and parcelas_max = 1 and meses = 1 from public.pedidos where id = (select v from ids where k='C2')), 'mensal: valor do banco e parcela única mesmo pedindo 12x');
select pg_temp.confere((select valor_centavos = 199000 and parcelas_max = 3 and ciclo is null and usuarios_padrao is null from public.pedidos where id = (select v from ids where k='C3')), 'Individual: R$ 1.990, ignora ciclo e vagas enviados');
select pg_temp.confere((select pessoa_fisica from public.empresas where id = (select v from ids where k='CC')), 'pessoa física declarada pelo contratante liga a marca');
select pg_temp.confere((select plano from public.empresas where id = (select v from ids where k='CC')) = 'gratis', 'criar a cobrança não muda o plano');
select pg_temp.confere((select count(*) from public.auditoria_operador where empresa_id = (select v from ids where k='CC') and acao = 'gerar_cobranca') = 0, 'cobrança do cliente não entra na auditoria do operador');

-- limite de cobranças em aberto (5)
select pg_temp.como('00000000-0000-0000-0000-000000000232');
insert into ids select 'C4', public.criar_pedido_cliente((select v from ids where k='CC'), 'individual', null, null, null, 1);
insert into ids select 'C5', public.criar_pedido_cliente((select v from ids where k='CC'), 'individual', null, null, null, 1);
select pg_temp.deve_falhar(format($q$select public.criar_pedido_cliente(%L, 'individual', null, null, null, 1)$q$, (select v from ids where k='CC')), 'a sexta cobrança em aberto');

-- lista do cliente: sem campos internos
select pg_temp.confere(jsonb_array_length(public.listar_pedidos_cliente((select v from ids where k='CC'))) = 6, 'o administrador lista as cobranças da empresa');
select pg_temp.confere(not exists (select 1 from jsonb_array_elements(public.listar_pedidos_cliente((select v from ids where k='CC'))) x
  where x ? 'pendencia' or x ? 'criado_por' or x ? 'mp_preferencia_id' or x ? 'empresa_id'), 'a lista do cliente não traz campos internos');

-- cancelar
select pg_temp.confere(public.pode_gerar_link((select v from ids where k='C4')), 'administrador pode gerar o link do pedido da própria empresa');
select public.cancelar_pedido_cliente((select v from ids where k='C4'));
select pg_temp.deve_falhar(format($q$select public.cancelar_pedido_cliente(%L)$q$, (select v from ids where k='C4')), 'cancelar de novo');
select pg_temp.como('00000000-0000-0000-0000-000000000234');
select pg_temp.deve_falhar(format($q$select public.cancelar_pedido_cliente(%L)$q$, (select v from ids where k='C5')), 'estranho cancelar cobrança alheia');
select pg_temp.confere(not public.pode_gerar_link((select v from ids where k='C5')), 'estranho não gera link de cobrança alheia');
select pg_temp.como('00000000-0000-0000-0000-000000000233');
select pg_temp.confere(not public.pode_gerar_link((select v from ids where k='C5')), 'membro comum não gera link');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere(public.pode_gerar_link((select v from ids where k='C5')), 'operador gera link de qualquer cobrança');

-- desligar de novo bloqueia o administrador (e o link) mas não o operador
reset role;
update public.plataforma_config set valor = 'desligado' where chave = 'autoatendimento_cobranca';
select pg_temp.como('00000000-0000-0000-0000-000000000232');
select pg_temp.confere(not public.pode_gerar_link((select v from ids where k='C5')), 'desligado: administrador não gera link');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere(public.pode_gerar_link((select v from ids where k='C5')), 'desligado: operador ainda gera link');
reset role;
update public.plataforma_config set valor = 'ligado' where chave = 'autoatendimento_cobranca';

-- pagamento aprovado aplica o contrato; depois a renovação soma e não deixa reduzir nem trocar de plano
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
select pg_temp.confere(public.registrar_pagamento_mp((select v from ids where k='C1'), 'mp-c1', 'approved', 5350000, 'credit_card', 12) ->> 'resultado' = 'aplicado', 'pagamento do pedido do cliente aplica o contrato');
reset role;
select pg_temp.confere((select plano = 'empresa' and ciclo = 'anual' and usuarios_padrao = 6 and usuarios_premium = 5 from public.empresas where id = (select v from ids where k='CC')), 'contrato aplicado');
create temp table cc_fim as select plano_fim as f from public.empresas where id = (select v from ids where k='CC');
select pg_temp.como('00000000-0000-0000-0000-000000000232');
select pg_temp.deve_falhar(format($q$select public.criar_pedido_cliente(%L, 'empresa', 'anual', 5, 5, 1)$q$, (select v from ids where k='CC')), 'reduzir vagas com o plano em vigor');
select pg_temp.deve_falhar(format($q$select public.criar_pedido_cliente(%L, 'individual', null, null, null, 1)$q$, (select v from ids where k='CC')), 'trocar de plano com outro plano pago em vigor');
select public.cancelar_pedido_cliente((select v from ids where k='C2'));
select public.cancelar_pedido_cliente((select v from ids where k='C3'));
insert into ids select 'C6', public.criar_pedido_cliente((select v from ids where k='CC'), 'empresa', 'anual', 7, 5, 1);
reset role;
select pg_temp.confere((select renovacao and valor_centavos = 5700000 from public.pedidos where id = (select v from ids where k='C6')), 'renovação com mais vagas: marcada como renovação e valor do banco');
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
select public.registrar_pagamento_mp((select v from ids where k='C6'), 'mp-c6', 'approved', 5700000, 'pix', 1);
reset role;
select pg_temp.confere(((select plano_fim from public.empresas where id = (select v from ids where k='CC')) at time zone 'America/Sao_Paulo')
  = ((select f from cc_fim) at time zone 'America/Sao_Paulo') + interval '12 months'
  and (select usuarios_padrao from public.empresas where id = (select v from ids where k='CC')) = 7, 'renovação soma 12 meses ao fim atual e amplia as vagas');
-- o cliente vê o pagamento e a situação, sem a pendência
select pg_temp.como('00000000-0000-0000-0000-000000000232');
select pg_temp.confere((select x ->> 'status' = 'pago' and jsonb_array_length(x -> 'pagamentos') = 1 and x -> 'link_pagamento' = 'null'::jsonb
  from jsonb_array_elements(public.listar_pedidos_cliente((select v from ids where k='CC'))) x where x ->> 'id' = (select v::text from ids where k='C6')), 'o cliente vê a cobrança paga e o pagamento');
reset role;
delete from public.pagamentos; delete from public.pedidos;
update public.plataforma_config set valor = 'desligado' where chave = 'autoatendimento_cobranca';
delete from public.empresas where id = (select v from ids where k='CC');
delete from auth.users where id in ('00000000-0000-0000-0000-000000000232', '00000000-0000-0000-0000-000000000233', '00000000-0000-0000-0000-000000000234');

-- ---------------------------------------------------------------------------
-- 54) Devolução de pagamento pelo painel (migração 20261222000051)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', false);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000235', 'devolucao@x.com');
select pg_temp.como('00000000-0000-0000-0000-000000000235');
insert into ids values ('DV', public.criar_empresa('Empresa Devolucao'));
select pg_temp.deve_falhar($q$select public.registrar_estorno(gen_random_uuid(), '00000000-0000-0000-0000-0000000000fa', true)$q$, 'cliente registrar estorno');
reset role;
select pg_temp.confere(not has_function_privilege('authenticated', 'public.registrar_estorno(uuid,uuid,boolean)', 'execute')
  and not has_function_privilege('anon', 'public.registrar_estorno(uuid,uuid,boolean)', 'execute')
  and has_function_privilege('service_role', 'public.registrar_estorno(uuid,uuid,boolean)', 'execute'), 'privilégios de registrar_estorno');

-- duas cobranças pagas: uma devolvida com encerramento do plano, outra sem
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'D1', public.criar_pedido((select v from ids where k='DV'), 'empresa', 'anual', 1, 6, 5, 4200000, 1, 'Devolução com encerramento', false);
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
select pg_temp.confere(public.registrar_estorno((select v from ids where k='D1'), '00000000-0000-0000-0000-0000000000fa', true) ->> 'resultado' = 'pedido_nao_pago', 'não se devolve cobrança que não foi paga');
select public.registrar_pagamento_mp((select v from ids where k='D1'), 'mp-d1', 'approved', 4200000, 'credit_card', 1);
reset role;
select pg_temp.confere((select plano = 'empresa' and plano_fim > now() + interval '300 days' from public.empresas where id = (select v from ids where k='DV')), 'antes da devolução o plano está em vigor');
set role service_role;
select pg_temp.confere(public.registrar_estorno((select v from ids where k='D1'), '00000000-0000-0000-0000-0000000000fa', true) ->> 'resultado' = 'estornado', 'devolução registrada');
reset role;
select pg_temp.confere((select status = 'estornado' and pendencia is null from public.pedidos where id = (select v from ids where k='D1')), 'pedido estornado, sem pendência');
select pg_temp.confere((select status = 'refunded' from public.pagamentos where mp_pagamento_id = 'mp-d1'), 'pagamento marcado como devolvido');
select pg_temp.confere((select plano_fim <= now() and plano = 'empresa' and usuarios_padrao = 6 from public.empresas where id = (select v from ids where k='DV')), 'plano encerrado na hora e o contrato (vagas) preservado');
select pg_temp.confere((select count(*) from public.auditoria_operador where acao = 'devolver_cobranca' and empresa_id = (select v from ids where k='DV')
  and operador_id = '00000000-0000-0000-0000-0000000000fa' and (detalhes ->> 'plano_encerrado')::boolean and (detalhes ->> 'valor_centavos')::bigint = 4200000) = 1, 'devolução na auditoria, em nome do operador');
-- repetir não duplica nem mexe de novo
set role service_role;
select pg_temp.confere(public.registrar_estorno((select v from ids where k='D1'), '00000000-0000-0000-0000-0000000000fa', true) ->> 'resultado' = 'ja_estornado', 'devolver de novo: já estornado');
reset role;
select pg_temp.confere((select count(*) from public.auditoria_operador where acao = 'devolver_cobranca' and empresa_id = (select v from ids where k='DV')) = 1, 'repetir não duplica a auditoria');

-- sem encerrar: o plano continua
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'D2', public.criar_pedido((select v from ids where k='DV'), 'empresa', 'anual', 1, 6, 5, 4200000, 1, 'Devolução sem encerramento', false);
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
select public.registrar_pagamento_mp((select v from ids where k='D2'), 'mp-d2', 'approved', 4200000, 'pix', 1);
reset role;
create temp table dv_fim as select plano_fim as f from public.empresas where id = (select v from ids where k='DV');
set role service_role;
select pg_temp.confere(public.registrar_estorno((select v from ids where k='D2'), '00000000-0000-0000-0000-0000000000fa', false) -> 'plano_encerrado' = 'false'::jsonb, 'sem pedir encerramento, nada é encerrado');
reset role;
select pg_temp.confere((select plano_fim from public.empresas where id = (select v from ids where k='DV')) = (select f from dv_fim), 'o plano continua como estava');

-- o aviso do Mercado Pago chegou antes: pedido "estornado" com pendência; a devolução do painel resolve
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'D3', public.criar_pedido((select v from ids where k='DV'), 'empresa', 'anual', 1, 6, 5, 4200000, 1, 'Aviso antes', true);
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
select public.registrar_pagamento_mp((select v from ids where k='D3'), 'mp-d3', 'approved', 4200000, 'pix', 1);
select public.registrar_pagamento_mp((select v from ids where k='D3'), 'mp-d3', 'refunded', 4200000, 'pix', 1);
reset role;
select pg_temp.confere((select status = 'estornado' and pendencia is not null from public.pedidos where id = (select v from ids where k='D3')), 'aviso de devolução deixa pendência');
set role service_role;
select pg_temp.confere(public.registrar_estorno((select v from ids where k='D3'), '00000000-0000-0000-0000-0000000000fa', false) ->> 'resultado' = 'estornado', 'a devolução do painel resolve a pendência do aviso');
reset role;
select pg_temp.confere((select pendencia is null from public.pedidos where id = (select v from ids where k='D3')), 'pendência resolvida');
-- plano de outro tipo em vigor não é encerrado por devolver um pedido antigo
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'D4', public.criar_pedido((select v from ids where k='DV'), 'individual', null, null, null, null, 149000, 1, 'Individual');
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
select public.registrar_pagamento_mp((select v from ids where k='D4'), 'mp-d4', 'approved', 149000, 'pix', 1);
reset role;
update public.pedidos set plano = 'empresa', ciclo = 'anual', meses = 12, usuarios_admin = 1, usuarios_padrao = 6, usuarios_premium = 5 where id = (select v from ids where k='D4');
set role service_role;
select pg_temp.confere(public.registrar_estorno((select v from ids where k='D4'), '00000000-0000-0000-0000-0000000000fa', true) -> 'plano_encerrado' = 'false'::jsonb, 'só encerra se o plano em vigor é o do pedido devolvido');
reset role;
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere((public.listar_auditoria(p_acao => 'devolver_cobranca') ->> 'total')::int = 4, 'a auditoria lista as devoluções');
reset role;
delete from public.pagamentos; delete from public.pedidos;
delete from public.empresas where id = (select v from ids where k='DV');
delete from auth.users where id = '00000000-0000-0000-0000-000000000235';

-- ---------------------------------------------------------------------------
-- 55) Nota fiscal (NFS-e) pelo eNotas (migração 20261222000052)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', false);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000236', 'nota-cliente@x.com');
select pg_temp.como('00000000-0000-0000-0000-000000000236');
insert into ids values ('NF', public.criar_empresa('Empresa Nota'));
reset role;

-- CPF e CNPJ (o alfanumérico também)
select pg_temp.confere(public.documento_valido('529.982.247-25'), 'CPF válido');
select pg_temp.confere(not public.documento_valido('529.982.247-26') and not public.documento_valido('111.111.111-11') and not public.documento_valido('123'), 'CPF inválido, repetido e curto são recusados');
select pg_temp.confere(public.documento_valido('11.222.333/0001-81'), 'CNPJ válido');
select pg_temp.confere(not public.documento_valido('11.222.333/0001-82') and not public.documento_valido('00000000000000'), 'CNPJ inválido e zerado são recusados');
select pg_temp.confere(public.documento_valido('12.ABC.345/01DE-35'), 'CNPJ alfanumérico válido');
select pg_temp.confere(not public.documento_valido('12.ABC.345/01DE-36'), 'CNPJ alfanumérico com dígito errado é recusado');

-- uma cobrança paga
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'N1', public.criar_pedido((select v from ids where k='NF'), 'empresa', 'anual', 1, 6, 5, 4200000, 1, 'Plano Empresa anual', false);
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
select public.registrar_pagamento_mp((select v from ids where k='N1'), 'mp-n1', 'approved', 4200000, 'pix', 1);
reset role;

-- acesso: cliente comum e anônimo não leem nem gravam; as funções internas só a chave de serviço
select pg_temp.como('00000000-0000-0000-0000-000000000236');
select pg_temp.deve_falhar($q$select public.definir_comprador_pedido((select v from ids where k='N1'), '{}'::jsonb)$q$, 'cliente definir o comprador');
select pg_temp.deve_falhar($q$select * from public.notas_fiscais$q$, 'cliente ler notas_fiscais');
reset role;
select pg_temp.confere(not has_table_privilege('authenticated', 'public.notas_fiscais', 'select') and not has_table_privilege('anon', 'public.notas_fiscais', 'select'), 'notas_fiscais fechada a quem usa o app');
select pg_temp.confere(not has_function_privilege('authenticated', 'public.preparar_nota(uuid,text,uuid)', 'execute') and not has_function_privilege('anon', 'public.preparar_nota(uuid,text,uuid)', 'execute')
  and has_function_privilege('service_role', 'public.preparar_nota(uuid,text,uuid)', 'execute'), 'privilégios de preparar_nota');
select pg_temp.confere(not has_function_privilege('authenticated', 'public.registrar_nota(uuid,text,text,text,text,text,text,text)', 'execute')
  and has_function_privilege('service_role', 'public.registrar_nota(uuid,text,text,text,text,text,text,text)', 'execute'), 'privilégios de registrar_nota');
select pg_temp.confere(not has_function_privilege('authenticated', 'public.preparar_cancelamento_nota(uuid,uuid)', 'execute')
  and has_function_privilege('service_role', 'public.preparar_cancelamento_nota(uuid,uuid)', 'execute'), 'privilégios de preparar_cancelamento_nota');

-- sem os dados do comprador não há nota
set role service_role;
select pg_temp.confere(public.preparar_nota((select v from ids where k='N1'), 'homologacao', '00000000-0000-0000-0000-0000000000fa') ->> 'resultado' = 'sem_comprador', 'sem comprador não prepara a nota');
select pg_temp.confere(public.preparar_nota(gen_random_uuid(), 'producao') ->> 'resultado' = 'pedido_desconhecido', 'pedido desconhecido');
reset role;

-- o operador informa os dados; cada campo é conferido
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.deve_falhar($q$select public.definir_comprador_pedido((select v from ids where k='N1'), '{"nome":"Fulano de Tal","documento":"529.982.247-26","email":"a@b.co","endereco":{"cep":"01310-100","logradouro":"Av Paulista","numero":"1000","bairro":"Bela Vista","cidade":"São Paulo","uf":"SP"}}'::jsonb)$q$, 'CPF inválido no comprador');
select pg_temp.deve_falhar($q$select public.definir_comprador_pedido((select v from ids where k='N1'), '{"nome":"Fulano de Tal","documento":"529.982.247-25","email":"sem-arroba","endereco":{"cep":"01310-100","logradouro":"Av Paulista","numero":"1000","bairro":"Bela Vista","cidade":"São Paulo","uf":"SP"}}'::jsonb)$q$, 'e-mail inválido no comprador');
select pg_temp.deve_falhar($q$select public.definir_comprador_pedido((select v from ids where k='N1'), '{"nome":"Fulano de Tal","documento":"529.982.247-25","email":"a@b.co","endereco":{"cep":"123","logradouro":"Av Paulista","numero":"1000","bairro":"Bela Vista","cidade":"São Paulo","uf":"SP"}}'::jsonb)$q$, 'CEP inválido no comprador');
select pg_temp.deve_falhar($q$select public.definir_comprador_pedido((select v from ids where k='N1'), '{"nome":"Fulano de Tal","documento":"529.982.247-25","email":"a@b.co","endereco":{"cep":"01310-100","logradouro":"Av Paulista","numero":"1000","bairro":"Bela Vista","cidade":"São Paulo","uf":"XX"}}'::jsonb)$q$, 'UF inválida no comprador');
select public.definir_comprador_pedido((select v from ids where k='N1'), '{"nome":" Fulano de Tal ","documento":"529.982.247-25","email":"Fulano@B.co","endereco":{"cep":"01310-100","logradouro":"Av Paulista","numero":"1000","complemento":"","bairro":"Bela Vista","cidade":"São Paulo","uf":"sp"}}'::jsonb);
reset role;
select pg_temp.confere((select comprador ->> 'documento' = '52998224725' and comprador ->> 'email' = 'fulano@b.co' and comprador -> 'endereco' ->> 'cep' = '01310100'
  and comprador -> 'endereco' ->> 'uf' = 'SP' and comprador ->> 'nome' = 'Fulano de Tal' and (comprador -> 'endereco' -> 'complemento') = 'null'::jsonb
  from public.pedidos where id = (select v from ids where k='N1')), 'dados do comprador gravados já limpos');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
reset role;
select pg_temp.confere((select count(*) from public.auditoria_operador where acao = 'dados_nota' and empresa_id = (select v from ids where k='NF')) = 1
  and not exists (select 1 from public.auditoria_operador where acao = 'dados_nota' and detalhes::text ~* '52998224725|fulano'), 'auditoria de dados_nota sem o conteúdo');
reset role;

-- emissão: prepara, registra, não duplica
set role service_role;
select pg_temp.confere(public.preparar_nota((select v from ids where k='N1'), 'homologacao', '00000000-0000-0000-0000-0000000000fa') ->> 'id_externo' = 'fcapex-hml-' || (select v from ids where k='N1'), 'idExterno de teste leva hml-');
select pg_temp.confere(public.registrar_nota((select v from ids where k='N1'), 'autorizada', 'nfe-h', '1', 'COD', 'https://x/pdf', 'https://x/xml') ->> 'resultado' = 'registrada', 'nota de teste autorizada');
-- a nota de teste pode ser substituída pela de produção
select pg_temp.confere(public.preparar_nota((select v from ids where k='N1'), 'producao', '00000000-0000-0000-0000-0000000000fa') ->> 'id_externo' = 'fcapex-' || (select v from ids where k='N1'), 'produção substitui a nota de teste');
select pg_temp.confere((select status = 'pendente' and numero is null and link_pdf is null and tentativas = 1 and ambiente = 'producao' from public.notas_fiscais where pedido_id = (select v from ids where k='N1')), 'nota reiniciada em produção, sem restos do teste');
select pg_temp.confere(public.registrar_nota((select v from ids where k='N1'), 'erro', null, null, null, null, null, 'prefeitura fora do ar') ->> 'resultado' = 'registrada', 'erro ao falar com o eNotas');
select pg_temp.confere(public.preparar_nota((select v from ids where k='N1'), 'producao', '00000000-0000-0000-0000-0000000000fa') ->> 'resultado' = 'pronto', 'tentar de novo depois de erro');
select pg_temp.confere((select tentativas = 2 and motivo is null from public.notas_fiscais where pedido_id = (select v from ids where k='N1')), 'a nova tentativa é contada e o motivo do erro some');
select pg_temp.confere(public.registrar_nota((select v from ids where k='N1'), 'emitindo', 'nfe-1') ->> 'resultado' = 'registrada', 'nota em processamento');
select pg_temp.confere(public.preparar_nota((select v from ids where k='N1'), 'producao', '00000000-0000-0000-0000-0000000000fa') ->> 'resultado' = 'ja_emitida', 'não emite de novo enquanto processa');
select pg_temp.confere(public.registrar_nota((select v from ids where k='N1'), 'autorizada', null, '77', 'ABC123', 'https://x/pdf77', 'https://x/xml77') ->> 'resultado' = 'registrada', 'nota autorizada pelo aviso do eNotas');
select pg_temp.confere(public.registrar_nota((select v from ids where k='N1'), 'emitindo') ->> 'resultado' = 'ignorado', 'aviso atrasado não faz a nota voltar atrás');
select pg_temp.confere(public.registrar_nota((select v from ids where k='N1'), 'autorizada', null, null, null, null, null) ->> 'resultado' = 'registrada'
  and (select numero = '77' and link_pdf = 'https://x/pdf77' and nfe_id = 'nfe-1' from public.notas_fiscais where pedido_id = (select v from ids where k='N1')), 'aviso repetido não apaga o número nem os links');
select pg_temp.confere(public.preparar_nota((select v from ids where k='N1'), 'producao', '00000000-0000-0000-0000-0000000000fa') ->> 'resultado' = 'ja_emitida', 'nota autorizada nunca é refeita');
select pg_temp.confere(public.preparar_nota((select v from ids where k='N1'), 'homologacao', '00000000-0000-0000-0000-0000000000fa') ->> 'resultado' = 'ja_emitida', 'teste não substitui nota de produção');
reset role;
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.deve_falhar($q$select public.definir_comprador_pedido((select v from ids where k='N1'), '{"nome":"Outro Nome","documento":"529.982.247-25","email":"a@b.co","endereco":{"cep":"01310-100","logradouro":"Av Paulista","numero":"1000","bairro":"Bela Vista","cidade":"São Paulo","uf":"SP"}}'::jsonb)$q$, 'mudar o comprador depois da nota emitida');
reset role;

-- cancelamento
set role service_role;
select pg_temp.confere(public.preparar_cancelamento_nota(gen_random_uuid(), '00000000-0000-0000-0000-0000000000fa') ->> 'resultado' = 'sem_nota', 'cancelar sem nota');
select pg_temp.confere(public.preparar_cancelamento_nota((select v from ids where k='N1'), '00000000-0000-0000-0000-0000000000fa') ->> 'resultado' = 'pronto', 'cancelamento preparado');
select pg_temp.confere(public.preparar_cancelamento_nota((select v from ids where k='N1'), '00000000-0000-0000-0000-0000000000fa') ->> 'resultado' = 'ja_cancelando', 'não pede cancelar duas vezes');
select pg_temp.confere(public.registrar_nota((select v from ids where k='N1'), 'cancelamento_negado', null, null, null, null, null, 'fora do prazo') ->> 'resultado' = 'registrada', 'cancelamento negado');
select pg_temp.confere(public.preparar_cancelamento_nota((select v from ids where k='N1'), '00000000-0000-0000-0000-0000000000fa') ->> 'resultado' = 'pronto', 'depois de negado, dá para tentar de novo');
select pg_temp.confere(public.registrar_nota((select v from ids where k='N1'), 'cancelada') ->> 'resultado' = 'registrada', 'nota cancelada');
select pg_temp.confere(public.registrar_nota((select v from ids where k='N1'), 'autorizada') ->> 'resultado' = 'ignorado', 'nota cancelada não muda mais');
select pg_temp.confere(public.preparar_cancelamento_nota((select v from ids where k='N1'), '00000000-0000-0000-0000-0000000000fa') ->> 'resultado' = 'ja_cancelada', 'cancelar nota já cancelada');
reset role;
select pg_temp.confere((select count(*) from public.auditoria_operador where acao = 'emitir_nota' and empresa_id = (select v from ids where k='NF')) = 3
  and (select count(*) from public.auditoria_operador where acao = 'cancelar_nota' and empresa_id = (select v from ids where k='NF')) = 2, 'emissões e cancelamentos na auditoria, em nome do operador');

-- a lista do operador traz o comprador e a nota; cliente comum não vê nada
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere((select (x -> 'nota' ->> 'status') = 'cancelada' and (x -> 'nota' ->> 'numero') = '77' and (x -> 'comprador' ->> 'nome') = 'Fulano de Tal'
  from jsonb_array_elements(public.listar_pedidos((select v from ids where k='NF'))) x limit 1), 'listar_pedidos traz comprador e nota');
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000236');
select pg_temp.deve_falhar($q$select public.listar_pedidos((select v from ids where k='NF'))$q$, 'cliente listar pedidos com nota');
reset role;
-- pedido não pago não ganha nota
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'N2', public.criar_pedido((select v from ids where k='NF'), 'individual', null, null, null, null, 149000, 1, 'Individual em aberto');
select public.definir_comprador_pedido((select v from ids where k='N2'), '{"nome":"Empresa Ltda","documento":"11.222.333/0001-81","email":"fin@x.co","endereco":{"cep":"30130-160","logradouro":"Rua Sergipe","numero":"S/N","bairro":"Funcionários","cidade":"Belo Horizonte","uf":"MG"}}'::jsonb);
reset role;
set role service_role;
select pg_temp.confere(public.preparar_nota((select v from ids where k='N2'), 'producao') ->> 'resultado' = 'pedido_nao_pago', 'pedido em aberto não tem nota');
reset role;
delete from public.notas_fiscais; delete from public.pagamentos; delete from public.pedidos;
delete from public.empresas where id = (select v from ids where k='NF');
delete from auth.users where id = '00000000-0000-0000-0000-000000000236';

-- ---------------------------------------------------------------------------
-- 56) Assinatura mensal no cartão pelo Mercado Pago (migração 20261222000053)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', false);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000237', 'assina-cliente@x.com');
select pg_temp.como('00000000-0000-0000-0000-000000000237');
insert into ids values ('AS', public.criar_empresa('Empresa Assinatura'));
reset role;

-- fechada a quem usa o app; funções internas só com a chave de serviço
select pg_temp.confere(not has_table_privilege('authenticated', 'public.assinaturas', 'select') and not has_table_privilege('anon', 'public.assinaturas', 'select'), 'assinaturas fechada a quem usa o app');
select pg_temp.confere(not has_function_privilege('authenticated', 'public.registrar_assinatura_mp(uuid,text,text,bigint,timestamptz,uuid)', 'execute')
  and not has_function_privilege('anon', 'public.registrar_assinatura_mp(uuid,text,text,bigint,timestamptz,uuid)', 'execute')
  and has_function_privilege('service_role', 'public.registrar_assinatura_mp(uuid,text,text,bigint,timestamptz,uuid)', 'execute'), 'privilégios de registrar_assinatura_mp');
select pg_temp.confere(not has_function_privilege('authenticated', 'public.registrar_cobranca_assinatura(uuid,text,text,text,bigint,text,integer)', 'execute')
  and has_function_privilege('service_role', 'public.registrar_cobranca_assinatura(uuid,text,text,text,bigint,text,integer)', 'execute'), 'privilégios de registrar_cobranca_assinatura');
select pg_temp.confere(not has_function_privilege('authenticated', 'public.preparar_assinatura_link(uuid)', 'execute') and has_function_privilege('service_role', 'public.preparar_assinatura_link(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.preparar_cancelamento_assinatura(uuid)', 'execute') and not has_function_privilege('authenticated', 'public.registrar_assinatura_link(uuid,text,text,timestamptz)', 'execute')
  and not has_function_privilege('authenticated', 'public.assinatura_do_mp(text)', 'execute') and not has_function_privilege('authenticated', 'public.normalizar_comprador(jsonb)', 'execute'), 'demais funções internas fechadas');

-- cliente comum não cria nem lista
select pg_temp.como('00000000-0000-0000-0000-000000000237');
select pg_temp.deve_falhar(format($q$select public.criar_assinatura(%L, 6, 4, null, 'a@b.co')$q$, (select v from ids where k='AS')), 'cliente criar assinatura');
select pg_temp.deve_falhar(format($q$select public.listar_assinaturas(%L)$q$, (select v from ids where k='AS')), 'cliente listar assinaturas');
select pg_temp.deve_falhar($q$select * from public.assinaturas$q$, 'cliente ler assinaturas');
reset role;

-- o operador cria; cada regra é conferida
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.deve_falhar(format($q$select public.criar_assinatura(%L, 5, 4, null, 'a@b.co')$q$, (select v from ids where k='AS')), 'menos de 10 usuários');
select pg_temp.deve_falhar(format($q$select public.criar_assinatura(%L, 6, 4, null, 'sem-arroba')$q$, (select v from ids where k='AS')), 'e-mail do pagador inválido');
select pg_temp.deve_falhar(format($q$select public.criar_assinatura(%L, 6, 4, 0, 'a@b.co')$q$, (select v from ids where k='AS')), 'valor zero');
select pg_temp.deve_falhar(format($q$select public.criar_assinatura(%L, 6, 4, null, 'a@b.co', '{"nome":"X"}'::jsonb)$q$, (select v from ids where k='AS')), 'comprador incompleto');
select pg_temp.deve_falhar(format($q$select public.criar_assinatura(%L, 6, 4, null, 'a@b.co')$q$, gen_random_uuid()), 'empresa inexistente');
insert into ids select 'S1', public.criar_assinatura((select v from ids where k='AS'), 6, 4, null, ' Pagador@Cartao.co ',
  '{"nome":"Empresa Pagadora Ltda","documento":"11.222.333/0001-81","email":"fin@pagadora.co","endereco":{"cep":"30130-160","logradouro":"Rua Sergipe","numero":"100","bairro":"Funcionários","cidade":"Belo Horizonte","uf":"MG"}}'::jsonb);
select pg_temp.deve_falhar(format($q$select public.criar_assinatura(%L, 6, 4, null, 'a@b.co')$q$, (select v from ids where k='AS')), 'duas assinaturas em andamento');
reset role;
select pg_temp.confere((select valor_centavos = 6 * 35000 + 4 * 65000 and pagador_email = 'pagador@cartao.co' and status = 'aguardando' and usuarios_admin = 1
  and comprador ->> 'documento' = '11222333000181' and descricao like '%mensal%' from public.assinaturas where id = (select v from ids where k='S1')), 'assinatura criada com o preço do banco e dados limpos');
select pg_temp.confere((select count(*) from public.auditoria_operador where acao = 'gerar_assinatura' and empresa_id = (select v from ids where k='AS')) = 1
  and not exists (select 1 from public.auditoria_operador where acao = 'gerar_assinatura' and detalhes::text ~* 'pagador|cartao|11222333|empresa pagadora'), 'auditoria de gerar_assinatura sem e-mail nem dados do comprador');

-- link: prepara, grava; repetir não cria outro
set role service_role;
select pg_temp.confere(public.preparar_assinatura_link(gen_random_uuid()) ->> 'resultado' = 'assinatura_desconhecida', 'link de assinatura desconhecida');
select pg_temp.confere((select r ->> 'resultado' = 'pronto' and (r ->> 'valor_centavos')::bigint = 470000 and r ->> 'pagador_email' = 'pagador@cartao.co' and r -> 'inicio' = 'null'::jsonb
  from (select public.preparar_assinatura_link((select v from ids where k='S1')) r) q), 'sem plano em vigor: cobra ao contratar');
select public.registrar_assinatura_link((select v from ids where k='S1'), 'mp-sub-1', 'https://mp/checkout/sub-1', null);
select pg_temp.confere(public.preparar_assinatura_link((select v from ids where k='S1')) ->> 'resultado' = 'ja_tem_link', 'repetir devolve o mesmo link, sem criar outro');
select pg_temp.confere(public.assinatura_do_mp('mp-sub-1') = (select v from ids where k='S1') and public.assinatura_do_mp('nao-existe') is null, 'achar a assinatura pelo identificador do Mercado Pago');
reset role;

-- situação da assinatura: aviso fora de ordem, repetido, de outra assinatura, valor diferente
set role service_role;
select pg_temp.confere(public.registrar_assinatura_mp(gen_random_uuid(), 'x', 'authorized') ->> 'resultado' = 'assinatura_desconhecida', 'situação de assinatura desconhecida');
select pg_temp.confere(public.registrar_assinatura_mp((select v from ids where k='S1'), 'mp-sub-1', 'pending') ->> 'resultado' = 'atualizada', 'pendente aceita');
select pg_temp.confere(public.registrar_assinatura_mp((select v from ids where k='S1'), 'outra-sub', 'authorized') ->> 'resultado' = 'assinatura_de_outra', 'aviso de outra assinatura é recusado');
select pg_temp.confere(public.registrar_assinatura_mp((select v from ids where k='S1'), 'mp-sub-1', 'inventada') ->> 'resultado' = 'situacao_sem_tratamento', 'situação desconhecida não faz nada');
select pg_temp.confere(public.registrar_assinatura_mp((select v from ids where k='S1'), 'mp-sub-1', 'authorized', 470000, now() + interval '30 days') ->> 'status' = 'ativa', 'autorizada vira ativa');
select pg_temp.confere(public.registrar_assinatura_mp((select v from ids where k='S1'), 'mp-sub-1', 'pending') ->> 'resultado' = 'fora_de_ordem', 'aviso atrasado não faz a assinatura voltar a aguardando');
reset role;
select pg_temp.confere((select status = 'ativa' and ativada_em is not null and proxima_cobranca is not null and pendencia is null from public.assinaturas where id = (select v from ids where k='S1')), 'assinatura ativa com a próxima cobrança');
set role service_role;
select public.registrar_assinatura_mp((select v from ids where k='S1'), 'mp-sub-1', 'authorized', 999900, null);
reset role;
select pg_temp.confere((select pendencia like '%diferente do combinado%' from public.assinaturas where id = (select v from ids where k='S1')), 'valor diferente no Mercado Pago vira pendência');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select public.resolver_pendencia_assinatura((select v from ids where k='S1'));
reset role;
select pg_temp.confere((select pendencia is null from public.assinaturas where id = (select v from ids where k='S1')), 'o operador resolve a pendência');

-- mensalidades
set role service_role;
select pg_temp.confere(public.registrar_cobranca_assinatura(gen_random_uuid(), 'mp-sub-1', 'pg-1', 'approved', 470000, 'credit_card', 1) ->> 'resultado' = 'assinatura_desconhecida', 'cobrança de assinatura desconhecida');
select pg_temp.confere(public.registrar_cobranca_assinatura((select v from ids where k='S1'), 'outra-sub', 'pg-1', 'approved', 470000, 'credit_card', 1) ->> 'resultado' = 'assinatura_de_outra', 'cobrança de outra assinatura é recusada');
-- tentativa recusada: sem pedido
select pg_temp.confere(public.registrar_cobranca_assinatura((select v from ids where k='S1'), 'mp-sub-1', 'pg-0', 'rejected', 470000, 'credit_card', 1) ->> 'resultado' = 'tentativa_registrada', 'cobrança recusada só é anotada');
reset role;
select pg_temp.confere((select count(*) = 0 from public.pedidos where assinatura_id = (select v from ids where k='S1')), 'cobrança recusada não cria pedido');
select pg_temp.confere((select ultima_falha like '%rejected%' from public.assinaturas where id = (select v from ids where k='S1')), 'a falha fica à vista na assinatura');
select pg_temp.confere((select plano = 'gratis' from public.empresas where id = (select v from ids where k='AS')), 'sem mensalidade paga o plano não muda');
-- primeira mensalidade aprovada
set role service_role;
select pg_temp.confere(public.registrar_cobranca_assinatura((select v from ids where k='S1'), 'mp-sub-1', 'pg-1', 'approved', 470000, 'credit_card', 1) ->> 'resultado' = 'aplicado', 'primeira mensalidade aplicada');
reset role;
select pg_temp.confere((select e.plano = 'empresa' and e.ciclo = 'mensal' and e.plano_fim > now() + interval '27 days' and e.plano_fim < now() + interval '32 days'
  and e.usuarios_padrao = 6 and e.usuarios_premium = 4 and e.usuarios_admin = 1 from public.empresas e where e.id = (select v from ids where k='AS')), 'a empresa passa ao plano Empresa mensal por um mês');
select pg_temp.confere((select count(*) = 1 and bool_and(status = 'pago' and valor_centavos = 470000 and meses = 1 and renovacao and comprador ->> 'nome' = 'Empresa Pagadora Ltda' and pendencia is null)
  from public.pedidos where assinatura_id = (select v from ids where k='S1')), 'a mensalidade vira um pedido pago, com o comprador para a nota');
select pg_temp.confere((select ultima_cobranca_em is not null and ultima_falha is null from public.assinaturas where id = (select v from ids where k='S1')), 'última cobrança registrada e a falha some');
-- o mesmo aviso repetido não duplica nem soma de novo
select pg_temp.confere((select plano_fim from public.empresas where id = (select v from ids where k='AS')) is not null, 'fim do plano definido');
create temp table fim1 as select plano_fim from public.empresas where id = (select v from ids where k='AS');
set role service_role;
select pg_temp.confere(public.registrar_cobranca_assinatura((select v from ids where k='S1'), 'mp-sub-1', 'pg-1', 'approved', 470000, 'credit_card', 1) ->> 'resultado' = 'ja_aplicado', 'aviso repetido da mesma mensalidade');
reset role;
select pg_temp.confere((select count(*) = 1 from public.pedidos where assinatura_id = (select v from ids where k='S1')) and (select plano_fim from public.empresas where id = (select v from ids where k='AS')) = (select plano_fim from fim1), 'aviso repetido não cria pedido nem soma outro mês');
-- segunda mensalidade: soma mais um mês
set role service_role;
select pg_temp.confere(public.registrar_cobranca_assinatura((select v from ids where k='S1'), 'mp-sub-1', 'pg-2', 'approved', 470000, 'credit_card', 1) ->> 'resultado' = 'aplicado', 'segunda mensalidade aplicada');
reset role;
select pg_temp.confere((select e.plano_fim > (select plano_fim from fim1) + interval '27 days' from public.empresas e where e.id = (select v from ids where k='AS'))
  and (select count(*) = 2 from public.pedidos where assinatura_id = (select v from ids where k='S1') and status = 'pago'), 'a renovação soma um mês ao fim do plano');
-- valor diferente do combinado: não aplica, deixa pendência
create temp table fim2 as select plano_fim from public.empresas where id = (select v from ids where k='AS');
set role service_role;
select pg_temp.confere(public.registrar_cobranca_assinatura((select v from ids where k='S1'), 'mp-sub-1', 'pg-3', 'approved', 100, 'credit_card', 1) ->> 'resultado' = 'valor_divergente', 'mensalidade com valor diferente do combinado');
reset role;
select pg_temp.confere((select plano_fim from public.empresas where id = (select v from ids where k='AS')) = (select plano_fim from fim2), 'valor diferente não estende o plano');
select pg_temp.confere((select status = 'aberto' and pendencia like '%valor diferente%' from public.pedidos where id = (select pedido_id from public.pagamentos where mp_pagamento_id = 'pg-3')), 'o pedido fica aberto com pendência para o operador');
-- devolução de uma mensalidade pelo aviso do Mercado Pago
set role service_role;
select pg_temp.confere(public.registrar_cobranca_assinatura((select v from ids where k='S1'), 'mp-sub-1', 'pg-2', 'refunded', 470000, 'credit_card', 1) ->> 'resultado' = 'estornado', 'devolução de mensalidade pelo aviso');
reset role;
select pg_temp.confere((select count(*) = 3 from public.pedidos where assinatura_id = (select v from ids where k='S1')), 'a devolução atualiza o pedido que existe, sem criar outro');
select pg_temp.confere((select count(*) = 1 from public.pedidos where assinatura_id = (select v from ids where k='S1') and status = 'estornado'), 'a mensalidade devolvida fica como estornada');

-- lista do operador
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere((select (x ->> 'status') = 'ativa' and (x ->> 'mensalidades_pagas')::int = 1 and (x ->> 'pagador_email') = 'pagador@cartao.co' and (x -> 'comprador' ->> 'nome') = 'Empresa Pagadora Ltda'
  from jsonb_array_elements(public.listar_assinaturas((select v from ids where k='AS'))) x limit 1), 'listar_assinaturas traz situação, mensalidades e comprador');
-- dados do comprador das próximas mensalidades
select pg_temp.deve_falhar(format($q$select public.definir_comprador_assinatura(%L, '{"nome":"X"}'::jsonb)$q$, (select v from ids where k='S1')), 'comprador incompleto na assinatura');
select public.definir_comprador_assinatura((select v from ids where k='S1'),
  '{"nome":"Novo Nome Ltda","documento":"529.982.247-25","email":"n@n.co","endereco":{"cep":"01310-100","logradouro":"Av Paulista","numero":"1","bairro":"Bela Vista","cidade":"São Paulo","uf":"SP"}}'::jsonb);
reset role;
select pg_temp.confere((select comprador ->> 'nome' = 'Novo Nome Ltda' from public.assinaturas where id = (select v from ids where k='S1'))
  and (select count(*) = 3 and bool_or(comprador ->> 'nome' = 'Empresa Pagadora Ltda') from public.pedidos where assinatura_id = (select v from ids where k='S1')), 'o novo comprador vale só para as próximas mensalidades');

-- pausa, reativação e cancelamento
set role service_role;
select pg_temp.confere(public.registrar_assinatura_mp((select v from ids where k='S1'), 'mp-sub-1', 'paused') ->> 'status' = 'pausada', 'assinatura pausada');
select pg_temp.confere(public.registrar_assinatura_mp((select v from ids where k='S1'), 'mp-sub-1', 'authorized') ->> 'status' = 'ativa', 'assinatura reativada');
select pg_temp.confere(public.preparar_cancelamento_assinatura((select v from ids where k='S1')) ->> 'mp_assinatura_id' = 'mp-sub-1', 'cancelamento devolve o identificador do Mercado Pago');
select pg_temp.confere(public.preparar_cancelamento_assinatura(gen_random_uuid()) ->> 'resultado' = 'assinatura_desconhecida', 'cancelar assinatura desconhecida');
select pg_temp.confere(public.registrar_assinatura_mp((select v from ids where k='S1'), 'mp-sub-1', 'cancelled', null, null, '00000000-0000-0000-0000-0000000000fa') ->> 'status' = 'cancelada', 'assinatura cancelada pelo operador');
select pg_temp.confere(public.registrar_assinatura_mp((select v from ids where k='S1'), 'mp-sub-1', 'authorized') ->> 'resultado' = 'ja_cancelada', 'cancelada nunca volta');
select pg_temp.confere(public.registrar_assinatura_mp((select v from ids where k='S1'), 'mp-sub-1', 'cancelled', null, null, '00000000-0000-0000-0000-0000000000fa') ->> 'resultado' = 'ja_cancelada', 'cancelar de novo não repete');
select pg_temp.confere(public.preparar_cancelamento_assinatura((select v from ids where k='S1')) ->> 'resultado' = 'ja_cancelada', 'preparar cancelamento já cancelada');
reset role;
select pg_temp.confere((select count(*) = 1 from public.auditoria_operador where acao = 'cancelar_assinatura' and empresa_id = (select v from ids where k='AS')
  and operador_email is not null and detalhes::text !~* 'pagador|cartao'), 'o cancelamento fica na auditoria, em nome do operador, uma só vez');
select pg_temp.confere((select status = 'cancelada' and cancelada_em is not null and proxima_cobranca is null from public.assinaturas where id = (select v from ids where k='S1')), 'assinatura cancelada sem próxima cobrança');
-- o dinheiro que entrou depois de cancelar (cobrança já em andamento) não se perde
set role service_role;
select pg_temp.confere(public.registrar_cobranca_assinatura((select v from ids where k='S1'), 'mp-sub-1', 'pg-4', 'approved', 470000, 'credit_card', 1) ->> 'resultado' = 'aplicado', 'cobrança em andamento aprovada depois do cancelamento ainda é aplicada');
reset role;
-- depois de cancelada, dá para criar outra
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'S2', public.criar_assinatura((select v from ids where k='AS'), 10, 0, 100000, 'novo@cartao.co');
reset role;
-- sem o link gerado, cancelar é só local
set role service_role;
select pg_temp.confere(public.preparar_cancelamento_assinatura((select v from ids where k='S2')) -> 'mp_assinatura_id' = 'null'::jsonb, 'sem link não há o que cancelar no Mercado Pago');
select pg_temp.confere(public.registrar_assinatura_mp((select v from ids where k='S2'), null, 'cancelled', null, null, '00000000-0000-0000-0000-0000000000fa') ->> 'status' = 'cancelada', 'cancelar assinatura que nunca teve link');
-- com plano em vigor a primeira cobrança é no fim dele
reset role;
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'S3', public.criar_assinatura((select v from ids where k='AS'), 6, 4, null, 'terceiro@cartao.co');
reset role;
set role service_role;
select pg_temp.confere((select (r ->> 'inicio')::timestamptz = (select plano_fim from public.empresas where id = (select v from ids where k='AS')) from (select public.preparar_assinatura_link((select v from ids where k='S3')) r) q), 'com plano em vigor a primeira cobrança é no fim dele');
reset role;
-- plano Individual em vigor bloqueia
update public.empresas set plano = 'individual', ciclo = null, plano_inicio = now(), plano_fim = now() + interval '200 days',
       usuarios_admin = null, usuarios_padrao = null, usuarios_premium = null, usuarios_contratados = null where id = (select v from ids where k='AS');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.deve_falhar(format($q$select public.criar_assinatura(%L, 6, 4, null, 'x@y.co')$q$, (select v from ids where k='AS')), 'assinar o Empresa com o Individual em vigor');
reset role;
delete from public.pagamentos; delete from public.pedidos; delete from public.assinaturas;
delete from public.empresas where id = (select v from ids where k='AS');
delete from auth.users where id = '00000000-0000-0000-0000-000000000237';

-- ---------------------------------------------------------------------------
-- 57) Renovação no cartão para Individual e Empresa, automática (12 meses) ou mensal (migração 20261227000054)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', false);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000238', 'renova-cliente@x.com'), ('00000000-0000-0000-0000-000000000239', 'renova-mensal@x.com'),
  ('00000000-0000-0000-0000-00000000023a', 'renova-empresa@x.com');
select pg_temp.como('00000000-0000-0000-0000-000000000238');
insert into ids values ('RI', public.criar_empresa('Empresa Renovação Individual'));
reset role;
select pg_temp.como('00000000-0000-0000-0000-000000000239');
insert into ids values ('RM', public.criar_empresa('Empresa Renovação Mensal'));
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000023a');
insert into ids values ('RE', public.criar_empresa('Empresa Renovação Empresa'));
reset role;

-- preços e privilégios
select pg_temp.confere(public.preco_cobranca('individual', null, null, null) = 199000 and public.preco_cobranca('individual', 'anual', null, null) = 199000
  and public.preco_cobranca('individual', 'mensal', null, null) = 16990 and public.preco_cobranca('empresa', 'anual', 6, 4) = 4700000 and public.preco_cobranca('empresa', 'mensal', 6, 4) = 470000,
  'preços: Individual R$ 1.990 (12 meses) e R$ 169,90 (mensal); Empresa como antes');
select pg_temp.confere(has_function_privilege('authenticated', 'public.criar_renovacao(uuid,text,integer,integer,integer,bigint,text,jsonb,timestamptz,integer)', 'execute')
  and not has_function_privilege('anon', 'public.criar_renovacao(uuid,text,integer,integer,integer,bigint,text,jsonb,timestamptz,integer)', 'execute')
  and has_function_privilege('authenticated', 'public.listar_renovacoes(uuid)', 'execute') and not has_function_privilege('anon', 'public.listar_renovacoes(uuid)', 'execute'), 'privilégios de criar_renovacao e listar_renovacoes');
select pg_temp.como('00000000-0000-0000-0000-000000000238');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'individual', 12, null, null, null, 'a@b.co')$q$, (select v from ids where k='RI')), 'cliente criar renovação');
select pg_temp.deve_falhar(format($q$select public.listar_renovacoes(%L)$q$, (select v from ids where k='RI')), 'cliente listar renovações');
reset role;

-- regras do operador
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'gratis', 12, null, null, null, 'a@b.co')$q$, (select v from ids where k='RI')), 'plano inválido');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'individual', 6, null, null, null, 'a@b.co')$q$, (select v from ids where k='RI')), 'período inválido');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'individual', 12, null, null, null, 'sem-arroba')$q$, (select v from ids where k='RI')), 'e-mail do pagador inválido na renovação');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'individual', 12, null, null, 0, 'a@b.co')$q$, (select v from ids where k='RI')), 'valor zero na renovação');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'individual', 12, null, null, null, 'a@b.co', null, now() - interval '5 days')$q$, (select v from ids where k='RI')), 'primeira cobrança no passado');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'individual', 12, null, null, null, 'a@b.co', null, now() + interval '900 days')$q$, (select v from ids where k='RI')), 'primeira cobrança longe demais');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'empresa', 12, 5, 4, null, 'a@b.co')$q$, (select v from ids where k='RE')), 'Empresa com menos de 10 usuários');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'individual', 12, null, null, null, 'a@b.co')$q$, gen_random_uuid()), 'empresa inexistente na renovação');

-- Individual: renovação automática (primeiro ano pago à parte; a cobrança do cartão começa no fim dele)
insert into ids select 'R1', public.criar_renovacao((select v from ids where k='RI'), 'individual', 12, null, null, null, ' Pagador@Cartao.co ', null, now() + interval '365 days');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'individual', 1, null, null, null, 'b@c.co')$q$, (select v from ids where k='RI')), 'duas renovações em andamento');
reset role;
select pg_temp.confere((select valor_centavos = 199000 and plano = 'individual' and meses = 12 and pagador_email = 'pagador@cartao.co' and usuarios_admin = 1 and usuarios_padrao = 0 and usuarios_premium = 0
  and inicio_previsto > now() + interval '364 days' and descricao = 'FCapEx Individual · renovação anual' and status = 'aguardando' from public.assinaturas where id = (select v from ids where k='R1')),
  'renovação automática do Individual criada com o preço do banco');
select pg_temp.confere((select count(*) = 1 from public.auditoria_operador where acao = 'gerar_assinatura' and empresa_id = (select v from ids where k='RI')
  and detalhes ->> 'plano' = 'individual' and (detalhes ->> 'meses')::int = 12 and detalhes::text !~* 'pagador|cartao'), 'auditoria da renovação com plano e período, sem e-mail');
set role service_role;
select pg_temp.confere((select r ->> 'resultado' = 'pronto' and r ->> 'plano' = 'individual' and (r ->> 'meses')::int = 12 and (r ->> 'valor_centavos')::bigint = 199000
  and (r ->> 'inicio')::timestamptz > now() + interval '364 days' from (select public.preparar_assinatura_link((select v from ids where k='R1')) r) q), 'o link parte da data prevista (fim do primeiro ano)');
select public.registrar_assinatura_link((select v from ids where k='R1'), 'mp-ren-1', 'https://mp/checkout/ren-1', (now() + interval '365 days'));
select public.registrar_assinatura_mp((select v from ids where k='R1'), 'mp-ren-1', 'authorized', 199000, now() + interval '365 days');
reset role;
-- cobrança anual aprovada no dia da renovação: vira pedido do Individual de 12 meses
update public.empresas set plano = 'individual', ciclo = null, plano_inicio = now() - interval '364 days', plano_fim = now() + interval '1 day' where id = (select v from ids where k='RI');
create temp table fimri0 as select plano_fim from public.empresas where id = (select v from ids where k='RI');
set role service_role;
select pg_temp.confere(public.registrar_cobranca_assinatura((select v from ids where k='R1'), 'mp-ren-1', 'pg-r1', 'approved', 199000, 'credit_card', 1) ->> 'resultado' = 'aplicado', 'cobrança anual aprovada aplicada');
reset role;
select pg_temp.confere((select count(*) = 1 and bool_and(plano = 'individual' and ciclo is null and meses = 12 and status = 'pago' and valor_centavos = 199000 and renovacao
  and usuarios_admin is null and descricao like '%cobrança anual') from public.pedidos where assinatura_id = (select v from ids where k='R1')), 'a cobrança anual vira um pedido pago do Individual de 12 meses');
select pg_temp.confere((select e.plano = 'individual' and e.plano_fim > (select plano_fim from fimri0) + interval '360 days' and e.plano_fim < (select plano_fim from fimri0) + interval '370 days'
  from public.empresas e where e.id = (select v from ids where k='RI')), 'a renovação soma 12 meses ao fim do plano');
-- valor diferente do combinado não renova
set role service_role;
select pg_temp.confere(public.registrar_cobranca_assinatura((select v from ids where k='R1'), 'mp-ren-1', 'pg-r2', 'approved', 100, 'credit_card', 1) ->> 'resultado' = 'valor_divergente', 'valor diferente do combinado na renovação anual');
reset role;
-- a lista do operador traz plano, período e data prevista
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.confere((select x ->> 'plano' = 'individual' and (x ->> 'meses')::int = 12 and x ->> 'inicio_previsto' is not null and (x ->> 'mensalidades_pagas')::int = 1
  from jsonb_array_elements(public.listar_renovacoes((select v from ids where k='RI'))) x limit 1), 'listar_renovacoes traz plano, período e data prevista');
reset role;

-- data prevista que já passou: vale a regra do plano em vigor
update public.assinaturas set status = 'cancelada', cancelada_em = now() where id = (select v from ids where k='R1');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'R1b', public.criar_renovacao((select v from ids where k='RI'), 'individual', 12, null, null, null, 'novo@cartao.co', null, now() + interval '3 days');
reset role;
update public.assinaturas set inicio_previsto = now() - interval '2 days' where id = (select v from ids where k='R1b');
set role service_role;
select pg_temp.confere((select (r ->> 'inicio')::timestamptz = (select plano_fim from public.empresas where id = (select v from ids where k='RI')) from (select public.preparar_assinatura_link((select v from ids where k='R1b')) r) q),
  'data prevista vencida: a primeira cobrança é no fim do plano em vigor');
reset role;
-- com o Individual em vigor não dá para criar renovação do Empresa
update public.assinaturas set status = 'cancelada', cancelada_em = now() where id = (select v from ids where k='R1b');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'empresa', 12, 6, 4, null, 'x@y.co')$q$, (select v from ids where k='RI')), 'renovar o Empresa com o Individual em vigor');
reset role;

-- Individual mensal: R$ 169,90 por mês, sem plano em vigor cobra ao contratar
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'R2', public.criar_renovacao((select v from ids where k='RM'), 'individual', 1, null, null, null, 'mensal@cartao.co', null, now() + interval '30 days');
reset role;
select pg_temp.confere((select valor_centavos = 16990 and meses = 1 and inicio_previsto is null and descricao = 'FCapEx Individual · renovação mensal' from public.assinaturas where id = (select v from ids where k='R2')),
  'Individual mensal: R$ 169,90 e a data de início é ignorada no mensal');
set role service_role;
select pg_temp.confere((select r ->> 'resultado' = 'pronto' and r -> 'inicio' = 'null'::jsonb and (r ->> 'meses')::int = 1 from (select public.preparar_assinatura_link((select v from ids where k='R2')) r) q), 'mensal sem plano em vigor: cobra ao contratar');
select public.registrar_assinatura_link((select v from ids where k='R2'), 'mp-ren-2', 'https://mp/checkout/ren-2', null);
select public.registrar_assinatura_mp((select v from ids where k='R2'), 'mp-ren-2', 'authorized', 16990, now() + interval '30 days');
select pg_temp.confere(public.registrar_cobranca_assinatura((select v from ids where k='R2'), 'mp-ren-2', 'pg-m1', 'approved', 16990, 'credit_card', 1) ->> 'resultado' = 'aplicado', 'primeira mensalidade do Individual aplicada');
reset role;
select pg_temp.confere((select e.plano = 'individual' and e.plano_fim > now() + interval '27 days' and e.plano_fim < now() + interval '32 days' from public.empresas e where e.id = (select v from ids where k='RM')), 'o Individual mensal vale por um mês');
select pg_temp.confere((select count(*) = 1 and bool_and(plano = 'individual' and ciclo is null and meses = 1 and valor_centavos = 16990 and descricao like '%mensalidade') from public.pedidos where assinatura_id = (select v from ids where k='R2')), 'a mensalidade vira um pedido pago do Individual de 1 mês');
create temp table fimrm1 as select plano_fim from public.empresas where id = (select v from ids where k='RM');
set role service_role;
select public.registrar_cobranca_assinatura((select v from ids where k='R2'), 'mp-ren-2', 'pg-m2', 'approved', 16990, 'credit_card', 1);
reset role;
select pg_temp.confere((select e.plano_fim > (select plano_fim from fimrm1) + interval '27 days' from public.empresas e where e.id = (select v from ids where k='RM')), 'a segunda mensalidade soma mais um mês');
-- devolução do Individual mensal
set role service_role;
select pg_temp.confere(public.registrar_cobranca_assinatura((select v from ids where k='R2'), 'mp-ren-2', 'pg-m2', 'refunded', 16990, 'credit_card', 1) ->> 'resultado' = 'estornado', 'devolução da mensalidade do Individual');
reset role;

-- Empresa: renovação automática anual = 10 meses de preço, contrato de 12 meses
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'R3', public.criar_renovacao((select v from ids where k='RE'), 'empresa', 12, 6, 4, null, 'empresa@cartao.co', null, now() + interval '365 days');
reset role;
select pg_temp.confere((select valor_centavos = 4700000 and plano = 'empresa' and meses = 12 and usuarios_admin = 1 and usuarios_padrao = 6 and usuarios_premium = 4 and descricao like 'FCapEx Empresa · renovação anual%' from public.assinaturas where id = (select v from ids where k='R3')), 'Empresa anual: preço de 10 meses');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'empresa', 12, 6, 4, null, 'x@y.co', null, null, 0)$q$, (select v from ids where k='RE')), 'zero administradores');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'empresa', 12, 6, 4, null, 'x@y.co', null, null, 51)$q$, (select v from ids where k='RE')), 'administradores demais');
reset role;
set role service_role;
select public.registrar_assinatura_link((select v from ids where k='R3'), 'mp-ren-3', 'https://mp/checkout/ren-3', now() + interval '365 days');
select public.registrar_assinatura_mp((select v from ids where k='R3'), 'mp-ren-3', 'authorized', 4700000, now() + interval '365 days');
select pg_temp.confere(public.registrar_cobranca_assinatura((select v from ids where k='R3'), 'mp-ren-3', 'pg-e1', 'approved', 4700000, 'credit_card', 1) ->> 'resultado' = 'aplicado', 'cobrança anual do Empresa aplicada');
reset role;
select pg_temp.confere((select e.plano = 'empresa' and e.ciclo = 'anual' and e.plano_fim > now() + interval '360 days' and e.usuarios_padrao = 6 and e.usuarios_premium = 4 from public.empresas e where e.id = (select v from ids where k='RE')), 'o Empresa passa ao contrato anual de 12 meses');
select pg_temp.confere((select count(*) = 1 and bool_and(plano = 'empresa' and ciclo = 'anual' and meses = 12 and usuarios_admin = 1) from public.pedidos where assinatura_id = (select v from ids where k='R3')), 'a cobrança anual vira pedido anual do Empresa');
-- com o Empresa em vigor não dá para criar renovação do Individual
update public.assinaturas set status = 'cancelada', cancelada_em = now() where id = (select v from ids where k='R3');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
select pg_temp.deve_falhar(format($q$select public.criar_renovacao(%L, 'individual', 1, null, null, null, 'x@y.co')$q$, (select v from ids where k='RE')), 'renovar o Individual com o Empresa em vigor');
reset role;
-- a assinatura mensal do Empresa da migração 53 continua valendo (plano e período padrão)
update public.empresas set plano = 'gratis', ciclo = null, plano_inicio = null, plano_fim = null, usuarios_admin = null, usuarios_padrao = null, usuarios_premium = null, usuarios_contratados = null where id = (select v from ids where k='RE');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'R5', public.criar_renovacao((select v from ids where k='RE'), 'empresa', 1, 6, 4, null, 'dois-admins@cartao.co', null, null, 2);
reset role;
update public.assinaturas set status = 'cancelada', cancelada_em = now() where id = (select v from ids where k='R5');
select pg_temp.como('00000000-0000-0000-0000-0000000000fa');
insert into ids select 'R4', public.criar_assinatura((select v from ids where k='RE'), 6, 4, null, 'velha@cartao.co');
reset role;
select pg_temp.confere((select plano = 'empresa' and meses = 1 and inicio_previsto is null from public.assinaturas where id = (select v from ids where k='R4')), 'criar_assinatura da migração 53 segue funcionando (Empresa mensal)');
select pg_temp.confere((select usuarios_admin = 2 from public.assinaturas where id = (select v from ids where k='R5')), 'a renovação do Empresa respeita o número de administradores informado');

delete from public.pagamentos; delete from public.pedidos; delete from public.assinaturas;
delete from public.empresas where id in (select v from ids where k in ('RI', 'RM', 'RE'));
delete from auth.users where id in ('00000000-0000-0000-0000-000000000238', '00000000-0000-0000-0000-000000000239', '00000000-0000-0000-0000-00000000023a');
