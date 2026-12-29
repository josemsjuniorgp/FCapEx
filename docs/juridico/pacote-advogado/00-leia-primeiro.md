# Pacote para revisão jurídica — FCapEx

**Data:** 28/12/2026 (atualizado; versão inicial de 23/12/2026) · **Responsável:** NTEC Educação e Treinamentos Ltda (CNPJ 50.959.187/0001-23), Divinópolis/MG · **Confidencial.**

> Este pacote foi preparado com apoio de uma IA para que a revisão comece pelos fatos. **Nenhum dos textos foi revisado por advogado** e nenhuma citação de lei deste pacote foi conferida por profissional. A análise anterior (arquivo 05) também é de apoio, não é parecer.

## 1. O que é o FCapEx

Sistema na internet (SaaS) para engenharia de custos: monta **Mapas de Preços**, orçamentos de investimento (CapEx e OpEx), cronogramas e estudos de viabilidade. Os dados são técnicos e comerciais (preços, quantidades, premissas); dados pessoais aparecem só nas contas dos usuários e, eventualmente, em texto livre e arquivos que o cliente cadastrar. Os clientes são empresas e, no plano Individual, também pessoas físicas.

**Planos** (preços definidos pelo responsável; cobrança por Mercado Pago):

| Plano | Para quem | Condição |
|---|---|---|
| Grátis | Conhecer o sistema | Limites de uso; conta sem acesso por 30 dias é excluída, com aviso 7 dias antes |
| Individual | Só pessoa física, por projeto | R$ 1.990 por projeto, validade 12 meses, com renovação automática no cartão a cada 12 meses até o cliente cancelar; sem renovação, 3 meses em somente leitura e exclusão |
| Empresa | Empresas | R$ 350 por usuário padrão e R$ 650 por usuário premium, por mês (administrador não cobrado); no pagamento anual, 10 meses pagos de 12; mínimo de 10 usuários |

**Já em produção:** cadastro e uso, cobrança pelo Mercado Pago (links gerados pela equipe; autoatendimento do cliente construído e desligado), devolução de pagamento pelo painel (prazo de desistência de 7 dias), avisos por e-mail de fim de plano e exclusão **manual** pelo operador, com avisos (aba "Vencidas" no painel: nada é apagado sozinho), **renovação automática no cartão** (anual ou mensal, criada pela equipe pelo painel, pelo Mercado Pago) e **emissão integrada de nota fiscal de serviço** pelo eNotas (automática depois de cada pagamento aprovado; **nenhuma nota real foi emitida ainda**: a emissão aguarda a orientação do contador sobre CNAE e códigos). **Ainda não existe:** autoatendimento do cliente com os dados da nota (desligado).

## 2. O que pedimos ao advogado

1. Revisar os **Termos de Uso** (arquivo 01) e a **Política de Privacidade** (arquivo 02) contra a LGPD, o CDC, o Marco Civil e as resoluções da ANPD.
2. Revisar a **minuta de DPA** (arquivo 04), que complementa os Termos para clientes empresariais.
3. Responder às **perguntas da seção 4** abaixo.
4. Indicar o que **falta** (cláusulas, avisos, rotinas) para vender com segurança jurídica.

**Fora do escopo (para o contador):** tributação do serviço, NFS-e, ISS em Divinópolis/MG, enquadramento (CNAE) e reforma tributária.

## 3. Conteúdo do pacote

| Arquivo | O que é |
|---|---|
| `00-leia-primeiro` | Esta carta |
| `01-termos-de-uso-vigente` | Texto publicado (versão de 28/12/2026), com os dados da empresa |
| `02-politica-de-privacidade-vigente` | Texto publicado (mesma versão) |
| `03-mapa-de-dados` | O que o sistema guarda de fato, onde, por quanto tempo e quem acessa; lista as lacunas entre o texto e a prática |
| `04-minuta-dpa` | Minuta de Acordo de Tratamento de Dados, com notas ao advogado |
| `05-revisao-anterior` | Análise de apoio de 12/2026 e decisões do responsável já aplicadas |

