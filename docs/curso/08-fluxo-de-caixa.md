# Módulo 8. Fluxo de caixa do projeto

> Os números dos exemplos e dos exercícios são conferidos por um teste automático (`src/dominio/curso_modulo8.test.ts`), que refaz as contas à parte e roda o motor do FCapEx. Se o motor mudar, o teste avisa e o texto é revisto.
>
> **Pontos para revisão especializada** estão marcados com ⚠️. Os números do **Projeto Alfa** (em R$ mil) são didáticos e foram escolhidos para as contas ficarem redondas. O tratamento de **IR, depreciação e incentivos** segue regras simplificadas: a regra tributária real é da área tributária.

**Para quem:** orçamentista, engenheiro de custos, analista de investimentos e gestor.
**Tempo estimado:** 2h30 (leitura 60 min, exercícios 90 min).
**Pré-requisito:** [Módulo 5](05-custos-operacionais.md) (OpEx) e [Módulo 7](07-matematica-financeira.md) (VPL, TIR e payback). Para executar no sistema: [manual, capítulos 15 a 17 e 19](../manual/17-resultados.md).
**Depois deste módulo você será capaz de:**

- montar o **fluxo de caixa do projeto** ano a ano: receita, OpEx, **EBITDA**, depreciação, **IR**, CapEx e **caixa**;
- explicar por que a **depreciação** muda o caixa mesmo sem sair dinheiro;
- aplicar a **rampa de partida**, o **valor residual**, **reinvestimentos** e **paradas**;
- distinguir **CapEx de sustentação** de **despesa**;
- entender o **ano de transição** e o efeito de um **incentivo fiscal**;
- prever, antes de rodar, **para que lado** cada premissa empurra o VPL.

---

## 1. O que é o fluxo de caixa do projeto

O **fluxo de caixa do projeto** (ou **fluxo de caixa livre**) é, ano a ano, **o dinheiro que o projeto gera ou consome**, **antes do financiamento** (juros e amortização da dívida não entram: a taxa de desconto já tem o custo do capital). É o que o VPL desconta ([módulo 7](07-matematica-financeira.md)).

Três convenções do FCapEx:

1. **Valores reais**: moeda de hoje, sem inflação geral.
2. **Fim de ano**: o caixa de cada ano vale no fim dele.
3. **Anos de obra, depois de operação**: no começo só há CapEx; a receita vem depois.

---

## 2. A receita

A receita de um ano é:

> **receita líquida = quantidade × preço × (1 − dedução sobre a venda) × fator de capacidade**

- A **dedução** é o imposto sobre a venda (PIS, COFINS, ICMS…). A receita **líquida** é o que sobra.
- O **fator de capacidade** é a **rampa**: uma planta nova não produz 100% no primeiro ano. Com rampa de **70% e 90%**, o 1º ano de operação produz 70%, o 2º, 90%, e do 3º em diante, 100%.
- A rampa vale **só para linhas Variáveis**.

Na **redução de custo**, não há receita: há **economia**, os custos de hoje que deixam de existir.

---

## 3. O OpEx: fixo e variável

O OpEx do ano é a soma das linhas fixas e variáveis ([módulo 5](05-custos-operacionais.md)):

- O custo **fixo** existe **por inteiro** desde o primeiro ano de operação, qualquer que seja a produção.
- O custo **variável** acompanha a rampa.

Por isso o **primeiro ano de operação é o pior**: a receita (variável) está a 70%, mas o custo fixo está a 100%.

---

## 4. EBITDA, depreciação e IR

> **EBITDA = receita líquida − OpEx**

O **EBITDA** é o resultado operacional antes de juros, impostos sobre o lucro, depreciação e amortização. É uma boa medida do que a operação **gera em caixa**, antes do imposto.

O **imposto de renda** (IR + CSLL) incide sobre o **lucro tributável**, não sobre o EBITDA:

