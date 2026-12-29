# Fim do plano: como operar (uso interno)

O que o sistema faz sozinho e o que é manual, enquanto a cobrança automática não existe.

## Como funciona
- `empresas.plano_fim` = data em que a empresa passa a **somente leitura** (nulo = sem prazo). Só o painel/servidor altera; o navegador não.
- Depois dessa data um gatilho (`plano_encerrado`) barra qualquer gravação nos dados da empresa, vinda da tela ou de chamada direta à API. O administrador ainda organiza a equipe. Pedidos feitos pelo SQL Editor ou pela chave de serviço (sem usuário logado) **não** são barrados.
- Individual: o prazo de somente leitura vai até `plano_fim` + 3 meses (Termos, seção 5). Empresa: sem prazo de exclusão.
- **Nada é apagado sozinho.** Quando o plano termina, a empresa vai para a aba **Vencidas** do painel e espera a **sua decisão** (seção "Empresas vencidas", abaixo). A exclusão automática por vencimento foi retirada do sistema (migração 56).

## Registrar, mudar ou remover o prazo (SQL Editor do Supabase)
```sql
-- cliente do Individual que contratou hoje: 12 meses
update public.empresas set plano = 'individual', plano_fim = now() + interval '12 months' where nome = 'NOME DA EMPRESA';
-- renovou: novo prazo (a edição volta na hora; os avisos recomeçam para as novas datas)
update public.empresas set plano_fim = now() + interval '12 months' where nome = 'NOME DA EMPRESA';
-- sem prazo
update public.empresas set plano_fim = null where nome = 'NOME DA EMPRESA';
```

## Avisos por e-mail (30, 7 e 1 dia)
Função `avisos-plano` (`supabase/functions/avisos-plano`), uma chamada por dia.
1. **Publicar** a função no Supabase (Edge Functions) com **Verify JWT desligado** (a proteção é um segredo).
2. **Segredos** da função: `AVISOS_SEGREDO` (invente uma senha longa), `RESEND_API_KEY` (a mesma do contato) e, se quiser, `AVISOS_REMETENTE`.
3. **Agendar** no SQL Editor (troque `SENHA` pelo valor de `AVISOS_SEGREDO`; não salve a senha em nenhum arquivo do repositório). Exige as extensões `pg_cron` e `pg_net` (Database > Extensions):
```sql
select cron.schedule('avisos-plano-diario', '0 11 * * *', $$
  select net.http_post(
    url := 'https://hpfgedihdftlosjyftkk.supabase.co/functions/v1/avisos-plano',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'SENHA'),
    body := '{}'::jsonb) $$);
```
4. **Testar** uma vez à mão (a resposta lista pendentes, enviados e falhas). Para ver o que está pendente sem enviar: `select * from public.avisos_plano_pendentes();` (só no SQL Editor).
5. Cada aviso enviado fica em `avisos_plano`; não se repete. Se o e-mail falhar, tenta de novo no dia seguinte.

Regra dos marcos: para cada evento (início do somente leitura; exclusão no Individual) sai só o menor marco (30, 7 ou 1) que ainda cobre os dias que faltam. Prazo definido com 5 dias de folga, por exemplo, gera só o aviso de "7 dias", com o texto "5 dias".

## Empresas vencidas (decisão manual)
**Vencida** = a empresa tem `plano_fim` e essa data já passou, e ela não foi movida para Excluídas. É calculada na hora (função `situacao_empresa`): renovar o contrato tira a empresa de Vencidas sem nenhum passo extra. Vale para todos os planos que têm data de fim (Individual, Empresa…).

