# Módulo 4. Analisar um orçamento

> Os números dos exemplos e dos exercícios são conferidos por um teste automático (`src/dominio/curso_modulo4.test.ts`). Se o motor do FCapEx mudar, o teste avisa e o texto é revisto.
>
> **Pontos para revisão especializada** estão marcados com ⚠️ (as faixas de precisão da AACE e os limites da curva ABC são convenções, não normas rígidas).

**Para quem:** orçamentista, engenheiro de custos, analista de investimentos e gestor.
**Tempo estimado:** 2h (leitura 50 min, exercícios 70 min).
**Pré-requisito:** [Módulo 1](01-estimativa-e-maturidade.md), [Módulo 2](02-estrutura-do-orcamento.md) e [Módulo 3](03-do-preco-ao-custo-total.md).
**Depois deste módulo você será capaz de:**

- fazer uma **primeira passada de verificação** num orçamento antes de confiar nele;
- montar e usar a **curva ABC** para achar onde o dinheiro (e o risco) está;
- decompor o total em **camadas** (líquido, BDI, fretes, tributos, provisão) e usar o **fator total ÷ líquido** para achar classificações erradas;
- medir a **sensibilidade** do orçamento ao câmbio e associar o número a uma **faixa de incerteza**;
- explicar **por que o total mudou** entre duas revisões, separando efeito de quantidade, de preço e cruzado;
- **apresentar** o orçamento como número + faixa + premissas.

---

## 1. Analisar não é conferir a soma

Um orçamento pode estar **somado corretamente** e estar **errado**: uma unidade trocada, uma classificação equivocada, um item grande sem cotação, um câmbio defasado. Analisar é fazer ao orçamento as perguntas que revelam isso **antes** de alguém tomar uma decisão com ele.

As perguntas, na ordem em que as seções seguintes as respondem:

| Pergunta | Ferramenta | Seção |
|---|---|:-:|
| O orçamento está **completo e íntegro**? | Verificações de integridade | 2 |
| **Onde está o dinheiro?** | Curva ABC | 3 |
| **De onde vem** o total (e as linhas fora do padrão)? | Composição e fator total ÷ líquido | 4 |
| O quanto o número **depende de premissas** (câmbio)? | Sensibilidade | 5 |
| Qual é a **margem de erro** que cabe ao número? | Faixa da classe | 5 |
| **O que mudou** desde a versão anterior? | Comparação de revisões | 6 |
| O número é **firme** o bastante para a decisão? | Maturidade | 7 |

---

## 2. Primeira passada: integridade

Antes de analisar números, confirme que o orçamento **está inteiro**. Lista curta:

| Verificação | Como no FCapEx | O que procurar |
|---|---|---|
| **Linhas incompletas ou com erro** | Os contadores *ok · incompletas · com erro* acima da grade | Essas linhas **não entram nos totais**. O total está **subestimado** pelo que falta |
| **Linhas sem origem do preço** | Rodapé do detalhe de Maturidade | Contam como não firmes ([manual, capítulo 10](../manual/10-maturidade-e-classe-aace.md)) |
| **Soma dos subtotais = total** | Subtotais nos títulos × Total Geral | Linha fora de qualquer grupo, ou grupo duplicado ([Módulo 2](02-estrutura-do-orcamento.md)) |
| **Unidades** | Descrição × unidade × preço | Erros de fator 1.000 (t × kg) não aparecem no Check |
| **Quantidades zero ou vazias** | Coluna Quantidade | Decisão (com observação) ou omissão |
| **Câmbio e data-base** | Parâmetros do projeto | Câmbio cadastrado coerente com a data-base declarada |
| **Itens duplicados** | Filtrar por descrição | Mesmo item em dois grupos |

> **Regra de ouro:** nunca analise (nem apresente) um orçamento com linhas incompletas ou com erro sem **dizer** quantas são e quanto valem. O sistema avisa, mas é você quem informa o leitor.

---

## 3. Curva ABC (Pareto)

Em quase todo orçamento, **poucos itens concentram a maior parte do valor**. A curva ABC organiza isso:

1. **Ordene** os itens do **maior para o menor valor** (Total geral).
2. Calcule a **participação** de cada um no total e o **acumulado**.
3. Classifique, por convenção:
   - **A:** os itens que levam o acumulado **até cerca de 80%** do valor;
   - **B:** os seguintes, **até cerca de 95%**;
   - **C:** o resto.

