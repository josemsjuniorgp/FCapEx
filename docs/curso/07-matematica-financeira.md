# Módulo 7. Matemática financeira de projetos

> Os números dos exemplos e dos exercícios são conferidos por um teste automático (`src/dominio/curso_modulo7.test.ts`), com as fórmulas escritas à parte e o motor do FCapEx. Se o motor mudar, o teste avisa e o texto é revisto.
>
> **Pontos para revisão especializada** estão marcados com ⚠️. As **taxas** dos exemplos (10%, 12%, 14%) são ilustrativas: a taxa de desconto de uma empresa é uma decisão da área financeira.

**Para quem:** orçamentista, engenheiro de custos, analista de investimentos e gestor.
**Tempo estimado:** 2h30 (leitura 60 min, exercícios 90 min).
**Pré-requisito:** [Módulo 1](01-estimativa-e-maturidade.md) e [Módulo 3](03-do-preco-ao-custo-total.md). Para executar no sistema: [manual, capítulos 15 e 17](../manual/17-resultados.md).
**Depois deste módulo você será capaz de:**

- explicar por que **R$ 1.000 hoje valem mais que R$ 1.000 daqui a três anos** e calcular valor presente e futuro;
- distinguir **taxa real** de **taxa nominal** e converter uma na outra;
- explicar o que é **TMA** e **WACC** e calcular um WACC simples;
- calcular **VPL**, **TIR**, **payback simples e descontado** e **índice de lucratividade**, à mão e conferindo no FCapEx;
- comparar alternativas pelo **custo do ciclo de vida**, e saber quando somar sem descontar engana;
- dizer **quando cada indicador deve (e não deve) ser usado**.

---

## 1. Por que o dinheiro tem data

Imagine escolher entre **R$ 1.000 hoje** e **R$ 1.000 daqui a três anos**. Quase todo mundo fica com o de hoje, por três razões:

1. **Oportunidade.** O dinheiro de hoje pode ser investido e render. Se rende 10% ao ano, R$ 1.000 hoje viram R$ 1.100 em um ano.
2. **Risco.** O dinheiro prometido para depois pode não vir.
3. **Inflação.** O mesmo valor compra menos no futuro.

Toda a análise de investimento parte daí: **valores em datas diferentes não se somam**. É preciso levar todos para a **mesma data**. É isso que o **VPL** faz.

---

## 2. Valor futuro e valor presente

Com uma taxa de **i** ao ano, R$ 1 hoje vira, em **n** anos:

> **VF = VP × (1 + i)^n**

E o caminho de volta, o **valor presente**, é:

> **VP = VF ÷ (1 + i)^n**

O fator **1 ÷ (1 + i)^n** é o **fator de desconto**. Ele diminui com o tempo e com a taxa.

**Exemplo 1.** Quanto valem hoje R$ 1.000 que chegarão em 3 anos, com taxa de 10% ao ano?

> VP = 1.000 ÷ 1,10³ = 1.000 ÷ 1,331 = **R$ 751,31**

**Exemplo 2.** Uma obrigação de R$ 50.000 daqui a 4 anos, a 12% ao ano, vale hoje 50.000 ÷ 1,12⁴ = **R$ 31.775,90**. Pagar R$ 31.775,90 hoje equivale a pagar R$ 50.000 em quatro anos.

**Duas leituras para guardar:**

- **Quanto mais longe, menos vale.** Com 10% ao ano, um real daqui a 20 anos vale só 15 centavos hoje (1 ÷ 1,10²⁰ = 0,149).
- **Quanto maior a taxa, menos vale o futuro.** Projetos que só dão retorno tarde sofrem mais quando a taxa sobe.

---

## 3. Taxa real e taxa nominal

A **taxa nominal** inclui a inflação. A **taxa real** é a que sobra **depois** de tirá-la. A relação (de Fisher) é multiplicativa:

> **(1 + nominal) = (1 + real) × (1 + inflação)**

**Exemplo.** Uma aplicação rende **12,5%** ao ano com inflação de **4,5%**. O ganho real é:

> real = 1,125 ÷ 1,045 − 1 = **7,66%** ao ano

(e não 12,5% − 4,5% = 8%: subtrair as taxas dá um valor um pouco maior que o real).