No painel (quem opera a plataforma), a aba **Vencidas (N)** mostra cada empresa com: desde quando e há quantos dias o plano terminou, quantos avisos de e-mail foram enviados e, no Individual, o fim dos 3 meses em somente leitura. A equipe da empresa só consulta (somente leitura). Para cada empresa você decide:
- **Restaurar (renovar contrato)**: abre o Contrato; defina a **nova data de fim do plano** e salve. A empresa volta para Ativas e a equipe volta a editar na hora. (A cobrança da renovação é pelo botão **Cobrança**.)
- **Mover para Excluídas**: a equipe perde o acesso, mas **nada é apagado** (projetos, Mapas, clientes, arquivos e lista de pessoas ficam guardados). Dá para **Restaurar empresa** na aba Excluídas; como o plano continua terminado, a empresa volta para Vencidas.
- **Apagar de vez**: só com o **nome exato** da empresa digitado (o servidor confere de novo). Apaga em cascata projetos, Mapas, revisões emitidas, clientes, avisos e a lista de pessoas, e **remove os arquivos da biblioteca** do armazenamento. **Não tem volta.** O diálogo avisa quando (a) o Individual ainda está dentro dos 3 meses em somente leitura prometidos nos Termos e (b) nenhum aviso de fim do plano foi enviado à empresa. Fica registrado em `exclusoes_plano` (nome, plano, datas, quantidades; sem dados pessoais) e na auditoria (quem apagou e quando). **As contas de acesso (e-mails) das pessoas não são apagadas**; a resposta diz quantas ficaram sem nenhuma empresa. Para apagá-las: Supabase > Authentication > Users. A função do banco é `apagar_empresa_vencida(empresa, nome)`; só o operador a executa, e só em empresa de plano já terminado.

Antes de apagar de vez: confirme que o cliente não vai renovar, que os avisos foram enviados e, se houver pedido de dados, exporte. O Supabase Pro faz backup diário dos últimos 7 dias, mas restaurar é do **projeto inteiro** (não de uma empresa) e **não inclui os arquivos** da biblioteca: trate "Apagar de vez" como definitivo.

### Resumo diário por e-mail (função `excluir-vencidos`)
A função `excluir-vencidos` **não apaga mais nada** (o nome foi mantido só para não mexer no agendamento). Uma vez por dia, depois dos avisos, ela consulta `empresas_vencidas_aguardando()` e, **se houver empresas aguardando decisão**, manda **um e-mail** para `CONTATO_DESTINO` ("N empresas vencidas aguardam a sua decisão", com nome, plano, há quantos dias, avisos enviados). **Sem nenhuma empresa vencida, não manda e-mail.** A resposta da função é `{"modo":"resumo","apagou":0,"aguardando_decisao":N,"resumo_enviado":true|false}`.
- Segredos usados: `AVISOS_SEGREDO` (agendamento), `RESEND_API_KEY`, `CONTATO_DESTINO`, `AVISOS_REMETENTE` (opcional). **`EXCLUSAO_AUTOMATICA` e `EXCLUSAO_MAXIMO` não têm mais efeito**: podem ser apagados dos Secrets (não faz mal deixá-los).
- Agendamento (já existe em produção, `excluir-vencidos-diario`, 11:30 UTC; só repita se criar um projeto novo; troque `SENHA` pelo valor de `AVISOS_SEGREDO` e não salve a senha em arquivo do repositório):
```sql
select cron.schedule('excluir-vencidos-diario', '30 11 * * *', $$
  select net.http_post(
    url := 'https://hpfgedihdftlosjyftkk.supabase.co/functions/v1/excluir-vencidos',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'SENHA'),
    body := '{}'::jsonb) $$);
```
- Publicar a função com **Verify JWT desligado** (a proteção é o `x-cron-secret`). Ver a lista no SQL Editor: `select * from public.empresas_vencidas_aguardando();` e o resultado da última chamada: `select * from net._http_response order by id desc limit 5;`.
- **Ordem ao atualizar o ambiente**: aplicar a migração 56 (SQL Editor) e só então publicar a nova versão da função. Entre as duas, a versão antiga da função não encontra `empresas_vencidas_para_exclusao()` (removida) e responde 500 sem apagar nada.
- Histórico das exclusões: `select * from public.exclusoes_plano order by excluida_em desc;`.

