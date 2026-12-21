# Cobrança pelo Mercado Pago (fase D1)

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

- Banco: bloco 52 de `supabase/tests/rls.test.sql`.
- Regras puras (assinatura, leitura do pagamento, link): `src/dominio/cobranca.test.ts` e `precos.test.ts`.
- Ponta a ponta: `bash e2e/rodar.sh cobranca`, com um Mercado Pago de mentira (`e2e/mercadopago-falso.cjs`). Os segredos de teste são falsos e ficam em `[edge_runtime.secrets]` do `supabase/config.toml`, só para o ambiente local.
