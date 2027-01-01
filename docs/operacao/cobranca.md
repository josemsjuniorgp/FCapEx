# Cobrança pelo Mercado Pago e nota fiscal pelo eNotas Emissor (fases D1, D2, D3, D3b, D4 e D5)

Como o dinheiro vira plano no FCapEx, o que precisa estar configurado e o que fazer quando algo foge do normal.

## Como funciona

1. No **Painel de empresas**, no card da empresa, o botão **Cobrança** abre o diálogo. Escolha o plano (Empresa ou Individual), o pagamento (12 meses ou 1 mês), as vagas e o valor. O valor sugerido vem da tabela de preços (`src/dominio/precos.ts`); dá para ajustar (desconto combinado).
2. **Gerar link** cria a cobrança no banco (tabela `pedidos`) e pede à função `cobranca-link` o link de pagamento do Mercado Pago. Copie o link e envie ao cliente (e-mail, WhatsApp). O link vale 30 dias.
3. O cliente paga (cartão, Pix ou boleto). O Mercado Pago avisa a função `cobranca-webhook`.
4. A função confere a assinatura do aviso, **consulta o pagamento na API do Mercado Pago** (o aviso nunca libera nada sozinho) e entrega ao banco (`registrar_pagamento_mp`).
5. O banco confere o valor, grava o pagamento (cada pagamento do Mercado Pago entra uma única vez) e **aplica o contrato**: plano, ciclo, vagas e novo fim do plano.

**Renovação ou primeira contratação.** Marque "Renovação" quando o plano atual já está pago: o novo período soma ao fim vigente. Desmarque quando o plano atual foi criado por você só para liberar o acesso e ainda não foi pago: o período conta a partir do pagamento (senão o cliente receberia o plano atual de graça mais o pago). O diálogo mostra "Depois do pagamento o plano vai até dd/mm/aaaa" antes de gerar.

## Segredos (Supabase > Edge Functions > Secrets)

| Segredo | O que é |
|---|---|
| `MP_ACCESS_TOKEN` | Token de acesso da aplicação no Mercado Pago (Suas integrações > Credenciais). |
| `MP_WEBHOOK_SECRET` | Assinatura secreta do webhook (Suas integrações > Webhooks). |
| `MP_API_BASE` | Opcional. Só para testes; o padrão é `https://api.mercadopago.com`. |
| `SITE_URL` | Opcional. Para onde o cliente volta depois de pagar. Padrão `https://www.fcapex.com.br`. |

Nunca coloque esses valores em arquivos do repositório nem no chat.

## Configuração no Mercado Pago

- Webhook (Suas integrações > Webhooks): URL `https://<projeto>.supabase.co/functions/v1/cobranca-webhook`, evento **Pagamentos**.
- A função `cobranca-webhook` é publicada com **Verify JWT desligado** (o Mercado Pago não manda token do Supabase; a proteção é a assinatura). A `cobranca-link` fica com Verify JWT ligado.
- Comece pelo **sandbox** (usuários de teste do Mercado Pago). Cobrança real só depois da aprovação do responsável.

## Pendências na lista de cobranças

Um aviso vermelho na cobrança diz o que precisa de você. Depois de resolver, use **Já resolvi**.

- **Pago, mas o contrato não foi aplicado**: o dinheiro entrou, mas o contrato não coube (ex.: equipe já maior do que as vagas pedidas). Ajuste o contrato em **Contrato** e, se for o caso, fale com o cliente.
- **Pago depois de a cobrança ser cancelada**: aplique o contrato à mão em **Contrato**, ou estorne no Mercado Pago.
- **Valor diferente do pedido**: o plano não é liberado. Confira o pagamento no Mercado Pago.
- **Pagamento duplicado**: o mesmo pedido foi pago duas vezes; estorne o excedente no Mercado Pago.
- **Pagamento devolvido**: confira se o contrato da empresa deve voltar (a devolução automática dos 7 dias é a fase D4).

