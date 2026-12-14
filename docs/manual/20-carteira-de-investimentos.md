# 20. Carteira de Investimentos

**Para que serve:** comparar os estudos de **todos os projetos** da empresa, **ordenar por índice de lucratividade** e ver **o que cabe no orçamento** de cada ano. É a tela para decidir **quais projetos fazer** quando o dinheiro não dá para todos.
**Quem faz:** **Administrador** e **Gerência** veem o menu **Carteira de Investimentos**. Só o **Administrador** altera orçamento, taxa e decisões. **Orçamentista** e **Somente leitura** não têm este menu.
**Quanto tempo leva:** 30 minutos para a primeira leitura, depois 10 minutos a cada ciclo de orçamento.
**Antes de começar:** estudos prontos nos projetos ([capítulos 15 a 19](15-criar-o-estudo.md)), de preferência **vinculados ao Cronograma** e com a **data de partida** preenchida ([capítulo 14](14-cronograma.md)). Saber o **orçamento disponível** de cada ano.
**Depois deste capítulo:** você informa o orçamento por ano, lê o ranking e a situação de cada estudo, usa a sugestão **"Existe uma combinação melhor"**, força ou exclui estudos e compara todos a uma **taxa única**.

> O exemplo junta a **Planta de Britagem** (duas alternativas) a **três projetos fictícios**: *Pátio de estocagem*, *Peneiramento* (duas alternativas) e *Despoeiramento*, todos com a obra começando em 01/01/2027. Os números foram conferidos por teste automático.
>
> **⚠️ Projetos e orçamentos fictícios.** Os valores dos três projetos (CapEx de R$ 5 a 16 mi, receitas de R$ 0,6 a 4,9 mi por ano) e os orçamentos de **R$ 12 mi** e **R$ 8 mi** são **inventados** para ilustrar as regras. A decisão real exige as premissas reais de cada estudo e a validação da diretoria.

---

## 1. A ideia: IL e orçamento por ano

Quando o dinheiro não dá para tudo, **maior VPL não é o melhor critério**: um projeto de VPL alto pode consumir o orçamento todo. O critério da Carteira é o **índice de lucratividade (IL)**:

> IL = VPL ÷ valor presente do CapEx inicial

Ele mede **quanto valor cada real investido cria** ([capítulo 17](17-resultados.md)). A Carteira ordena os estudos do maior IL para o menor e **financia de cima para baixo, enquanto couber no orçamento de cada ano-calendário**.

As regras, que o próprio cartão **Orçamento disponível** lembra:

- **Uma alternativa por projeto.** Se uma entra, as demais do mesmo projeto ficam como **Alternativa**.
- **VPL negativo fica de fora**, a menos que você **force** a entrada.
- **Só o CapEx inicial conta** no orçamento (reinvestimentos e paradas não entram).
- **Ano sem orçamento informado = nada disponível** naquele ano.
- O **ano-calendário** do CapEx vem do **Cronograma** de cada projeto: um projeto que começa a obra em 2027 consome o orçamento de 2027 e de 2028.

---

## 2. Passo a passo: abrir a Carteira e informar o orçamento

1. No menu lateral, clique em **Carteira de Investimentos**.
2. Se houver mais de um cliente, escolha o **Cliente** (ou **Todos os clientes**).
3. No cartão **Orçamento disponível**, preencha **Orçamento (R$ mi)** de cada **ano**. No exemplo: **12** em 2027 e **8** em 2028. Tecle Enter. O sistema grava.

Os valores ficam guardados para a empresa; você só muda quando o orçamento mudar.

---

## 3. Ler a tela

![Carteira com R$ 12 mi em 2027 e R$ 8 mi em 2028](img/20-01-carteira-orcamento-12-8.png)

### 3.1 Os indicadores do topo

| Indicador | O que mostra | No exemplo (12 + 8) |
|---|---|---|
| **Investimento da carteira** | CapEx dos estudos financiados | R$ 18,69 mi (2 de 6 estudos) |
| **VPL da carteira** | Soma do VPL dos financiados | R$ 17,88 mi |
| **IL da carteira** | VPL ÷ VP do CapEx financiado | 1,08 |
| **Orçamento usado** | Uso ÷ orçamento do período | 93% (R$ 18,7 de 20 mi) |
| **VPL positivo ficou de fora** | VPL dos projetos que **ficaram sem orçamento** (a melhor alternativa de cada um), e quais são | R$ 4,65 mi (Pátio de estocagem) |

### 3.2 O cartão Orçamento disponível

A tabela mostra, por ano: **Orçamento**, **Usado** e **Folga**. Folga negativa aparece em vermelho. O gráfico ao lado compara o CapEx de cada ano ao orçamento, com uma cor por estudo.

### 3.3 O ranking