> **lucro tributável = EBITDA − depreciação**
> **IR = alíquota × lucro tributável** (e **zero** se o lucro for negativo)

A **depreciação** é o desgaste do investimento, distribuído em vários anos (no FCapEx, **linear**: CapEx ÷ anos). **Ela não sai do caixa** (o dinheiro já saiu quando o CapEx foi gasto), mas **reduz o lucro tributável** e, portanto, o imposto. É o "escudo fiscal" da depreciação.

> ⚠️ O FCapEx **não compensa prejuízo** de um ano com lucro de outros anos: se o lucro tributável é negativo, o IR do ano é zero, e o prejuízo não vira crédito. As regras reais de compensação e de depreciação fiscal são da área tributária.

---

## 5. O CapEx, o valor residual, reinvestimentos e paradas

- **CapEx inicial:** sai nos **anos de obra**, conforme o desembolso ([módulo 6](06-planejamento-e-cronograma.md)). Não é despesa: **deprecia**.
- **Valor residual:** a fração do CapEx que a empresa **recupera no último ano** (venda de equipamentos, sucata, recuperação de capital de giro). Entra como **entrada de caixa** no fim.
- **Reinvestimentos:** trocas e reformas ao longo da vida. Saem do caixa no ano e **depreciam** a partir do ano seguinte.
- **Paradas de manutenção recorrentes:** podem ser tratadas de dois jeitos:

| Tratamento | Como entra | Efeito no imposto |
|---|---|---|
| **CapEx de sustentação** | Sai do caixa e **deprecia** | O IR cai **aos poucos**, durante a depreciação |
| **Despesa do ano** | Sai do caixa e **abate o lucro** no mesmo ano | O IR cai **no mesmo ano** |

O gasto é o mesmo: o que muda é **quando** o imposto diminui. Como dinheiro cedo vale mais, **a despesa dá VPL maior** que o CapEx. A escolha é contábil: manutenção que só mantém é **despesa**; gasto que aumenta vida útil ou capacidade é **CapEx** (⚠️ confirmar com a contabilidade).

---

## 6. O caixa do ano

> **caixa do ano = EBITDA − IR − CapEx − reinvestimentos (+ valor residual no último ano)**

Repare que a **depreciação não aparece** na fórmula do caixa: ela só entra na conta do IR.

### 6.1 Um exemplo completo: o Projeto Alfa

**R$ mil.** CapEx de 6.000, todo no ano 1 (a obra dura 1 ano). Operação de 5 anos (anos 2 a 6). Receita variável de 4.800 por ano; OpEx fixo de 1.000 e variável de 1.000. **Rampa de 50%** no 1º ano de operação. Depreciação linear em 5 anos (6.000 ÷ 5 = **1.200 por ano**). IR de 34%. Taxa de 10%.

| Ano | Fase | Receita | OpEx | EBITDA | Deprec. | Lucro tributável | IR | CapEx | **Caixa** | Acumulado |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Obra | 0 | 0 | 0 | 0 | 0 | 0 | 6.000 | **−6.000** | −6.000 |
| 2 | Operação (50%) | 2.400 | 1.500 | 900 | 1.200 | **−300** | **0** | 0 | **900** | −5.100 |
| 3 | Operação | 4.800 | 2.000 | 2.800 | 1.200 | 1.600 | 544 | 0 | **2.256** | −2.844 |
| 4 | Operação | 4.800 | 2.000 | 2.800 | 1.200 | 1.600 | 544 | 0 | **2.256** | −588 |
| 5 | Operação | 4.800 | 2.000 | 2.800 | 1.200 | 1.600 | 544 | 0 | **2.256** | **+1.668** |
| 6 | Operação | 4.800 | 2.000 | 2.800 | 1.200 | 1.600 | 544 | 0 | **2.256** | 3.924 |

**Conferindo as contas:**