## Auditoria

Gerar e cancelar cobranças ficam no registro de auditoria do operador. Os pagamentos ficam na própria cobrança (aba do diálogo).

## Testes

- Banco: blocos 52 (cobrança), 54 (devolução), 55 (nota fiscal), 56 (assinatura mensal) e 57 (renovação Individual/Empresa) de `supabase/tests/rls.test.sql`.
- Regras puras (assinatura, leitura do pagamento, link): `src/dominio/cobranca.test.ts` e `precos.test.ts`.
- Ponta a ponta: `bash e2e/rodar.sh cobranca`, com um Mercado Pago de mentira (`e2e/mercadopago-falso.cjs`). Os segredos de teste são falsos e ficam em `[edge_runtime.secrets]` do `supabase/config.toml`, só para o ambiente local.

## Autoatendimento: o cliente contrata e renova pela página Plano (fase D2)

O administrador da empresa vê, na página **Plano**, o botão **Contratar ou renovar**. Ele escolhe o plano e as vagas, vê o total, e vai para a página de pagamento do Mercado Pago (cartão, Pix ou boleto). Ao aprovar, o plano é liberado sozinho (mesmo caminho da D1) e ele volta para a página Plano.

- **O preço é calculado no banco** (`preco_cobranca`): o navegador nunca manda valor. Empresa: R$ 350 por usuário padrão e R$ 650 por premium, por mês; administrador não é cobrado; pagando 12 meses de uma vez, 10 meses. Individual: R$ 1.990 por 12 meses (R$ 169,90 por mês na renovação mensal), plano só para pessoa física (desde 28/12/2026; antes R$ 1.490). Um teste (Vitest) garante que os números do banco e do navegador são os mesmos.
- **Quem pode:** só o administrador da empresa (e quem opera a plataforma). Membro comum e estranhos são barrados pelo banco.
- **Regras:** Empresa com no mínimo 10 usuários (padrão + premium); não dá para ficar abaixo do que a empresa já usa; com o plano em vigor, não reduz vagas nem troca de plano (isso fica com a equipe); no máximo 5 cobranças em aberto. Renovação (mesmo plano em vigor) soma ao fim atual; senão conta a partir do pagamento. Parcelamento no cartão (até 12x) só nos pagamentos de 12 meses.
- **Pessoa física:** o contratante pode marcar que compra como pessoa física; isso liga o marcador (download em Excel liberado 7 dias depois do início do plano).
- **Chave de lançamento:** o autoatendimento nasce **DESLIGADO** (tabela `plataforma_config`, chave `autoatendimento_cobranca`). Desligado, os clientes continuam vendo "Pedir contratação ou upgrade" (e-mail) e só quem opera a plataforma vê o pagamento. **Só ligue depois de trocar os segredos do Mercado Pago pelos de produção e testar uma cobrança real.** Para ligar ou desligar, rode no SQL Editor: `update public.plataforma_config set valor = 'ligado' where chave = 'autoatendimento_cobranca';` (ou `'desligado'`).
- **Cobranças do cliente não entram na auditoria do operador** (quem gera é o próprio cliente); ficam em "Cobrança" no painel da empresa, como as demais.
- **Funções:** `criar_pedido_cliente`, `listar_pedidos_cliente` (sem campos internos como pendência), `cancelar_pedido_cliente`, `cobranca_disponivel`, `pode_gerar_link`. A função de servidor `cobranca-link` passou a perguntar ao banco, com a sessão de quem chamou, se a pessoa pode gerar o link daquele pedido. Depois do pagamento o Mercado Pago devolve o cliente para `/plano`.
- **Testes:** bloco 53 do `rls.test.sql`, Vitest `cobranca` (preço do banco = preço do navegador), roteiro e2e `autoatendimento`.

## Devolver um pagamento pelo painel (fase D4)

Para atender os **7 dias de desistência** dos Termos sem entrar no painel do Mercado Pago: em **Cobrança** da empresa, a cobrança paga tem o botão **Devolver pagamento**.

