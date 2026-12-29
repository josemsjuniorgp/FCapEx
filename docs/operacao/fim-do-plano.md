# Fim do plano: como operar (uso interno)

O que o sistema faz sozinho e o que é manual, enquanto a cobrança automática não existe.

## Como funciona
- `empresas.plano_fim` = data em que a empresa passa a **somente leitura** (nulo = sem prazo). Só o painel/servidor altera; o navegador não.
- Depois dessa data um gatilho (`plano_encerrado`) barra qualquer gravação nos dados da empresa, vinda da tela ou de chamada direta à API. O administrador ainda organiza a equipe. Pedidos feitos pelo SQL Editor ou pela chave de serviço (sem usuário logado) **não** são barrados.
- Individual: exclusão prevista = `plano_fim` + 3 meses. Empresa: sem exclusão.
- **Individual: a exclusão é automática** (função `excluir-vencidos`, abaixo), no dia seguinte à data avisada e só para quem foi avisado. Empresa: nunca é excluída.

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

## Exclusão automática (Individual)
Função `excluir-vencidos` (`supabase/functions/excluir-vencidos`), uma chamada por dia, **depois** dos avisos. A exclusão é **irreversível**; por isso:
- **Entra** quem: é do plano Individual, tem `plano_fim`, a data de exclusão (`plano_fim` + 3 meses, horário de Brasília) já passou e há **pelo menos um aviso de exclusão enviado para essa data, antes dela**. Quem nunca foi avisado (sem administrador com e-mail, envio que falhou) **não** é apagado sozinho: aparece só na lista manual `empresas_para_exclusao()`.
- **Não entra**: plano Empresa ou ilimitado, empresa sem prazo (o plano Grátis só entra pela regra de inatividade, abaixo), empresa que renovou (novo `plano_fim` tira da lista na hora; o banco confere de novo na exclusão).
- Para cada empresa a função: 1) apaga os arquivos da biblioteca (o Storage não apaga por SQL); 2) `excluir_empresa_vencida` apaga a empresa em cascata e grava em `exclusoes_plano` (nome, datas, quantidades; sem dados pessoais); 3) apaga as **contas de acesso** de quem ficou sem nenhuma empresa (conta que também está em outra empresa continua); 4) manda um resumo para `CONTATO_DESTINO`.
- **Modo simulação por padrão**: sem o segredo `EXCLUSAO_AUTOMATICA` = `ligada` a função só lista quem seria excluído (resposta com `"modo":"simulacao"`), sem apagar nada. Para ligar: Edge Functions > Secrets > `EXCLUSAO_AUTOMATICA` = `ligada`. Para desligar, apague o segredo ou troque o valor.
- **Limite por execução**: `EXCLUSAO_MAXIMO` (padrão 3, máximo 20): se algo estiver errado, o estrago do dia fica limitado.
- Se a função falhar no meio (ex.: não conseguiu apagar os arquivos), a empresa **não** é excluída e a tentativa se repete no dia seguinte; se só a conta de acesso não for apagada, o resumo avisa para apagar no painel (Authentication).

### Publicar e agendar (uma vez)
1. Publicar a função `excluir-vencidos` com **Verify JWT desligado** (a proteção é o `x-cron-secret`, o mesmo `AVISOS_SEGREDO` do `avisos-plano`).
2. Deixar o segredo `EXCLUSAO_AUTOMATICA` **sem valor** (simulação) e agendar, um pouco depois dos avisos (troque `SENHA` pelo valor de `AVISOS_SEGREDO`; não salve a senha em arquivo do repositório):
```sql
select cron.schedule('excluir-vencidos-diario', '30 11 * * *', $$
  select net.http_post(
    url := 'https://hpfgedihdftlosjyftkk.supabase.co/functions/v1/excluir-vencidos',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'SENHA'),
    body := '{}'::jsonb) $$);
```
3. Ver o que seria excluído, sem apagar: `select * from public.empresas_vencidas_para_exclusao();` (SQL Editor) ou a resposta da função (`select * from net._http_response order by id desc limit 5;`).
4. Só depois de conferir a lista, e com **backup recente** (o Supabase Pro faz backup diário; confira em Database > Backups, no painel), ligar `EXCLUSAO_AUTOMATICA = ligada`.
5. Histórico: `select * from public.exclusoes_plano order by excluida_em desc;`.

