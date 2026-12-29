# Mapa de dados pessoais do FCapEx

> **Confidencial: para o advogado e para a NTEC. Não enviar a clientes.** Descreve o que o sistema guarda **de verdade** (conferido nas tabelas do banco e nas rotinas em 23/12/2026; atualizado em 28/12/2026), para que a revisão jurídica parta do fato e não do texto da Política. Onde o texto publicado e a prática diferem, está marcado como **LACUNA**.

## 1. Como o serviço é montado

- **Quem opera:** NTEC Educação e Treinamentos Ltda (CNPJ 50.959.187/0001-23), Divinópolis/MG.
- **Aplicativo:** site e sistema na internet (React), hospedados na **Vercel**.
- **Banco, login e arquivos:** **Supabase**, projeto na região **São Paulo (Brasil)**, plano Pro. O banco foi migrado em 29/12/2026 do projeto antigo, que ficava na região Leste dos EUA (Ohio, plano gratuito); o projeto antigo fica pausado por cerca de 7 dias e depois é excluído.
- **E-mails do sistema:** **Resend** (confirmação de cadastro, convites, avisos de plano, chamados, contato).
- **Pagamentos:** **Mercado Pago** (Checkout Pro; cartão, Pix e boleto). O FCapEx **não** recebe nem guarda dados de cartão.
- **Monitoramento de erros:** **Sentry** só é ligado se existir a configuração no ambiente; **não confirmado** se está ativo em produção.
- **Quem são os clientes:** empresas (plano Empresa), empresas ou pessoas físicas (plano Individual) e qualquer pessoa no plano Grátis.

## 2. Papéis na LGPD (como a Política de Privacidade os descreve)

| Dado | Papel da NTEC | Papel do cliente |
|---|---|---|
| Conta, contato, cobrança, uso, acessos | **Controladora** | Titular (cada usuário) |
| Conteúdo cadastrado (projetos, Mapas, estudos, arquivos) | **Operadora** | **Controlador** |

## 3. Inventário

