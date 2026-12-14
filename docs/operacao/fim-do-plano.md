# Fim do plano: como operar (uso interno)

O que o sistema faz sozinho e o que é manual, enquanto a cobrança automática não existe.

## Como funciona
- `empresas.plano_fim` = data em que a empresa passa a **somente leitura** (nulo = sem prazo). Só o painel/servidor altera; o navegador não.
- Depois dessa data um gatilho (`plano_encerrado`) barra qualquer gravação nos dados da empresa, vinda da tela ou de chamada direta à API. O administrador ainda organiza a equipe. Pedidos feitos pelo SQL Editor ou pela chave de serviço (sem usuário logado) **não** são barrados.
- Individual: exclusão prevista = `plano_fim` + 3 meses. Empresa: sem exclusão.
- **Os dados nunca são apagados automaticamente.** A exclusão é um passo manual (abaixo).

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
    url := 'https://fpqhmdszcejrspezvvtb.supabase.co/functions/v1/avisos-plano',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'SENHA'),
    body := '{}'::jsonb) $$);
```
4. **Testar** uma vez à mão (a resposta lista pendentes, enviados e falhas). Para ver o que está pendente sem enviar: `select * from public.avisos_plano_pendentes();` (só no SQL Editor).
5. Cada aviso enviado fica em `avisos_plano`; não se repete. Se o e-mail falhar, tenta de novo no dia seguinte.

Regra dos marcos: para cada evento (início do somente leitura; exclusão no Individual) sai só o menor marco (30, 7 ou 1) que ainda cobre os dias que faltam. Prazo definido com 5 dias de folga, por exemplo, gera só o aviso de "7 dias", com o texto "5 dias".

## Exclusão (manual)
Empresas do Individual que passaram de `plano_fim` + 3 meses (e já receberam os avisos):
```sql
select * from public.empresas_para_exclusao();   -- empresa, prazos e quantos avisos de exclusão foram enviados
```
Antes de excluir: confirme que os 3 avisos de exclusão foram enviados, que a pessoa não renovou e, se houver pedido de dados, exporte. A exclusão em si é `delete from public.empresas where id = '...'` (apaga em cascata) e é irreversível: faça com backup recente.

## Migração
`20261214000029_fim_do_plano.sql`: aplicada à mão no SQL Editor e registrada em `supabase_migrations.schema_migrations` (version `20261214000029`, name `fim_do_plano`). O app tolera banco sem a migração (sem prazo, sem faixa); sem ela, o bloqueio de gravação não existe.