## Conta Grátis inativa (30 dias sem acesso)
Regra dos Termos (seção 5) e da Política (seção 6): a empresa do plano **Grátis** sem nenhum acesso por **30 dias** é excluída, com aviso por e-mail **7 dias antes** (o e-mail traz o último dia para entrar). Usa a mesma trilha do fim do plano:
- **Último acesso** (`ultimo_acesso_empresa(empresa)`): o maior entre a criação da empresa, o último login (`auth.users.last_sign_in_at`), o último `registros_acesso` e a última renovação de sessão (`auth.sessions.refreshed_at`) de **qualquer membro**. Conta nova conta como acesso (nunca é excluída antes de 30 dias).
- **Aviso** (`avisos_inatividade_pendentes()`): com 23 dias ou mais sem acesso, o `avisos-plano` manda um e-mail ao administrador e registra em `avisos_plano` (tipo `inatividade`, `dias` = 7, `referencia` = data do último acesso). Se a pessoa entrar, o último acesso muda, o aviso antigo deixa de valer e os prazos recomeçam. **Esses e-mails só saem com o segredo `AVISOS_INATIVIDADE` = `ligado`** (nasce desligado).
- **Exclusão**: `empresas_vencidas_para_exclusao()` passa a listar também (`motivo` = `inatividade`) a empresa Grátis cujo aviso é do último acesso atual e cuja data (**o maior entre último acesso + 30 dias e aviso + 7 dias**) já passou; apaga-se no dia seguinte a essa data. Sem aviso enviado, nunca entra. Quem executa é a mesma `excluir-vencidos`, com as mesmas travas (simulação até `EXCLUSAO_AUTOMATICA` = `ligada`, máximo por execução). `exclusoes_plano` registra o plano `gratis`.
- **Para ligar, nesta ordem**: 1) aplicar a migração `20261215000038` (SQL Editor) e registrá-la; 2) publicar as funções `avisos-plano` e `excluir-vencidos` atualizadas; 3) ver a lista sem apagar: `select * from public.avisos_inatividade_pendentes();` e `select * from public.empresas_vencidas_para_exclusao();`; 4) ligar `AVISOS_INATIVIDADE` = `ligado` (os e-mails passam a sair no dia seguinte); 5) só depois, com a simulação conferida, `EXCLUSAO_AUTOMATICA` = `ligada`.
- **Atenção**: quem contratou o Individual por e-mail começa no Grátis até o plano ser registrado; se ficar 30 dias sem entrar nesse intervalo, a conta entra nesta regra. Contas de teste da própria equipe no plano Grátis também. O plano `ilimitado` nunca entra.

## Exclusão manual (caso a automática esteja desligada ou a empresa não tenha sido avisada)
Empresas do Individual que passaram de `plano_fim` + 3 meses:
```sql
select * from public.empresas_para_exclusao();   -- empresa, prazos e quantos avisos de exclusão foram enviados
```
Antes de excluir: confirme que os avisos de exclusão foram enviados, que a pessoa não renovou e, se houver pedido de dados, exporte. A exclusão em si é `delete from public.empresas where id = '...'` (apaga em cascata; os arquivos da biblioteca e as contas de acesso ficam: apague-os pelo painel) e é irreversível: faça com backup recente.

## Migração
`20261214000029_fim_do_plano.sql`: aplicada à mão no SQL Editor e registrada em `supabase_migrations.schema_migrations` (version `20261214000029`, name `fim_do_plano`). O app tolera banco sem a migração (sem prazo, sem faixa); sem ela, o bloqueio de gravação não existe.

`20261215000035_exclusao_automatica.sql`: `exclusoes_plano`, `empresas_vencidas_para_exclusao()` e `excluir_empresa_vencida()` (só `service_role`). Aplicada à mão no SQL Editor e registrada em `supabase_migrations.schema_migrations` (version `20261215000035`, name `exclusao_automatica`). Sem ela, a função `excluir-vencidos` não encontra a lista e não faz nada (resposta 500).

`20261215000038_inatividade_gratis.sql`: tipo de aviso `inatividade`, `ultimo_acesso_empresa()`, `avisos_inatividade_pendentes()` e nova versão de `empresas_vencidas_para_exclusao()` (agora com `plano` e `motivo`) e de `excluir_empresa_vencida()`. Aplicada à mão no SQL Editor e registrada (version `20261215000038`, name `inatividade_gratis`). Enquanto ela não for aplicada, as funções de servidor **atualizadas** não funcionam (a lista de exclusão muda de formato): aplique a migração **antes** de publicar as funções.