> ⚠️ Os cortes **80% / 95%** são convenção, não norma. Algumas empresas usam 70/90 ou 75/95. O importante é **fixar o critério** e usá-lo sempre. Neste curso: o item é **A** se o acumulado **antes** dele é menor que 80%; **B** se for menor que 95%; **C** nos demais.

### Exemplo: a Planta de Britagem

Total geral (com BDI, fretes, tributos e provisão): **R$ 8.193.162,87**.

| # | Item | Total geral (R$) | % do total | % acumulado | Classe |
|:-:|---|---:|---:|---:|:-:|
| 1 | Britador de mandíbulas | 5.148.760,33 | 62,84% | 62,84% | **A** |
| 2 | Correia transportadora | 1.144.066,12 | 13,96% | 76,81% | **A** |
| 3 | Concreto estrutural | 1.000.018,33 | 12,21% | 89,01% | **A** |
| 4 | Aço CA-50 | 645.126,17 | 7,87% | 96,89% | B |
| 5 | Aterro compactado | 136.671,82 | 1,67% | 98,55% | C |
| 6 | Escavação mecanizada | 118.520,10 | 1,45% | 100,00% | C |

**Três dos seis itens (50%) somam 89,01% do valor.** O britador sozinho é quase dois terços do orçamento.

### Para que serve

- **Onde gastar esforço de cotação.** Pedir cotação firme dos itens **A** é o caminho mais curto para subir a maturidade ([Módulo 1](01-estimativa-e-maturidade.md)). Um erro de 1% no preço do britador (R$ 51.487,60) pesa **43 vezes** mais do que o mesmo erro na escavação (R$ 1.185,20).
- **Onde revisar com mais rigor** unidades, quantidades e classificação.
- **Como explicar** o orçamento a quem decide: "o número depende de três itens".
- **Onde negociar.** Os itens A são os que valem a negociação.

> A curva ABC não diz que os itens C são sem importância: **eles podem ter erro de escopo**. Mas diz onde o **valor** está.

---

## 4. De onde vem o total: composição e fator

### 4.1 As camadas

O total geral é o **valor líquido** (quantidade × preço × câmbio) **mais** acréscimos: BDI, fretes, tributos e provisão. Na Planta de Britagem:

| Camada | R$ | % do total geral | % dos acréscimos |
|---|---:|---:|---:|
| Valor líquido | 6.901.175,00 | 84,23% | |
| BDI | 130.733,71 | 1,60% | 10,12% |
| Fretes (nacional + internacional) | 299.792,00 | 3,66% | 23,20% |
| Tributos | 813.842,24 | 9,93% | 62,99% |
| Provisão | 47.619,92 | 0,58% | 3,69% |
| **Acréscimos (total)** | **1.291.987,87** | 15,77% | 100% |
| **Total geral** | **8.193.162,87** | 100% | |

O total geral é **1,1872 vezes** o líquido: os acréscimos somam **18,72%** do líquido. A camada mais pesada, de longe, são os **tributos** (63% dos acréscimos). Por isso a **classificação** (Tipo e Natureza) e as **alíquotas** merecem tanta atenção ([Módulo 3](03-do-preco-ao-custo-total.md)).

### 4.2 O fator total ÷ líquido por linha

Dividir o **Total geral** da linha pelo seu **valor líquido** dá o **fator**: "quantos reais de custo total para cada real de preço". Ele depende **só** da classificação e das camadas aplicadas, não do preço:

| Linha | Líquido (R$) | Total geral (R$) | Fator | O que explica |
|---|---:|---:|---:|---|
| Escavação · Aterro | 88.800 · 102.400 | 118.520,10 · 136.671,82 | **1,3347** | C nacional, com BDI Obras Civis |
| Concreto | 713.575,00 | 1.000.018,33 | **1,4014** | Idem, mais provisão de 5% |
| Aço · Correia | 568.400 · 1.008.000 | 645.126,17 · 1.144.066,12 | **1,1350** | F nacional, frete de 3% |
| Britador | 4.420.000,00 | 5.148.760,33 | **1,1649** | F importado, dois fretes |

Referências úteis (com as alíquotas iniciais):

- **Fornecimento nacional, sem BDI e sem frete:** 1 ÷ 0,9075 = **1,1019** (só PIS e COFINS).
- **Construção nacional, com BDI Obras Civis:** 1,1445 ÷ 0,8575 = **1,3347**.