E ao contrário: com taxa real de **8%** e inflação de **5%**, a nominal é 1,08 × 1,05 − 1 = **13,4%**.

> **A regra de ouro: taxa e fluxo na mesma "moeda".** Fluxo em **moeda de hoje** (real) se desconta com taxa **real**. Fluxo em moeda corrente de cada ano (nominal) se desconta com taxa **nominal**. Misturar os dois é um dos erros mais comuns.

**Por padrão, o FCapEx trabalha em termos reais**: preços e custos em **moeda de hoje**, sem inflação geral, e **taxa de desconto real**. O sistema **não projeta a inflação geral** das receitas e do OpEx, e não busca índices na internet. Custos que sobem acima da inflação entram pelo **reajuste real** da linha ([manual, capítulo 16](../manual/16-capex-receitas-e-opex-do-estudo.md)).

> **E o escalation do Mapa?** O escalation do [módulo 3](03-do-preco-ao-custo-total.md) estima o reajuste de preços **até a data do gasto** (e, se você informar o câmbio previsto, o efeito cambial) e é mostrado à parte no Mapa. Ele **pode** entrar no estudo, mas só por escolha sua: na tela do estudo, em **Custo do CapEx dos Mapas**, troque **Real** (o padrão, que usa o Total geral em moeda de hoje) por **Nominal** (Total geral + escalation + efeito cambial; manual, capítulo 16, seção 2.1). Ao escolher Nominal, use uma **taxa de desconto nominal**: é a regra de ouro acima. O que **não** muda é o resto do estudo: receitas e OpEx continuam em moeda de hoje, sem inflação geral.

---

## 4. A taxa de desconto: TMA e WACC

A taxa de desconto é o **retorno mínimo** que a empresa exige de um projeto. Há dois nomes comuns:

- **TMA (taxa mínima de atratividade):** o retorno mínimo definido pela empresa. Pode ser o custo de capital mais um prêmio de risco do tipo de projeto, ou uma taxa de corte da diretoria.
- **WACC (custo médio ponderado de capital):** a média dos custos do **capital próprio** e do **capital de terceiros** (dívida), ponderada pela participação de cada um, com o **imposto** que a dívida economiza.

> **WACC = E% × custo do capital próprio + D% × custo da dívida × (1 − IR)**

**Exemplo** (⚠️ ilustrativo): 60% de capital próprio a 14% ao ano; 40% de dívida a 8% ao ano; IR de 34%.

| Parte | Cálculo | Resultado |
|---|---|---|
| Custo da dívida **depois do imposto** | 8% × (1 − 0,34) | 5,28% |
| Capital próprio | 60% × 14% | 8,40% |
| Dívida | 40% × 5,28% | 2,11% |
| **WACC** | 8,40% + 2,11% | **10,51%** |

Esse WACC pode ser **nominal ou real**, conforme as taxas de entrada. Para usá-lo no FCapEx, que é real, converta (seção 3) se ele for nominal. ⚠️ **Quem define a taxa do estudo é a área financeira.** O FCapEx só a recebe (campo **Taxa de desconto real**, [manual, capítulo 15](../manual/15-criar-o-estudo.md)).

---

## 5. VPL: o valor que o projeto cria

O **valor presente líquido** traz cada fluxo de caixa para hoje e soma:

> **VPL = Σ caixa do ano *t* ÷ (1 + taxa)^*t***

### 5.1 O projeto de exemplo

Um projeto simples, em **R$ mil**: investimento de **1.000 no ano 1** e caixa de **350 por ano** nos anos 2 a 6. Taxa de 10%.

| Ano | Caixa | Fator de desconto | Caixa descontado | Acumulado | Acumulado descontado |
|---|---|---|---|---|---|
| 1 | −1.000 | 0,9091 | −909,09 | −1.000 | −909,09 |
| 2 | 350 | 0,8264 | 289,26 | −650 | −619,83 |
| 3 | 350 | 0,7513 | 262,96 | −300 | −356,87 |
| 4 | 350 | 0,6830 | 239,05 | **+50** | −117,82 |
| 5 | 350 | 0,6209 | 217,32 | 400 | **+99,50** |
| 6 | 350 | 0,5645 | 197,57 | 750 | 297,07 |