- **Ano 2.** Receita = 4.800 × 50% = 2.400. OpEx = 1.000 (fixo, inteiro) + 1.000 × 50% (variável) = 1.500. EBITDA = 900. O lucro tributável é 900 − 1.200 = **−300**: IR zero, **sem crédito** para os anos seguintes.
- **Ano 3.** EBITDA = 4.800 − 2.000 = 2.800. IR = 34% × (2.800 − 1.200) = **544**. Caixa = 2.800 − 544 = **2.256**.
- **Payback simples:** o acumulado vira positivo no **ano 5** (+1.668).

**Indicadores a 10%:**

| Ano | Caixa | Descontado |
|---|---|---|
| 1 | −6.000 | −5.454,55 |
| 2 | 900 | 743,80 |
| 3 | 2.256 | 1.694,97 |
| 4 | 2.256 | 1.540,88 |
| 5 | 2.256 | 1.400,80 |
| 6 | 2.256 | 1.273,45 |

> **VPL = R$ 1.199,35 mil. TIR = 17,4%. Payback = ano 5. Payback descontado = ano 6. IL = 1.199,35 ÷ 5.454,55 = 0,22.**

---

## 7. O que cada premissa faz com o VPL

Mexendo **uma** coisa por vez no Projeto Alfa (VPL-base de **R$ 1.199,35 mil**):

| Mudança | VPL | Diferença | Por quê |
|---|---|---|---|
| **Sem rampa** (100% desde o início) | 2.320,01 | **+1.120,66** | O 1º ano de operação rende o dobro |
| **IR = 0** | 2.624,48 | **+1.425,13** | É o que o imposto custa ao projeto |
| **Depreciação em 10 anos** (em vez de 5) | 580,63 | **−618,72** | O mesmo imposto total, mas o escudo fiscal chega **mais tarde** |
| **Valor residual de 10%** (600 no ano 6) | 1.538,04 | **+338,68** | 600 ÷ 1,1⁶ |
| **Taxa de 14%** (em vez de 10%) | 487,33 | **−712,02** | Retorno tardio perde mais com a taxa |
| **Reinvestimento de 500 no ano 4** | 898,15 | **−301,20** | Sai do caixa; depreciação recupera parte |
| **Parada de 250 a cada 2 anos, como CapEx** | 897,65 | **−301,70** | Anos 3 e 5; escudo fiscal lento |
| **Mesma parada, como despesa** | 972,93 | **−226,42** | O imposto cai no mesmo ano |
| **Incentivo de 75% sobre 25 p.p., 3 anos** | 1.629,65 | **+430,30** | Alíquota de 15,25% nos anos 2 a 4 |

A **depreciação em 10 anos** é instrutiva: o projeto continua gerando o mesmo caixa operacional e pagando, no total, o mesmo imposto sobre o mesmo lucro. Só muda **quando** o desconto fiscal acontece, e isso vale R$ 618 mil de VPL.

---

## 8. O ano de transição

Quando a obra termina **no meio de um ano** ([módulo 6](06-planejamento-e-cronograma.md)), esse ano é **parte obra, parte operação**. O FCapEx o trata como **ano de transição**: ele **ainda recebe CapEx** e **já opera** uma fração **f** do ano. No ano de transição:

- as linhas de operação (receita, OpEx fixo e variável) são multiplicadas por **f**;
- a rampa começa **nesse** ano (o ano de transição é o 1º ano de operação);
- a depreciação do CapEx também é **proporcional a f**.

**Exemplo: a Planta de Britagem** (f = 54,8%; rampa de 70%; OpEx de ano cheio de R$ 17.856.232, sendo **R$ 8.344.352 fixo** e **R$ 9.511.880 variável**):

| Linha do ano 2 | Conta | Valor (R$) |
|---|---|---|
| Receita | 21.780.000 × 70% × 54,8% | **8.353.973** |
| OpEx | (8.344.352 + 9.511.880 × 70%) × 54,8% | **8.220.640** |
| EBITDA | 8.353.973 − 8.220.640 | **133.333** |
| Depreciação | 9.693.162,87 ÷ 10 × 54,8% | **531.132** |
| Lucro tributável | 133.333 − 531.132 | negativo: **IR = 0** |