## 4. Perguntas, por prioridade

**Alta (bloqueiam a venda ou a minuta):**

1. **Transferência internacional.** O banco, o login e os arquivos ficam no Brasil (Supabase, São Paulo, desde 29/12/2026; antes ficavam nos EUA, em Ohio), mas fornecedores como a hospedagem do site, o envio de e-mails e o monitoramento de erros operam no exterior. Qual mecanismo cobre a transferência (cláusulas-padrão da ANPD, Res. CD/ANPD nº 19/2024, ou outro)? Basta o DPA público de cada fornecedor (Vercel, Resend, Sentry e o Supabase, para o que ele ainda trate fora do Brasil) ou precisamos de instrumento próprio? *(DPA cláusula 9; mapa §7)*
2. **Consumidor × empresa.** O plano Individual pode ser comprado por pessoa física. Os Termos dão **7 dias de desistência** (CDC, art. 49) e dizem que, **depois disso, não há reembolso** do período contratado, salvo falha do serviço ou obrigação legal. Para pessoa física, a cláusula é válida? E a regra de que o **Excel só é liberado depois dos 7 dias** para quem compra como pessoa física, para que a desistência não ocorra depois do download? *(Termos §4)*
3. **Exclusão irreversível de dados.** O sistema exclui, sem como recuperar, (a) o plano Individual 3 meses após o fim, e (b) o plano Grátis sem acesso por 30 dias, sempre com aviso por e-mail 30/7/1 dia antes (Grátis: 7 dias antes). O aviso por e-mail ao endereço cadastrado, mais um lembrete diário no sistema, é suficiente? O prazo e a base legal (LGPD, art. 15 e 16) estão adequados? *(Termos §5; mapa §5)*
4. **Backups.** Desde 29/12/2026 o projeto está no plano Pro do Supabase, com backup diário automático (últimos 7 dias). Os textos públicos ainda **não prometem** backup (a Política só diz "se existirem cópias…"). Que redação usar, e o que é preciso dizer sobre o período de rotação (cerca de 7 dias)? *(DPA 11.3)*
5. **Aviso de incidente.** Termos §13 diz "sem demora" aos administradores. A minuta sugere 48 horas. É um prazo adequado para uma operação sem plantão 24 h? *(DPA cláusula 10)*

**Média:**

6. **Renovação automática e assinatura mensal.** A renovação automática no cartão já está disponível (ver pergunta 18, que detalha a cláusula atual dos Termos §3, §4 e §5). Antes de ampliar o uso, falta algo além do que a pergunta 18 cobre, em especial sobre reajuste de preço e aviso prévio da cobrança?
7. **Atraso de pagamento.** O texto diz que, passado o prazo do aviso, o acesso vira somente leitura e **nenhum dado é apagado por atraso**. Há risco nisso, ou convém acrescentar algo (juros, multa, prazo)?
8. **Limitação de responsabilidade** (§10): teto igual ao valor pago nos 12 meses anteriores. Vale para empresas? E para o plano Grátis (teto de R$ 0) e para consumidores (CDC, art. 51)? O teto deve valer para danos de proteção de dados ou ter um teto próprio no DPA?
9. **Encarregado (DPO).** Hoje o texto diz "pessoa designada pela NTEC" e o contato é privacidade@fcapex.com.br; o nome ainda não foi preenchido. A NTEC se enquadra como agente de tratamento de pequeno porte (dispensa de nomear encarregado, mantido o canal)? Se nomear, quem pode ser (pessoa física ou jurídica)?
10. **Aceite eletrônico.** Cada conta registra a versão dos Termos aceita e a data, e há novo aceite quando a versão muda. Esse registro basta como prova (não guarda o IP do momento do aceite)? Para clientes empresariais, o aceite do Administrador vincula a empresa? *(mapa item 3)*
11. **Registros de acesso (Marco Civil, art. 15).** A NTEC guarda data, hora (UTC), IP e navegador por 6 meses. A NTEC é "provedora de aplicações" obrigada ao art. 15? A forma de guarda e a redação da Política estão corretas?
12. **Papéis controlador/operador.** A separação feita na Política §1 e nos Termos §6 e §14 está correta? Há dados em que a NTEC é **cocontroladora**?