> **VPL = −909,09 + 289,26 + 262,96 + 239,05 + 217,32 + 197,57 = R$ 297,07 mil**

**Como decidir.** VPL **positivo**: o projeto rende **mais** que a taxa exigida; **zero**: rende exatamente a taxa; **negativo**: rende menos. O VPL é o **valor criado, em reais de hoje**, além do retorno mínimo.

### 5.2 O VPL depende da taxa

| Taxa | VPL (R$ mil) |
|---|---|
| 0% | 750,00 |
| 6% | 447,48 |
| 10% | 297,07 |
| 14% | 176,82 |
| 20% | 38,93 |

Quanto maior a taxa, menor o VPL. A taxa em que ele chega a zero é a TIR.

> **Convenção do FCapEx.** O sistema considera o caixa **no fim de cada ano** e começa a contar em **t = 1**. O CapEx do ano 1 já é descontado um período. Por isso o VPL do sistema vale **no começo do ano 1**, e não no fim da obra. Essa é a mesma convenção do exemplo acima. ⚠️ Alguns analistas preferem tratar o ano 0 como "hoje" ou desconto no **meio do ano**; as diferenças são pequenas, mas conheça a convenção ao comparar com planilhas de outras áreas.

> **Desconto do CapEx inicial: fim do ano ou data do gasto.** Para o **CapEx inicial** (a obra) o sistema oferece uma segunda opção, **Desconto do CapEx inicial: na data média do gasto**. Em vez de tratar todo o gasto do ano como saído no **fim do ano**, ele desconta cada gasto pela sua **data média**: a do Cronograma (se o estudo está vinculado a ele) e a data do gasto de cada linha dos Mapas; sem datas, usa o **meio do ano**. Exemplo: R$ 1.000 gastos no ano 1 a 10% ao ano. No fim do ano, o valor presente é 1.000 ÷ 1,10 = **R$ 909,09**. Na data média (meio do ano, t = 0,5), é 1.000 ÷ 1,10^0,5 = **R$ 953,46**. Como o gasto sai mais cedo, o desconto é menor e o CapEx pesa **mais** no VPL. O padrão continua sendo o fim do ano.

---

## 6. TIR: a taxa que zera o VPL

A **taxa interna de retorno** é a taxa de desconto em que **VPL = 0**. No exemplo, **TIR = 22,11% ao ano**: com taxa de 22,11% o VPL é zero, e acima disso fica negativo (a 20% ainda é positivo, R$ 38,93 mil).

**Como usar:** se a TIR é **maior** que a taxa exigida, o projeto passa. Aqui, 22,11% contra 10%. A TIR é intuitiva (é "o rendimento do projeto"), mas tem armadilhas:

- **Só existe se o fluxo troca de sinal.** Um projeto só com saídas, ou só com entradas, não tem TIR.
- **Pode não ser única.** Um fluxo que troca de sinal mais de uma vez (investe, ganha, **volta a investir**: grandes paradas no meio da vida, desmobilização) pode ter **mais de uma** taxa que zere o VPL. Nesse caso, **confie no VPL**. O FCapEx, quando não consegue isolar uma taxa só, mostra **"—"** no lugar da TIR (veja o exercício 10).
- **Ignora a escala.** Um projeto minúsculo com TIR de 80% pode criar menos valor que um grande com TIR de 18%.
- **Supõe reinvestir à própria TIR.** Com TIR muito alta, essa hipótese é otimista.

---

## 7. Payback: quando o dinheiro volta

**Payback simples** é o ano em que o caixa **acumulado** volta a ser positivo. No exemplo, o acumulado vira **+50** no **ano 4**: payback = **ano 4**.

**Payback descontado** usa os fluxos **já descontados**. O acumulado descontado vira positivo no **ano 5** (+99,50): payback descontado = **ano 5**.

O payback é fácil de explicar e mede a **exposição ao risco** (quanto tempo o dinheiro fica "preso"). Mas:

- **Ignora o que vem depois.** Dois projetos com o mesmo payback podem ter VPL muito diferentes.
- **O simples ignora o valor do dinheiro no tempo.** Prefira o descontado.
- **Não é critério de valor.** Use-o como **complemento**: *"além de rentável, em quanto tempo o dinheiro volta?"*.