A partida no meio do ano vale R$ 2 mi de VPL na Planta: operar 4,6 meses antes de 1º de janeiro do ano seguinte é dinheiro real ([manual, capítulo 17](../manual/17-resultados.md)).

---

## 9. Incentivos fiscais

Um **incentivo fiscal** reduz a alíquota por um período. No exemplo, **75% de redução** sobre **25 pontos percentuais** (a parte do IRPJ): a alíquota passa de 34% a **34% − 25% × 75% = 15,25%**. Ele **só reduz o imposto**, e só nos anos em que **há lucro tributável**: no ano 2 do Projeto Alfa, onde o IR já era zero, o benefício vale nada. ⚠️ O direito ao incentivo, a base e o prazo dependem do ato de concessão: confirme com a área tributária.

---

## 10. Boas práticas e armadilhas

- **Leia o EBITDA do primeiro ano com desconfiança.** Rampa, custo fixo cheio e transição o deixam baixo, às vezes negativo. É normal.
- **Não some a depreciação no caixa.** Ela já foi paga no CapEx.
- **Cuidado com o IR em anos de prejuízo.** O sistema não compensa prejuízos: se o seu caso tem regras de compensação, o resultado real é diferente (⚠️).
- **Escolha o tratamento das paradas** com a contabilidade, não pelo VPL.
- **Registre o tamanho da rampa**: ela pesa mais que parece.
- **Mantenha termos reais.** Custos que sobem acima da inflação entram pelo **reajuste real** da linha.
- **Confira o fluxo ano a ano** antes de olhar o VPL: o VPL esconde erros que o fluxo mostra.

---

## Exercícios

Use o **Projeto Alfa** da seção 6.1.

**Exercício 1 (montar o fluxo).** Refaça a tabela do fluxo, de cabeça ou na planilha. Responda: **a)** qual a receita do ano 2? **b)** qual o OpEx do ano 2? **c)** por que o IR do ano 2 é zero? **d)** qual o caixa do ano 3?

**Exercício 2 (indicadores).** **a)** Some os caixas descontados e dê o VPL. **b)** Qual o payback simples e qual o descontado? **c)** Qual o índice de lucratividade? (VP do CapEx = 6.000 ÷ 1,1.)

**Exercício 3 (rampa).** Se não houvesse rampa (100% já no ano 2), qual seria o EBITDA do ano 2 e o IR desse ano? E o VPL, maior ou menor que o base?

**Exercício 4 (imposto).** Se o projeto não pagasse IR, qual o caixa dos anos 3 a 6? Qual o VPL e quanto o IR custa ao projeto?

**Exercício 5 (depreciação).** Com depreciação em **10** anos, qual a depreciação por ano e o IR do ano 3? O VPL sobe ou desce? Por quê?

**Exercício 6 (valor residual).** Com valor residual de 10% do CapEx, quanto entra no ano 6 e qual o ganho de VPL?

**Exercício 7 (paradas).** O projeto tem uma parada de **250** a cada 2 anos, contada do 2º ano de operação (anos 3 e 5). **a)** Quanto se gasta no total? **b)** Tratada como **despesa**, o VPL fica maior ou menor que como **CapEx**? Por quê? **c)** Quanto vale a diferença?

**Exercício 8 (transição).** Na Planta de Britagem, o ano 2 opera 54,8% do ano, com rampa de 70%. **a)** Calcule a receita do ano 2 (receita de ano cheio: 21.780.000). **b)** Calcule o OpEx do ano 2 (fixo 8.344.352; variável 9.511.880). **c)** Qual o EBITDA?

**Exercício 9 (incentivo).** Qual a alíquota com 75% de redução sobre 25 p.p., num IR de 34%? Por que o incentivo **não ajuda** no ano 2 do Projeto Alfa?

