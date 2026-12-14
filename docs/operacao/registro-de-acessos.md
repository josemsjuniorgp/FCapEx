# Registro de acessos (Marco Civil da Internet, art. 15): como operar (uso interno)

O FCapEx precisa guardar **data, hora e IP de cada acesso** à aplicação, sob sigilo, em ambiente controlado e de segurança, por **6 meses**. Os logs da plataforma (Supabase Free) duram cerca de 1 dia e a tabela de auditoria do login está vazia, por isso o sistema tem registro próprio.

## Como funciona
- Tabela `public.registros_acesso` (migração 36): `usuario_id`, `ip`, `agente` (navegador), `criado_em` (UTC). Fechada: clientes (anon e authenticated) não leem nem gravam; só o servidor (`service_role`).
- Função de servidor `registrar-acesso` (`supabase/functions/registrar-acesso`): confirma o token da pessoa, lê o IP nos cabeçalhos da requisição e grava. O app chama uma vez por login ou nova sessão do navegador.
- Sem chave estrangeira: o registro sobrevive à exclusão da conta pelo prazo legal.
- `public.limpar_registros_acesso()` apaga o que passou de 6 meses.

## Publicar em produção (só depois de aprovado)
1. **Migração 36**: rodar o arquivo `supabase/migrations/20261215000036_registros_acesso.sql` no SQL Editor e registrar: `insert into supabase_migrations.schema_migrations (version, name) values ('20261215000036','registros_acesso') on conflict (version) do nothing;`
2. **Função** `registrar-acesso`: publicar com **Verify JWT LIGADO** (arquivos `index.ts` e `ip.ts`). Não precisa de segredos novos.
3. **Limpeza diária** (SQL Editor; exige `pg_cron`, que já está ligado):
```sql
select cron.schedule('limpar-registros-acesso', '15 6 * * *', $$ select public.limpar_registros_acesso() $$);
```

## Consultar (ordem judicial ou requisição de autoridade)
Só pelo SQL Editor ou pela chave de serviço, por quem tem autorização. Exemplo:
```sql
select r.criado_em, r.ip, r.agente from public.registros_acesso r join auth.users u on u.id = r.usuario_id where u.email = 'pessoa@exemplo.com' order by r.criado_em;
```
Para guardar por mais tempo por ordem de autoridade, suspenda a limpeza (`select cron.unschedule('limpar-registros-acesso')`) e exporte o que for pedido.

## Limites conhecidos
- O IP vem dos cabeçalhos da borda do Supabase (`cf-connecting-ip` e `x-forwarded-for`). Não há registro da porta lógica de origem.
- Acessos feitos pela API direta (sem abrir o app) não passam por este registro; o app é o ponto de acesso normal. Se um advogado entender que é preciso registrar também esses, o caminho é um gatilho no login do Supabase Auth.