- **Confirmação:** mostra o valor e diz se está dentro dos 7 dias. Dentro do prazo, vem marcado **Encerrar o plano da empresa agora**; passados os 7 dias, vem desmarcado e o aviso lembra que, pelos Termos, não há reembolso do período contratado, salvo falha do serviço ou obrigação legal (a decisão é sua).
- **O que acontece:** o servidor (função `cobranca-estorno`, só quem opera a plataforma) devolve o **valor inteiro** no Mercado Pago (cartão, Pix ou saldo voltam ao cliente) e, só se o Mercado Pago aceitar, a cobrança vira **Devolvida**. Se o Mercado Pago recusar, nada muda aqui e o motivo aparece numa faixa vermelha.
- **Encerrar o plano:** a empresa passa a **somente leitura** na hora; **nada é apagado** e os números de vagas ficam guardados. Só encerra se o plano em vigor é o do pedido devolvido (devolver um pedido antigo não derruba um plano novo).
- **Devolução parcial:** não existe aqui. Para devolver parte do valor, use o painel do Mercado Pago (o aviso chega e deixa uma pendência para você).
- **Já devolvido no Mercado Pago:** se o aviso do Mercado Pago chegou antes, a cobrança já fica "Devolvida" com uma pendência; devolver pelo painel de novo não repete a devolução, só confere e resolve a pendência.
- **Auditoria:** cada devolução entra em **Auditoria** ("Devolveu um pagamento": plano, valor e se o plano foi encerrado), em nome de quem operou. Repetir o clique não duplica nem devolve de novo (chave de idempotência por pagamento).
- **Ordem para publicar:** código (tolerante: sem a migração 51 o botão mostra "A devolução pelo painel ainda não está ativa…") → aplicar a migração 51 → publicar a função `cobranca-estorno` (com "Verify JWT" LIGADO).
- **Testes:** bloco 54 do `rls.test.sql`, Vitest `cobranca` (decisão de devolver), roteiro e2e `devolucao`.

## Nota fiscal de serviço pelo eNotas Emissor (fase D5)

Depois de cada pagamento aprovado o sistema envia a venda ao **eNotas Emissor** (a conta que a NTEC já usa; plano Business ou superior, que libera a **API de Vendas**) e o eNotas emite a **NFS-e**. Referência da API: `https://app.enotas.com.br/swagger` (precisa de login). Base: `https://app.enotas.com.br/api`; autenticação `Authorization: Basic <API Key>`.

- **Dados de quem recebe a nota:** na **Nova cobrança**, o bloco **Dados para a nota fiscal** (nome ou razão social, CPF ou CNPJ, e-mail e endereço). O CPF/CNPJ é conferido (inclusive o **CNPJ alfanumérico**, em vigor desde julho de 2026). Pode deixar em branco e informar depois, na cobrança paga, em **Informar dados para a nota**. Os dados ficam só na cobrança (`pedidos.comprador`); a auditoria registra que foram informados, **nunca o conteúdo**. Depois que a nota é emitida, os dados não mudam.
- **Envio automático:** o aviso do Mercado Pago salva o pagamento e o plano **primeiro** e só então envia a venda (função `nota-fiscal`, `POST /vendas`, com `quandoEmitirNFe` = na venda e `enviarNFeCliente` ligado: o eNotas manda o PDF ao e-mail do comprador). Se faltar configuração, faltar o dado do comprador ou o eNotas falhar, **o pagamento segue valendo**: a cobrança mostra o motivo e o botão **Emitir nota fiscal** / **Tentar de novo**. Não emite duas vezes: o `idExterno` `fcapex-<cobrança>` é único e o eNotas trata o mesmo `idExterno` como a mesma venda.
- **Resultado da prefeitura:** a API de Vendas **não tem webhook**. Logo depois do envio a função consulta a venda (`GET /vendas/{id}`) duas vezes; se a prefeitura ainda não respondeu, a nota fica "aguardando a prefeitura" e o botão **Atualizar** da cobrança consulta de novo. Com número da prefeitura a nota vira **Autorizada** (número, PDF e XML aparecem); sem número e com motivo, **Negada** (o motivo aparece). A função nunca afirma "autorizada" sem o número.
- **Cancelar a nota:** botão **Cancelar nota** (com confirmação) na cobrança com nota autorizada (`POST /vendas/{id}/cancelar`, que cancela a venda e a nota). Ao **devolver um pagamento**, a caixa **Cancelar também a nota fiscal** vem marcada. O prazo e as regras de cancelamento dependem do município.
- **Não existe teste:** o eNotas Emissor não tem ambiente de homologação. **Toda nota enviada é real.** Por isso a função só envia com `ENOTAS_AMBIENTE` = `producao`; sem isso responde "não configurada" e não manda nada. O teste de verdade é uma venda de **R$ 1,00**, emitida e depois cancelada.
- **Auditoria:** **Pediu uma nota fiscal** (só quando o operador clica), **Cancelou uma nota fiscal** e **Informou os dados da nota fiscal**.