**Exercício 10 (reflexão).** O Projeto Alfa tem um **EBITDA** de R$ 2,8 mi por ano e um CapEx de R$ 6 mi. O gerente diz: *"EBITDA de 2,8 em 6 de investimento: em 2 anos e pouco paga."* O que está certo e o que está errado nessa frase?

### Gabarito

**Exercício 1.** **a)** 4.800 × 50% = **2.400**. **b)** 1.000 + 1.000 × 50% = **1.500**. **c)** EBITDA de 900 menos depreciação de 1.200 dá lucro tributável de **−300**; sem lucro, não há IR (e o prejuízo não vira crédito). **d)** EBITDA 2.800 − IR 544 = **2.256**. (IR = 34% × (2.800 − 1.200).)

**Exercício 2.** **a)** −5.454,55 + 743,80 + 1.694,97 + 1.540,88 + 1.400,80 + 1.273,45 = **R$ 1.199,35 mil**. **b)** Payback simples **ano 5** (acumulado +1.668); descontado **ano 6**. **c)** 1.199,35 ÷ 5.454,55 = **0,22**.

**Exercício 3.** Sem rampa, o ano 2 teria receita de 4.800 e OpEx de 2.000: **EBITDA 2.800** e **IR de 544**. O VPL sobe para **R$ 2.320,01 mil** (+1.120,66).

**Exercício 4.** Sem IR, o caixa dos anos 3 a 6 é o **EBITDA, 2.800**. O VPL vai a **R$ 2.624,48 mil**, e o IR custa **R$ 1.425,13 mil** de VPL ao projeto.

**Exercício 5.** Depreciação de 6.000 ÷ 10 = **600 por ano**; lucro tributável de 2.800 − 600 = 2.200 e **IR de 748** (contra 544). **O VPL desce** (R$ 580,63 mil): paga-se **mais imposto cedo** e o escudo fiscal chega mais tarde. O imposto total no horizonte também é maior, porque a depreciação de 10 anos não termina dentro dos 6 anos do projeto.

**Exercício 6.** 10% × 6.000 = **600** entram no ano 6. Ganho de VPL: 600 ÷ 1,1⁶ = **R$ 338,68 mil** (VPL de 1.538,04).

**Exercício 7.** **a)** Duas paradas de 250 = **500**. **b)** **Maior** como despesa: ela abate o lucro (e o IR) **no mesmo ano**; como CapEx, o abatimento é diluído em 5 anos de depreciação. **c)** 972,93 − 897,65 = **R$ 75,28 mil**.

**Exercício 8.** **a)** 21.780.000 × 0,70 × 0,548 = **R$ 8.353.973**. **b)** (8.344.352 + 9.511.880 × 0,70) × 0,548 = (8.344.352 + 6.658.316) × 0,548 = **R$ 8.220.640**. **c)** 8.353.973 − 8.220.640 = **R$ 133.333**. (Pouco: no 1º ano de operação, a rampa baixa a receita e o fixo continua cheio.)

**Exercício 9.** 34% − 25% × 75% = 34% − 18,75% = **15,25%**. No ano 2 o **IR já era zero** (lucro tributável negativo): reduzir a alíquota de zero ainda dá zero. O incentivo só vale nos anos com lucro.

**Exercício 10.** **Certo:** o EBITDA de 2,8 mi por ano é a ordem de grandeza do que a operação gera, e 6 ÷ 2,8 = 2,1 anos. **Errado:** (1) o EBITDA **não é o caixa**: falta o **IR** (544 por ano), e o caixa é de 2.256; (2) o **1º ano de operação** não dá 2,8 (rampa: dá 0,9); (3) o payback real é o **ano 5** do projeto (1 de obra + 4 de operação), e não 2 anos; (4) ignora o **valor do dinheiro no tempo** (payback descontado: ano 6) e o que acontece **depois** do payback (o VPL e a TIR).

