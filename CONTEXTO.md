# FCapEx (Mapas de Preços) — contexto do projeto

Sistema web **SaaS multiempresa** **FCapEx** para montar **Mapas de Preços** CapEx a partir de **PQ**
(planilhas de quantidades). Vendido para empresas: cada empresa só vê os próprios dados.

> **Nome do documento:** na interface o antigo "PX" chama-se **Mapa de Preços** ("Mapa" sempre com M maiúsculo:
> Novo Mapa de Preços, Dados do Mapa, Comparar Mapas…; modelo "Mapa Padrão"; Excel "MAPA DE PREÇOS", aba "Mapa").
> Marca: **FCapEx · Mapas de Preços CapEx** (e-mails também). No código e no banco os nomes continuam `px`/`pxs`
> (invisíveis ao usuário); mensagens de erro das funções do banco que citam "PX" são traduzidas em `traduzErro`.
> Neste documento, "PX" = Mapa de Preços.

Atualizado em 25/11/2026. O protótipo original (HTML único) está em `prototipo/montador-px.html`.

## Produção

| Item | Onde |
|---|---|
| Site | https://www.fcapex.com.br (Vercel; `fcapex.com.br` redireciona para o `www`; publica sozinho a cada push) |
| Domínio | Registro.br, DNS administrado pela Vercel |
| Banco, login, arquivos, função de convite | Supabase, projeto `FCapEx` (ref `fpqhmdszcejrspezvvtb`, região us-east-2, plano grátis) |
| E-mails | Resend via SMTP, remetente `nao-responda@fcapex.com.br`, limite 100/hora; modelos em português (`supabase/templates/`) |
| E-mail recebido | `contato@` e `privacidade@fcapex.com.br` encaminham para a caixa do dono via ImprovMX (plano grátis; aliases no painel deles). O DNS do domínio fica na **Vercel** (o Registro.br só aponta `ns1/ns2.vercel-dns.com`); MX (`mx1`/`mx2.improvmx.com`, prioridades 10/20) e SPF (`v=spf1 include:spf.improvmx.com ~all`) no `@`. Testado em 2026-12-14. Não mexer nos servidores DNS no Registro.br. |
| Código | GitHub `josemsjuniorgp/FCapEx`, branch `claude/busy-goodall-ivq6aj` (branch padrão do repositório) |

**Publicar:** push no GitHub atualiza o site. Migrações (`supabase/migrations/`) e a função
(`supabase/functions/convidar`) são aplicadas no Supabase à parte. Quando uma migração **remove**
algo que o site atual usa, aplicar em duas fases (primeiro acrescenta, publica o site, depois remove).