### Segredos da nota (Supabase > Edge Functions > Secrets)

| Segredo | O que é |
|---|---|
| `ENOTAS_API_KEY` | Chave da API (eNotas > **API e Integração**). Gere uma nova e **nunca cole a chave em conversa, e-mail ou imagem**. |
| `ENOTAS_AMBIENTE` | Precisa ser `producao` (a chave de segurança descrita acima). |
| `ENOTAS_ISS_ALIQUOTA` | Opcional: alíquota de ISS em % (ex.: `2`). Sem ela vale a do cadastro da empresa no eNotas. **Defina com o contador.** |
| `ENOTAS_DESCRICAO_PREFIXO` | Opcional: início do texto do serviço na nota. Padrão: "Licenciamento de uso do software FCapEx". |
| `ENOTAS_SERVICO_EXTRA` | Opcional: JSON com campos a mais da venda (ex.: `municipioPrestacao`, retenções `porcentagemIr`…, campos da reforma tributária), sem mexer no código. |
| `ENOTAS_PRODUTO_EXTRA` | Opcional: JSON com campos a mais do **produto** (o serviço) da venda, como `codigoTributacaoMunicipal` (`{valor, descricao}`), `codigoTributacaoNacional` (`{code, description}`) e `aliquotaIss`. Alternativa: cadastrar o produto no eNotas com o código externo `fcapex-licenca`. **Os códigos vêm do contador.** |
| `ENOTAS_API_BASE` | Opcional. Só para testes; o padrão é `https://app.enotas.com.br/api`. |

A venda **não envia o tipo da nota**: o produto da venda do eNotas Emissor só aceita nome, código externo, valor, dias de garantia e tags (o campo `tipoNFe` fazia o eNotas recusar com erro 500 "StringConverter cannot convert from System.Int64"). Que a nota é de serviço (NFS-e) vem do cadastro da empresa e do produto no eNotas. O item da lista de serviços (LC 116), o código de tributação do município/nacional e a alíquota ficam no **produto** (cadastro no eNotas ou `ENOTAS_PRODUTO_EXTRA`); o CNAE e o regime, no cadastro da empresa no eNotas.

Sem `ENOTAS_API_KEY` e `ENOTAS_AMBIENTE=producao`, a função responde "Nota fiscal ainda não configurada" e nada é enviado.

### Como colocar no ar

