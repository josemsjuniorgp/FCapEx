# 17. Resultados

**Para que serve:** ler o que o estudo diz sobre o projeto: **VPL, TIR, payback, índice de lucratividade, custo do ciclo de vida**, o **fluxo de caixa ano a ano**, o **quadro de custo por tonelada** e o efeito da **partida no meio do ano**.
**Quem faz:** todos os papéis veem. Só **Administrador** e **Orçamentista** alteram os dados.
**Quanto tempo leva:** 20 minutos para ler e conferir com calma.
**Antes de começar:** o estudo com CapEx, OpEx e receita preenchidos ([capítulos 15 e 16](16-capex-receitas-e-opex-do-estudo.md)).
**Depois deste capítulo:** você sabe o que cada indicador mede, lê o fluxo de caixa linha a linha, entende o **ano de transição** e sabe quando desconfiar do resultado.

> O exemplo é a **Alternativa base** da Planta de Britagem. Os números foram conferidos por teste automático e **as contas são refeitas nos testes** (por exemplo, o VPL é a soma dos fluxos descontados, e a TIR é a taxa que zera esse VPL).
>
> **⚠️ Resultado de exemplo.** O VPL de R$ 10,7 mi só vale para as **premissas do exemplo** (preço de R$ 20/t, taxa de 10%). Não é uma referência para outros projetos.

---

## 1. Os sete indicadores do topo

![Cabeçalho do estudo: etiquetas e sete indicadores](img/17-01-indicadores.png)

| Indicador | O que mede | Alternativa base |
|---|---|---|
| **VPL** | O valor que o projeto cria, **já descontada a taxa**, em R$ de hoje | **R$ 10,7 mi** |
| **TIR** | A taxa de retorno do projeto. Compare com a taxa de desconto | **23,5% a.a.** (acima dos 10%) |
| **Payback** | Em que ano o caixa **acumulado** volta a ser positivo | **ano 6** |
| **CapEx** | Investimento inicial (Mapas + adicional) | **R$ 9,7 mi** |
| **OpEx anual (ano cheio)** | Custo de operar num ano de produção plena | **R$ 17,9 mi** (receita de R$ 21,8 mi) |
| **Índice de lucratividade** | VPL ÷ valor presente do CapEx: o valor criado **por real investido** | **1,23** |
| **Custo do ciclo de vida** | CapEx + reinvestimentos + todo o OpEx do horizonte | **R$ 374 mi** |

### 1.1 VPL

O **valor presente líquido** traz cada fluxo de caixa para hoje, dividindo por (1 + taxa) elevado ao ano, e soma tudo:

> VPL = Σ caixa do ano *t* ÷ (1 + taxa)^*t*, para *t* = 1 … 22

O sistema considera o caixa **no fim de cada ano**. **VPL positivo** quer dizer que o projeto rende **mais** que a taxa de desconto; **negativo**, que rende menos. O VPL é o critério principal da decisão.

### 1.2 TIR

A **taxa interna de retorno** é a taxa de desconto que **zera o VPL**. Se a TIR (23,5%) está acima da taxa exigida (10%), o projeto passa. O sistema calcula por tentativas (bisseção). **Sem TIR** (aparece "—") quando o fluxo não troca de sinal, ou seja, o projeto só tem saídas ou só tem entradas.

### 1.3 Payback

O **payback** é o primeiro ano em que o caixa acumulado fica positivo. No exemplo, **ano 6**: o dinheiro investido volta no 6º ano do projeto, 4 anos depois da partida da operação. Há também o **payback descontado** (ano 8), que usa os fluxos já descontados; ele aparece logo abaixo do título do cartão **Fluxo ano a ano**. "Não paga" quer dizer que o acumulado não volta a ficar positivo dentro do horizonte.

### 1.4 Índice de lucratividade (IL)

> IL = VPL ÷ valor presente do CapEx inicial

No exemplo: R$ 10,67 mi ÷ R$ 8,67 mi = **1,23**. O valor presente do CapEx (R$ 8,67 mi) é menor que o CapEx nominal (R$ 9,69 mi) porque parte do gasto cai no ano 2 e é descontada. O IL é a base do **ranking da Carteira** ([capítulo 20](20-carteira-de-investimentos.md)): com orçamento limitado, vale mais o projeto que cria mais valor **por real investido**, e não o de maior VPL.

