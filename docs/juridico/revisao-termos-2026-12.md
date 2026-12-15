# Revisão dos Termos de Uso e da Política de Privacidade (versão de 11/12/2026)

> **Aviso.** Esta é uma análise de apoio feita por uma IA, comparando o texto com o que o sistema faz de verdade e com a legislação brasileira que costuma se aplicar a esse tipo de serviço (LGPD, Código de Defesa do Consumidor, Marco Civil da Internet, resoluções da ANPD). **Não é parecer jurídico.** As citações de lei e de resolução devem ser conferidas por advogado, de preferência com experiência em LGPD e contratos de software, antes de qualquer decisão. Nada neste arquivo foi aplicado ao texto publicado.

Arquivos analisados: `src/telas/Legal.tsx` (texto) e `src/dominio/legal.ts` (dados do responsável e versão).

---

## 0. Andamento (14/12/2026): decisões do dono e o que já foi aplicado no código (local, ainda não publicado)

| Tema | Decisão | Situação |
|---|---|---|
| Avisos 30, 7 e 1 dia (A2) | Já configurados e em produção; o texto está certo no caso normal | Redação ajustada: "se o prazo for combinado com menos antecedência, avisamos nos marcos que restarem" e aviso vai aos administradores |
| Novo aceite a cada mudança (A6) | Obrigatório | Feito: tela "Atualizamos os Termos de Uso" com resumo do que mudou; vale também para convidados |
| Pessoa física no Individual (B1) | Pode comprar | Feito: Termos §3 e §4, com desistência de 7 dias (CDC art. 49); FAQ |
| Responsabilidade (B2/B8) | FCapEx é só sistema; dados e resultados são do usuário | Feito: Termos §6 e §10; Política §1 (controlador x operador) |
| Marco Civil art. 15 (B3) | Aplicar | Feito, e foi preciso construir: a produção **não guardava** IP e hora (tabela de auditoria vazia). Criado registro próprio por 6 meses (migração 36 + função `registrar-acesso` + limpeza) |
| Cláusulas novas (B8) | Avançar | Feito: capacidade e idade (§2), suspensão e encerramento (§8), suporte e disponibilidade (§9), confidencialidade (§11), licença de uso (§12), incidentes (§13), proteção de dados (§14), nota fiscal (§4) |
| Pedidos de contato do site (B3) | Guardar **30 dias** e excluir | Texto da Política §6 ajustado; migração 37 (`limpar_contatos_comerciais`) + cron diário; guia `docs/operacao/retencao-de-contatos.md` (15/12) |
| Encarregado (B4) | Pessoa designada pela NTEC | Texto ajustado ("pessoa designada pela NTEC…"); falta pôr o nome quando for designada (a ANPD pede divulgar a identidade) |
| Backups (A1) | Sem decisão | A promessa de "cópias de segurança periódicas" foi **retirada** do texto até haver backup real |

Ainda dependem de decisão ou de advogado: plano Pro do Supabase (backups), nome do encarregado, prazo do plano Grátis inativo (o dos contatos do site está decidido: 30 dias), DPA, regras de reembolso além dos 7 dias, transferência internacional (cláusulas-padrão da ANPD), texto final de nota fiscal (depende da resposta do contador) e a revisão final por advogado.

---

## 1. O que foi conferido contra o sistema