1. **Código:** é tolerante. Sem a migração 52 o bloco da nota nem aparece; sem as funções, os botões dizem "A nota fiscal ainda não está ativa…".
2. **Banco:** a migração 52 (`20261222000052_nota_fiscal.sql`) já está aplicada; esta adaptação **não tem migração nova**.
3. **Funções:** publicar a nova versão de `nota-fiscal` (com **Verify JWT LIGADO**). A `nota-webhook` (Gateway) deixou de existir no código (removida em 29/12/2026) e não precisa ser publicada.
4. **Segredos:** cadastrar os `ENOTAS_*` acima, você mesmo no painel do Supabase.
5. **Teste real (R$ 1,00):** gere uma cobrança de R$ 1,00 com dados de comprador e pague; confira "aguardando a prefeitura", clique **Atualizar** até a nota ficar **Autorizada** com PDF, e cancele a nota (feito em 01/01/2027; veja o que o teste mostrou logo abaixo).

### O que o primeiro teste real mostrou (01/01/2027)

Venda de R$ 1,00 paga por Pix, com dados do comprador: a nota saiu **autorizada pela prefeitura** (número, código de verificação e XML) e foi **cancelada** em seguida pelo **Devolver pagamento** (o eNotas aceitou o cancelamento na hora).

- **Erro 500 "StringConverter cannot convert from System.Int64":** causado por `produto.tipoNFe`. O produto da venda só aceita nome, `idExterno`, `valorTotal`, `diasGarantia` e `tags`; o campo deixou de ser enviado.
- **Significado dos números de `nfe.situacao`:** não é preciso. A leitura usa o número da prefeitura (autorizada) e o motivo (negada); a tabela `SITUACOES_NFE` fica vazia.
- **PDF:** o eNotas não devolveu o link do PDF em um nome de campo conhecido (manda o PDF por e-mail ao comprador). A leitura aceita qualquer campo com "pdf" ou "danfe" (e "xml") no nome, desde que o valor seja um link seguro.
- **Código IBGE da cidade do comprador:** não foi preciso; o eNotas aceitou só com o estado.
- **Cancelamento:** responde na hora; a nota vira "cancelada" aqui quando o eNotas responde "ok". Conferido pelo responsável em 01/01/2027: a nota de teste consta como cancelada no painel do eNotas.
- **Para o contador:** conferir no XML/PDF da nota o item de serviço, o CNAE e a alíquota de ISS; só se ele pedir, cadastrar os códigos de tributação em `ENOTAS_PRODUTO_EXTRA`.

### Limites conhecidos

- Os dados do comprador são digitados pelo operador; o autoatendimento (cliente contratando sozinho) ainda não os pede.
- A nota do cliente não aparece na página dele; o eNotas já envia o PDF por e-mail ao comprador.
- A nota é um registro fiscal: não é apagada junto com a empresa (como as cobranças).
- Testes: bloco 55 do `rls.test.sql`, Vitest `notaFiscal.test.ts` (corpo da venda, configuração, leitura da resposta, CPF/CNPJ) e roteiro e2e `notafiscal`, com um eNotas Emissor de mentira (`e2e/enotas-falso.cjs`).

## Renovação no cartão: automática ou mensal (fases D3 e D3b)

No diálogo **Cobrança** da empresa existe **um só formulário**. O operador escolhe o **plano** (Individual, só pessoa física: 1 projeto, 12 meses, 4 usuários; ou Empresa) e a **renovação**. Não existe mais "pagamento único": toda cobrança nasce com uma das duas renovações abaixo. O cliente não vê nada de novo na página Plano.

| Renovação | O que o cliente recebe | Primeira cobrança do cartão | Valores sugeridos |
|---|---|---|---|
| **Automática** | **2 links**: (1) o **primeiro ano**, pago como sempre (cartão em até 12x, Pix ou boleto); (2) o link em que **cadastra o cartão**. | No **fim do primeiro ano**, e a cada 12 meses depois, até cancelar. É sempre **à vista** (o Mercado Pago não parcela cobrança recorrente). | Individual R$ 1.490,00 por ano; Empresa: 10 meses de (R$ 350 por usuário padrão + R$ 650 por premium), mínimo 10 usuários |
| **Mensal** | Só o link em que **cadastra o cartão**; não há primeiro ano por link nem parcelas. | No **fim do plano em vigor**; sem plano em vigor, ao confirmar o cartão. Depois, todo mês. | Individual **R$ 169,90** por mês; Empresa R$ 350/R$ 650 por usuário, por mês |

