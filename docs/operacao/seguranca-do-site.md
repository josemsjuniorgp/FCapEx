# Segurança do site: cabeçalhos, arquivos públicos e permissões do banco

Guia de operação de três proteções que ficam fora das telas. Nasceram da revisão de segurança de 15/12/2026.

## 1. Cabeçalhos de segurança (`vercel.json`)

A Vercel manda estes cabeçalhos em todas as respostas do site:

| Cabeçalho | Para quê |
|---|---|
| `Content-Security-Policy` (CSP) | O navegador só carrega scripts do próprio site e só conversa com o próprio site, o Supabase do projeto e o Sentry. Bloqueia script injetado e envio de dados para endereços de terceiros |
| `X-Frame-Options: DENY` e `frame-ancestors 'none'` | Nenhuma outra página pode embutir o FCapEx (contra clickjacking) |
| `X-Content-Type-Options: nosniff` | O navegador não "adivinha" o tipo de um arquivo |
| `Referrer-Policy: strict-origin-when-cross-origin` | Não vaza endereços internos para outros sites |
| `Permissions-Policy` | Câmera, microfone, localização, pagamento e USB desligados (o sistema não usa) |

O HSTS (obrigar HTTPS por 2 anos) já vem da Vercel. Não foi acrescentado `includeSubDomains` de propósito: isso forçaria HTTPS em todos os subdomínios do `fcapex.com.br`, e o e-mail e o DNS usam alguns.

**Quando for preciso liberar um serviço novo** (analytics, chat, vídeo, fonte externa, outro Supabase…): o site vai parar de funcionar com ele até a CSP ser ajustada.
1. Descubra o endereço exato que o navegador chama (aba Rede/Console do navegador mostra "Refused to connect/load …").
2. Acrescente-o só na diretiva certa do `vercel.json` (`connect-src` para chamadas, `img-src` para imagens, `script-src` para scripts, `font-src` para fontes, `frame-src` para iframes). Nunca `*`, nunca `'unsafe-inline'`/`'unsafe-eval'` em `script-src`.
3. Rode `npx vitest run src/app/seguranca_site.test.ts`: o teste barra afrouxamentos perigosos e avisa se algo foi tirado.
4. Prévia: compile (`npm run build`) e sirva a pasta `dist` aplicando esses cabeçalhos (a Vercel só os aplica no site publicado; o `npm run dev` **não** os aplica). Passe os roteiros e2e contra essa versão.

Se a troca de endereço do Supabase acontecer (outro projeto ou domínio próprio), atualize `connect-src` junto, ou ninguém consegue entrar.

## 2. Arquivos públicos (`public/`)

| Arquivo | Função | Manutenção |
|---|---|---|
| `robots.txt` | Libera a página de apresentação e os documentos legais; pede que a área logada não seja indexada | Se criar uma rota nova na área logada, acrescente um `Disallow` |
| `sitemap.xml` | Lista só as páginas públicas (`/`, `/termos`, `/privacidade`) | Se criar uma página pública nova, acrescente aqui |
| `.well-known/security.txt` | Como alguém relata uma vulnerabilidade (contato por `contato@fcapex.com.br` ou pelo formulário do site) | **Renovar o campo `Expires` todo ano** (máximo de 1 ano à frente, regra da RFC 9116) |

O teste `seguranca_site.test.ts` falha quando faltam menos de 30 dias para o `Expires`, para lembrar da renovação antes de vencer. Hoje vence em 01/12/2027.

## 3. Permissões das tabelas do banco (migração `20261215000039`)

Regra: **o visitante (anon) não tem acesso a nenhuma tabela**, e o usuário logado (authenticated) só tem `SELECT`, `INSERT`, `UPDATE` e `DELETE`, com a RLS decidindo as linhas. `TRUNCATE`, `REFERENCES` e `TRIGGER` não são concedidos a ninguém além do dono.

Por que a migração foi necessária: no Supabase, tabela nova nasce com acesso total para o visitante, o usuário logado e o servidor. As tabelas criadas desde a migração inicial tinham herdado o acesso do visitante. A migração revogou isso e mudou o padrão das tabelas novas.

Ao criar uma tabela nova numa migração:
- Tabela do app (o usuário logado usa): nada a fazer além da RLS e, se quiser ser explícito, `grant select, insert, update, delete ... to authenticated`.
- Tabela interna (só as funções de servidor usam): `revoke all on public.<tabela> from authenticated;` e `grant ... to service_role;` (como em `avisos_plano`, `exclusoes_plano` e `registros_acesso`).
- O padrão novo vale para tabelas criadas pelo papel `postgres` (o que o editor SQL e `supabase db push` usam). Tabelas criadas por outro papel (por exemplo pelo painel do Supabase como `supabase_admin`) continuam nascendo abertas: depois de criar uma assim, rode `revoke all on public.<tabela> from anon;`.

O bloco 42 de `supabase/tests/rls.test.sql` confere tudo isso, inclusive que uma tabela criada hoje já nasce sem acesso do visitante.