| Afirmação do texto | Situação |
|---|---|
| Servidores nos EUA, região Leste (Ohio) | **Confere.** Projeto Supabase em `us-east-2` (Ohio). |
| "Não usamos cookies, análise de visitas nem rastreadores de terceiros" | **Confere nas páginas públicas.** Medido no site em produção: só o próprio domínio, nenhum cookie, nenhum armazenamento local. (As conexões ao PostHog vistas nos testes vêm do ambiente de teste, não do site.) Dentro do sistema, depois do login, só há o Supabase e, se configurado, o Sentry. |
| Sentry recebe só dados técnicos, sem e-mail | O código só liga o Sentry se existir `VITE_SENTRY_DSN`. **Falta confirmar se está configurado em produção.** Se não estiver, a lista de prestadores cita um serviço que não é usado (inofensivo, mas impreciso). |
| Senha criptografada | Confere (Supabase Auth). |
| Individual: 1 projeto, até 4 pessoas, uma por papel | Confere com `limites_plano`. |
| Responder pedidos de titulares em até 15 dias | Compatível com a LGPD (art. 19, II); é um compromisso operacional: alguém precisa ler a caixa `privacidade@`. |
| Aceite dos Termos registrado por conta | Confere, **só no cadastro** (`termos_versao` e `termos_aceito_em` nos metadados). Não há novo aceite quando o texto muda. |
| "Fazemos cópias de segurança periódicas" (Termos §8; Política §5 e §6) | **NÃO confere de forma garantida.** Ver achado A1. |
| "Avisamos por e-mail 30, 7 e 1 dia antes" (Termos §5) | **Confere só em parte.** Ver achado A2. |
| "Você pode baixar tudo em Excel a qualquer momento" (Termos §5) | **Confere só em parte.** Ver achado A3. |
| Renovação automática do plano Empresa e "provedor de pagamento" (Termos §3 e §4) | **Ainda não existe** no sistema. Ver achado A4. |

---

## 2. Achados

### A. O texto diz algo que o sistema (ainda) não faz — corrigir primeiro

**A1. Backups (o mais sério).** A organização do Supabase está no plano **Free**. Esse plano **não inclui backups automáticos** (backups diários com retenção de 7 dias começam no plano Pro) e ainda pausa projetos inativos. Os Termos §8 e a Política §5 prometem "cópias de segurança periódicas", e a §6 fala em "cópias de segurança até o fim do ciclo de rotação". Para um serviço pago, isso é risco contratual e de imagem se houver perda de dados.
*Escolha:* (a) migrar para o plano Pro do Supabase (backups diários, sem pausa) e então manter o texto, indicando o período ("mantemos cópias diárias por 7 dias"), ou (b) retirar a promessa até haver backup. **Recomendo (a)**, antes de vender o plano Individual ou Empresa.
Observação ligada à exclusão automática: o guia de operação recomenda "backup recente" antes de ligar `EXCLUSAO_AUTOMATICA`; sem backup, isso não é possível.

**A2. Avisos de exclusão (correção: estava exagerado).** Os e-mails estão configurados e em produção. Quando o fim do plano é definido com mais de 30 dias de antecedência (o caso normal), saem os três avisos. Só se o prazo for combinado com menos folga o sistema pula os marcos já passados. O texto promete "30, 7 e 1 dia antes".
*Redação sugerida (Termos §5):* "Antes de excluir qualquer dado por fim de plano, avisamos por e-mail os administradores da empresa, com até três avisos (30, 7 e 1 dia antes da data da exclusão, conforme o prazo que restar), e só excluímos depois de enviado ao menos um aviso."
*Também:* os avisos vão para o e-mail de cadastro dos **administradores**. Acrescentar no §2: "Mantenha o e-mail de cadastro atualizado: é para ele que enviamos os avisos do plano; aviso enviado ao e-mail cadastrado vale como comunicação."

**A3. "Baixar tudo em Excel".** Não existe uma exportação única da conta; o Excel é por Mapa, por revisão emitida, por estudo e pela Carteira.
*Redação sugerida:* "Você pode exportar em Excel cada Mapa de Preços, revisão emitida, estudo de viabilidade e a Carteira, a qualquer momento, inclusive durante o período de somente leitura." (Ou criar o recurso "exportar tudo", que também ajuda no direito de portabilidade da LGPD.)

**A4. Cobrança e renovação automática.** Ainda não há gateway; a contratação e a renovação são manuais (prazo `plano_fim` registrado à mão). O texto fala em renovação automática do plano Empresa e em provedor de pagamento. Enquanto não houver gateway, ou o texto diz como a contratação funciona hoje (proposta, pedido pelo contato, pagamento por boleto/PIX, nota fiscal) ou fica marcado como "quando disponível". Cláusula de renovação automática que o sistema não cumpre gera expectativa e atrito.