| # | Dado | Onde fica | Finalidade / base legal | Quanto tempo | Observações |
|---|---|---|---|---|---|
| 1 | **Conta de acesso**: e-mail e senha (guardada com criptografia, nunca em texto aberto) | Login do Supabase | Execução de contrato | Enquanto a conta existir; apagada ao excluir a empresa se a pessoa não estiver em outra empresa | Confirmação do e-mail no cadastro. |
| 2 | **Papel e vaga** do usuário na empresa (Administrador, Orçamentista, Gerência, Somente leitura; padrão ou premium; projetos liberados) | Banco | Execução de contrato | Enquanto a empresa existir | |
| 3 | **Aceite dos Termos**: versão e data | Metadados da conta | Prova do aceite | Enquanto a conta existir | **LACUNA possível:** não registra o IP nem o navegador no momento do aceite (o IP de cada acesso fica nos registros de acesso, item 4). Há novo aceite quando a versão dos Termos muda. |
| 4 | **Registros de acesso**: data e hora (UTC), IP e navegador (User-Agent truncado) | Tabela própria, gravada por função de servidor após o login | Marco Civil da Internet, art. 15 (obrigação legal) | **6 meses**, depois apagados por rotina diária automática | Guardados sob sigilo em ambiente controlado. |
| 5 | **Conteúdo do cliente**: clientes, projetos, Mapas de Preços, parâmetros, cronogramas, estudos, planilhas e **arquivos da Biblioteca** | Banco e armazenamento de arquivos do Supabase | Prestar o serviço (a NTEC como operadora) | Enquanto a empresa existir; exclusão conforme Termos §5 | O sistema **não tem campos próprios** de telefone, CPF, endereço ou e-mail de terceiros no conteúdo; o cadastro de cliente guarda só o nome. Dados pessoais de terceiros só entram se o usuário os digitar em texto livre ou em arquivos. |
| 6 | **Pedidos de contato e demonstração do site**: nome, e-mail, empresa, telefone, interesse, número de usuários, mensagem, data do aceite da privacidade, se o aviso por e-mail saiu | Banco | Procedimentos preliminares a contrato e consentimento | **30 dias**, depois excluídos por rotina diária | Geram aviso por e-mail à equipe comercial (Resend). |
| 7 | **Chamados de suporte**: empresa, usuário, e-mail, assunto, mensagem, status | Banco | Execução de contrato (suporte) | Enquanto a empresa existir; saem junto com ela | Cada chamado vai por e-mail à equipe; a resposta vai ao e-mail de quem abriu. |
| 8 | **Avisos de plano enviados**: empresa, tipo (fim do plano, exclusão, inatividade), marco (30/7/1 dias), data | Banco | Prova de que o aviso saiu antes da exclusão | Apagados junto com a empresa | Sem dado pessoal direto; o e-mail vai aos administradores. |
| 9 | **Histórico de exclusões**: nome da empresa, plano, datas e contagens (projetos, Mapas, usuários, arquivos) | Banco | Prova da exclusão | **Sem prazo definido** | Sem dados pessoais por desenho. |
| 10 | **Pedidos e pagamentos**: empresa, plano, valor, situação, identificador do pagamento no Mercado Pago, método e parcelas; **e, para a nota fiscal, os dados de quem paga: nome ou razão social, CPF ou CNPJ, e-mail e endereço completo**, digitados pelo operador (em produção; a emissão é automática depois de cada pagamento aprovado, mas nenhuma nota real foi emitida ainda: aguarda orientação do contador) | Banco | Execução de contrato; obrigação legal (fiscal) | **Sem prazo definido** (não são apagados com a empresa) | Não guarda dados de cartão (ficam no Mercado Pago). **LACUNA:** definir o prazo de guarda desses dados (a obrigação fiscal costuma exigir 5 anos para a nota; pedir parecer) e se a Política deve citar o eNotas. |
| 10-A | **Notas fiscais de serviço emitidas**: número, código de verificação, PDF e XML da nota, situação, motivo de recusa | Banco e **eNotas (eNotas Emissor)**, que transmite à prefeitura e envia o PDF por e-mail ao comprador | Obrigação legal (fiscal) | **Sem prazo definido** (a nota é registro fiscal: não é apagada com a empresa) | **Novo fornecedor/operador de dados:** o eNotas recebe nome, CPF/CNPJ, e-mail e endereço do comprador. **LACUNA:** incluir o eNotas na lista de suboperadores da Política e do DPA e confirmar onde ele armazena os dados (transferência internacional?). |
| 10-B | **Renovações automáticas no cartão** (anuais ou mensais; disponíveis, criadas pela equipe pelo painel): empresa, valor mensal, vagas, situação, datas, identificador da assinatura no Mercado Pago, **e-mail da conta do Mercado Pago de quem paga** e os dados do comprador para a nota (nome ou razão social, CPF ou CNPJ, e-mail, endereço) | Banco e **Mercado Pago** (que guarda o cartão e cobra; o FCapEx nunca vê o número do cartão) | Execução do contrato (cobrança recorrente) e obrigação legal (nota fiscal) | **Sem prazo definido** (registro financeiro e fiscal: não é apagado com a empresa; mesma regra dos pedidos) | O Mercado Pago já é suboperador dos pagamentos. Os Termos de 28/12/2026 já trazem a cláusula de renovação automática (§3, §4 e §5; ver pergunta 18 da carta). **LACUNA:** aviso de reajuste de preço. |
| 11 | **Registro de auditoria da equipe da NTEC sobre contas de clientes**: e-mail de quem agiu, ação, empresa, detalhes | Banco | Segurança e prestação de contas | **Sem prazo definido**; ninguém consegue alterar nem apagar pelo sistema | **LACUNA:** a Política não descreve este registro. Cobre só o que é feito pelo painel interno; acessos diretos ao banco (pelo painel do Supabase) **não** geram esse registro. |
| 12 | **E-mails enviados** (convites, avisos, confirmações, chamados) | Resend | Execução de contrato | Segundo a política do Resend [confirmar] | |
| 13 | **Registros técnicos** de infraestrutura (e de erros, se o Sentry estiver ativo) | Supabase, Vercel, Sentry | Segurança e correção de falhas (legítimo interesse) | Segundo a política de cada fornecedor [confirmar] | A Política diz que o Sentry não recebe e-mail nem conteúdo. |
| 14 | **Cópias de segurança** | Supabase | — | Backup diário automático do provedor (plano Pro, desde 29/12/2026); ficam acessíveis os últimos 7 dias | A restauração é do projeto inteiro (não por empresa) e a cópia não inclui os arquivos do armazenamento (Biblioteca). A Política vigente continua **sem prometer** backup (diz só "se existirem cópias…"); a redação final é pergunta ao advogado (DPA 11.3). |