## Conta Grátis inativa (30 dias sem acesso)
Regra dos Termos (seção 5) e da Política (seção 6): a empresa do plano **Grátis** sem nenhum acesso por **30 dias** pode ser excluída, com aviso por e-mail **7 dias antes** (o e-mail traz o último dia para entrar). **A exclusão não é mais automática** (migração 56): o plano Grátis não tem data de fim, então essas empresas **não** entram na aba Vencidas; ficam em Ativas até você decidir (Excluir empresa > Apagar de vez, com o nome digitado).
- **Último acesso** (`ultimo_acesso_empresa(empresa)`): o maior entre a criação da empresa, o último login (`auth.users.last_sign_in_at`), o último `registros_acesso` e a última renovação de sessão (`auth.sessions.refreshed_at`) de **qualquer membro**. Conta nova conta como acesso.
- **Aviso** (`avisos_inatividade_pendentes()`): com 23 dias ou mais sem acesso, o `avisos-plano` manda um e-mail ao administrador e registra em `avisos_plano` (tipo `inatividade`). **Esses e-mails só saem com o segredo `AVISOS_INATIVIDADE` = `ligado`** (nasce desligado). **Como nenhuma exclusão ocorre sozinha, mantenha `AVISOS_INATIVIDADE` desligado**: o e-mail promete exclusão em 7 dias, e ela não acontece.
- Para achar as contas Grátis paradas há 30 dias ou mais: `select e.nome, public.ultimo_acesso_empresa(e.id) from public.empresas e where e.plano = 'gratis' and public.ultimo_acesso_empresa(e.id) < now() - interval '30 days';` (SQL Editor). O plano `ilimitado` nunca entra.
- **Atenção**: quem contratou o Individual por e-mail começa no Grátis até o plano ser registrado. Contas de teste da própria equipe no plano Grátis também.

## Exclusão manual pelo SQL (só em último caso)
O caminho normal é a aba Vencidas (acima). Empresas do Individual que passaram de `plano_fim` + 3 meses também aparecem em:
```sql
select * from public.empresas_para_exclusao();   -- empresa, prazos e quantos avisos de exclusão foram enviados
```
Apagar por `delete from public.empresas where id = '...'` apaga em cascata, mas **não** remove os arquivos da biblioteca nem registra em `exclusoes_plano`: prefira o botão "Apagar de vez" do painel.

## Migração
`20261214000029_fim_do_plano.sql`: aplicada à mão no SQL Editor e registrada em `supabase_migrations.schema_migrations` (version `20261214000029`, name `fim_do_plano`). O app tolera banco sem a migração (sem prazo, sem faixa); sem ela, o bloqueio de gravação não existe.

`20261215000035_exclusao_automatica.sql`: `exclusoes_plano`, `empresas_vencidas_para_exclusao()` e `excluir_empresa_vencida()` (só `service_role`; as duas funções foram **removidas** pela migração 56). Aplicada à mão no SQL Editor e registrada em `supabase_migrations.schema_migrations` (version `20261215000035`, name `exclusao_automatica`). Sem ela, a função `excluir-vencidos` não encontra a lista e não faz nada (resposta 500).

`20261215000038_inatividade_gratis.sql`: tipo de aviso `inatividade`, `ultimo_acesso_empresa()`, `avisos_inatividade_pendentes()` e nova versão de `empresas_vencidas_para_exclusao()` (agora com `plano` e `motivo`) e de `excluir_empresa_vencida()`. Aplicada à mão no SQL Editor e registrada (version `20261215000038`, name `inatividade_gratis`). Enquanto ela não for aplicada, as funções de servidor **atualizadas** não funcionam (a lista de exclusão muda de formato): aplique a migração **antes** de publicar as funções.

`20261230000056_vencidas.sql`: `situacao_empresa()`, `empresas_vencidas_aguardando()` (só `service_role`), aba `vencidas` em `painel_empresas` (e a Visão geral com "vencidas"), `apagar_empresa_vencida()` (operador), exceção do operador na política que apaga arquivos da biblioteca e **remoção** de `excluir_empresa_vencida()` e `empresas_vencidas_para_exclusao()`. Aplicada à mão no SQL Editor e registrada em `supabase_migrations.schema_migrations` (version `20261230000056`, name `vencidas`). Sem ela o site continua funcionando (a aba Vencidas some e o painel avisa), mas a função `excluir-vencidos` nova não acha a lista.