**Como usar:** liste o fator de cada linha e procure as **que fogem do padrão do seu grupo**. Uma linha de "fornecimento" com fator **1,33** provavelmente foi classificada como serviço (ou recebeu BDI e ISS). É uma checagem barata que acha erros de **Tipo**, de **BDI** e de **tributo ligado** que o Check não vê.

---

## 5. Sensibilidade e faixa de incerteza

### 5.1 Sensibilidade ao câmbio

O orçamento tem **premissas** que não são certas. A mais comum é o **câmbio**. Pergunte: *"se o dólar variar 10%, quanto muda o total?"*

| Dólar | Total geral (R$) | Variação sobre R$ 8.193.162,87 |
|---:|---:|---:|
| R$ 4,68 (−10%) | 7.680.325,41 | −512.837,47 (−6,26%) |
| **R$ 5,20 (base)** | **8.193.162,87** | |
| R$ 5,50 (+5,8%) | 8.489.030,64 | +295.867,77 (+3,61%) |
| R$ 5,72 (+10%) | 8.706.000,34 | +512.837,47 (+6,26%) |

A exposição vem **toda do britador**: o equipamento (US$ 850.000) e o frete marítimo (US$ 45.000) são em dólar. Conta de conferência:

> (850.000 + 45.000) × 5,20 × 10% ÷ 0,9075 = **R$ 512.837,47**

O "÷ 0,9075" é o *gross-up* dos tributos "por dentro" ([Módulo 3](03-do-preco-ao-custo-total.md)). **Uma variação de 10% no dólar move o CapEx em 6,3%**, mais do que a provisão total do orçamento. Essa informação interessa a quem decide.

### 5.2 A faixa da classe

Lembre do [Módulo 1](01-estimativa-e-maturidade.md): cada classe tem uma **faixa típica de erro**. Para um orçamento de **Classe 4** de R$ 8.193.162,87:

| | Mínimo (pior para baixo) | Máximo (pior para cima) |
|---|---:|---:|
| Faixa típica (−15% a −30% · +20% a +50%) | R$ 5,74 a 6,96 milhões | R$ 9,83 a 12,29 milhões |

> ⚠️ **As faixas são valores usuais da recomendação AACE 18R-97 para indústrias de processo**, reproduzidas de memória. Variam com o setor e a qualidade do processo. Confirme com o especialista e cite a norma completa na versão final.

Interpretação: **o orçamento é de R$ 8,19 milhões, mas pode ser de cerca de R$ 5,7 a R$ 12,3 milhões**. É isso que um orçamento de Classe 4 sustenta, e é isso que deve ser dito, **junto com o número**.

---

## 6. Comparar revisões e explicar variações

Quando o total muda, a pergunta é **"por quê?"**. O FCapEx compara duas revisões linha a linha ([manual, capítulo 11](../manual/11-revisoes-comparacao-e-saidas.md)); a análise é decompor a variação em **causas**.

### 6.1 As causas possíveis

| Causa | Como aparece |
|---|---|
| **Escopo** (item novo, removido) | Linhas *novo* / *removido* |
| **Quantidade** | *alterado: quantidade X → Y* |
| **Preço** | *alterado: preço X → Y* |
| **Classificação / BDI / provisão** | *alterado: classificação*, *BDI/provisão* |
| **Câmbio, tributos, fretes** | **Não** aparecem como "alterado": o total muda sem causa visível na linha |
| **Correção de erro** | Variação grande numa linha, descrição igual |

> ⚠️ Como cada revisão emitida carrega o câmbio, os tributos e os fretes da sua emissão, **uma variação sem causa na coluna *Mudança* costuma ser um parâmetro** que mudou entre uma revisão e outra (a revisão em edição usa os parâmetros de hoje).

### 6.2 Um exemplo: Rev 0 → Rev 1

No manual, a Rev 1 teve duas mudanças: a quantidade da escavação foi de 4.800 para 5.200 m³ e o preço do aço foi de R$ 9,80 para R$ 10,40 por kg.

| Mudança | Variação (R$) | % da variação total |
|---|---:|---:|
| Escavação: quantidade +400 m³ | +9.876,67 | 20,0% |
| Aço: preço +R$ 0,60/kg | +39.497,52 | 80,0% |
| **Total** | **+49.374,20** | **100%** (+0,60% do orçamento) |

Aqui cada linha mudou **uma coisa só**, e a leitura é direta. O aço, embora seja um item B, explica **80%** da variação: um aumento de apenas 6,1% no preço, num item de R$ 645 mil.