O denominador usa só o **CapEx inicial**, sem reinvestimentos ([capítulo 19](19-incentivo-e-paradas.md)).

### 1.5 Custo do ciclo de vida

O **LCC** soma o CapEx, os reinvestimentos e o OpEx de **todos** os anos. É a medida certa para comparar alternativas que trocam CapEx por OpEx. No exemplo, o LCC é de **R$ 374,1 mi** na frota própria e **R$ 381,4 mi** na terceirizada.

---

## 2. O fluxo ano a ano

Na aba **Resultados**, o cartão **Fluxo ano a ano** mostra, para cada ano, a conta inteira em R$ milhões.

![Fluxo ano a ano](img/17-03-fluxo-ano-a-ano.png)

**Como ler uma linha** (ano 4, o primeiro de produção plena, em R$):

| Linha | Cálculo | Valor |
|---|---|---|
| Receita líquida | 1.200.000 t × R$ 20 × (1 − 9,25%) | 21.780.000 |
| (−) OpEx | custo de ano cheio | 17.856.232 |
| **= EBITDA** | receita − OpEx | **3.923.768** |
| (−) Depreciação | R$ 9.693.162,87 ÷ 10 anos | 969.316 |
| = Lucro tributável | EBITDA − depreciação | 2.954.452 |
| (−) IR + CSLL | 34% do lucro tributável | 1.004.514 |
| **Caixa do ano** | EBITDA − IR − CapEx − reinvestimentos | **2.919.254** |

O **IR** é calculado sobre **EBITDA − depreciação**, mas o **caixa** sai do **EBITDA − IR**. A depreciação **não sai do bolso**: ela só reduz o imposto. Por isso o caixa (R$ 2,92 mi) é maior que o lucro depois do imposto (R$ 1,95 mi).

### 2.1 O começo do fluxo

| Ano | Fase | Receita | OpEx | EBITDA | CapEx | Caixa | Acumulado |
|---|---|---|---|---|---|---|---|
| 1 | Obra | 0 | 0 | 0 | 7.980.833 | −7.980.833 | −7.980.833 |
| 2 | **Transição** | 8.353.973 | 8.220.640 | 133.333 | 1.712.330 | −1.578.998 | −9.559.830 |
| 3 | Operação (90%) | 19.602.000 | 16.905.044 | 2.696.956 | 0 | 2.109.558 | −7.450.272 |
| 4 | Operação | 21.780.000 | 17.856.232 | 3.923.768 | 0 | 2.919.254 | −4.531.017 |
| 6 | Operação | 21.780.000 | 17.856.232 | 3.923.768 | 0 | 2.919.254 | **+1.307.491** |

O caixa acumulado vira positivo no **ano 6** (payback). O IR do ano 2 é zero: o lucro tributável ainda é negativo (EBITDA de R$ 133 mil contra depreciação de R$ 531 mil). No ano 22 o acumulado chega a **R$ 44,5 mi**.

### 2.2 O gráfico do fluxo de caixa

![Fluxo de caixa do projeto](img/17-02-fluxo-de-caixa.png)

As **barras** são o caixa de cada ano (vermelho = investimento, saída líquida) e a **linha** é o caixa acumulado. O ponto em que a linha cruza o zero é o payback. Um formato "afundar, subir, estabilizar" é o normal de um projeto saudável. Preste atenção se a linha **volta a cair** no meio do horizonte: são reinvestimentos ou paradas ([capítulo 19](19-incentivo-e-paradas.md)).

---

## 3. O ano de transição (partida no meio do ano)

Quando o estudo está **vinculado ao Cronograma** ([capítulo 14](14-cronograma.md)), a obra raramente termina em ano inteiro. No exemplo ela dura 530 dias: a operação começa em **12/08/2028**, com **54,8%** do segundo ano já em operação.

O sistema trata esse ano como **ano de transição**: ele **ainda recebe CapEx** (R$ 1,71 mi) **e já opera** em 54,8% do ano, na rampa de 70%. É por isso que, na tabela acima, o ano 2 tem receita **e** CapEx.

![Cartão Partida no meio do ano](img/17-04-partida-no-meio-do-ano.png)

O cartão **Partida no meio do ano** mostra o que isso muda:

