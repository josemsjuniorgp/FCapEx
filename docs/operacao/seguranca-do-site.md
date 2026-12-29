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

O teste `seguranca_site.test.ts` falha quando faltam menos de 30 dias para o `Expires`, para lembrar da renovação antes de vencer. Hoje vence em 28/12/2027 (renovado em 29/12/2026).

## 3. Permissões das tabelas do banco (migração `20261215000039`)

Regra: **o visitante (anon) não tem acesso a nenhuma tabela**, e o usuário logado (authenticated) só tem `SELECT`, `INSERT`, `UPDATE` e `DELETE`, com a RLS decidindo as linhas. `TRUNCATE`, `REFERENCES` e `TRIGGER` não são concedidos a ninguém além do dono.

Por que a migração foi necessária: no Supabase, tabela nova nasce com acesso total para o visitante, o usuário logado e o servidor. As tabelas criadas desde a migração inicial tinham herdado o acesso do visitante. A migração revogou isso e mudou o padrão das tabelas novas.

Ao criar uma tabela nova numa migração:
- Tabela do app (o usuário logado usa): nada a fazer além da RLS e, se quiser ser explícito, `grant select, insert, update, delete ... to authenticated`.
- Tabela interna (só as funções de servidor usam): `revoke all on public.<tabela> from authenticated;` e `grant ... to service_role;` (como em `avisos_plano`, `exclusoes_plano` e `registros_acesso`).
- O padrão novo vale para tabelas criadas pelo papel `postgres` (o que o editor SQL e `supabase db push` usam). Tabelas criadas por outro papel (por exemplo pelo painel do Supabase como `supabase_admin`) continuam nascendo abertas: depois de criar uma assim, rode `revoke all on public.<tabela> from anon;`.

O bloco 42 de `supabase/tests/rls.test.sql` confere tudo isso, inclusive que uma tabela criada hoje já nasce sem acesso do visitante.

## 4. Permissões das funções do banco (migração `20261216000040`)

Regra: **o visitante e o grupo PUBLIC não executam nenhuma função do esquema `public`**; o usuário logado executa só as funções que o app e as políticas de acesso (RLS) usam; **funções de gatilho (retorno `trigger`) não são executáveis por ninguém além do dono** (o Postgres só confere EXECUTE na criação do gatilho, não quando ele dispara). Funções só do servidor (`avisos_plano_pendentes`, `excluir_empresa_vencida`, `conta_por_email`, `limites_da_empresa` e semelhantes) são executáveis só pelo `service_role`.

Ao criar uma função nova numa migração:
- Ela já nasce sem EXECUTE para o visitante e para PUBLIC; usuário logado e servidor executam (padrão do Supabase). Se for **só do servidor**, faça `revoke execute on function ... from authenticated;`.
- Função que o app chama por `.rpc(...)` ou que uma política usa precisa continuar executável por `authenticated`. Se for `SECURITY DEFINER`, **fixe o `search_path`** (`set search_path = public`) e **confira `auth.uid()` dentro dela**, como as existentes.
- Função de gatilho: não precisa de nenhum `grant`.

Revisão de 16/12/2026 das funções `SECURITY DEFINER` que o usuário logado executa (todas com `search_path` fixo; a maioria confere `auth.uid()` ou `eh_admin`):
- Escrevem dados e conferem permissão antes: `definir_acesso_equipe`, `copiar_parametros`, `proximo_px_seq`, `criar_empresa`.
- Ajudantes das políticas de acesso, relativos ao próprio usuário (`auth.uid()`): `eh_membro`, `eh_membro_total`, `tem_papel`, `papel_no_projeto`, `pode_editar_algum_projeto`, `pode_ver_cliente`, `pode_ver_cpu`, `pode_editar_cpu`, `pode_ver_projeto_da_empresa`, `situacao_plano`, `listar_membros`, `proximo_px_previsto`.
- Sem checagem de quem chama, devolvem só um identificador interno quando se conhece o UUID de outro registro: `projeto_do_px`, `projeto_da_revisao`, `projeto_do_estudo`, `projeto_do_orcamento`, `empresa_somente_leitura`. Precisam ser `SECURITY DEFINER` para as políticas não entrarem em recursão. UUIDs não são adivinháveis, então o risco é baixo; **não** devolva dados novos por essas funções.

Pontos de atenção do produto (não são falhas de permissão, decisões a tomar):
1. **Resolvido em 21/12/2026 (migração 48):** `adicionar_membro` foi removida. Ela respondia "Não existe conta com o e-mail X" e deixava qualquer usuário logado (que cria a própria empresa e vira administrador) descobrir quais e-mails têm cadastro. O app nunca a usou: o convite passa pela função de servidor `convidar`. **Resto por decisão de produto:** o `convidar` e a lista da equipe ainda distinguem, para o administrador que convida, conta que já entrou (entra direto) de conta nova ou que nunca entrou (recebe o e-mail e aparece como "convite pendente"). É assim por desenho e está no manual (capítulo 3). Se um dia for preocupação, o caminho é convite com aceite (a pessoa aceita antes de entrar na equipe) e mensagem única para o administrador.
2. **Resolvido em 21/12/2026 (migração 48):** `criar_empresa` passou a ter teto: a mesma conta não cria mais de 5 empresas ativas (`max_empresas_por_conta()`; empresas excluídas não contam, o operador não é limitado), além da regra antiga de uma empresa Grátis por pessoa. Para mudar o teto, edite o número nessa função numa nova migração.

Os objetos do projeto (30 tabelas, 1 sequência e 67 funções) pertencem todos ao papel `postgres`, então o padrão seguro das seções 3 e 4 vale para eles. O papel `supabase_admin` só é dono de objetos internos do Supabase, e seu padrão (acesso aberto) não nos alcança enquanto nada do projeto for criado por ele.

O bloco 43 de `supabase/tests/rls.test.sql` confere as regras desta seção, inclusive que uma função criada hoje já nasce sem acesso do visitante.

## 5. Desempenho (migração `20261216000041`)

Toda chave estrangeira do esquema `public` tem índice (o bloco 44 do teste confere). Política de RLS que usa `auth.uid()` deve escrevê-lo como `(select auth.uid())`. Os avisos "Multiple Permissive Policies" do advisor (22 tabelas com uma política de leitura e uma de escrita que também cobre leitura) **foram mantidos de propósito**: juntar as políticas não muda o resultado e não traz ganho mensurável nesse volume, mas mexe na regra de acesso de 22 tabelas. Reavaliar quando uma consulta ficar lenta de fato.

## 6. Dependências (`package.json` → `overrides`)

O `npm audit` apontava 7 avisos, todos dentro do `exceljs` (arquivos zip no Node: `unzipper`, `archiver`, `glob`). Eles **nunca chegam ao navegador**: o app usa a versão própria para navegador do `exceljs` (campo `browser` do pacote), e o pacote final não contém essas bibliotecas. Mesmo assim, o `overrides` leva `unzipper`, `archiver` e `minimatch` às versões corrigidas e o `npm audit` fica em 0. Se uma atualização do `exceljs` quebrar a exportação de Excel nos testes, remova os `overrides` `unzipper`, `archiver` e `minimatch` e reavalie.