A tabela **Ranking por índice de lucratividade** ordena os estudos pelo IL. Colunas: **#**, **Projeto · alternativa**, **Tipo**, **CapEx**, **VPL**, **IL**, **TIR**, **Maturidade**, **Partida**, **Decisão**, **Situação** e **Abrir** (abre o estudo).

No exemplo, com **R$ 12 mi em 2027 e R$ 8 mi em 2028**:

| # | Estudo | CapEx | VPL | IL | Situação |
|---|---|---|---|---|---|
| 1 | Planta · Alternativa base | R$ 9,69 mi | R$ 10,67 mi | 1,23 | **✓ Financiado** |
| 2 | Planta · Alternativa terceirizada | R$ 9,69 mi | R$ 8,70 mi | 1,00 | **Alternativa** (já entrou a outra da Planta) |
| 3 | Peneiramento · enxuto | R$ 9,00 mi | R$ 7,21 mi | 0,92 | **✓ Financiado** |
| 4 | Pátio de estocagem | R$ 6,00 mi | R$ 4,65 mi | 0,89 | **Sem orçamento** (estoura 2027 em R$ 2,5 mi) |
| 5 | Peneiramento · completo | R$ 16,00 mi | R$ 11,63 mi | 0,84 | **Alternativa** (já entrou a enxuta) |
| 6 | Despoeiramento | R$ 5,00 mi | −R$ 0,69 mi | negativo | **VPL negativo** |

As **seis situações** possíveis:

| Situação | Quando aparece |
|---|---|
| **✓ Financiado** | Coube no orçamento de todos os anos |
| **Entra (forçado)** | Você forçou a entrada |
| **Sem orçamento** | Não coube. O texto diz **quanto estoura** e em que ano |
| **Alternativa** | Outra alternativa do **mesmo projeto** já entrou |
| **VPL negativo** | O VPL é zero ou negativo e você não forçou |
| **Excluído (decisão)** | Você excluiu o estudo |

**Por que o Pátio ficou de fora.** Em 2027 a Planta consome R$ 7,00 mi e o Peneiramento enxuto, R$ 4,50 mi: sobram R$ 0,5 mi. O Pátio pede R$ 3,0 mi em 2027, daí a conta: 7,00 + 4,50 + 3,00 = 14,50 contra 12, **estouro de R$ 2,5 mi**. Sendo o IL dele menor que o dos que entraram, não há lugar.

---

## 4. "Existe uma combinação melhor"

Financiar do maior IL para o menor é um **bom guia**, mas não é sempre o **ótimo**. Reduza o orçamento de 2027 para **R$ 8 mi** (R$ 8 mi nos dois anos) e veja:

![Cartão "Existe uma combinação melhor"](img/20-02-combinacao-melhor.png)

- **Pela ordem de IL**: entra só a Planta (R$ 7,0 mi em 2027). Sobra R$ 1 mi, que não cabe em nada. **VPL da carteira: R$ 10,67 mi.**
- **A melhor combinação**: **sai** a Planta e **entram** o Peneiramento enxuto e o Pátio (4,5 + 3,0 = R$ 7,5 mi em 2027). **VPL: R$ 11,86 mi, ou seja, R$ 1,19 mi a mais.**

O sistema testa as combinações possíveis (uma alternativa por projeto) e, quando acha uma melhor que a ordem por IL, mostra o cartão **💡 Existe uma combinação melhor**, com **Sai**, **Entra**, o VPL das duas e o uso do orçamento por ano.

### 4.1 Aplicar a combinação

Clique em **Aplicar esta combinação**. O sistema transforma a sugestão em **decisões**: **Forçar entrada** para quem entra e **Excluir** para quem sai.

![Ranking depois de aplicar a combinação](img/20-03-ranking-com-decisoes.png)

Agora a coluna **Decisão** mostra as escolhas, e a **Situação**, *Entra (forçado)* e *Excluído (decisão)*. O cartão passa a dizer **✓ A seleção atual é a melhor**.

- **Manter a ordem por IL** (no cartão, enquanto houver sugestão) e **Voltar ao automático** (depois de aplicar) desfazem as decisões e devolvem a ordem por IL.
- Se o orçamento mudar depois, as decisões **continuam valendo**: revise-as.

---

## 5. Decisão manual: forçar ou excluir

Na coluna **Decisão** de cada linha há um seletor com três opções:

| Decisão | O que faz | Quando usar |
|---|---|---|
| **Automática** | Segue a regra do IL | Padrão |
| **🔒 Forçar entrada** | O estudo entra **primeiro**, mesmo com VPL negativo ou IL baixo | Obrigação legal, ambiental, de segurança, compromisso contratual |
| **Excluir** | Tira o estudo da disputa | Projeto adiado, sem aprovação, descartado pela diretoria |