| Modelo | VPL | TIR | Payback |
|---|---|---|---|
| **Com a data real da partida (ano de transição)** | **R$ 10,67 mi** | 23,5% | ano 6 |
| Sem transição (a operação só começa no ano 3) | R$ 8,66 mi | 19,9% | ano 7 |
| **Diferença** | **+ R$ 2,01 mi** | | |

Operar 4,6 meses antes (e não esperar o ano 3 inteiro) vale R$ 2 mi de VPL. A caixa **Usar a data de partida da operação** liga e desliga isso. **Deixe ligada** (recomendado): é o que reflete o cronograma. Desligue só para comparar com um estudo antigo, feito em anos inteiros.

---

## 4. CapEx por ano-calendário

Quando o projeto tem a data de partida, o cartão **CapEx por ano-calendário** mostra em que **ano do calendário** cai cada parte do CapEx (no exemplo, **R$ 7,00 mi em 2027** e **R$ 2,70 mi em 2028**).

![CapEx por ano-calendário](img/17-05-capex-por-ano-calendario.png)

Quem tem acesso à Carteira vê o aviso *"alimenta o orçamento da Carteira"*: é com esses valores que o orçamento de cada ano é testado ([capítulo 20](20-carteira-de-investimentos.md)). Estudo vinculado ao Cronograma tem o valor **exato** (atividade a atividade); sem vínculo, é **proporcional aos dias**.

---

## 5. Custo por tonelada

O cartão **Custo por t** do início da aba é o quadro explicado no [capítulo 12](12-opex-do-projeto.md): custo industrial, custo até o destino, parcelas fixa e variável. Preencha a **Produção de referência** (1.200.000 t/ano) para ver os valores por tonelada.

---

## O que observar

- **Os indicadores respondem juntos.** VPL positivo, TIR acima da taxa e IL acima de zero dizem a mesma coisa. Se discordarem (VPL positivo e TIR abaixo da taxa), confira o fluxo: há algo estranho.
- **Payback não é critério de valor.** Ele só diz **quando** o dinheiro volta. Dois projetos com o mesmo payback podem ter VPL muito diferentes.
- **VPL é em R$ de hoje.** O VPL de R$ 10,7 mi vale R$ 10,7 mi hoje, não em 2049.
- **Depreciação não é caixa.** Ela entra na conta do IR, mas não no caixa.
- **Prejuízo não gera crédito.** No modelo, o IR é zero nos anos de lucro tributável negativo e **não há compensação** de prejuízo em anos seguintes.
- **Uma TIR enorme com CapEx baixo engana.** O IL e o VPL mostram a escala.
- **O resultado depende da rampa e da transição.** Confira as duas antes de comparar estudos.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| **TIR** aparece como "—" | O fluxo não troca de sinal, ou troca mais de uma vez (a TIR não é única) | Confira se há receita (ou economia) e CapEx; se o fluxo tem gastos grandes no fim, decida pelo VPL |
| **Payback**: "não paga" | O caixa acumulado não fica positivo no horizonte | Aumente a receita, reduza o custo ou alongue o horizonte |
| VPL muito alto de repente | Alguma linha com quantidade ou preço exagerado | Confira cada linha nas abas **Receitas** e **OpEx** |
| O cartão **Partida no meio do ano** não aparece | O estudo não está vinculado ao Cronograma, ou a obra termina em ano inteiro | Aplique o Cronograma ([capítulo 14](14-cronograma.md)) |
| O VPL mudou depois de uma alteração no Cronograma | O estudo vinculado acompanha | Esperado. Registre uma revisão antes de grandes mudanças |
| O CapEx por ano-calendário não aparece | O projeto não tem data de partida | Preencha-a na aba **Cronograma** ou na **Visão geral** |
| O IL não aparece | O CapEx é zero | Preencha o CapEx |

## Veja também

- Capítulo anterior: [16. CapEx, receitas e OpEx do estudo](16-capex-receitas-e-opex-do-estudo.md). Próximo: [18. Risco e cenários](18-risco-e-cenarios.md).
- No curso: [Módulo 7. Matemática financeira de projetos](../curso/07-matematica-financeira.md) (VPL, TIR, payback e IL, com as contas) e [Módulo 8. Fluxo de caixa do projeto](../curso/08-fluxo-de-caixa.md) (da receita ao caixa).