## 4. Como a equipe da NTEC acessa os dados

- **Painel interno de operação:** usado para criar empresas, definir contrato (plano, vagas, prazo), congelar, excluir e restaurar empresas, atender chamados e gerar cobranças. Cada ação feita por ele entra no registro de auditoria (item 11).
- **Painel do Supabase (SQL):** acesso administrativo direto ao banco, por quem administra o projeto [confirmar quantas pessoas têm esse acesso]. **Não gera registro de auditoria próprio.**
- **Regra do produto:** o acesso da equipe às contas dos clientes é restrito a quem opera e não é apresentado na interface dos clientes. Os Termos (§11) dizem que "somente a nossa equipe e os prestadores listados" têm acesso.

## 5. Rotinas automáticas que apagam dados (todas diárias)

| Rotina | O que faz | Travas |
|---|---|---|
| Limpeza de registros de acesso | Apaga registros com mais de 6 meses | — |
| Limpeza de contatos do site | Apaga pedidos de contato com mais de 30 dias | — |
| Avisos de plano | Envia e-mails 30/7/1 dia antes do somente leitura e da exclusão; aviso de inatividade do plano Grátis aos 23 dias sem acesso | Só envia; registra o que enviou |
| Exclusão por fim de plano e por inatividade | **Manual**, decidida pelo operador na aba "Vencidas" do painel (plano terminado: renovar, mover para Excluídas ou apagar de vez). Apagar de vez leva a empresa e os arquivos da biblioteca; as contas de acesso (e-mails) das pessoas **não** são apagadas junto | Nada é apagado sozinho; apagar de vez exige digitar o nome da empresa; fica registrado (nome, datas, quantidades; sem dados pessoais) e na auditoria; irreversível. Os avisos por e-mail antes da data seguem automáticos. Um resumo diário por e-mail avisa o responsável quando há empresas aguardando decisão |

*Situação em 29/12/2026:* a exclusão automática foi **retirada** a pedido do responsável (nada é apagado sem a confirmação dele); as rotinas de aviso por e-mail seguem agendadas. Como a exclusão deixou de ocorrer nos prazos dos Termos, os dados de empresas com plano terminado podem ficar guardados por **mais tempo** que o descrito na seção 5 dos Termos e na seção 6 da Política, até a decisão do operador: **pedimos que o advogado confirme que essa retenção maior é aceitável** (LGPD, art. 15 e 16) ou indique o prazo máximo. Hoje não há empresa do plano Grátis ativa.

## 6. Atendimento aos direitos dos titulares

- Canal: privacidade@fcapex.com.br; resposta em até 15 dias (compromisso operacional; alguém precisa ler a caixa).
- **Não há portal de autoatendimento.** O Administrador da empresa edita, exclui e exporta (Excel, por Mapa, revisão, estudo e Carteira) pelo sistema; pedidos de titular à NTEC são atendidos à mão pela equipe.
- **Não existe** "exportar tudo" em um clique (relevante para portabilidade).

## 7. Transferência internacional

O banco de dados, o login e os arquivos ficam em servidores no **Brasil (São Paulo)**, mas alguns fornecedores (hospedagem do site, e-mails, monitoramento de erros) operam no exterior. A Política diz que são exigidas "cláusulas contratuais e medidas de segurança adequadas". **Não está confirmado** que os contratos com Supabase, Vercel, Resend e Sentry incorporam as cláusulas-padrão da ANPD (Res. CD/ANPD nº 19/2024). É a pendência jurídica mais importante para a revisão.

## 8. Limitações conhecidas de segurança e operação

- Backup: diário e automático do Supabase (plano Pro desde 29/12/2026), últimos 7 dias; restaura o projeto inteiro e não inclui os arquivos do armazenamento. Cópia própria fora do Supabase: [confirmar com o dono].
- Sem monitoramento nem plantão 24 h; suporte em dias úteis.
- Sem teste de invasão independente.
- Proteção contra senhas vazadas: **ligada** desde 29/12/2026 (o Supabase recusa senhas que constam em listas públicas de vazamentos, ao criar ou trocar a senha). Autenticação em dois fatores: [confirmar situação no painel do Supabase].