### 6.3 Quando preço e quantidade mudam juntos

Se uma mesma linha muda nas duas, a variação se divide em **três** parcelas:

- **efeito quantidade** = variação da quantidade × **preço antigo**;
- **efeito preço** = variação do preço × **quantidade antiga**;
- **efeito cruzado** = variação da quantidade × variação do preço (o "x" entre as duas).

Exemplo: o **concreto** vai de **620,5 m³ × R$ 1.150** para **700 m³ × R$ 1.200** (com BDI e provisão de 5%).

| | R$ |
|---|---:|
| Total da linha antes | 1.000.018,33 |
| Total da linha depois | 1.177.192,87 |
| **Variação** | **+177.174,53** |
| Efeito quantidade (700 m³ ao preço antigo) | +128.124,83 |
| Efeito preço (R$ 1.200 sobre a quantidade antiga) | +43.479,06 |
| Efeito cruzado | +5.570,64 |

A maior parte (72%) vem da **quantidade**: é uma pergunta para a **engenharia** (o que mudou no projeto?). Só 25% vêm do **preço**, uma pergunta para **suprimentos**. Separar as duas ajuda a perguntar à pessoa certa.

---

## 7. Maturidade e curva ABC juntas

A maturidade ([Módulo 1](01-estimativa-e-maturidade.md)) diz **quanto do valor é firme**; a curva ABC diz **onde está o valor**. Juntas, dizem **o que fazer para subir a maturidade**.

Na Planta de Britagem (Classe 4, meta de **0% a 20%** de cotações firmes), suponha que só a **correia** esteja em cotação firme:

- Maturidade: 1.144.066,12 ÷ 8.193.162,87 = **14,0%**, **dentro da meta**.

Se o **britador** (item A, 62,84% do valor) também passar a cotação firme:

- Maturidade: (5.148.760,33 + 1.144.066,12) ÷ 8.193.162,87 = **76,8%**, **acima da meta** da Classe 4.

A conclusão: **um só item A mudou a situação** do orçamento. O que se faz com isso depende do objetivo: se o projeto ainda é um estudo (Classe 4), tanta firmeza pode indicar que a classe está subestimada ou que o esforço de cotação foi antecipado; se é um orçamento de autorização (Classe 3, meta 40% a 60%), 76,8% ainda está **acima**, e a decisão é qual item voltar para estimativa ou se a classe do projeto mudou.

---

## 8. Apresentar o orçamento

O que se leva a quem decide não é uma tabela, e sim **um número com contexto**:

| Elemento | Exemplo (Planta de Britagem) |
|---|---|
| **Número e faixa** | R$ 8,19 milhões, Classe 4; faixa típica de R$ 5,7 a R$ 12,3 milhões |
| **Onde está o valor** | 3 itens (britador, correia e concreto) somam 89% |
| **Premissas críticas** | Dólar a R$ 5,20: ±10% muda o total em ±R$ 513 mil (6,3%) |
| **Firmeza** | 14% do valor com preço firme; meta da classe: 0% a 20% |
| **O que falta** | Linhas incompletas (se houver), itens sem origem, escopo em aberto |
| **Próximo passo** | Cotação firme do britador (item A) |

Esse quadro cabe em uma página e responde às perguntas que o gestor faria.

---

## Exercícios

Resolva primeiro, sem olhar o gabarito. Use os números da Planta de Britagem deste módulo.

**Exercício 1 (ABC).** **a)** Quantos itens do orçamento formam os primeiros 80% do valor? **b)** Qual a classe do Aço CA-50 e por quê? **c)** Um erro de **1%** no preço do britador muda o total em quanto (R$ e %)? E um erro de 1% no preço da escavação?

**Exercício 2 (composição).** O gestor pergunta: *"Quanto de imposto temos no CapEx?"*. Responda em R$, em % do total geral e em % do valor líquido. Que camada pesa mais nos acréscimos?

**Exercício 3 (fator).** Numa revisão de outro Mapa, uma linha de **"fornecimento de bomba"** (nacional) aparece com fator total ÷ líquido de **1,3347**. Qual é a explicação mais provável? E o valor esperado do fator se fosse um fornecimento nacional sem BDI e sem frete?

**Exercício 4 (câmbio).** O dólar vai de R$ 5,20 para R$ 5,50. Qual é o novo total geral e a variação em R$ e em %? Qual linha explica toda a variação?