**Segurança do site (revisão de 15/12/2026; guia em `docs/operacao/seguranca-do-site.md`):**
- `vercel.json` manda CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy` e `Permissions-Policy`. A CSP só deixa o site falar com ele mesmo, com o Supabase do projeto e com o Sentry:
  **serviço novo de terceiros (analytics, chat, fonte, vídeo…) precisa ser liberado na CSP**, senão não funciona. O `npm run dev` não aplica esses cabeçalhos; teste na versão compilada.
- `public/robots.txt`, `public/sitemap.xml` e `public/.well-known/security.txt` (contato `contato@fcapex.com.br`). **O `Expires` do security.txt vence em 01/12/2027 e precisa ser renovado todo ano** (o teste `src/app/seguranca_site.test.ts` falha 30 dias antes).
- Migração `20261215000039_privilegios_minimos.sql`: visitante (anon) sem acesso a nenhuma tabela; usuário logado sem `TRUNCATE`/`REFERENCES`/`TRIGGER`; tabelas novas já nascem assim (vale para o papel `postgres`).
  Tabela interna nova continua precisando de `revoke all ... from authenticated` explícito. Bloco 42 dos testes de banco. Aplicada pelo dono no SQL Editor (e registrada em `schema_migrations`).
- Migração `20261216000040_funcoes_privilegios_minimos.sql`: visitante e PUBLIC sem EXECUTE em nenhuma função de `public`; funções de gatilho não são executáveis por usuário logado; funções novas já nascem assim.
  **Função nova `SECURITY DEFINER` precisa de `set search_path = public` e de checar `auth.uid()` dentro dela**; função só do servidor precisa de `revoke execute ... from authenticated`. Bloco 43 dos testes de banco. Revisão das funções e dois pontos de atenção do produto (descobrir se um e-mail tem conta pelo "adicionar membro"; sem limite de empresas por conta) no guia, seção 4.
- Migração `20261216000041_indices_fks_e_initplan.sql`: índice em toda chave estrangeira e `mp_ler` com `(select auth.uid())`. Bloco 44. Os 110 avisos de "políticas permissivas múltiplas" foram mantidos de propósito (guia, seção 5).
- `package.json` → `overrides` (`unzipper`, `archiver`, `minimatch`): `npm audit` em 0; essas bibliotecas nunca vão para o navegador (guia, seção 6).
- **Usuário mestre** (migração `20261216000042_usuario_mestre.sql`; guia em `docs/operacao/usuario-mestre.md`): a conta do desenvolvedor enxerga e edita TUDO em todas as empresas, sem ser membro. Cadastro só pelo SQL Editor, na tabela `administradores_plataforma` (o e-mail NUNCA vai para o repositório).
  **REGRA DO PRODUTO: o perfil é INVISÍVEL para os clientes** (e para a interface, mesmo logado como ele): nenhuma tela, selo, aviso, texto de manual/curso/landing nem nome de função/requisição do navegador pode citar "mestre" (a função se chama `eh_operador`; na tela ele aparece como Administrador comum). O roteiro e2e `mestre` confere isso. **Tela inicial dele = Painel de empresas** (`src/telas/Painel.tsx`, migração `20261216000043_painel_plataforma.sql`): cards por empresa com plano, uso e responsável, busca paginada no servidor, abrir empresa/projeto, excluir projeto e cliente (definitivo). **Empresa com plano contratado NUNCA é apagada pelo painel:** "Excluir empresa" só a move para a aba **Excluídas** (migração `20261216000044_empresas_excluidas.sql`, coluna `empresas.excluida_em`; nada é apagado, a equipe perde o acesso porque as 6 funções de acesso exigem empresa não excluída, `restaurar_empresa` desfaz; empresa excluída sai dos e-mails de aviso e da exclusão automática). Só o plano Grátis é apagado de vez (`excluir_empresa(emp, true)`, nome digitado; o app apaga antes os arquivos do armazenamento). A função antiga `excluir_empresa_inteira` não existe mais. **O painel tolera banco sem a migração 44** (`src/dados/painelCompat.ts`, testado em `painelCompat.test.ts` e conferido com um roteiro contra banco sem a 44): a aba Ativas usa a versão anterior de `painel_empresas` e avisa; Excluídas e restaurar mostram "falta aplicar a migração 44"; empresa paga nunca é apagada nesse modo; só o plano Grátis ainda pode ser apagado (função anterior). Ele não carrega a lista de empresas na sessão: abre uma por vez (`lerEmpresaDoOperador`). Não prometer em lugar nenhum que "ninguém da plataforma vê seus projetos"; a cobertura jurídica é a cláusula de confidencialidade dos Termos ("nossa equipe… para suporte, segurança…"). Texto novo de interface/documentos de cliente: não mencionar esse perfil.
  Vale como Administrador com acesso total nas funções de base (`eh_membro`, `tem_papel`, `eh_membro_total`, `papel_no_projeto`, `pode_ver_projeto_da_empresa`, `pode_editar_algum_projeto`); não é barrado pelo fim do plano; revisão emitida e limites do plano continuam valendo.
  **Função nova de acesso que consulte `membros` direto precisa aceitar `eh_operador()`** (depois da checagem normal). O app chama `eh_operador` ao entrar, tolerando banco sem a migração. `convidar` também reconhece o mestre (republicar a função). Blocos 45, 46 e 47 dos testes de banco e roteiro e2e `mestre`.
  Ainda não há registro de quais empresas o mestre abriu (auditoria): decisão pendente (jurídica: ajustar a Política obriga novo aceite de todos).

- **Contrato da empresa e congelar (Fase A, migração `20261218000045_contrato_empresa_e_congelar.sql`; aplicada em produção em 18/12/2026 pelo dono; `convidar` v15 republicada no mesmo dia):** `empresas.ciclo` (mensal/anual), `plano_inicio`, `usuarios_admin/padrao/premium` (plano Empresa: padrão+premium >= 10, admin fora da conta), `congelada_em`; `membros.licenca` (padrao = um único projeto, trigger `limite_projeto_padrao`; premium = quantos projetos). Cotas aplicadas em `motivo_sem_vaga` + trigger `limite_membros`; `verifica_vaga_equipe` tem 4 argumentos. O operador cria a empresa pelo painel (`criar_empresa_contratada`, plano individual/empresa) e edita (`definir_contrato_empresa`); `congelar_empresa`/`descongelar_empresa` (motivo só no `painel_empresas`, tabela `empresas_congelamento`). Congelada = somente leitura (mensagem `EMPRESA_CONGELADA:`), sem convite e sem baixar Excel (bloqueio no app via `podeBaixar`; o servidor bloqueia o download de arquivos da Biblioteca). Avisos de fim de plano: mensal 7 e 1 dia; anual 30, 7 e 1. **Tolerância:** o app funciona sem a migração 45 (`MSG_SEM_CONTRATO`, `situacao_plano` com chaves opcionais); a função `convidar` (já republicada) aceita `licenca` e recusa empresa congelada; em ambiente novo, republicar DEPOIS da migração. Bloco 48 dos testes de banco e roteiro e2e `contrato`. Manual cap. 3.
- **Fase B (18/12/2026, publicada)**: migration `20261218000046_pessoa_fisica_e_chamados.sql` — `empresas.pessoa_fisica` (só o operador marca, RPC `definir_pessoa_fisica`; checkbox no diálogo de contrato), `situacao_plano` devolve `pessoa_fisica` e `excel_liberado_em` (= início do plano + 7 dias; operador nunca bloqueado). O bloqueio do Excel é só na interface (`motivoSemDownload` em `dominio/planos.ts`; o Excel é gerado no navegador). Tabela `chamados` (insert só por service role; leitura RLS: autor ou admin da empresa), RPCs `listar_chamados`/`resolver_chamado` (operador), `painel_empresas` ganhou `pessoa_fisica` e `chamados_abertos`. Edge function `chamado` (verify_jwt; limite 5/h por usuário; grava e envia e-mail via Resend com Reply-To do usuário; reutiliza os segredos CONTATO_DESTINO/RESEND_API_KEY/CONTATO_REMETENTE do `contato`). Telas: `/chamados` (cliente) e aba "Chamados" no Painel de empresas (operador responde pelo próprio e-mail e marca resolvido). Aviso diário "Baixe as suas informações" em `FaixaPlano.tsx` (localStorage `fcapex.aviso-download.<empresaId>`, 1x por dia, plano Individual entre o aviso de fim e a exclusão). Termos versão `2026-12-18` (todos precisam aceitar de novo): tipos de usuário, renovação/cancelamento, PF Excel após 7 dias, avisos, congelamento, chamados, responsabilidade pelo uso dos dados do usuário. Código tolera banco sem a migration 46 (`MSG_SEM_CHAMADOS`, `MSG_SEM_PESSOA_FISICA`). Testes: bloco 49 do `rls.test.sql`, e2e `chamados` (41 roteiros no total). Atenção: o runtime local de edge functions só conhece funções existentes no `supabase start` → `npx supabase stop` antes de `rodar.sh` ao criar função nova. Ordem de publicação: código (tolerante) → usuário aplica migration 46 → autorização à parte para `deploy` da função `chamado`. Em produção desde 18/12/2026: código (`d86507b`), migration 46 aplicada e conferida, função `chamado` v1 ativa (verify_jwt).
- **Fase C (21/12/2026, publicada; migração 47 aplicada e conferida em produção)**: migration `20261221000047_auditoria_e_visao_geral.sql` — tabela `auditoria_operador` (sem chave estrangeira, sobrevive à exclusão da empresa/conta; fechada: nenhum privilégio para anon/authenticated, só service_role) preenchida por GATILHOS (`auditoria_empresas`, `auditoria_congelamento`, `auditoria_chamados`), que só registram quando quem agiu é o operador (`eh_operador()`); ações: criar_empresa, contrato (só colunas que mudaram, `{de, para}`), pessoa_fisica, congelar (com motivo), descongelar, excluir_empresa, restaurar_empresa, apagar_empresa, resolver/reabrir_chamado e abrir_empresa (RPC `registrar_acesso_operador`, chamada pelo painel ao abrir a empresa de um cliente; repetição em 10 min conta 1). Na criação da empresa contratada o contrato não é registrado de novo (mesma transação). Leitura só pelo operador: `listar_auditoria(p_empresa, p_acao, limite, deslocamento)`; indicadores em `painel_visao_geral()`. App: abas "Visão geral" (`VisaoGeral.tsx`: contas, empresas por plano/situação, vagas do plano Empresa, cadastros por mês, planos a vencer em 30 dias, encerrados com exclusão prevista) e "Auditoria" (`AuditoriaPainel.tsx`, textos em `dominio/auditoria.ts`) no Painel de empresas; tolerante a banco sem a migração (`MSG_SEM_AUDITORIA`; `registrarAcessoOperador` nunca bloqueia a abertura). Testes: bloco 50 do `rls.test.sql` (o stub de `auth.users` ganhou `created_at`), `dominio/auditoria.test.ts`, e2e `auditoria` (42 roteiros no total). Cuidado nos testes de banco: depois de `reset role` a claim `request.jwt.claim.sub` continua com o último usuário; para agir como "servidor" limpe-a com `set_config('request.jwt.claim.sub','',false)`. Ambiente de nuvem: o `supabase start` precisa baixar imagens; foi preciso liberar `pkg-containers.githubusercontent.com` na rede do ambiente (Docker Hub dá 429 e o ECR estoura limite).
- **Endurecimentos (21/12/2026, publicados e aplicados em produção — migration 48 conferida)**: migration `20261221000048_limite_de_empresas_e_sem_adicionar_membro.sql` — remove a RPC `adicionar_membro` (nunca usada pelo app; revelava se um e-mail tem conta) e põe teto de 5 empresas ativas por conta em `empresa_nova()` (`max_empresas_por_conta()`; excluídas não contam; operador isento; mensagem `LIMITE_PLANO:` que a tela já exibe). Teste: bloco 51 do `rls.test.sql` (o bloco 13 passou a inserir o membro direto; a conta de funções executáveis por usuário logado caiu de 24 para 23). Resto por decisão de produto: `convidar` ainda distingue conta ativa de conta nova (ver `docs/operacao/seguranca-do-site.md`).
- **Cobrança em PRODUÇÃO validada (22/12/2026)**: segredos de produção do Mercado Pago salvos no Supabase; cobrança real de R$ 10,00 (Pix) gerada pelo painel, paga, registrada uma única vez e contrato aplicado (pedido `pago`, sem pendência). Aprendizados: (1) `403 PA_UNAUTHORIZED_RESULT_FROM_POLICIES` na criação do link = credenciais/conta ainda não liberadas no Mercado Pago (resolveu-se do lado da conta, sem mudar código); (2) cobrança de R$ 0,90 gerou link mas o Mercado Pago não liberou o botão de pagamento: usar valores de teste a partir de R$ 5–10; (3) a tela de Cobrança agora mostra o motivo do erro do link numa faixa fixa e tem "Abrir link". A devolução dos valores de teste é manual no painel do Mercado Pago (o aviso de devolução deixa pendência para o operador). Autoatendimento continua DESLIGADO.
- **Fase D3b — tela de Cobrança simplificada + renovação automática/mensal (28/12/2026, NO AR: código 1c5b036 publicado; migration 54 aplicada e conferida em produção; função `assinatura` v2 publicada com Verify JWT ligado; testes leves: sem login 401. Falta: o teste real no Mercado Pago, que ainda não houve)**: pedido do responsável (pendência 6). Um só formulário no diálogo Cobrança: **Plano** (Individual 1 projeto/12 meses ou Empresa) + **Renovação** (automática = 1º ano por link parcelável + cartão cobrado à vista a cada 12 meses a partir do fim do 1º ano; mensal = cartão todo mês, Individual **R$ 169,90**, Empresa 350/650 por usuário). Sem "pagamento único". Aviso claro na tela e "Mensagem para o cliente" pronta para copiar. Migração `20261227000054_renovacao_individual_e_anual.sql` (colunas `plano`, `meses`, `inicio_previsto` em `assinaturas`; `criar_renovacao`/`listar_renovacoes`; `preparar_assinatura_link` e `registrar_cobranca_assinatura` por plano/período; `preco_cobranca` com Individual mensal; as antigas `criar_assinatura`/`listar_assinaturas` ficam para o painel antigo); função `assinatura` manda frequência 12/1 e `start_date` (`cobranca-webhook` NÃO precisa de nova versão); painel `src/telas/Renovacao.tsx` (card da renovação) + `CobrancaDialogo.tsx`; `AssinaturaMensal.tsx` removido; tolerante a banco sem a 54 (só link avulso). Testes: bloco 57 do `rls.test.sql`, `assinatura.test.ts`, roteiros e2e `renovacao` (novo), `assinatura`, `cobranca`, `devolucao`, `notafiscal` adaptados. Textos legais ainda falam em "assinatura mensal" (pendência 4).
- **Fase D3 — assinatura mensal no cartão pelas "Assinaturas" do Mercado Pago (27/12/2026, NO AR: código 55f992e publicado, migration 53 aplicada e conferida em produção, funções `assinatura` v1 (verify_jwt LIGADO) e `cobranca-webhook` v8 (verify_jwt DESLIGADO) publicadas com autorização; testes leves ok: 401/405 como esperado. Falta: o usuário ativar o evento "Planos e assinaturas" nos webhooks do Mercado Pago, conta vendedora com identidade verificada, e o teste real com assinatura pequena + cancelar; ainda não houve assinatura real)**: plano Empresa mensal cobrado todo mês no cartão; só o operador cria (bloco "Assinatura mensal no cartão" do diálogo Cobrança, `src/telas/AssinaturaMensal.tsx`; escondido se o banco não tem a migração 53). Fluxo: `criar_assinatura` (vagas padrão+premium ≥ 10, valor decidido no banco, e-mail da conta do Mercado Pago do pagador, comprador opcional) → função `assinatura` (verify_jwt LIGADO; só operador; ação `link`: `POST /preapproval` pendente com `external_reference` = id da assinatura, `start_date` = fim do plano vigente se houver; ação `cancelar`: `PUT /preapproval/{id}` e só então registra) → cliente confirma o cartão no link → aviso `subscription_preapproval` (`registrar_assinatura_mp`: aguardando/ativa/pausada/cancelada; cancelada nunca volta; valor diferente = pendência) → a cada mês `subscription_authorized_payment` (`registrar_cobranca_assinatura`): mensalidade aprovada vira PEDIDO NORMAL (`pedidos.assinatura_id`, renovação, +1 mês, nota fiscal automática, devolução normal); recusada só anota `ultima_falha` (sem pedido, plano não estendido). `cobranca-webhook` (reescrito) entende os dois tópicos novos e também o aviso `payment` de mensalidade; consulta sempre a API do Mercado Pago. Tabela `assinaturas` (sem FK, fechada a clientes), auditoria `gerar_assinatura`/`cancelar_assinatura` (sem e-mail nem dados do comprador). Código tolerante a banco sem a migração. Guia: `docs/operacao/cobranca.md` (seção D3; evento "Planos e assinaturas" nos webhooks do Mercado Pago; Assinaturas não têm credencial de teste: teste real = assinatura pequena e cancelar). Testes: bloco 56 do `rls.test.sql`, Vitest `assinatura.test.ts`, e2e `assinatura` (17 passos; Mercado Pago de mentira com `/preapproval` e `/authorized_payments`). FALTA: cláusula de renovação automática nos Termos (decisão do jurídico).
- **Fase D5 — nota fiscal (NFS-e) pelo eNotas / Nota Gateway (27/12/2026, NO AR SEM SEGREDOS: código b8aa1bc publicado, migration 52 aplicada e conferida em produção, funções `nota-fiscal` v1 (verify_jwt LIGADO), `nota-webhook` v1 (verify_jwt DESLIGADO) e `cobranca-webhook` v7 publicadas; teste de fumaça: sem login = 401, sem segredos = 503 "não configurada"; NENHUMA nota é emitida até o usuário cadastrar os segredos ENOTAS_*)**: o usuário já assina o eNotas (hoje "Nota Gateway"; API `https://api.notagateway.com.br/v1`, auth `Authorization: Basic <chave>`, emissão `POST /v1/empresas/{id}/nfes`, assíncrona, aviso final por webhook com cabeçalho `x-token`; docs em `docs.notagateway.com.br`). Decisões do usuário: emissão AUTOMÁTICA após o pagamento aprovado; dados do comprador digitados pelo operador na cobrança. Migration `20261222000052_nota_fiscal.sql`: `pedidos.comprador` (jsonb: nome, documento, e-mail, endereço), tabela `notas_fiscais` (1 por pedido, sem FK, RLS fechada), `documento_valido` (CPF e CNPJ, inclusive o ALFANUMÉRICO de julho/2026), `definir_comprador_pedido` (operador; auditoria `dados_nota` sem o conteúdo), `preparar_nota`/`registrar_nota`/`preparar_cancelamento_nota` (só service_role; transições seguras: autorizada nunca volta a emitindo, cancelada é final, aviso repetido/atrasado aceito; idExterno `fcapex-<pedido>` ou `fcapex-hml-<pedido>`), `listar_pedidos` com `comprador` e `nota`; ações de auditoria `dados_nota`, `emitir_nota`, `cancelar_nota`. Funções: `nota-fiscal` (verify_jwt LIGADO; emite/cancela; o servidor só emite, cancelar é do operador) e `nota-webhook` (verify_jwt DESLIGADO; confere `x-token`; guarda só links http(s), em https). `cobranca-webhook` pede a nota DEPOIS de salvar o pagamento (waitUntil; falha nunca afeta o pagamento). Segredos `ENOTAS_*` (API_KEY, EMPRESA_ID, WEBHOOK_TOKEN, ISS_ALIQUOTA, ITEM_LC116 e/ou CODIGO_SERVICO obrigatórios; AMBIENTE padrão = teste/homologação; CNAE, DESCRICAO_PREFIXO, SERVICO_EXTRA e API_BASE opcionais): alíquota e código do serviço dependem do CONTADOR, nunca ficam fixos no código. Tela: bloco "Dados para a nota fiscal" na Nova cobrança, bloco da nota em cada cobrança paga (situação, PDF/XML, emitir/tentar de novo, informar dados, cancelar nota com confirmação), caixa "Cancelar também a nota fiscal" ao devolver (a função de devolução NÃO foi alterada). O bloco só aparece se o banco trouxer os campos novos (tolerante à migration ausente). Testes: DB bloco 55; Vitest `notaFiscal.test.ts`; e2e `notafiscal` (13 passos, eNotas de mentira `e2e/enotas-falso.cjs` porta 54398 ligado pelo `rodar.sh`; segredos falsos em `[edge_runtime.secrets]` do `supabase/config.toml`; `[functions.nota-webhook] verify_jwt = false`). Guia e ordem para publicar em `docs/operacao/cobranca.md` (seção "Nota fiscal de serviço pelo eNotas"). FALTA para emitir de verdade (tudo do usuário): empresa da NTEC cadastrada no eNotas (certificado ou login da prefeitura), segredos `ENOTAS_*` no Supabase, webhook no painel do eNotas (URL da função `nota-webhook`, JSON, token = `ENOTAS_WEBHOOK_TOKEN`), alíquota de ISS e item/código do serviço do contador, teste em homologação e só então `ENOTAS_AMBIENTE=producao`. O autoatendimento (D2) ainda não pede os dados do comprador. **ADAPTAÇÃO AO EMISSOR (28/12/2026, SÓ LOCAL, NÃO PUBLICADO; as funções no ar continuam as versões Gateway, sem segredos, então nada é emitido):** a conta da NTEC é o **eNotas Emissor** (Plano Business), NÃO o Nota Gateway (o login do Gateway não aceita as credenciais). Reescritos `supabase/functions/nota-fiscal/{nota.ts,index.ts}` para a API de Vendas (`https://app.enotas.com.br/api`, `Authorization: Basic <chave>`): emitir = `POST /vendas` (cliente e produto dentro da venda, `idExterno` `fcapex-<pedido>`, `quandoEmitirNFe` 0, `enviarNFeCliente` true, data dd/mm/aaaa de Brasília, valor em reais) → `{vendaId}` guardado em `notas_fiscais.nfe_id` com status `emitindo`; resultado por CONSULTA (`GET /vendas/{id}`, 2 tentativas logo após o envio e ação nova `consultar` no botão Atualizar da cobrança, `consultarNotaDoPedido` em `src/dados/api.ts`), sem webhook; cancelar = `POST /vendas/{id}/cancelar` (nota vira `cancelada` quando o eNotas responde ok). `lerVenda` é tolerante: número da prefeitura ⇒ autorizada, sem número e com `motivoSituacao` ⇒ negada, o resto continua emitindo; tabela `SITUACOES_NFE` (significado dos números de `nfe.situacao`) está VAZIA até o teste real. Segredos novos: `ENOTAS_API_KEY`, `ENOTAS_AMBIENTE=producao` (chave de segurança: o Emissor NÃO tem homologação, toda nota é real; sem isso a função não envia nada) obrigatórios; `ENOTAS_ISS_ALIQUOTA`, `ENOTAS_DESCRICAO_PREFIXO`, `ENOTAS_SERVICO_EXTRA`, `ENOTAS_API_BASE` opcionais; saem `ENOTAS_EMPRESA_ID`, `ITEM_LC116`, `CODIGO_SERVICO`, `CNAE` (item/código/CNAE ficam no cadastro da empresa/produto DENTRO do eNotas). `nota-webhook` (Gateway) fica sem uso. SEM migração nova. Testes: Vitest 846 (corpo da venda, config, leitura da resposta, chave de segurança), e2e `notafiscal` 13 passos com o eNotas Emissor de mentira (`e2e/enotas-falso.cjs`, rotas `/api/vendas`, controle `/_teste/nota`). Swagger lido (28/12): `TipoNFe` 0 = NFS-e (fixo no código, sem segredo); cliente/endereço sem campo obrigatório marcado (só `nome` do produto); código de tributação municipal/nacional e alíquota ficam no PRODUTO (segredo opcional `ENOTAS_PRODUTO_EXTRA` ou cadastro no eNotas, código externo `fcapex-licenca`); cancelar não tem corpo e devolve `{vendaId}` (algumas prefeituras não cancelam ou têm prazo curto). SEGUE DESCONHECIDO (só o teste real de R$ 1,00 mostra): onde vêm número/PDF/XML e o significado de `nfe.situacao`, e se a prefeitura exige o código IBGE da cidade. A chave de API do usuário apareceu numa imagem: ele deve gerar uma nova e registrar nos segredos do Supabase ele mesmo.
- **Fase D4 — devolução pelo painel (23/12/2026, NO AR: código 7336e4e publicado, migration 51 aplicada e conferida em produção, função `cobranca-estorno` v1 no ar com verify_jwt LIGADO; sem login = 401, pré-voo = 200; TESTE REAL feito em 23/12/2026: devolução de R$ 10,00 pelo botão, pedido `estornado` sem pendência, pagamento `refunded`, plano da empresa de teste encerrado, auditoria registrada em nome do operador)**: botão "Devolver pagamento" em Cobrança (só operador). Migration `20261222000051_cobranca_devolucao.sql`: ação `devolver_cobranca` na auditoria e `registrar_estorno(p_pedido, p_operador, p_encerrar)` (só service_role; pedido vira `estornado` sem pendência, pagamento `refunded`, opcionalmente `plano_fim = now()` só se o plano em vigor é o do pedido; idempotente; resolve a pendência deixada pelo aviso `refunded`). Função `cobranca-estorno` (verify_jwt LIGADO; confere login e `eh_operador`; consulta o pagamento no Mercado Pago; `POST /v1/payments/{id}/refunds` com `X-Idempotency-Key: estorno-<id>`; só depois grava no banco; devolução total apenas; decisão pura em `estorno.ts`). Front: `devolverPedido` (api.ts), confirmação com aviso dos 7 dias (`dentroDos7Dias`), `MSG_SEM_DEVOLUCAO` se faltar migração/função. Ordem para publicar: código → usuário roda `aplicar-migracao-51.sql` → verificação só leitura → autorização para publicar `cobranca-estorno`. Testes: bloco 54 do `rls.test.sql`, Vitest `cobranca` (decisão), e2e `devolucao` (Mercado Pago de mentira ganhou `/refunds`). Nota de ambiente local: ao criar uma função nova, reiniciar a pilha (`npx supabase stop && npx supabase start`) senão o runtime local responde "Function not found".
- **Fase D2 — autoatendimento de cobrança (22/12/2026, PUBLICADA: código 9847b3d, migration 50 aplicada e conferida em produção, função `cobranca-link` v4 no ar; chave `autoatendimento_cobranca` DESLIGADA — falta só ligar com credenciais de produção)**: o administrador da empresa contrata/renova na página Plano (botão "Contratar ou renovar", `ContratarDialogo.tsx`; volta do Mercado Pago em `/plano`). Migration `20261222000050_cobranca_autoatendimento.sql`: `plataforma_config` (chave `autoatendimento_cobranca`, nasce DESLIGADA; desligada só o operador vê o pagamento, o cliente continua com o pedido por e-mail), `preco_cobranca` (preço calculado NO BANCO: R$ 350/650, anual = 10 meses, Individual R$ 1.490; o navegador não manda valor; Vitest confere que o SQL e `precos.ts` têm os mesmos números), `criar_pedido_cliente`/`listar_pedidos_cliente`/`cancelar_pedido_cliente` (só admin da empresa; mín. 10 usuários; sem reduzir vagas nem trocar de plano com plano vigente; máx. 5 cobranças abertas; renovação soma; pessoa física declarada liga a marca), `cobranca_disponivel`, `pode_gerar_link` (a função `cobranca-link` agora pergunta por ela, não por `eh_operador`; `back_urls` voltam para `/plano`). **Ordem para publicar: código (tolerante: sem a migração 50 o botão não aparece) → usuário aplica `aplicar-migracao-50.sql` → verificação só leitura → autorização para redeploy de `cobranca-link` → só com credenciais de PRODUÇÃO e cobrança real testada, `ligar-autoatendimento.sql`.** Testes: bloco 53 do `rls.test.sql`, e2e `autoatendimento`.
- **Fase D1 — cobrança pelo Mercado Pago (22/12/2026, PUBLICADA; migration 49 aplicada; funções `cobranca-link` v1 e `cobranca-webhook` v1 no ar; segredos de TESTE configurados; pagamento de teste ponta a ponta confirmado em produção: pedido pago, contrato aplicado, aviso assinado aceito)**: gateway escolhido: Mercado Pago (cartão, Pix e boleto; parcelamento até 12x só no cartão e só nos pagamentos de 12 meses). Decisões: na D1 o operador gera o link no painel (autoatendimento = D2); Empresa R$ 350 padrão / R$ 650 premium por usuário/mês (administrador não é cobrado; anual = 10 meses); nota fiscal por emissor de NFS-e a integrar (emissor ainda não escolhido). Migration `20261222000049_cobranca_pedidos_e_pagamentos.sql`: tabelas `pedidos` (sem FK, fechada a clientes) e `pagamentos` (`mp_pagamento_id` único = idempotência), `aplicar_contrato` (corpo antigo de `definir_contrato_empresa`, sem checagem de operador; a função pública agora a chama), RPCs do operador `criar_pedido`/`cancelar_pedido`/`listar_pedidos`/`resolver_pendencia_pedido`, internas `aplicar_pedido` e `registrar_pagamento_mp` (só service_role: confere valor, não duplica, aplica o contrato; se o contrato não couber, o pedido fica PAGO com `pendencia` escrita — nunca perde pagamento). Pedido tem `renovacao`: true soma ao `plano_fim` vigente do mesmo plano; false conta a partir do pagamento (primeira contratação; o painel mostra a data final antes de gerar). Auditoria ganhou `gerar_cobranca`/`cancelar_cobranca`. Funções de servidor: `cobranca-link` (verify_jwt; só operador via `eh_operador`; cria a preferência do Checkout Pro com `external_reference` = id do pedido) e `cobranca-webhook` (**verify_jwt DESLIGADO**; valida `x-signature` HMAC-SHA256 com `MP_WEBHOOK_SECRET`, consulta o pagamento na API com `MP_ACCESS_TOKEN` — o aviso nunca libera nada sozinho — e chama `registrar_pagamento_mp`). Segredos: `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, opcionais `MP_API_BASE` e `SITE_URL`. Front: botão "Cobrança" no card do painel (`CobrancaDialogo.tsx`), preços em `src/dominio/precos.ts`, preços novos na página inicial (`src/landing/planos.ts`). Testes: bloco 52 do `rls.test.sql`, Vitest `precos`/`cobranca`, e2e `cobranca` (Mercado Pago de mentira em `e2e/mercadopago-falso.cjs`, porta 54399, ligado pelo `rodar.sh`; segredos falsos em `[edge_runtime.secrets]` do config.toml, só local). Guia de operação: `docs/operacao/cobranca.md`. Aplicação do Mercado Pago criada com a "API de Preferences" (não a de Orders). Para cobrar de verdade será preciso trocar `MP_ACCESS_TOKEN` e `MP_WEBHOOK_SECRET` pelos de PRODUÇÃO (decisão do responsável). Teste real feito com a conta compradora de teste (saldo em conta). FALTA: D3 (assinatura mensal no cartão: ver a Fase D3 abaixo), NFS-e, credenciais reais do Mercado Pago e teste no sandbox.
- Pendente (fases seguintes da lista de 18/12): D (renovação/cancelamento automáticos e pagamentos, depois do gateway).

### Fase 1 do plano comercial (fundação técnica)
- **Termos de Uso e Política de Privacidade:** páginas públicas `/termos` e `/privacidade` (`src/telas/Legal.tsx`, dados em `src/dominio/legal.ts`).
  Rascunho em revisão jurídica: o encarregado é a "pessoa designada pela NTEC…" (decisão de 15/12: a NTEC designa; ao designar, pôr o nome em `RESPONSAVEL.encarregado`, `src/dominio/legal.ts`); pedidos de contato do site: 30 dias e exclusão automática (migração 37 + cron, `docs/operacao/retencao-de-contatos.md`); sem campos pendentes, some a faixa "versão preliminar";
  razão social, CNPJ e endereço vêm do cartão CNPJ (NTEC Educação e Treinamentos Ltda, 50.959.187/0001-23) e o foro é a sede (Divinópolis/MG), a confirmar na revisão jurídica; os e-mails já são `contato@` e `privacidade@fcapex.com.br` (a caixa de entrada desses endereços precisa existir/encaminhar). Cadastro exige "Li e aceito"; o aceite grava `termos_versao` e `termos_aceito_em` nos metadados da conta
  (mude `VERSAO_TERMOS` e `RESUMO_MUDANCAS` ao alterar o texto de forma relevante). Desde 2026-12-11 o texto diz que o banco fica nos EUA (us-east-2), que é a realidade; ao migrar para São Paulo, trocar o texto (Privacidade seção 4 e FAQ "Onde ficam armazenados…") e `VERSAO_TERMOS`. Seção 8 (cookies) diz que não há analytics: se passar a haver, pedir consentimento (banner) e atualizar.
- **Termos v. 2026-12-14 (revisão jurídica, decisões do dono):** plano Individual também para pessoa física (arrependimento de 7 dias, CDC art. 49); o FCapEx é só um sistema e o conteúdo e os resultados são de responsabilidade do usuário;
  Política separa controlador x operador; novas cláusulas (capacidade/idade, suspensão e rescisão, suporte, confidencialidade, licença, incidentes, nota fiscal). Removida a promessa de "cópias de segurança periódicas" (o Supabase está no plano Free, sem backups automáticos: ao migrar para o Pro, reescrever Termos §9 e Política §5/§6).
  Relatório com achados e pendências: `docs/juridico/revisao-termos-2026-12.md`. Ainda NÃO foi revisado por advogado.
- **Pacote para o advogado (23/12/2026, só documentação; nada foi enviado a ninguém):** pasta `docs/juridico/pacote-advogado/` com `00-leia-primeiro` (contexto, escopo e 17 perguntas por prioridade), `01` e `02` (texto vigente de Termos e Política, extraído das páginas com os dados da empresa), `03-mapa-de-dados` (inventário conferido nas tabelas: onde fica, base legal, prazo, lacunas), `04-minuta-dpa` (minuta de Acordo de Tratamento de Dados com notas ao advogado e anexos de dados, segurança e suboperadores) e `05-revisao-anterior`. Versão para e-mail: um único .docx (A4) gerado com pandoc a partir dessa pasta. **Se os Termos/Política mudarem, regerar `01` e `02` e conferir o mapa.** Lacunas que o pacote expõe (decisões do dono): mecanismo de transferência internacional (cláusulas-padrão ANPD) não confirmado nos fornecedores; sem prazo de guarda para pedidos/pagamentos, histórico de exclusões e auditoria interna; Política não descreve a auditoria interna nem o acesso direto ao banco; dados fiscais do comprador não têm campo (nota à mão); Sentry/2FA/senhas vazadas a confirmar.
- **Conferência da rotina de inatividade (23/12/2026, só leitura):** migração 38 aplicada; `pg_cron` ativo (avisos 11:00 UTC, exclusão 11:30 UTC, limpezas 06:15/06:25), todas as execuções recentes `succeeded`; função `avisos-plano` v14 publicada com o ramo de inatividade; `excluir-vencidos` em modo REAL (limite 3/dia). Não existe empresa Grátis ativa, então nenhum aviso de inatividade saiu ainda (`avisos_plano` vazia): o caminho está pronto mas NÃO foi exercitado com caso real, e não dá para ler o valor do segredo `AVISOS_INATIVIDADE` pela API.
- **Novo aceite dos Termos:** `AceiteTermos` (`src/telas/AceiteTermos.tsx`) aparece depois do login (e depois de criar a senha do convite) quando `user_metadata.termos_versao` ≠ `VERSAO_TERMOS`: mostra `RESUMO_MUDANCAS`, exige o aceite e grava `metadadosAceite()` via `auth.updateUser`. Roteiro e2e `aceite`. O histórico de aceites não é guardado (só o último, na conta); se for preciso prova de cada aceite, criar tabela `aceites_termos`.
- **Migração `20261214112002_seguranca_funcoes_anon_search_path.sql`:** endurecimento aplicado primeiro direto na produção (revoga `anon` das funções auxiliares e fixa `search_path`); trazida ao repositório em 15/12 com o SQL exato lido de `supabase_migrations.schema_migrations`. Ordena entre a 29 e a 30. Teste: bloco 41 de `rls.test.sql`. Não reaplicar em produção (já registrada). Capítulo 21 do manual: confirmado que o relatório em PDF do estudo ainda não existe (`Estudo.tsx`: "Relatório em PDF: próxima etapa").
- **Registro de acessos (Marco Civil, art. 15):** migração `20261215000036_registros_acesso.sql` (tabela fechada a clientes, `limpar_registros_acesso()` apaga > 6 meses), função `registrar-acesso` (Verify JWT LIGADO; lê o IP nos cabeçalhos e grava com a chave de serviço), chamada por `Sessao.tsx` uma vez por sessão do navegador. Operação (publicar a função e agendar a limpeza): `docs/operacao/registro-de-acessos.md`. Em produção ainda NÃO está publicado.
- **Monitoramento de erros** (`src/app/monitoramento.ts`): Sentry, só liga com `VITE_SENTRY_DSN` (chunk separado, carregado sob demanda).
  Coleta de usuário, cookies, cabeçalhos, corpos e parâmetros desligada; trilha de cliques desligada; `limparEvento` é a segunda camada.
  `VITE_AMBIENTE` nomeia o ambiente (producao/homologacao). `ErroGeral` mostra uma tela amigável se uma tela quebrar.
- Falta (depende de contas): Supabase Pro e banco em São Paulo, Vercel Pro, `app.fcapex.com.br`, projeto de testes, conta no Sentry.

### Fase 3A do plano comercial: planos e limites (sem cobrança ainda)
- **Banco** (`20261206000024_planos_e_limites.sql`): `empresas.plano` (`gratis` | `individual` | `empresa` | `ilimitado`; empresa nova nasce `gratis`,
  as que já existiam ficaram `ilimitado`), `usuarios_contratados`, `criada_por`; tabela `limites_plano` (Grátis 1 projeto / 30 linhas por Mapa / 1 usuário;
  Individual 1 projeto / 4 pessoas, uma por papel; Empresa = usuários contratados; ilimitado). As travas são **triggers** (mensagens `LIMITE_PLANO: …`) e
  só impedem CRIAR além do limite: nada é apagado. Uma empresa Grátis por pessoa. O navegador só altera `nome` e `padrao_codigo` da empresa (plano e contrato
  só pelo servidor/painel). `situacao_plano(emp)` devolve plano e uso; `verifica_vaga_equipe` é usada pela função `convidar` ANTES de mandar o convite.
- **Sistema:** `src/dominio/planos.ts` (avisos antes de estourar), contexto `plano`/`recarregarPlano` em `Sessao.tsx`, página **Plano** (`/plano`, menu), avisos em
  Projetos, Equipe, importação de PQ (confere ANTES de apagar no modo "Substituir") e Inserir item; "Pedir contratação ou upgrade" usa a função `contato`.
  Preços em `src/landing/planos.ts` (fonte única, usada também pela landing).
- **Testes:** bloco 30 de `rls.test.sql`; `e2e/planos.cjs`. No banco local de testes `rodar.sh` deixa o padrão `ilimitado` (os outros roteiros usam muitas linhas/pessoas);
  em produção o padrão é `gratis`. Para mudar o plano de uma empresa: `update empresas set plano = '...'` (painel do Supabase).
- **Fim do plano** (migração `20261214000029_fim_do_plano.sql`; guia de operação em `docs/operacao/fim-do-plano.md`): `empresas.plano_fim` (só painel/servidor).
  Passado o prazo, o gatilho `plano_encerrado` (`bloqueia_plano_encerrado`, uma por tabela com `empresa_id`, mais `cpu_insumos`) barra toda gravação com a
  mensagem `PLANO_ENCERRADO: …` (a tela tira o prefixo, como `LIMITE_PLANO`); ficam de fora `membros`/`membros_projetos` (a equipe segue organizável) e
  pedidos sem usuário logado (SQL Editor/chave de serviço). `pode_editar` também considera o prazo (armazenamento da biblioteca). **Tabela nova com
  `empresa_id` NÃO ganha o gatilho sozinha**: copiar o `do $$` da migração 29. `situacao_plano` devolve `plano_fim`, `somente_leitura`, `exclusao_prevista`
  (Individual: +3 meses). App: `estadoDoPlano`/`textoDaFaixa` (`src/dominio/planos.ts`), `FaixaPlano` (aviso a 30 dias; vermelha depois), `Sessao.somenteLeitura`
  (desliga `podeEditar*`) e `adminEdita` (admin que pode alterar dados; `ehAdmin` segue valendo para Equipe e Plano). Avisos 30/7/1: tabela `avisos_plano`,
  `avisos_plano_pendentes()` (só service_role), função `supabase/functions/avisos-plano` (Resend; segredo `AVISOS_SEGREDO`; chamada diária por pg_cron) e
  `empresas_para_exclusao()`. **A exclusão automática** (migração 35, abaixo) está implementada mas nasce em simulação; sem ela a exclusão é manual. Testes: bloco 32 de
  `rls.test.sql`, `planos.test.ts`, `avisosPlano.test.ts`, `e2e/fimplano.cjs`.
- **Fim do plano em produção (2026-12-14):** migração 29 aplicada; bloqueio testado ponta a ponta numa empresa de teste (prazo futuro = faixa amarela com edição;
  prazo vencido = faixa vermelha e somente leitura; prazo removido = normal). E-mails 30/7/1 ligados: função `avisos-plano` publicada (Verify JWT desligado),
  segredo `AVISOS_SEGREDO` criado no painel (o formulário de segredos do MCP do Supabase estava pausado), extensões `pg_cron` e `pg_net` instaladas e job
  `avisos-plano-diario` (`0 11 * * *` UTC = 8h em Brasília). Teste: o comando do job devolveu 200 com `pendentes: 0`. A senha do job vive só em `cron.job`
  (não está em arquivo do repositório). Para ver respostas: `select * from net._http_response order by id desc limit 5;`.
- **Conta Grátis inativa** (migração `20261215000038_inatividade_gratis.sql`; guia em `docs/operacao/fim-do-plano.md`): empresa do plano `gratis` sem acesso por 30 dias é excluída, com aviso 7 dias antes
  (decisão do dono, 15/12). `ultimo_acesso_empresa()` = maior entre criação da empresa, `last_sign_in_at`, `registros_acesso` e `auth.sessions.refreshed_at` dos membros; `avisos_inatividade_pendentes()` (23+ dias;
  `avisos_plano` tipo `inatividade`, dias 7, referencia = data do último acesso; e-mail só com o segredo `AVISOS_INATIVIDADE` = `ligado`); `empresas_vencidas_para_exclusao()` agora também lista Grátis avisado
  (`motivo` = `inatividade`; data = maior entre último acesso + 30 e aviso + 7). Mesmas travas da exclusão (simulação, `EXCLUSAO_MAXIMO`). Testes: bloco 40 de `rls.test.sql`, `avisosPlano.test.ts`. **Ordem para ligar**:
  migração -> publicar `avisos-plano` e `excluir-vencidos` -> conferir listas -> `AVISOS_INATIVIDADE` -> por último `EXCLUSAO_AUTOMATICA`. Texto: Termos §3/§4/§5 (reembolso após 7 dias: sem reembolso) e Política §6.
- **Exclusão automática dos dados vencidos** (migração `20261215000035_exclusao_automatica.sql`; guia em `docs/operacao/fim-do-plano.md`): `empresas_vencidas_para_exclusao()` (Individual, data `plano_fim + 3 meses` já passada
  no horário de Brasília e ao menos um aviso de exclusão enviado para essa data ANTES dela; renovar tira da lista), `excluir_empresa_vencida(emp, arquivos_apagados)` (reconfere, grava `exclusoes_plano` sem dados pessoais,
  apaga em cascata e devolve as contas que ficaram sem empresa) — ambas só `service_role`. Função de servidor `supabase/functions/excluir-vencidos` (agendamento `x-cron-secret` = `AVISOS_SEGREDO`): apaga os arquivos
  do bucket `biblioteca` ANTES do banco, depois a empresa, depois as contas órfãs (`/auth/v1/admin/users`), e manda resumo a `CONTATO_DESTINO`. **Modo simulação por padrão**: só apaga com o segredo
  `EXCLUSAO_AUTOMATICA` = `ligada`; limite `EXCLUSAO_MAXIMO` (padrão 3). Testes: bloco 37 de `rls.test.sql` (inclui Mapa com revisão emitida), `exclusaoPlano.test.ts`; a função foi exercitada de ponta a ponta no
  Supabase local (`supabase functions serve --env-file`). **Status em produção (2026-12-14):** migração 35 aplicada e verificada (tabela com RLS, funções só `service_role`, registrada); função `excluir-vencidos` publicada (Verify JWT desligado) e job `excluir-vencidos-diario` (`30 11 * * *` UTC = 8h30 em Brasília, jobid 2) criado copiando o comando do job dos avisos (mesma senha, que nunca passou pelo chat). Chamada de teste: 200, `modo: simulacao`, 0 candidatas. **`EXCLUSAO_AUTOMATICA` NÃO está definido: a função só simula.** Ligar só depois de ver a lista em simulação e com backup recente. Nenhuma empresa Individual tem `plano_fim` ainda.
- **Falta (Fase 3 B/C):** escolher o gateway (Asaas, Stripe, Pagar.me), assinatura automática que preencha `plano_fim` (a nota fiscal está na Fase D5).

## Arquitetura
- `src/dominio/` — regras puras, testadas: `calculo.ts` (cálculo e Check), `colunas.ts`, `pq.ts` (leitura de PQ),
  `excel.ts` (ExcelJS sob demanda), `exportar.ts` (Excel profissional), `normalizacao.ts`.
- `src/dados/` — acesso ao Supabase (`api.ts`). `src/telas/` — telas React. `src/app/` — sessão, UI comum, larguras.
- Banco: toda tabela tem `empresa_id` com RLS. Papéis (enum `papel`: admin, orcamentista, gerencia, leitura):
  Administrador controla tudo e vê tudo; Orçamentista edita tudo **exceto** a Carteira de Investimentos (o menu nem aparece e o banco não deixa ler a tabela `carteiras`);
  Gerência (antes "Revisor") só consulta, tudo, inclusive a Carteira; Somente leitura só consulta, exceto a Carteira.
  Carteira: lê Administrador e Gerência (`pode_ver_carteira`), só o Administrador grava. `Sessao.veCarteira` controla menu, rota `/negocio` e links para a Carteira.

## Regras de negócio (estado atual)

### Estrutura por projeto (menu: Projetos · Biblioteca · Carteira de Investimentos · Equipe)
- **Projeto é um espaço de trabalho** (`/projeto/:id/:aba`) com abas: Visão geral · CapEx · OpEx · Cronograma · BDI ·
  Parâmetros · Maturidade · Modelo de Negócio.
- A aba CapEx lista os Mapas de Preços do projeto (o editor continua em `/px/:id`). "Carteira de Investimentos" no menu é a
  carteira (todos os estudos); por projeto, a aba "Modelo de Negócio" lista os estudos do projeto. Os estudos continuam em `/estudo/:id`.
- **Moedas, tributos, fretes e BDIs são por projeto** (`projeto_id` nas 4 tabelas; `null` = padrão da empresa, editável
  só pelo administrador em "Padrões da empresa", `/padroes`). Projeto novo **nasce com cópia** dos padrões (trigger
  `projeto_recebe_padroes`); mudar o padrão depois não altera projetos existentes. Orçamentista/administrador alteram
  os parâmetros do projeto. Sessão: `parametrosDe(projetoId)` (chave `'modelo'` = padrão da empresa).
- **"Copiar de outro projeto"** (RPC `copiar_parametros`): copia VALORES, sem vínculo, do padrão ou de outro projeto
  (moedas, tributos, fretes, BDIs, fase/classe). Itens de mesmo nome são atualizados no lugar (ids mantidos: Mapas
  existentes não perdem referências); os que faltam são criados; nada é apagado.
- **Montador de OpEx** (aba OpEx do projeto, `src/telas/Opex.tsx`): o projeto tem **Orçamentos de OpEx** (`opex_orcamentos` +
  `opex_linhas`, mesmos campos das linhas de OpEx do estudo; usa a `GradeEstudo`). O **estudo escolhe** quais orçamentos usar
  (`estudos.opex = {orcamentos: [ids]}`, como `capex.mapas`) e pode ter **OpEx adicional** próprio (`estudo_linhas`, seção opex).
  Estudo novo já usa todos os orçamentos do projeto. No cálculo, as linhas dos orçamentos somam-se às do estudo
  (`entradaDoEstudo(..., linhasOrcamentos)`); `opexAnualBase` dá o custo de ano cheio. Anos vazios = toda a operação do estudo.
- **OpEx por grupo de custo e área** (`src/dominio/opexCusto.ts`): as linhas de OpEx (estudo e orçamento) têm **Grupo de custo** e **Área**
  (texto livre com sugestões: `GRUPOS_CUSTO`, `AREAS_SUGERIDAS`; grupos "destino" = frete, portos, SG&A ficam fora do custo industrial).
  `quadroCusto()` soma o OpEx de ano cheio por grupo (variável/fixo/destino) e por área. A aba **Resultados** do estudo abre com o
  **quadro de custo por tonelada** (`src/telas/QuadroCusto.tsx`): produção de referência e unidade em `premissas.producaoRef`/`unidadeProducao`,
  seletor R$/US$ (câmbio USD das Moedas), custo industrial e até o destino, % fixo/variável. Grupos com outra grafia só nas maiúsculas viram um.
- **Montador de mão de obra** (`src/dominio/maoDeObra.ts`, `src/telas/MontadorMaoDeObra.tsx`): "Novo orçamento de OpEx ▾" escolhe Em branco ou
  Mão de obra (Frota e Energia aparecem "em seguida"). A configuração fica em `opex_orcamentos.montador` (jsonb: parâmetros + cargos);
  efetivo = base × (1 + férias + reserva) arredondado para cima só no regime de turno; custo = efetivo × salário × fator de encargos
  (2,4 próprio / 3,2 terceiro) × 12. A cada alteração o montador **regrava as linhas** do orçamento (`opex_linhas.montador` = `mo_proprio`/
  `mo_terceiro`; uma linha fixa por vínculo e área); linhas digitadas à mão (montador vazio) nunca são apagadas.
- **Montador de frota e equipamentos** (`src/dominio/frota.ts`, `src/telas/MontadorFrota.tsx`; `montadores.ts` unifica os tipos): equipamentos com
  quantidade, ativo (**compra** = parcela anual de financiamento `valor × i ÷ (1 − (1+i)^−n)`, taxa 9% e prazo 5 anos por padrão, igual à planilha de
  referência; ou **locação** = valor mensal × 12), horas/ano, diesel l/h e manutenção R$/h. Locação e manutenção = (ativo + manutenção) × (1 + margem 25%),
  custo **fixo** (grupo "Locação de equipamentos"); diesel = litros × preço do litro, custo **variável** (grupo "Diesel (equipamentos móveis)").
  Gera por área as linhas `frota_locacao` / `frota_diesel`; sem preço do diesel a linha de diesel não é gerada (a tela avisa). A mão de obra dos
  operadores fica no montador de mão de obra (terceiro). `opex_orcamentos.montador.tipo` = 'mao_de_obra' | 'frota' | 'energia'.
- **Montador de energia elétrica** (`src/dominio/energia.ts`, `src/telas/MontadorEnergia.tsx`): cargas com quantidade, potência instalada (kW), tipo de carga e
  **fator de demanda** (tabela `TIPOS_CARGA`, a mesma da planilha de energia de referência: motor geral 0,8, bomba 0,9, correia 0,85, compressor 0,7,
  solda e válvulas 0,3, iluminação e resistência 1; editável por carga) e horas/ano (vazio = horas gerais, padrão 8.000). Demanda = qtd × kW × FD;
  consumo (MWh/ano) = demanda × horas ÷ 1000; custo = consumo × preço (R$/MWh, padrão 0 → a tela avisa e a linha não é gerada). Produtividade (t/h)
  opcional só para mostrar kWh/t. Gera uma linha **variável** por área (`montador = 'energia'`, grupo "Energia elétrica", quantidade em MWh).
- **Cronograma** (aba do projeto, `src/telas/Cronograma.tsx`; cálculo puro em `src/dominio/cronograma.ts`): EAP em lista ordenada
  (`cronograma_itens`: posicao, nivel 1–6, tipo pacote/atividade/marco; código 1, 1.1, 1.1.1 calculado; filhos = linhas seguintes de nível maior)
  e dependências **só Término → Início** com defasagem em dias (`cronograma_deps`; o banco barra ciclos, pacotes e itens de outro projeto).
  Prazos em **dias corridos** desde a **data de partida** do projeto (`projetos.data_partida`, dia 0). CPM com ida e volta: início/término
  mais cedo e mais tarde, folga, atividades críticas (folga 0). Custo de cada atividade: Área de um Mapa (Total geral da Área × parte %,
  campo `Área` dos itens do Mapa), valor digitado ou sem custo; distribuído **linearmente** do início ao término; **anos de obra = janelas
  de 365 dias** a partir da partida (ano parcial conta como ano). Há Gantt SVG, indicadores, mover/subir/descer nível, recolher pacotes.
- **Ligação cronograma → estudo:** "Aplicar a todos os estudos" copia anos de obra, ano 1 e desembolso; com "manter vinculado"
  (`estudos.capex.vinculoCronograma`) o estudo usa o cronograma ao vivo (`comCronograma` em `estudoDados.ts`) e trava esses campos
  até "Desvincular e digitar à mão". Sem linha de base nem realizado por enquanto.
- **Ano de transição** (estudo vinculado ao cronograma, ligado por padrão; `capex.semTransicao` desliga): se a operação começa no meio do
  ano de obra (`fracaoTransicaoDe(totalDias)`), esse ano recebe CapEx e já opera a fração do ano (receita e OpEx proporcionais; rampa conta
  esse ano como o 1º de operação; depreciação começa nele, proporcional). Fase `transicao` no fluxo. Linhas com ano inicial explícito
  na obra não são reduzidas. Estudo digitado à mão não tem transição.
- **Carteira** (menu Carteira de Investimentos, `/negocio`, `src/telas/Carteira.tsx`; regras puras em `src/dominio/carteira.ts`): uma por
  empresa (`carteiras`: orçamento por ano-calendário em R$, taxa única opcional, decisões por estudo `forcar`/`excluir`). **IL = VPL ÷ VP do
  CapEx inicial** (`vpCapex`, sem reinvestimentos; taxa do estudo, ou taxa única escolhida para comparar). Seleção por IL, do maior para o
  menor, enquanto couber no orçamento **de cada ano-calendário**; um estudo por projeto (as outras alternativas ficam "Alternativa");
  VPL ≤ 0 fica de fora (salvo "forçar"). "Melhor combinação" (`melhorCombinacao`): busca em profundidade com corte, maximiza o VPL
  respeitando as decisões; limite de 200 mil nós (marca `limitada`); "Aplicar" fixa as decisões. CapEx por ano-calendário: exato quando
  vinculado ao cronograma (atividade a atividade, na escala do CapEx do estudo); senão, o desembolso de cada ano de obra (janela de 365
  dias da partida) é espalhado proporcional aos dias. Excel: Ranking · Orçamento por ano · CapEx por ano. Data de partida do projeto:
  Visão geral › "Nome e data de partida".
- Telas com `defaultValue` precisam de `key` ligada ao valor, senão não refletem a cópia.

### Empresas, equipe e acesso
- Cadastro com confirmação por e-mail; "Esqueci minha senha"; convite por e-mail (função `convidar`):
  conta ativa entra direto, conta nova recebe convite e cria a senha. Equipe mostra "convite pendente".
- Clientes: só Administrador cria/exclui. Projetos, PX e biblioteca: Administrador e Orçamentista.
- Parâmetros (câmbio, tributos, fretes): só Administrador altera. BDIs: Administrador e Orçamentista.

### PX
- **Código digitado livremente** na criação (até 250 caracteres, único na empresa); editável pelo lápis do
  cabeçalho, pelo "Renomear" do cartão ou em "Dados da PX". Revisão separada (Rev 0, Rev 1…).
- Modelos: **Mapa Padrão** (sistema; "Você pode inserir ou excluir colunas"), **Importar modelo** (lê o cabeçalho do
  Excel, sem caixas de seleção), **Montar no sistema** (caixas de seleção). "PX Simplificada" foi removida.
- Colunas da PX podem ser **inseridas/excluídas** depois (painel "Colunas"); excluir não apaga valores.
  "Ocultar só na minha tela" é separado. Obrigatórias: Nº, Descrição, Quantidade, Preço unit., Total geral, Check.
- **Emitir revisão** congela a atual (imutável no banco) e copia itens, tributos ligados e fretes para a próxima.
  **Comparar** casa itens pelo Nº e mostra variação por Área.

### BDI (página própria no menu)
- A empresa cadastra quantos BDIs quiser: nome + composição AC (administração central), S (seguros), G (garantias),
  R (riscos), DF (despesas financeiras), L (lucro) e parcelas personalizadas (somam-se a AC+S+G+R).
- **BDI final, sem tributos** (eles já são calculados à parte): `(1 + AC + S + G + R + personalizadas) × (1 + DF) × (1 + L) − 1`.
- Cartão por BDI com BDI final, exemplo em R$, "usado em N linhas", Duplicar, Excluir (linhas ficam "-").
- Na PX, a coluna BDI é uma **lista**: um BDI cadastrado ou "-" (sem BDI). Não existe mais % digitado.
  Sem padrão por Tipo de Trabalho: linha nova nasce "-". BDI escolhido **linha a linha** (o botão "Aplicar BDI" em lote
  foi retirado). Coluna "BDI (R$)" ao lado.
- Importar PQ: coluna BDI da planilha é ligada ao cadastro pelo nome ou pelo mesmo % final; sem correspondência fica "-".
- Emitir revisão guarda a **foto** dos BDIs usados (`revisoes.bdis_congelados`): alterar um BDI depois não muda a
  revisão emitida (Comparar usa a foto). BDIs digitados antes desta mudança viraram "BDI x% (convertido)" (tudo em Lucro).
- Emitir revisão também guarda a foto de **câmbio, moedas, tributos, fretes, taxas de escalation e datas padrão**
  (`revisoes.parametros_congelados` jsonb, migração `20261214000028_congelar_parametros.sql`; função
  `parametros_da_revisao`; `emitir_revisao` a grava junto de `bdis_congelados`). No app: `parametrosDaRevisao`,
  `moedasDaRevisao`, `datasDaRevisao` (`src/dominio/revisoes.ts`) usados por EditorPx, Comparar e ProjetoEspaco.
  Revisões emitidas **antes** da migração não têm foto (valores da época desconhecidos, sem backfill): são
  recalculadas com os de hoje e o EditorPx mantém o aviso de divergência. O app tolera banco sem a coluna
  (`listarRevisoes` cai para o select sem ela). Em produção a migração é aplicada à mão no SQL Editor e registrada em
  `supabase_migrations.schema_migrations`. Teste: bloco 31 de `supabase/tests/rls.test.sql`; e2e `e2e/congelar.cjs`.

### Viabilidade (menu "Viabilidade") — do orçamento à decisão de investimento
- Cada **projeto** pode ter vários **Estudos de Viabilidade** (alternativas). Tipos: **Com receita** (vende produto/serviço)
  ou **Redução de custo** (economia: custos de hoje evitados × custos novos no OpEx).
- Abas: Premissas · CapEx · OpEx · Receitas/Economias · Resultados · Risco e cenários · Relatório.
- **Premissas:** ano 1 (calendário), anos de obra e de operação, taxa de desconto real, IR+CSLL (padrão 34%),
  depreciação linear (anos), valor residual (% CapEx), rampa de partida (% da capacidade nos 1ºs anos de operação).
  **Valores reais** (moeda de hoje); reajuste real por linha.
- **CapEx:** Total geral dos Mapas de Preços escolhidos (revisão em edição) + CapEx adicional; desembolso % por ano de
  obra; reinvestimentos (ano, valor) que depreciam a partir do ano seguinte.
- **OpEx / Receitas / Economias:** grades linha a linha (títulos em areia): Fixo/Variável (variável segue a rampa), unid,
  quantidade/ano, preço, moeda (câmbio), ano inicial/final, reajuste real a.a., dedução s/ venda (receitas), origem do preço.
- **Cálculo** (`src/dominio/viabilidade.ts`): caixa do ano = receita líquida + economia − OpEx − IR/CSLL − CapEx −
  reinvestimentos (+ residual no último ano); IR = alíquota × máx(0, EBITDA − depreciação). VPL (fim de ano), TIR
  (bisseção; sem troca de sinal = sem TIR), payback simples e descontado (só se houve investimento a recuperar),
  custo do ciclo de vida = CapEx + reinvestimentos + Σ OpEx. Tornado: preço, volume, CapEx, OpEx fixo/variável ±20%,
  taxa ±2 p.p. Cenários pessimista/otimista com ajustes editáveis (preço, volume, CapEx, OpEx). Comparar alternativas
  do mesmo projeto.
- **Incentivo fiscal sobre o IR** (`premissas.incentivoIR`, sem migração: vive no jsonb das premissas; `src/telas/IncentivoIR.tsx`; motor em `calcularEstudo`):
  `{ativo, reducao, parcela, anos, inicio: 'operacao'|'lucro'|'ano', anoInicio}`. Alíquota efetiva nos anos do benefício = `ir − min(parcela, ir) × reducao`
  (ex.: 34% − 25 p.p. × 75% = 15,25%; a CSLL não entra na parcela). `IR = max(0, EBITDA − depreciação) × alíquota do ano` (ainda sem compensação de
  prejuízo). Início: 1º ano de operação (com transição, o ano de transição), 1º ano com lucro tributável (EBITDA > depreciação) ou um ano do projeto; a janela
  é cortada no fim do horizonte. O resultado traz `aliquotaIr` por ano, `incentivo {inicio, fim}` e `economiaIr`. A caixa de seleção fica no card de
  Premissas (com a faixa dos anos) e no card "Incentivo fiscal sobre o IR" de Resultados (com × sem: VPL, TIR, payback, IR pago); desligado, o estudo usa a
  alíquota cheia e o card continua mostrando o que o benefício valeria. O fluxo ano a ano ganha "Alíq. IR" e destaca os anos do incentivo; o Excel ganha a coluna
  "Alíquota IR" e uma linha em Premissas. Tornado e cenários seguem o incentivo.
- **Parada de manutenção recorrente** (`capex.paradas`, sem migração: jsonb do estudo; `src/telas/Reinvestimentos.tsx`, `ParadasResultados.tsx`; motor em `calcularEstudo`):
  `{id, descricao, valor, primeiro, cada, ate (0 = fim), base: 'projeto'|'operacao', tratamento: 'capex'|'despesa'}`; `anosDaParada()` expande os anos do projeto
  (base 'operacao': 1 = 1º ano de operação, acompanha a obra; cortada no fim do horizonte). **CapEx de sustentação** vira reinvestimento (entra no caixa, deprecia
  por `depreciacaoAnos` a partir do ano seguinte, segue o ajuste de CapEx do tornado/cenários); **despesa do ano** soma ao OpEx do ano (reduz o IR no mesmo ano,
  segue o ajuste de OpEx fixo) mas **não** entra em `opexAnoCheio`. Cada ano traz `paradaCapex`/`paradaDespesa`. Aba CapEx: card "Reinvestimentos" de largura total
  (lista unificada, formulário Pontual/Recorrente com prévia e faixa dos anos, Editar/Excluir). Resultados: card "Paradas de manutenção" (sem × CapEx × despesa; com
  tratamentos misturados aparece "Como configurado"), anos destacados no fluxo e nota "Paradas de manutenção (despesa)" no quadro de custo (média por ano de operação,
  fora do custo industrial). Excel: tabela de paradas na aba CapEx, linha em Premissas e coluna "Parada de manutenção" no fluxo. Valor fixo em moeda de hoje (sem reajuste).
- **Excel do estudo:** Resumo · Premissas · CapEx · OpEx · Receitas/Economias · Fluxo de caixa · Sensibilidade.
- Próximo: relatório em PDF.

### Maturidade (página própria no menu)
- Projeto tem **Classe AACE** (5…1, lista) e **Fase** (texto livre), definidas ao criar ou em "Editar projeto".
- Cada linha da PX tem **Origem do preço** (grupo "Cotação", antes do Preço unit.): Contrato ou pedido de compra emitido ·
  Cotação firme de fornecedor · Cotação orçamentária · Composição de preços unitários · Histórico de projetos anteriores ·
  Benchmark de mercado · Estimativa paramétrica (vazia = "sem origem").
- **Maturidade = % do Total geral com preço firme** (contrato/pedido + cotação firme), comparado com a meta fixa da classe:
  Classe 5 meta 0% · 4: 0–20% · 3: 40–60% · 2: 70–90% · 1: 90–100% (maturidade do projeto AACE só informativa).
  Aderência: dentro, abaixo, muito abaixo (mais de 20 pontos abaixo), acima. Linhas sem total não entram.
- Na PX: cartão compacto (fase · classe, "% firme", selo) que abre a página Maturidade. A página lista todas as PX por
  cliente/projeto e mostra o cartão completo (barra com a meta, valor por origem). Excel: coluna e quadros no Resumo.

### Excluir PQ (PX)
- Botão "Excluir PQ" ao lado de "Importar PQ": lista as PQs da PX (pelo Documento de Origem, com itens e Total geral);
  marca uma ou várias e exclui as linhas delas de uma vez, mais os títulos que ficarem sem itens (título com linha
  inserida à mão fica). Linhas sem Documento de Origem não aparecem. Só na PX aberta; o arquivo fica na Biblioteca.
  Entra no desfazer como uma ação. A importação grava o Documento de Origem também nos títulos.

### Desfazer / Refazer (PX)
- Botões ↶ ↷ na barra (e Ctrl+Z / Ctrl+Y fora dos campos de texto): até **3 ações** para trás e de volta até a última.
  Ação nova depois de desfazer apaga o "refazer". Entram: editar célula (inclusive listas e tributos), inserir/excluir
  item, virar título/item, inserir/excluir coluna e importar PQ (acrescentar: tira as novas; substituir: volta as
  anteriores). Não entram: emitir revisão e mudanças fora da PX. O histórico zera ao sair/recarregar a PX.

### Grade
- Ordem das linhas = ordem da PQ/importação (nunca reordenar pelo Item PQ; números repetidos são mantidos).
- **Linhas de título**: só Nº, Item PQ e Descrição; botão "Virar título/Virar item" sem perder valores.
  Cor por nível (pela numeração do Item PQ; o nível mais alto da PX é o 1º): tons de areia (neutro quente): 1º mais forte, 2º, 3º,
  4º mais claro (5º em diante = 4º); letra marrom-acinzentada. Mesmas cores no Excel. Cabeçalho da grade: grupos verde-escuro, colunas verde intermediário.
- **Filtros por coluna (como no Excel)**: funil em cada coluna do cabeçalho; lista de valores com quantidades,
  "(Vazias)" e Pesquisar; condições de texto (contém, começa com, termina com, é igual a) e de número (igual, maior,
  menor, entre, 10 maiores, acima da média). Filtros de colunas diferentes se somam. "Item PQ começa com 1.1" = grupo
  inteiro (substituiu a caixa de Grupo e a busca). Sem ordenar: a ordem da PQ nunca muda. Títulos-pai dos itens
  filtrados continuam visíveis, com subtotal só do que está visível. Faixa "Filtros ativos" com etiquetas (✕) e
  "Limpar todos" (sem números); pílulas ok/incompletas/com erro = atalho do filtro da coluna Check. Filtros guardados
  por PX no navegador. Com filtro ativo aparece uma 2ª linha de indicadores **"FILTRADO"**
  (Bruto/Líquido R$ e US$, Itens, ok/incompletas/erro) só das linhas filtradas, em verde bem claro com valores em petróleo, com "% do projeto"; a linha do projeto
  fica acima.
- Barra da PX: Inserir item · Importar PQ … Gerenciar colunas · Comparar PXs (compara revisões) · Exportar Excel ·
  Emitir nova revisão · Dados da PX.
- Colunas: Nº · Documento de Origem (antigo "Nº da PQ") · Item PQ · Área/Subárea/Ativo · Descrição · Unid ·
  Quantidade · Provisão · HH · Pacote (só texto) · Tipo de Trabalho (F, C, S, T, M) · Natureza (N, I) · Moeda ·
  Frete nacional + valor · Frete internacional + valor · Preço unit. · BDI (lista) · BDI (R$) · Preço total s/ trib. ·
  uma coluna por tributo (opcional) · Tributos · Total parcial · Total geral · Check (com explicação ao passar o mouse).
- **Alinhamento:** Nº, Item PQ, Área, Subárea, Ativo, Unid e Pacote centralizados (grade e Excel); números à direita.
- **Larguras automáticas** pelo conteúdo (números nunca cortados; textos longos quebram linha); arrastar a borda
  do cabeçalho ajusta; duplo clique volta ao automático; ajuste salvo por PX no navegador.
- A grade ocupa a altura da tela (barra horizontal sempre no rodapé; cabeçalho fixo).
- Topo: Total Geral Bruto (R$), Líquido (R$), Bruto (US$), Líquido (US$), Itens — em cartões com moldura;
  linha de câmbio com pílulas por moeda (sem câmbio = vermelho) e "Editar câmbio" (admin).

### Cálculo
```
líquido   = quantidade × preço × câmbio da moeda do item            (indicador "Líquido": sem frete)
fretes    = valor único por linha (× câmbio da moeda do frete)  ou  % do líquido
BDI (R$)  = líquido × BDI final do BDI escolhido na linha ("-" = 0)
base      = líquido + BDI (R$) + frete nacional + frete internacional
alíquota  = soma das alíquotas dos tributos LIGADOS na linha        (≥ 100% = erro)
parcial   = base ÷ (1 − alíquota)
tributo i = parcial × alíquota i          tributos = parcial − base
total     = parcial × (1 + provisão)                                 (indicador "Bruto")
US$       = valores em R$ ÷ câmbio do dólar
```
- Tributo começa ligado se "se aplica" ao tipo (F = fornecimento; C, S, T, M = serviço) e à natureza (N/I);
  cada linha pode ligar/desligar à mão (marca "•"). Desligado/não aplicável mostra 0,00.
- Tributos padrão de empresa nova: II 0%, IPI 0%, PIS 1,65%, COFINS 7,60%, ICMS 0%, ISS 5%, IRRF 15%;
  tributos personalizados entram no cálculo. Alíquotas por regime e regra de pacotes **não existem mais**.
- Check: Incompleto (faltam Quantidade, Preço, Moeda, Natureza ou Tipo), Erro (tipo/natureza inválidos, moeda ou
  frete sem câmbio, alíquotas ≥ 100%), Título, OK (lista tributos ligados e fretes).
- Colunas fora do modelo usam padrão: Fornecimento, Nacional, BRL, sem BDI/provisão/frete.
- O Check OK cita também o BDI da linha.

### Importar PQ (da Biblioteca)
- Lê `.xlsx` real (ExcelJS; `.xls` antigo não é lido), escolhe a aba, detecta o cabeçalho ou deduz colunas pelo
  conteúdo; avalia compatibilidade com o modelo; títulos ("0", "-", vazio e sem unidade) opcionais;
  itens com quantidade zero ou vazia **não entram por padrão** (opção "Importar linhas com quantidade zero ou vazia (N)");
  "Documento de Origem" vem do nome do arquivo; modos acrescentar no fim ou substituir.

### Exportar Excel
- Botão "Exportar Excel" → `<código>_Rev<n>.xlsx`. Abas: **PX** (cabeçalho do documento, 4 totais, câmbios,
  tabela com subtotais por título, Check colorido, TOTAL, painéis congelados, filtro, A3 paisagem, larguras pelo
  conteúdo), **Resumo** (por grupo, tipo, natureza, BDI, moeda) e **Parâmetros** (câmbios, fretes, composição dos BDIs usados, tributos, fórmula).

## Testes
```bash
npm test          # cálculo, leitura de PQ, código, exportação Excel (Vitest)
npm run test:db   # segurança do banco: isolamento, papéis, revisões, tributos, fretes, BDIs (Postgres local)
npm run test:e2e  # 19 roteiros no navegador contra o Supabase local (Docker + Playwright)
```
Roteiros em `e2e/`: principal, codigo, moedas, tributos, fretes, larguras, bdi, maturidade, desfazer, viabilidade, projeto, opex, cronograma, carteira, legal, convite, aceite. Helpers em `e2e/util.cjs` (nav, projeto, aba, capex).
6c. **Desconto de 17% do Empresa anual — CONFERIDO em 28/12/2026 (só falta uma compra real).** O Empresa anual custa 10 mensalidades (2 meses grátis em 12 = 16,67%, "cerca de 17%"). Provado: (1) no banco de produção, `preco_cobranca` deu exatamente 10× o mensal em 6 combinações de vagas; (2) o autoatendimento (`criar_pedido_cliente`) recalcula o preço no banco e não aceita valor do navegador; (3) a renovação automática anual usa o mesmo preço (e a mensal, sem desconto); (4) os roteiros e2e conferem R$ 50.000 e R$ 53.500 no diálogo e R$ 57.000 na renovação; (5) o site, o diálogo e a documentação dizem "10 meses pelo preço de 12"; (6) teste novo em `precos.test.ts` trava o texto "cerca de 17%" ao número real (se mudar `MESES_PAGOS_NO_ANO`, falha). Ressalvas: os pedidos pagos em produção são todos de teste (valor ajustado pelo operador), então ainda não houve compra real com o preço cheio; e o operador pode digitar outro valor (desconto negociado) de propósito. **Limite do Mercado Pago (6b):** o cartão recorrente não parcela e recusa mais de R$ 4.000 por cobrança, então a renovação **automática anual do Empresa** (10 mensalidades de uma vez, a partir de R$ 35.000 para 10 usuários) provavelmente não funciona; o desconto anual do Empresa vale pelo link (cartão em até 12x, Pix ou boleto), e a renovação seguinte seria por novo link.
6d. **Plano Individual mudou (28/12/2026):** R$ 1.990 por 12 meses (antes R$ 1.490), 4 usuários (um por papel), renovação automática e só para pessoa física. No ar desde 28/12/2026 (código b5c1fe3; migração 55 aplicada e conferida em produção: Individual 12 meses = R$ 1.990,00, mensal R$ 169,90). Falta: (b) Termos: texto da renovação automática e do Individual escrito e versão trocada para 28/12/2026 (feito localmente; vale quando o responsável aprovar o envio; o aceite novo aparece no próximo acesso de quem já aceitou), com a pergunta 18 para o advogado em `docs/juridico/pacote-advogado/00-leia-primeiro.md`; (c) o banco ainda não **barra** empresa (CNPJ) no plano Individual: hoje a regra está só nos textos e nas telas.

## Plano comercial (em pausa, retomar depois)
Documento com o checklist completo (fases 0 a 5, decisões, preços, custos):
https://claude.ai/artifact/JYN8UwLNZzY9P8GDnkZHjr
- Decidido: público-alvo; planos Grátis (1 projeto, 30 linhas por Mapa, 1 usuário), Individual (R$ 1.990 por projeto desde 28/12/2026 — antes R$ 1.490; só pessoa física; 12 meses, 4 usuários, 1 por papel; renovação automática no cartão (mensal R$ 169,90); sem renovação: 3 meses somente leitura e depois apaga, com avisos por
  e-mail 30/7/1 dias e opção de baixar em Excel) e Empresa (preço atual, decidido em 21/12/2026: usuário padrão R$ 350/mês e premium R$ 650/mês, contrato a partir de 10 usuários;
  mensal ou anual = 10 meses pelo preço de 12; antes eram R$ 400/R$ 350 por faixa).
- Próximo passo: Fase 1 (Supabase Pro + banco em São Paulo, Vercel Pro, app.fcapex.com.br, homologação, monitoramento,
  Termos/Privacidade). Custo estimado ~US$ 55/mês. Falta saber se os dados atuais de produção são reais ou testes.

### Escalation (reajuste de preços no tempo) — primeira versão e melhorias futuras
Primeira versão (decidida em 11/12/2026): taxas % ao ano por categoria (tabela `escalations`, igual a BDI e CPU: padrão da empresa + cópia por projeto),
data-base do preço e data prevista do gasto por linha (padrão por Mapa em "Dados do Mapa"), escalation = Total geral × ((1 + taxa)^anos − 1)
(BDI, frete e tributos acompanham proporcionalmente), mostrado **à parte** do custo-base ("Total com escalation"); só no Mapa.
**Implementada** (migração `20261211000027_escalation.sql`; código em `src/dominio/escalation.ts`, `src/telas/Escalation.tsx`, colunas `esc`/`dbase`/`dgasto`/`escv`/`totesc` na grade; roteiro `e2e/escalation.cjs`; manual cap. 5 seção 8 e cap. 9 seção 7).
**E2 implementada** (migração `20261215000030_gasto_do_cronograma.sql`; **aplicar à mão em produção** e registrar `20261215000030 gasto_do_cronograma` em `schema_migrations`):
`pxs.gasto_do_cronograma` ('inicio'|'meio'|'fim'|null) liga o Mapa ao Cronograma pela Área; `gastoPorArea` (`src/dominio/cronograma.ts`, média ponderada por %) e `gastoDaLinha`
(`src/dominio/escalation.ts`; prioridade linha > Cronograma > padrão do Mapa). `lerDatasDoMapa` calcula as datas; `emitir_revisao(px, total, gasto_por_area)` congela em
`parametros_congelados.datas.gasto_por_area`. Tolerante a banco sem a migração (a opção some). Roteiro `e2e/gastocrono.cjs`; manual cap. 5, 9 e 14 (seção 5.2).
**Fase 2 do escalation (E1, E3, E4, E6, E7, E8) implementada (2026-12-14/15), local até o "pode publicar".** Migrações novas, **aplicar à mão em produção** (SQL Editor) e registrar
em `supabase_migrations.schema_migrations` (`insert ... on conflict (version) do nothing`):
- `20261215000031_escalation_curvas.sql` (`escalation_curvas`): `escalations.por_ano` e `serie` (jsonb com gatilho de validação), cópia e foto da revisão levam as curvas.
  **E4** taxa por ano (`porAno`: período dividido nos anos civis) e **E1** índice mensal (`serie`: produto das variações mensais; mês sem dado usa a taxa do ano^(1/12)). Código: `fatorDaTaxa`,
  `lerSerieMensal`, `rotuloTaxa` em `src/dominio/escalation.ts`; tela `src/telas/Escalation.tsx`; roteiro `e2e/curvas.cjs`; teste de banco bloco 34.
- `20261215000032_escalation_por_insumo.sql` (`escalation_por_insumo`): `cpu_insumos.escalation_id` (sem FK; gatilho zera taxa inexistente); cópia troca a taxa pelo mesmo NOME no destino; a foto
  da revisão guarda as CPUs usadas pelos itens (`FotoParametros.cpus`). **E7**: fator da linha = média dos fatores dos insumos ponderada pelo custo (`insumosComTaxa`); insumo sem taxa usa a da linha.
  Roteiro `e2e/escinsumo.cjs`; teste de banco bloco 35.
- `20261215000033_cambio_por_ano.sql` (`cambio_por_ano`): `moedas.cambio_por_ano` (jsonb ano → câmbio, gatilho de validação), cópia e foto levam a projeção; também acrescenta a coluna `camv`
  ("Efeito cambial (R$)") ao modelo Mapa Padrão e aos Mapas que já têm `totesc`. **E6**: `fatorCambial` = câmbio previsto no ano do gasto ÷ câmbio atual (ano sem previsão usa o último anterior;
  antes do primeiro vale o atual); `camv = total geral × fator do escalation × (fator cambial − 1)`, à parte do escalation; `totesc = ger + escv + camv`; `Parametros.cambioPorAno`.
  Tela: Parâmetros → Moedas (textarea "AAAA valor"). Roteiro `e2e/cambioano.cjs`; teste de banco bloco 36.
- **E3** (sem migração; `capex.regime` 'real'|'nominal' no jsonb do estudo): no nominal, o escalation + efeito cambial de cada linha dos Mapas (`escalacaoDosMapas` em `estudoDados.ts`) entra no CapEx
  no ano do projeto da data do gasto (`EntradaEstudo.escalacaoPorAno`); deprecia, desconta e entra no VPL; `ResultadoEstudo.escalacaoCapex`. Seletor na aba CapEx; Carteira marca "nom.". Roteiro `e2e/estudonominal.cjs`.
- **E8** (sem migração): Resumo do Excel do Mapa ganha "Quadro de custo" (custo-base = total parcial, contingência = provisão, escalation, efeito cambial) e tabelas "Escalation por pacote" e "por Área" (só quando há escalation).
Todas as telas e leituras são **tolerantes a banco sem essas migrações** (a opção some / cai para o select antigo). Ordem de publicação: publicar o código primeiro, depois aplicar 31, 32 e 33.
- **Carteira + desconto na data (sem migração)**: `escalacaoDosMapas` devolve por Mapa `{porAno, porData, areas}` (`EscalacaoMapa`); a Carteira lê o escalation de todos os Mapas dos estudos
  (`EstudoCarteira.escalacao {esc, cam, areas}`); o Excel ganha as colunas "Regime do CapEx" e "Escalation e câmbio dos Mapas" no Ranking e a aba "Escalation por Área" (só se algum estudo tem).
  `Premissas.descontoNaData` (jsonb do estudo): `calcularEstudo` desconta o CapEx inicial no momento τ do gasto (`EntradaEstudo.tempoCapex {base, escalacao}`; sem dado, meio do ano), com
  `ResultadoEstudo.tempoMedioCapex`; TIR por `tirDeFluxos` (fluxos com data própria). `ResumoCrono` ganhou `partida` e `tempos` (ponto médio do custo de cada ano de obra, em anos desde a partida);
  `entradaDoEstudo` usa as datas exatas (`anosDesdeInicio`: vinculado = dias ÷ 365 da partida; senão anos-calendário do ano-base). Só o CapEx inicial muda: receitas, OpEx, IR, reinvestimentos e
  paradas seguem no fim do ano. Roteiro `e2e/descontodata.cjs`; testes em `viabilidade.test.ts`, `cronograma.test.ts`, `estudoDados.test.ts`, `exportarCarteira.test.ts`.

## Pendências
1. **Supabase Pro + mudar o banco para São Paulo** antes do primeiro cliente real (backup diário, sem pausa
   por inatividade, LGPD/latência). No grátis não cabe um segundo projeto.
2. Ajustar alíquotas de II, IPI e ICMS (hoje 0%) conforme o uso.
3. ~~Importação de `.xls` antigo~~ — RETIRADA em 28/12/2026 por decisão do responsável: a importação fica só em `.xlsx` (o sistema já avisa "salve como .xlsx"; manual, capítulo 6). Não reabrir sem pedido.
4. **Termos de Uso: renovação automática — texto escrito (28/12/2026), falta o advogado revisar** (pergunta 18 do pacote do advogado) e o responsável aprovar a publicação. Falta ainda conferir preços dos Termos/FAQ com o advogado e confirmar, no teste real do Mercado Pago, se o cliente também consegue cancelar pela conta dele no Mercado Pago (hoje o texto só promete cancelar por pedido à equipe).
5. **Nota fiscal (eNotas Emissor): teste real de R$ 1,00 (PAUSADO a pedido do usuário em 28/12/2026).** ESTADO: código publicado (commits até b228295) e função `nota-fiscal` v4 (Emissor, verify_jwt LIGADO) NO AR; usuário cadastrou sozinho `ENOTAS_API_KEY` (chave nova) e `ENOTAS_AMBIENTE=producao` no Supabase (nomes não verificados por mim; o 1º uso com login mostra se faltam). Teste de fumaça sem login: 401 em tudo. ATENÇÃO: desde o deploy, todo pagamento aprovado com dados do comprador emite nota REAL sozinho (o Emissor não tem homologação). A tentativa de pagar hoje falhou por recusa de segurança do Mercado Pago no cartão (renovação mensal R$ 10,00 recusada; link de renovação cancelada mostra "Este plano não está disponível"), sem relação com a nota; nenhuma cobrança de R$ 1,00 chegou a ser criada. PARA RETOMAR: gerar cobrança de R$ 1,00 com dados do comprador, pagar pelo link do PLANO (Pix) ou com o cartão que já funcionou, clicar Atualizar na cobrança, anotar número/PDF/erro, cancelar a nota; com isso fechar `SITUACOES_NFE` (nota.ts), onde vêm número/PDF/XML, se a prefeitura exige código IBGE da cidade, se o produto precisa de `ENOTAS_PRODUTO_EXTRA` (códigos de tributação do contador) e se o cancelamento é imediato. `nota-webhook` (Gateway) está sem uso e pode ser removida. Detalhes em `docs/operacao/cobranca.md` (seção D5).
6. **FEITO (28/12/2026): tela de Cobrança simplificada** (Fase D3b, no ar). Decidido: o cadastro com plano pago continua como está (empresa nasce no Grátis).
6a. **Teste real no Mercado Pago (EM PAUSA, 28/12/2026).** O antifraude do Mercado Pago recusou os cartões do responsável ("recusado por segurança"), então a renovação de R$ 5,00 ainda não foi ativada de verdade. Já confirmado: webhook de produção com "Pagamentos" e "Planos e assinaturas" marcados e URL certa; a criação do link, o aviso da cobrança recusada e o cancelamento funcionam (função `assinatura` v3, que também cancela quando o Mercado Pago já cancelou). Dúvidas abertas: o aviso de situação da assinatura (`subscription_preapproval`) e o da cobrança aprovada não chegaram; um pagamento avulso 197810956140 (R$ 5,00) pode ter ficado aprovado (conferir e devolver no Mercado Pago). Ao retomar: usar uma conta compradora antiga, de outra pessoa, num aparelho sem a conta vendedora logada, e olhar os registros dos avisos; se só o aviso de situação faltar, criar o botão "Atualizar situação" (consulta o Mercado Pago na hora). Renovações de teste: "teste 3" ainda "aguardando" (primeira cobrança só em 28/01/2027; cancelar quando sobrar tempo).
6b. **Limite do Mercado Pago (descobrir o porquê; decisão do responsável em 28/12/2026: NÃO fazer aviso na tela por enquanto).** A assinatura recusou R$ 5.000,00 ("Cannot pay an amount greater than R$ 4000.00"). Não achei esse limite na documentação. Investigar com o suporte do Mercado Pago: se o limite é da conta (por exemplo, por ser conta nova ou sem histórico de vendas) ou geral para assinaturas; se dá para aumentar e o que é preciso; e se vale também para o antifraude que recusou os cartões nos testes ("recusado por segurança"). Efeito hoje: a renovação automática no cartão só serve para o Individual (R$ 1.990 ou R$ 169,90) e para o Empresa pequeno/mensal abaixo de R$ 4.000; a anual do Empresa (a partir de R$ 35.000) fica de fora e é renovada por novo link. Ideia guardada, sem OK: avisar na tela quando a renovação passar de R$ 4.000,00. **PESQUISA FEITA em 28/12/2026 (só leitura, sem resposta definitiva):** (a) o guia de assinaturas do Mercado Pago diz que NÃO há limite mínimo ou máximo divulgado; (b) a referência oficial de "Criar assinatura" (versão brasileira, lida por inteiro) não traz mínimo nem máximo para `auto_recurring.transaction_amount`; uma busca sugeriu que a versão argentina listaria o erro "Cannot pay an amount greater than", mas NÃO foi confirmado; (c) o Mercado Pago diz que contas sem verificação de identidade começam com limites menores e que a verificação é o primeiro passo para ampliá-los (regra geral, não específica de assinaturas). Evidência nossa: R$ 5.000,00 recusado com a mensagem fixa "R$ 4000.00"; R$ 5,00 e R$ 10,00 criaram normalmente (número redondo sugere regra fixa, não limite do cartão de alguém). Hipóteses, da mais provável: (1) teto da conta de vendedor da NTEC (verificação/histórico), aumentável; (2) teto geral do Mercado Pago para recorrência no cartão; (3) mistura com o antifraude. SÓ O SUPORTE DO MERCADO PAGO RESPONDE. Pergunta pronta para o suporte: ao criar assinatura (preapproval) de R$ 5.000,00 o checkout recusa com "Cannot pay an amount greater than R$ 4000.00"; (1) o teto vale para a minha conta ou para qualquer conta? (2) se for da conta, o que preciso fazer para aumentar (verificação, documentos, histórico)? (3) existe teto por cobrança em assinaturas no cartão de crédito, e qual é? (4) as recusas "por segurança" dos cartões dos clientes dependem de algo na minha conta? Sem impacto prático hoje (Empresa anual vai por link e renovação manual). PRÓXIMO PASSO (do usuário): abrir o chamado com essa pergunta e trazer a resposta.