---

## 8. Índice de lucratividade (IL)

> **IL = VPL ÷ valor presente do CapEx inicial**

Mede o **valor criado por real investido**. É a ferramenta para **comparar projetos de tamanhos diferentes** e para **ordenar projetos** quando o orçamento é limitado ([módulo 10](10-decisao-em-portfolio.md)).

| Projeto | VP do CapEx | VPL | IL |
|---|---|---|---|
| Z | 5 mi | 3 mi | **0,60** |
| X | 10 mi | 4 mi | 0,40 |
| Y | 40 mi | 8 mi | 0,20 |

Y tem o **maior VPL absoluto** (R$ 8 mi), mas cria só **20 centavos por real** investido; Z cria **60 centavos por real**. Com um orçamento de R$ 45 mi, Y sozinho consome R$ 40 mi e cria R$ 8 mi; Z e X juntos consomem R$ 15 mi e criam R$ 7 mi, e deixam R$ 30 mi para outros projetos. O IL mostra a **eficiência**; o [módulo 10](10-decisao-em-portfolio.md) mostra como combinar quando o orçamento é limitado.

No FCapEx, o IL usa o **VP do CapEx inicial** no denominador, **sem os reinvestimentos** ([manual, capítulo 17](../manual/17-resultados.md)).

---

## 9. Custo do ciclo de vida (LCC)

O **custo do ciclo de vida** soma tudo o que um ativo custa: **CapEx**, **reinvestimentos** e **OpEx** de todos os anos. Serve para comparar alternativas que **trocam CapEx por OpEx**.

**Exemplo** (R$ mil, 10 anos de vida, taxa de 10%). Duas máquinas fazem o mesmo trabalho:

| | Máquina A | Máquina B |
|---|---|---|
| CapEx (hoje) | 1.000 | 600 |
| OpEx por ano | 200 | 250 |
| **Soma simples (CapEx + 10 anos de OpEx)** | **3.000** | 3.100 |
| **Valor presente (a 10%)** | 2.228,91 | **2.136,14** |

- **Somando sem descontar**, A é a mais barata (3.000 contra 3.100).
- **Em valor presente**, B é a mais barata (2.136,14 contra 2.228,91), porque gasta **menos no começo**, e o dinheiro do começo pesa mais.

> A conta de B: 600 + 250 × 6,1446 = 2.136,14, em que 6,1446 é o **valor presente de R$ 1 por ano durante 10 anos a 10%** (o "fator de anuidade").

**A mensagem:** a soma simples **engana** quando as alternativas têm **perfis de tempo diferentes**. O **custo do ciclo de vida** que o FCapEx mostra é uma **soma sem desconto** (CapEx + reinvestimentos + OpEx do horizonte): é bom para ver **a ordem de grandeza** e comparar alternativas parecidas. Para decidir entre alternativas que gastam em épocas diferentes, **compare o VPL** ([manual, capítulo 18](../manual/18-risco-e-cenarios.md)). ⚠️ No exemplo da Planta de Britagem, as duas alternativas têm o mesmo CapEx e perfis de OpEx iguais: a soma simples basta. Em alternativas com perfis diferentes, não.

---

## 10. Qual indicador usar, e quando

| Pergunta | Indicador |
|---|---|
| O projeto **cria valor**? Quanto? | **VPL** (o critério principal) |
| O projeto **rende mais** que o exigido? | **TIR** (comparar com a taxa) |
| **Em quanto tempo** o dinheiro volta? | **Payback** (preferir o descontado) |
| Qual **cria mais valor por real investido**? (orçamento limitado) | **Índice de lucratividade** |
| Qual alternativa **custa menos** para a mesma entrega? | **Custo do ciclo de vida** (e VPL dos custos) |

**Regra prática:** decida pelo **VPL**; use TIR e IL para **comparar e ordenar**; use payback para **expor o risco de liquidez**. Quando os indicadores discordam, o VPL (com a taxa certa) vale mais.

---

## 11. Boas práticas e armadilhas