**Exercício 5 (preço × quantidade).** No concreto, a quantidade passa de 620,5 para **700 m³** e o preço de R$ 1.150 para **R$ 1.200**. Calcule os três efeitos e diga qual pergunta fazer a quem.

**Exercício 6 (faixa).** Apresente o orçamento de R$ 8.193.162,87, Classe 4, com a faixa típica da seção 5.2. Por que não apresentar só "R$ 8,19 milhões"?

**Exercício 7 (revisões).** O total subiu de R$ 8.193.162,87 para R$ 8.242.537,07 (**+0,60%**). O gestor diz: *"menos de 1%, está tudo bem"*. O que você responde? Que verificações faz antes de concordar?

**Exercício 8 (reflexão).** Um orçamentista de sua equipe propõe cortar a análise: *"o Check está tudo verde, então o orçamento está certo"*. Dê **três** razões pelas quais isso não basta.

### Gabarito

**Exercício 1.** **a)** Os três primeiros itens (britador, correia e concreto) somam **89,01%**; só os dois primeiros somam 76,81%, que ainda não chega a 80%, então o terceiro entra para completar a classe A. Ou seja, **3 de 6 itens (50%)** formam a classe A. **b)** **B**: o acumulado antes dele é 89,01% (entre 80% e 95%). **c)** 1% × 5.148.760,33 = **R$ 51.487,60**, ou **0,63%** do total. Na escavação: 1% × 118.520,10 = **R$ 1.185,20**, ou **0,014%** do total. O erro no britador pesa cerca de **43 vezes** mais.

**Exercício 2.** Tributos: **R$ 813.842,24**, ou **9,93%** do total geral e **11,79%** do valor líquido (R$ 6.901.175,00). Nos acréscimos de R$ 1.291.987,87, os tributos são **62,99%**: a camada que mais pesa. O tributo está no cálculo de **todas** as linhas, o que torna a **classificação** do Tipo e da Natureza uma variável de primeira ordem.

**Exercício 3.** 1,3347 é o fator de uma linha de **construção** (serviço) nacional com **BDI Obras Civis** (1,1445 ÷ 0,8575). A bomba provavelmente foi classificada como serviço (C, S, T ou M) em vez de **F**, ou recebeu BDI e ISS. Para um **fornecimento nacional sem BDI e sem frete**, o fator esperado é 1 ÷ 0,9075 = **1,1019** (só PIS e COFINS), e um pouco mais se houver frete. O erro é de cerca de **21%** (1,3347 ÷ 1,1019) sobre o valor da linha.

**Exercício 4.** Novo total: **R$ 8.489.030,64**. Variação: **+R$ 295.867,77** (+3,61%). Toda a variação vem do **britador** (único item em dólar): o equipamento de US$ 850.000 e o frete marítimo de US$ 45.000, vezes 0,30 de variação, dividido por 0,9075: (895.000 × 0,30) ÷ 0,9075 = R$ 295.867,77.

**Exercício 5.** Variação: **+R$ 177.174,53**. **Quantidade:** (700 − 620,5) m³ ao preço antigo, **+R$ 128.124,83** (72%): pergunta à **engenharia**: o que mudou de projeto para o volume de concreto crescer 12,8%? **Preço:** R$ 50/m³ sobre 620,5 m³, **+R$ 43.479,06** (25%): pergunta a **suprimentos**: qual cotação sustenta o preço novo? **Cruzado:** **+R$ 5.570,64** (3%): o "x" entre as duas.

**Exercício 6.** *"O CapEx estimado é de R$ 8,19 milhões. Como é uma estimativa de **Classe 4**, o custo final pode ficar entre cerca de **R$ 5,7 e R$ 12,3 milhões**. Quase 89% do valor está em três itens (britador, correia e concreto), e o dólar, a R$ 5,20, responde por ±R$ 0,5 milhão para cada 10% de variação."* Só "R$ 8,19 milhões" passa **falsa precisão**, vira promessa e esconde o que o gestor precisa saber: a margem, os itens críticos e as premissas.

**Exercício 7.** Menos de 1% **não** significa "tudo bem": (a) olhe **o que** mudou: dois itens de áreas diferentes, 80% do aumento vem do **preço do aço** (+6,1%): é uma tendência de mercado? vale para outros itens? (b) Confira se há **itens novos vazios** (que valem R$ 0,00 e vão **aumentar** o total quando preenchidos); (c) verifique **câmbio, tributos e fretes**: cada revisão emitida usa os da sua emissão, então uma mudança neles pode esconder diferenças; (d) confira se não há linhas **incompletas ou com erro** (fora do total); (e) pergunte se houve mudança de **escopo**. A pergunta certa é "**por quê?**", não "quanto?".