---

## Autoavaliação

1. O **EBITDA** é:
   a) receita menos OpEx b) lucro depois do imposto c) o caixa do ano d) a depreciação
2. O **IR** é calculado sobre:
   a) a receita b) o EBITDA c) o EBITDA menos a depreciação d) o CapEx
3. A **depreciação** aumenta o caixa porque:
   a) é uma entrada de dinheiro b) reduz o imposto, sem sair dinheiro c) reduz o OpEx d) aumenta a receita
4. A **rampa** afeta:
   a) só as linhas Variáveis b) o CapEx c) a taxa d) o IR
5. Um **prejuízo** num ano, no FCapEx:
   a) gera crédito de IR para os anos seguintes b) zera o IR do ano e não vira crédito c) reduz o CapEx d) aumenta a depreciação
6. Uma parada tratada como **despesa**, comparada com o CapEx de sustentação:
   a) dá VPL menor b) dá VPL maior, pois o imposto cai antes c) é igual d) não entra no caixa
7. O **ano de transição** existe quando:
   a) a obra termina no meio do ano e o ano já recebe CapEx e opera uma fração b) o estudo não tem CapEx c) a taxa é zero d) a depreciação acaba
8. O fluxo de caixa do projeto, no FCapEx, **não** inclui:
   a) o CapEx b) o IR c) os juros e as amortizações da dívida d) o OpEx

**Gabarito:** 1-a · 2-c · 3-b · 4-a · 5-b · 6-b · 7-a · 8-c.

---

## Erros típicos

| Erro | Por que é um problema | Como evitar |
|---|---|---|
| Tratar o EBITDA como caixa | Esquece o IR e o CapEx | Calcule o caixa completo |
| Somar a depreciação ao caixa | A depreciação já foi paga no CapEx | Ela só entra na conta do IR |
| Esquecer a rampa | Superestima os primeiros anos | Informe a rampa e confira o 1º ano de operação |
| Rampa em linha Fixa | A rampa não é aplicada | Marque como Variável o que acompanha o volume |
| Contar juros da dívida no fluxo | Conta o custo do capital duas vezes (na taxa e no fluxo) | O fluxo é antes do financiamento |
| Misturar valores reais e nominais | Distorce o VPL | Tudo em moeda de hoje, taxa real |
| Escolher CapEx ou despesa pelo VPL | Pode contrariar a contabilidade | Siga a regra contábil |
| Esperar crédito de prejuízo | O sistema não compensa | Se o caso exige, avalie fora do sistema (⚠️) |
| Ignorar o ano de transição | Perde ou conta a mais parte da receita | Vincule o estudo ao Cronograma |

---

## No FCapEx

- **Criar o estudo e definir rampa, taxa, IR e depreciação:** [manual, capítulo 15](../manual/15-criar-o-estudo.md).
- **Lançar CapEx, receita e OpEx:** [manual, capítulo 16](../manual/16-capex-receitas-e-opex-do-estudo.md).
- **Ler o fluxo ano a ano, o ano de transição:** [manual, capítulo 17](../manual/17-resultados.md).
- **Incentivo, reinvestimentos e paradas:** [manual, capítulo 19](../manual/19-incentivo-e-paradas.md).

---

## Para ir além

- Estude o **capital de giro** (estoques, contas a receber e a pagar), que o FCapEx não modela de forma separada: ⚠️ nos projetos em que ele é relevante, lance-o como CapEx adicional (e o valor residual para recuperá-lo).
- Estude as **regras de depreciação fiscal** (taxas por tipo de bem) e de **compensação de prejuízo fiscal** do seu regime tributário.
- Estude o **fluxo de caixa do acionista** (depois da dívida), para analisar o retorno do capital próprio: não é o do FCapEx.
- Próximo módulo: **9. Incerteza e risco** (o que acontece com o VPL quando as premissas erram).