**A5. O que a exclusão leva.** O texto fala em "dados", mas a exclusão automática apaga também **os arquivos da Biblioteca e as contas de acesso** das pessoas que ficarem sem nenhuma empresa. Dizer isso na Política §6 e nos Termos §5.
*Redação sugerida:* "A exclusão alcança os projetos, Mapas, estudos, arquivos da Biblioteca e as contas de acesso das pessoas da empresa que não pertençam a outra empresa. Cópias de segurança são sobrescritas no ciclo de rotação de [N] dias."

**A6. Mudança de versão sem novo aceite.** O Termos §11 diz que continuar usando = concordar. Para mudanças relevantes (preço, limites, responsabilidade, privacidade), o mais seguro é registrar **novo aceite** no próximo login (o sistema já grava a versão aceita por conta). Hoje isso não existe; é um recurso a construir.

**A7. Sentry.** Confirmar se está ativo em produção (ver tabela acima) e alinhar a lista.

### B. Lacunas e riscos jurídicos

**B1. Consumidor × empresa (CDC).** O texto mistura os dois mundos (cita "direitos do consumidor, quando aplicável"). O plano **Individual** pode ser comprado por pessoa física, que tende a ser tratada como consumidor. Nesse caso, em contratação a distância, vale o **direito de arrependimento de 7 dias** (CDC, art. 49) com devolução do valor, e o texto atual não o menciona. Decisão necessária: o serviço é vendido só para empresas (e isso fica dito, com exigência de CNPJ) ou também para pessoas físicas? E qual a política de reembolso/cancelamento?
*Redação sugerida (se houver pessoa física):* "Se você contratar como pessoa física pela internet, pode desistir em até 7 dias corridos da contratação, com devolução integral do valor pago, escrevendo para [e-mail]."

**B2. Controlador e operador (LGPD).** A Política trata o FCapEx como único "responsável". Na prática são dois papéis: **controlador** dos dados de cadastro, contato e uso; e **operador** do conteúdo que a empresa cliente cadastra (clientes, nomes de contatos, arquivos), em que o controlador é a empresa cliente. Recomendado: (i) separar os dois papéis na Política §1; (ii) incluir nos Termos uma cláusula de tratamento de dados como operador (só trata conforme as instruções do cliente, confidencialidade, medidas de segurança, auxílio em pedidos de titulares, devolução/exclusão ao fim do contrato, notificação de incidente ao cliente em prazo definido); (iii) estar pronto para oferecer um **acordo de tratamento de dados (DPA)** a clientes corporativos, que costumam exigir; (iv) publicar a lista de suboperadores (Supabase, Vercel, Resend, Sentry, gateway).

**B3. Prazos de guarda concretos.** O art. 9º da LGPD pede forma e **duração** do tratamento; hoje há expressões vagas ("pelo tempo necessário"). Sugestões a validar com advogado:
- **Registros de acesso à aplicação** (IP e hora): o Marco Civil (art. 15) obriga o provedor de aplicações constituído como pessoa jurídica a guardá-los por **6 meses**. Confirmar se a prática do Supabase/Vercel cumpre e escrever o prazo.
- **Pedidos de contato do site:** hoje ficam sem prazo e sem rotina de limpeza (tabela `contatos_comerciais`). Definir (ex.: 12 meses após o último contato, se não virar cliente) e criar a rotina.
- **Dados fiscais** (notas): prazo legal (em geral 5 anos).
- **Backups:** dizer o período real (ver A1).
- **Plano Grátis inativo:** não há regra. Definir (ex.: aviso e exclusão após [N] meses sem acesso) ou dizer que os dados ficam enquanto a conta existir.

**B4. Encarregado (DPO).** O cadastro usa "Equipe de Privacidade da NTEC …" e o próprio código comenta "confirmar na revisão jurídica". As normas da ANPD pedem divulgar a identidade e o contato do encarregado; ele pode ser pessoa física ou jurídica, e "uma equipe" é ambíguo. Alternativas: indicar uma pessoa (ou uma pessoa jurídica) nomeada, ou verificar o enquadramento como **agente de tratamento de pequeno porte**, que pode ser dispensado de nomear encarregado mas deve manter canal de comunicação. Decisão do advogado.