O que foi forçado é descontado do orçamento **antes** dos demais. Se forçar demais e o orçamento estourar, a Carteira mostra a folga **negativa** em vermelho.

> **Forçar não é "recomendar".** Um projeto com VPL negativo que entra por obrigação continua com VPL negativo. A Carteira só mostra o custo da obrigação.

---

## 6. Taxa de comparação

Por padrão, cada estudo é avaliado **à própria taxa** (**A de cada estudo**). Se estudos diferentes usam taxas diferentes (por exemplo, premissas de épocas distintas), a comparação fica injusta.

Em **Taxa de comparação**, escolha **Uma taxa única para todos** e digite a taxa (**Taxa única (% a.a.)**). O sistema **recalcula** o VPL, o IL e a TIR de todos os estudos àquela taxa.

![Ranking com taxa única de 12% a.a.](img/20-04-taxa-unica.png)

No exemplo, a **Alternativa base** da Planta tem VPL de R$ 10,67 mi a 10% e **R$ 7,90 mi a 12%**. A ordem do ranking pode mudar, porque projetos de retorno tardio perdem mais com a taxa maior. Para voltar, escolha **A de cada estudo**.

---

## 7. Exportar

**Exportar Excel** gera a planilha da carteira, com a **ordem**, a **situação** e os **orçamentos**. No Ranking, duas colunas mostram o **regime do CapEx** de cada estudo (real ou nominal) e o **escalation e o câmbio** dos Mapas dele. Quando algum Mapa tem escalation, uma aba **Escalation por Área** traz, para cada estudo e cada Área, o custo-base, a contingência, o escalation, o efeito cambial e o total, com a indicação de se esse valor **entra no CapEx** do estudo (regime nominal) ou fica de fora (real). Passando o mouse no CapEx de um estudo real que tem escalation nos Mapas, a tela avisa quanto ficou de fora. Veja o [capítulo 21](21-exportar-e-apresentar.md).

---

## O que observar

- **Ordem por IL é um guia, não a resposta.** Quando aparece **"Existe uma combinação melhor"**, olhe antes de aplicar: o sistema maximiza o VPL, mas **você** conhece o que ele não vê (estratégia, dependências entre projetos, risco).
- **O orçamento é por ano-calendário.** Um projeto grande no começo pode ser inviável mesmo com orçamento total sobrando: a **distribuição no tempo** manda.
- **Atrasar a partida muda o ano do CapEx.** Mexer na data de partida de um projeto o desloca para outro ano do orçamento.
- **Sem cronograma, o CapEx é proporcional aos dias.** Com o cronograma vinculado, é **exato** (atividade a atividade). Prefira vincular.
- **Uma alternativa por projeto.** Se as duas alternativas do mesmo projeto "valem a pena", só uma entra: o sistema escolhe a de maior IL, **a menos que você force outra**.
- **A decisão fica salva.** Forçar, excluir, orçamento e taxa única são guardados para a empresa inteira.
- **A Carteira não substitui o julgamento.** Projetos interdependentes (um só vale com o outro) **não são modelados**: force ou exclua os dois juntos.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| *Nenhum estudo ainda* | Nenhum projeto tem estudo | Crie estudos na aba **Modelo de Negócio** dos projetos |
| *informe o orçamento de cada ano* | Os orçamentos estão vazios | Preencha **Orçamento (R$ mi)** de cada ano |
| Todos os estudos aparecem **Sem orçamento** | O ano do CapEx não tem orçamento informado | Inclua o ano na tabela (ano sem valor = nada disponível) |
| Um estudo com VPL positivo ficou de fora | Estourou o orçamento de algum ano | Veja o texto da **Situação** (quanto estoura e em que ano) |
| O CapEx aparece em um ano inesperado | A data de partida do projeto é outra, ou o cronograma mudou | Confira a data de partida e o Cronograma |
| Não aparece a sugestão de combinação | A seleção atual já é a melhor | Esperado: o cartão diz *A seleção atual é a melhor* |
| *Carteira grande: a busca foi limitada* | Há muitos estudos para testar todas as combinações | Use a melhor encontrada, ou reduza o filtro de **Cliente** |
| Não consigo mudar o orçamento nem as decisões | Só o Administrador edita | Peça ao Administrador |
| O menu **Carteira de Investimentos** não aparece | Seu papel é Orçamentista ou Somente leitura | Peça a um Administrador |

## Veja também

- Capítulo anterior: [19. Incentivo fiscal e paradas de manutenção](19-incentivo-e-paradas.md). Próximo: [21. Exportar e apresentar](21-exportar-e-apresentar.md).
- No curso: [Módulo 10. Decisão em portfólio](../curso/10-decisao-em-portfolio.md) (restrição de orçamento por ano, ranking por IL, alternativas excludentes, IL × combinação ótima, taxa única).