A tela mostra um **aviso claro** (quantos links, quando o cartão é cobrado, que a renovação é à vista e que continua até cancelar) e, depois de gerar, uma **mensagem pronta para enviar ao cliente** com os links, os valores, a data e o e-mail da conta do Mercado Pago (botão "Copiar mensagem para o cliente"). Explique sempre ao cliente que a renovação é automática e como cancelar (avisar a nossa equipe).

### Como funciona

1. **Criar:** escolha plano e renovação, confira o valor (sugerido pela tabela; dá para ajustar), informe o **e-mail da conta do Mercado Pago de quem vai pagar** (precisa ser o da conta do cliente: com outro e-mail o Mercado Pago recusa) e, se quiser, os dados da nota fiscal. Gerar cria, na ordem: a renovação (as conferências falham antes de existir qualquer cobrança), o pedido do primeiro ano (só na automática) e os links. Se o pedido do primeiro ano falhar, a renovação recém-criada é desfeita.
2. **Cartão:** o cliente abre o link, entra na conta do Mercado Pago e confirma o cartão; o aviso `subscription_preapproval` muda a renovação para **ativa**. O pedido que ninguém confirma é cancelado pelo Mercado Pago depois de 3 meses.
3. **A cada cobrança:** o Mercado Pago cobra e avisa (`subscription_authorized_payment`). A função `cobranca-webhook` consulta a cobrança e o pagamento na API, e o banco cria um **pedido normal** (aparece em "Cobranças desta empresa"): o plano soma 12 meses (automática) ou 1 mês (mensal), a nota fiscal sai sozinha (se os dados do comprador estiverem na renovação) e a devolução funciona como em qualquer pagamento.
4. **Cobrança recusada:** não cria pedido nem estende o plano; o painel mostra "Atenção: …". O Mercado Pago tenta de novo e pode pausar (aparece "Assinatura pausada"); o cliente atualiza o cartão no Mercado Pago.
5. **Cancelar:** botão **Cancelar renovação** (com confirmação). O Mercado Pago deixa de cobrar e o plano já pago vale até o fim do período, sem devolução por aqui. Cancelada é definitivo. Se o Mercado Pago já tiver cancelado a assinatura por conta própria (acontece depois de recusar o cartão), o cancelamento pelo painel também funciona e deixa "cancelada" aqui. Só existe **uma renovação em andamento por empresa**; com uma em andamento o formulário some até ela ser cancelada.
5b. **Atualizar situação:** botão ao lado de "Cancelar renovação" (aparece quando a assinatura já existe no Mercado Pago, isto é, depois de gerar o link, e não está cancelada). Pergunta ao Mercado Pago **na hora** qual é a situação da renovação e a registra, pela mesma regra do aviso automático. Serve quando o aviso `subscription_preapproval` não chega (aconteceu no primeiro teste real). **Só atualiza a situação** (aguardando, ativa, pausada, cancelada): não renova o plano nem emite nota; as cobranças aprovadas continuam entrando só pelo aviso de pagamento (`subscription_authorized_payment`). Se o Mercado Pago ainda mostrar "pendente" e aqui a renovação já estiver ativa, nada é alterado. Exige a função `assinatura` publicada na versão com a ação `atualizar`; com a versão antiga a tela avisa que ainda não está disponível.
6. **Valor diferente:** o valor combinado é decidido no banco. Se o Mercado Pago cobrar outro valor, nada é aplicado: aparece uma pendência ("Já resolvi" depois de conferir).
7. **Atenção (automática):** se o cliente **nunca pagar o primeiro ano** mas já tiver posto o cartão, a renovação ficaria cobrando no fim do primeiro ano mesmo assim. Se o primeiro ano não for pago, **cancele a renovação**. Também não dá para criar renovação de um plano com o outro plano pago em vigor, nem com a primeira cobrança a mais de 800 dias (a tela avisa: desmarque "somar ao plano atual").