**B5. Transferência internacional.** A Política diz que exige "cláusulas contratuais e medidas adequadas". Hoje a ANPD exige o uso de **cláusulas-padrão** ou outro mecanismo previsto na regulamentação para transferir dados ao exterior (Res. CD/ANPD nº 19/2024, com prazo de adequação já vencido). Como os dados ficam nos EUA, conferir se os contratos/DPAs dos fornecedores (Supabase, Vercel, Resend, Sentry) incorporam esse mecanismo e escrever a base de forma precisa (art. 33 da LGPD).

**B6. Mudança dos Termos.** "Antecedência razoável" é vago. Sugestão: **30 dias** de aviso por e-mail para mudanças relevantes, com direito de **cancelar sem multa** e receber o proporcional se não concordar (planos pagos).

**B7. Limitação de responsabilidade (§9).** No plano Grátis, "valor pago nos 12 meses anteriores" é R$ 0, o que na prática exclui qualquer indenização; contra consumidor isso pode ser tido como abusivo (CDC, art. 51, I). Entre empresas tende a ser aceito. Sugestão: manter o teto para clientes empresariais e, se houver pessoa física, manter a ressalva legal já existente (ela está lá, o que ajuda).

**B8. Cláusulas que costumam faltar:**
- capacidade e idade (hoje só na Política): "O serviço é para pessoas maiores de 18 anos e empresas regularmente constituídas";
- responsabilidade do cliente sobre o conteúdo: garantir que tem direito de usar e inserir os dados (inclusive dados pessoais de terceiros);
- suspensão e rescisão pelo FCapEx: procedimento (aviso, prazo para corrigir, casos de suspensão imediata);
- suporte e disponibilidade: canais, horário e prazo de resposta (sem prometer SLA de 99,9% se não houver);
- confidencialidade das informações do cliente;
- licença de uso limitada, pessoal e intransferível do software;
- tratamento de sugestões/feedback do cliente;
- comunicação de incidente de segurança ao cliente (hoje só a ANPD e titulares aparecem).

**B9. Nota fiscal.** Está pendente a pergunta ao contador (CNAE/NFS-e). A Política cita "notas fiscais" como obrigação legal; o texto dos Termos deve dizer quando e como a nota é emitida.

**B10. Pontos que estão bons:** os direitos do titular listados (art. 18) e o canal; cookies e armazenamento local (correto e verificado); a lista de operadores e a menção à transferência internacional; ausência de venda de dados; o aviso de incidente à ANPD; foro de Divinópolis/MG com ressalva do foro do consumidor; a cláusula "seus dados continuam seus".

---

## 3. Decisões que dependem de você (negócio, não de código)

1. **Backups:** migrar o Supabase para o plano Pro? (recomendado antes de vender)
2. **Público:** só empresas (CNPJ) ou também pessoa física no Individual? Política de reembolso e prazo de arrependimento.
3. **Prazos de guarda:** contatos do site, plano Grátis inativo, logs de acesso, backups.
4. **Encarregado:** nomear uma pessoa/entidade ou verificar o enquadramento de pequeno porte.
5. **Cobrança:** quando o gateway entra? Até lá, como a contratação é descrita no texto?
6. **Novo aceite no login** quando os Termos mudarem de forma relevante: construir agora?
7. **DPA para clientes empresariais:** oferecer desde já?

## 4. Como aplicar depois das decisões

1. Ajustar `src/telas/Legal.tsx` com as redações acima (e `src/landing/conteudo.ts`, que repete perguntas frequentes sobre exclusão e plano Individual).
2. Trocar `VERSAO_TERMOS` em `src/dominio/legal.ts` (cada conta guarda a versão aceita).
3. Atualizar o manual (cap. 3 e 23) e o CONTEXTO.
4. Se aprovado, construir o novo aceite no login e a rotina de limpeza de contatos.
5. **Enviar a versão final a um advogado** antes da publicação; o banner "Versão preliminar, em revisão jurídica" hoje só aparece quando há campo pendente, e já não aparece, embora o texto ainda não tenha passado por revisão profissional.