- **Confirme a taxa com a área financeira** e registre a origem nas **Observações** do estudo.
- **Mesma moeda para taxa e fluxo.** Real com real, nominal com nominal.
- **Conheça a convenção de tempo** (fim de ano, t = 1) antes de comparar com outras planilhas.
- **Não decida só por TIR nem só por payback.**
- **Projetos longos são sensíveis à taxa.** Veja o tornado ([manual, capítulo 18](../manual/18-risco-e-cenarios.md)).
- **Some só valores da mesma data.** Nunca some o CapEx do ano 1 com o caixa do ano 10 sem descontar.

---

## Exercícios

**Exercício 1 (valor presente e futuro).** **a)** Quanto valem hoje R$ 50.000 que chegarão daqui a 4 anos, a 12% ao ano? **b)** Quanto viram R$ 20.000 aplicados por 5 anos a 8% ao ano? **c)** Se a taxa subir de 10% para 14%, o valor presente de R$ 1.000 em 3 anos sobe ou desce? (Calcule os dois.)

**Exercício 2 (taxa real e nominal).** **a)** Uma taxa nominal de 12,5% ao ano com inflação de 4,5%: qual a taxa real? **b)** Qual a nominal equivalente a uma taxa real de 8% com inflação de 5%? **c)** Um estudo está em moeda de hoje. Qual taxa você usa, a real ou a nominal?

**Exercício 3 (WACC).** Uma empresa se financia com 60% de capital próprio (14% ao ano) e 40% de dívida (8% ao ano). O IR é de 34%. Qual o WACC?

**Exercício 4 (indicadores de um projeto).** Em R$ mil: caixa de −1.000 no ano 1 e +350 nos anos 2 a 6. **a)** Calcule o VPL a 10%. **b)** Qual a TIR, aproximadamente? **c)** Qual o payback simples e qual o descontado? **d)** O VPL a 20% é positivo ou negativo? E a 25%?

**Exercício 5 (IL).** Três projetos: P1 (VP do CapEx 10 mi, VPL 4 mi), P2 (40 mi e 8 mi), P3 (5 mi e 3 mi). **a)** Calcule o IL de cada um. **b)** Qual a ordem de prioridade pelo IL? **c)** Por que o P2, com VPL absoluto maior que o P3, fica em último?

**Exercício 6 (custo do ciclo de vida).** Duas máquinas: A (CapEx de 1.000 hoje, OpEx de 200 por ano) e B (CapEx de 600, OpEx de 250 por ano), 10 anos, taxa de 10%. **a)** Qual a mais barata somando sem descontar? **b)** E em valor presente? **c)** Em que ponto a conta de B vira a mais cara? (Dica: use o fator de anuidade de 6,1446.)

**Exercício 7 (o fluxo do FCapEx).** Na Alternativa base da Planta de Britagem ([manual, capítulo 17](../manual/17-resultados.md)), o caixa do ano 4 é de **R$ 2.919.254** e a taxa é de 10%. **a)** Qual o fator de desconto do ano 4? **b)** Qual o valor presente desse caixa? **c)** O caixa acumulado descontado é de **−R$ 22.917** no ano 7 e de **+R$ 1.338.937** no ano 8. Qual o payback descontado?

**Exercício 8 (TIR × VPL).** O projeto P tem TIR de 40% e VPL de R$ 0,5 mi (CapEx de R$ 1 mi). O projeto Q tem TIR de 15% e VPL de R$ 20 mi (CapEx de R$ 100 mi). A taxa exigida é de 10%. **a)** Qual cria mais valor? **b)** Se a empresa tivesse só R$ 1 mi para investir, qual escolheria? **c)** E se tivesse R$ 100 mi?

**Exercício 9 (várias TIRs).** Um fluxo (em R$ mil) é −100 no ano 1, +230 no ano 2 e −132 no ano 3 (há um gasto final grande, como uma desmobilização). **a)** Calcule o VPL a 10% e a 20%. **b)** O que isso diz sobre a TIR? **c)** Como decidir?

**Exercício 10 (reflexão).** O diretor diz: *"Meu projeto paga em 3 anos. Está aprovado."* O que você responde? Que informações você pede?

### Gabarito