### Como colocar no ar

1. **Código:** é tolerante. Num banco sem a migração 54 o painel mostra um aviso e só oferece o link avulso do primeiro ano (sem renovação).
2. **Banco:** aplicar a migração 54 (`20261227000054_renovacao_individual_e_anual.sql`; antes dela, a 53). Ela mantém as assinaturas antigas (viram Empresa mensal) e os pedidos antigos.
3. **Funções:** publicar a nova versão de `assinatura` (**Verify JWT LIGADO**; manda frequência 12 meses e a data da primeira cobrança). `cobranca-webhook` **não precisa** de nova versão.
4. **Mercado Pago > Suas integrações > a aplicação do FCapEx > Webhooks:** além de **Pagamentos**, ative o evento **Planos e assinaturas** (a mesma URL do `cobranca-webhook`).
5. **A conta vendedora** precisa ter a identidade verificada.
6. **Teste de verdade:** as Assinaturas **não têm credenciais de teste**. Use as de produção, crie uma renovação mensal pequena para uma empresa de teste, com uma conta de comprador diferente da vendedora, confirme o cartão, veja o primeiro aviso, cancele e confirme que o Mercado Pago deixou a renovação "cancelada".

### Limites conhecidos

- Só o operador cria renovação (o autoatendimento não cria).
- Os **Termos de Uso** ainda não têm a cláusula de renovação automática (cobrança recorrente, como cancelar, aviso de reajuste): decidir o texto antes da primeira venda.
- Reajuste de preço: crie outra renovação (a antiga fica cancelada); o painel não altera o valor de uma ativa.
- Dados novos guardados: e-mail da conta do Mercado Pago do pagador (e os dados da nota); ver `docs/juridico/pacote-advogado/03-mapa-de-dados.md`.
- Testes: blocos 56 e 57 do `rls.test.sql`, Vitest `assinatura.test.ts` e roteiros e2e `assinatura` (Empresa mensal), `renovacao` (Individual automática e mensal) e `cobranca`, com o Mercado Pago de mentira (`e2e/mercadopago-falso.cjs`).

## Ir para produção (cobrar de verdade)

Hoje os segredos do Mercado Pago são os de TESTE. Para cobrar de verdade:

1. **Mercado Pago > Suas integrações > a aplicação do FCapEx:** ative as **credenciais de produção** (siga a tela; a conta de vendedor precisa estar ativa) e copie o **Access Token de produção**.
2. **Webhooks > Configurar notificações > URL modo produção:** `https://hpfgedihdftlosjyftkk.supabase.co/functions/v1/cobranca-webhook`, evento **Pagamentos**. Salve e revele a **chave secreta** (assinatura). Não misture credenciais de teste e de produção.
3. **Supabase > Edge Functions > Secrets:** troque `MP_ACCESS_TOKEN` e `MP_WEBHOOK_SECRET` pelos de produção. Nunca cole os valores em chat, e-mail ou código.
4. **Cobrança real pequena:** no painel, gere uma cobrança de R$ 5,00 a R$ 10,00 numa empresa de teste (o operador pode ajustar o valor), pague com cartão ou Pix e confira: cobrança "Paga", contrato aplicado, um único pagamento. Depois devolva o valor pelo botão **Devolver pagamento** do painel (fase D4) ou pelo painel do Mercado Pago (o aviso de devolução chega ao FCapEx e deixa uma pendência para o operador).
5. **Só então** decida ligar o autoatendimento (`update public.plataforma_config set valor = 'ligado' where chave = 'autoatendimento_cobranca';`).

Pendências antes de vender em escala: colocar a nota fiscal no ar (seção acima; depende dos dados do contador) e, se for usar a assinatura mensal automática (D3), a cláusula de renovação automática nos Termos.