**Baixa / confirmar:**

13. **Dados de cobrança e fiscais.** A Política cita nome, CPF/CNPJ e endereço "informados na compra". O sistema passou a guardá-los (digitados pelo operador) para emitir a nota fiscal pelo **eNotas (eNotas Emissor)**, um fornecedor que recebe esses dados. Qual prazo de guarda, o eNotas entra na lista de suboperadores e há transferência internacional? *(mapa itens 10 e 10-A)*
14. **Prazos de guarda sem definição:** histórico de exclusões, pedidos e pagamentos, registro de auditoria interno. Qual prazo adotar e como dizer na Política? *(mapa itens 9–11)*
15. **Auditoria interna da equipe.** A Política não descreve o registro das ações da equipe da NTEC sobre contas de clientes nem o acesso direto ao banco. Deve descrever?
16. **Foro:** Divinópolis/MG, com ressalva do foro do consumidor. Adequado?
17. **Confidencialidade e acesso da equipe** (Termos §11): a redação cobre o acesso técnico da equipe para suporte e operação?
18. **Renovação automática no cartão** (Termos §3, §4 e §5; versão de 28/12/2026). Individual (só pessoa física, R$ 1.990 por 12 meses, ou R$ 169,90 por mês) e Empresa: o primeiro período é pago por link (cartão em até 12x, Pix ou boleto) e a renovação é cobrada à vista no cartão, no fim do período e a cada 12 meses (ou todo mês), até o cliente cancelar. A informação prévia (plano, valor, periodicidade, data da primeira cobrança) está clara e suficiente (CDC, arts. 6º, III, e 31; Decreto 7.962/2013, art. 2º)? O cancelamento hoje é pedido por e-mail e feito pela equipe: basta, ou o cliente precisa de um caminho próprio (Decreto 11.034/2022, art. 17, para serviços de atendimento ao consumidor)? Vale oferecer o direito de desistência de 7 dias também sobre a renovação cobrada? Devolução de cobrança indevida e a regra de cartão recusado estão bem redigidas? *(Termos §4)*

## 5. Decisões do responsável já tomadas (não precisam ser reabertas, mas podem ser questionadas)

- Novo aceite dos Termos a cada mudança relevante (tela com resumo do que mudou): **feito**.
- Pessoa física pode comprar o Individual, com desistência de 7 dias: **feito**.
- FCapEx é um **sistema**: dados e resultados são de responsabilidade de quem os cadastra e usa: **feito** (Termos §6 e §10).
- Registro de acesso por 6 meses; pedidos de contato do site por 30 dias: **feito**.
- Reembolso depois dos 7 dias: não há, salvo falha do serviço ou obrigação legal: **aplicado ao texto**.
- Conta Grátis sem acesso por 30 dias é excluída, com aviso 7 dias antes: **aplicado e rodando**.
- Backups: o plano Pro tem backup diário (7 dias), mas a promessa segue **fora** do texto público até o advogado orientar a redação.
- Encarregado: pessoa designada pela NTEC (nome pendente).

## 6. Como o sistema registra e prova as coisas

- **Aceite dos Termos:** versão e data nos metadados da conta; nova tela de aceite se a versão mudar (vale também para convidados).
- **Avisos por e-mail:** cada envio fica registrado (empresa, tipo, marco, data); nenhuma exclusão por fim de plano é automática: o operador decide empresa por empresa (renovar, mover para Excluídas ou apagar de vez, esta última com o nome da empresa digitado).
- **Pagamentos:** o aviso do Mercado Pago é conferido por assinatura e consultado na API antes de qualquer efeito; cada pagamento é registrado uma única vez.
- **Devoluções:** pelo painel, com registro de quem devolveu, valor e se o plano foi encerrado.
- **Ações da equipe:** registro de auditoria que ninguém altera pelo sistema.