**Exercício 1.** **a)** 50.000 ÷ 1,12⁴ = 50.000 ÷ 1,5735 = **R$ 31.775,90**. **b)** 20.000 × 1,08⁵ = 20.000 × 1,4693 = **R$ 29.386,56**. **c)** **Desce**: a 10% vale 1.000 ÷ 1,331 = R$ 751,31; a 14% vale 1.000 ÷ 1,4815 = **R$ 674,97**. Taxa maior, futuro vale menos.

**Exercício 2.** **a)** 1,125 ÷ 1,045 − 1 = **7,66%** ao ano. **b)** 1,08 × 1,05 − 1 = **13,4%** ao ano. **c)** A **real**: moeda de hoje se desconta com taxa real.

**Exercício 3.** Dívida depois do imposto: 8% × 0,66 = **5,28%**. WACC = 0,6 × 14% + 0,4 × 5,28% = 8,40% + 2,112% = **10,51%** ao ano. (⚠️ Se as taxas de entrada são nominais, o WACC é nominal.)

**Exercício 4.** **a)** VPL = **R$ 297,07 mil** (tabela da seção 5.1). **b)** **TIR ≈ 22,1%**: a 20% o VPL ainda é positivo (38,93) e a 25% já é negativo. **c)** Payback simples: **ano 4** (acumulado +50). Descontado: **ano 5** (acumulado descontado +99,50). **d)** A 20% o VPL é **+R$ 38,93 mil**; a 25%, **negativo** (a TIR é 22,1%, e acima dela o VPL fica negativo).

**Exercício 5.** **a)** P1: 4 ÷ 10 = **0,40**; P2: 8 ÷ 40 = **0,20**; P3: 3 ÷ 5 = **0,60**. **b)** **P3 › P1 › P2**. **c)** P2 cria R$ 8 mi, mas **consome R$ 40 mi** para isso: só 20 centavos por real. P3 cria R$ 3 mi com 5 mi: 60 centavos por real. Com orçamento limitado, o dinheiro rende mais nos projetos de IL alto (o [módulo 10](10-decisao-em-portfolio.md) mostra os limites dessa ordem).

**Exercício 6.** **a)** **A**: 1.000 + 2.000 = **3.000**, contra 600 + 2.500 = **3.100** de B. **b)** Em valor presente: A = 1.000 + 200 × 6,1446 = **2.228,91**; B = 600 + 250 × 6,1446 = **2.136,14**. **B é a mais barata.** **c)** O equilíbrio é onde o valor presente de B iguala o de A: 600 + x × 6,1446 = 2.228,91, logo x = **R$ 265,1 mil por ano**. Com OpEx de B **acima** disso, B deixa de ser a mais barata e A passa a ganhar.

**Exercício 7.** **a)** 1 ÷ 1,1⁴ = **0,6830**. **b)** 2.919.254 × 0,6830 = **R$ 1.993.890**. **c)** O acumulado descontado passa de negativo (ano 7) para positivo (ano 8): payback descontado = **ano 8**. (O payback simples é o ano 6.)

**Exercício 8.** **a)** **Q**, com VPL de R$ 20 mi (contra 0,5 mi). **b)** Com R$ 1 mi só cabe P: **escolhe P** (e não Q, que não cabe). **c)** Com R$ 100 mi, Q cria R$ 20 mi; P cria só R$ 0,5 mi e deixa R$ 99 mi parados, a menos que haja outros bons usos para o dinheiro. A TIR de 40% **não decide** sozinha: ela ignora a escala. A decisão passa a ser o **VPL da carteira inteira** ([módulo 10](10-decisao-em-portfolio.md)).

**Exercício 9.** **a)** A 10%: −100 ÷ 1,1 + 230 ÷ 1,21 − 132 ÷ 1,331 = −90,91 + 190,08 − 99,17 = **0**. A 20%: −83,33 + 159,72 − 76,39 = **0**. **b)** **Duas** taxas (10% e 20%) zeram o VPL: a TIR **não é única**. O FCapEx, nesse caso, **não mostra TIR** ("—"). **c)** Olhe o **VPL** à taxa da empresa. Entre 10% e 20% o VPL é **positivo** (a 15%, +0,16 mil, por exemplo); fora desse intervalo, negativo. A TIR não responde, e o VPL, sim.

