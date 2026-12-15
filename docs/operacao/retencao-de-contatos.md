# Retenção dos pedidos de contato do site

**Regra (Política de Privacidade, seção 6):** os pedidos enviados pelo formulário da página inicial (tabela `contatos_comerciais`) são guardados por **30 dias**, contados do envio, e depois excluídos.

- `public.limpar_contatos_comerciais()` apaga o que passou de 30 dias e devolve quantas linhas apagou. Só a chave de serviço pode chamá-la.
- O aviso por e-mail à equipe comercial sai na hora do envio; **responda ou registre o contato no seu CRM dentro dos 30 dias**, porque depois a linha some do banco.

## Como ligar (uma vez, depois de aplicar a migração `20261215000037`)

No SQL Editor do Supabase (exige `pg_cron`, que já está ligado):

```sql
select cron.schedule('limpar-contatos-comerciais', '25 6 * * *', $$ select public.limpar_contatos_comerciais() $$);
```

Conferir: `select jobname, schedule, active from cron.job;`. Para suspender: `select cron.unschedule('limpar-contatos-comerciais');`.

Registrar a migração, se aplicou pelo SQL Editor:

```sql
insert into supabase_migrations.schema_migrations (version, name) values ('20261215000037','limpar_contatos_comerciais') on conflict (version) do nothing;
```