**Exercício 8.** (1) O Check só detecta **campos vazios, valores inválidos, moeda sem câmbio e tributos impossíveis**; não detecta **unidades trocadas**, **classificação plausível mas errada**, **itens duplicados** nem **escopo omitido**. (2) "Verde" diz que a linha **calcula**, não que o **preço é firme** (a maturidade é outro indicador) nem que o orçamento **serve à decisão**. (3) Linhas **incompletas ou com erro** ficam **fora dos totais**, e só os contadores avisam. Some a isso o fato de que **câmbio e parâmetros** podem estar defasados sem que nenhuma linha fique vermelha.

---

## Autoavaliação

1. Na curva ABC, os itens **A** são:
   a) os de menor valor b) os que concentram a maior parte do valor c) os já contratados d) os importados
2. O **fator total ÷ líquido** de uma linha serve para:
   a) calcular o BDI b) achar classificações e BDIs fora do padrão c) definir a classe AACE d) converter moeda
3. Quando o total muda entre revisões **sem nenhuma linha "alterada"**, a causa mais provável é:
   a) erro de soma b) mudança em câmbio, tributos ou fretes c) item removido d) mudança de classe
4. O **efeito cruzado** é:
   a) o efeito do câmbio b) o produto das variações de quantidade e de preço c) a soma dos fretes d) o efeito da provisão
5. Um orçamento de Classe 4 deve ser apresentado como:
   a) um número único b) um número com a faixa e as premissas c) a lista de itens d) o BDI final
6. A **maior camada de acréscimo** no exemplo da Planta de Britagem são os:
   a) fretes b) tributos c) BDI d) provisão
7. A exposição do exemplo ao dólar vem de:
   a) todos os itens b) só do britador (e do frete marítimo em dólar) c) do aço d) da escavação

**Gabarito:** 1-b · 2-b · 3-b · 4-b · 5-b · 6-b · 7-b.

---

## Erros típicos

| Erro | Por que é um problema | Como evitar |
|---|---|---|
| Apresentar o total sem dizer quantas linhas estão incompletas | O total está subestimado e ninguém sabe | Informe os contadores junto com o número |
| Distribuir o esforço de cotação por linha, e não por valor | Cem linhas pequenas não compensam um item A sem cotação | Use a curva ABC |
| Concluir que a variação é pequena porque o percentual é pequeno | Uma variação de 0,6% pode esconder compensações grandes | Decomponha a variação por linha e por causa |
| Comparar revisões com câmbio diferente sem avisar | Mistura de efeito de projeto com efeito de mercado | Registre o câmbio das duas revisões |
| Reduzir a análise ao Check | O Check não vê unidades, classificação nem escopo | Faça as verificações da seção 2 |
| Mostrar um número sem faixa | Falsa precisão, vira promessa | Número + classe + faixa + premissas |
| Usar a curva ABC e esquecer o escopo | Itens C podem ter erro de escopo | Confira a lista de itens contra a EAP ([Módulo 2](02-estrutura-do-orcamento.md)) |

---

## No FCapEx

- **Subtotais por grupo e filtros com indicadores:** [capítulo 8](../manual/08-a-grade-de-trabalho.md). A grade **não ordena** por valor: para montar a curva ABC, exporte o Excel e ordene a aba **Mapa** pela coluna *Total geral (R$)* (a aba tem filtro), ou use os filtros da grade para somar grupos específicos.
- **Resumo por grupo, por tipo, por natureza, por BDI, por moeda e maturidade:** aba **Resumo** do Excel exportado, [capítulo 11](../manual/11-revisoes-comparacao-e-saidas.md).
- **Comparar** (cartão do Mapa) e consulta de revisões antigas: [capítulo 11](../manual/11-revisoes-comparacao-e-saidas.md).
- **Maturidade e aderência à meta:** [capítulo 10](../manual/10-maturidade-e-classe-aace.md).

---

## Para ir além

- AACE International, *Recommended Practice 18R-97* (classes e faixas de precisão). ⚠️ Confirmar edição e citação na versão final.
- Próximo módulo: **5. Custos operacionais (OpEx)** (o que entra, como estimar e como o OpEx conversa com o CapEx).