**Exercício 10.** Payback de 3 anos **não diz se o projeto cria valor**: ignora o que vem **depois** do 3º ano e o valor do dinheiro no tempo. Peça: (1) o **VPL** com a taxa da empresa; (2) a **TIR** frente à taxa; (3) o **payback descontado**; (4) o **cenário pessimista** (e se o preço cair?); (5) a **origem** do caixa projetado. Um projeto que "paga em 3 anos" mas dá prejuízo no longo prazo é possível (por exemplo, com grande reinvestimento ou desmobilização).

---

## Autoavaliação

1. **R$ 1.000 daqui a 3 anos**, a 10% ao ano, valem hoje:
   a) 1.000 b) 751,31 c) 1.331 d) 700
2. A taxa real é a nominal:
   a) menos a inflação (subtração) b) dividida pela inflação, usando (1 + nominal) ÷ (1 + inflação) − 1 c) mais a inflação d) igual
3. Um estudo em **moeda de hoje** deve usar taxa:
   a) nominal b) real c) qualquer uma d) zero
4. O **VPL positivo** significa que o projeto:
   a) rende menos que a taxa b) rende mais que a taxa exigida c) paga em menos de 1 ano d) não tem custo
5. A **TIR** é a taxa que:
   a) zera o VPL b) é igual à inflação c) é a média dos fluxos d) é sempre única
6. O **payback descontado**, comparado ao simples, é:
   a) sempre menor b) igual ou maior c) sempre igual d) sempre zero
7. O **índice de lucratividade** é útil quando:
   a) não há orçamento b) o orçamento é limitado e os projetos têm tamanhos diferentes c) só há um projeto d) o VPL é negativo
8. Somar CapEx e OpEx **sem descontar** pode enganar quando:
   a) as alternativas têm perfis de gasto no tempo diferentes b) as alternativas são idênticas c) só há CapEx d) a taxa é zero

**Gabarito:** 1-b · 2-b · 3-b · 4-b · 5-a · 6-b · 7-b · 8-a.

---

## Erros típicos

| Erro | Por que é um problema | Como evitar |
|---|---|---|
| Somar fluxos de anos diferentes sem descontar | Ignora o valor do dinheiro no tempo | Use sempre o VPL |
| Taxa nominal com fluxo real (ou o contrário) | Distorce o VPL (desconta duas vezes a inflação, ou nenhuma) | Mesma "moeda" nos dois |
| Subtrair a inflação da taxa nominal | O resultado fica um pouco acima da taxa real | Use (1 + nominal) ÷ (1 + inflação) − 1 |
| Decidir só pela TIR | Ignora a escala e pode haver mais de uma | Olhe o VPL e o IL |
| Decidir só pelo payback | Ignora o que vem depois | Use como complemento |
| Comparar alternativas pelo menor CapEx | A mais barata de construir raramente é a mais barata de ter | Compare VPL (e LCC) |
| Taxa de desconto sem dono | Vira "chute" e muda o resultado | Registre a origem com a área financeira |
| Comparar com planilhas de outra convenção | Diferenças de t = 0, meio de ano etc. | Confira a convenção antes |

---

## No FCapEx

- **Criar o estudo e definir taxa, IR, depreciação e rampa:** [manual, capítulo 15](../manual/15-criar-o-estudo.md).
- **Ler VPL, TIR, payback, IL e LCC:** [manual, capítulo 17](../manual/17-resultados.md).
- **Ver o efeito da taxa no VPL (tornado):** [manual, capítulo 18](../manual/18-risco-e-cenarios.md).
- **Comparar projetos por IL:** [manual, capítulo 20](../manual/20-carteira-de-investimentos.md).

---

## Para ir além

- Estude a **anuidade** e a **perpetuidade** (fórmulas para fluxos regulares) e o **custo anual equivalente (CAE)**, bom para comparar ativos de vidas diferentes. ⚠️ Não são calculados no FCapEx.
- Estude a **TIR modificada (MIRR)**, que corrige a hipótese de reinvestimento da TIR.
- Pergunte à área financeira **como a taxa da empresa é definida** (WACC ou taxa de corte) e **de quando é**.
- Próximo módulo: **8. Fluxo de caixa do projeto** (de onde vêm os números que entram no VPL).
