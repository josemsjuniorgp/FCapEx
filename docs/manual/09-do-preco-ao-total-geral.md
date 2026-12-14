# 9. Do preço unitário ao total geral

**Para que serve:** entender como o FCapEx transforma o preço unitário digitado em cada linha no **Total geral**: câmbio, BDI, fretes, tributos e provisão, nesta ordem, e como ler o semáforo **Check**.
**Quem faz:** **Administrador** e **Orçamentista** preenchem as colunas de cada linha. As regras de cálculo (câmbio, tributos, fretes, BDI) são do projeto ([capítulo 5](05-padroes-e-parametros.md)). Todos os papéis veem os resultados.
**Quanto tempo leva:** 25 minutos. É o capítulo mais importante para quem orça.
**Antes de começar:** ter o Mapa com itens ([capítulo 8](08-a-grade-de-trabalho.md)) e câmbio, tributos, fretes e BDI do projeto conferidos ([capítulo 5](05-padroes-e-parametros.md)).
**Depois deste capítulo:** você sabe o que cada coluna calculada significa, por que uma linha está **Incompleta** ou com **Erro** e como conferir um total à mão.

> ⚠️ **Dois pontos para validação de um especialista** (marcados no texto): a forma como os **tributos** entram no preço ("por dentro") e o fato de o modelo **não tratar créditos tributários recuperáveis**. O cálculo é uma modelagem do FCapEx e **não substitui a orientação do seu contador ou tributarista**.
>
> O exemplo é a **Planta de Britagem** do capítulo 8, agora com BDI, fretes e provisão. Todos os números foram conferidos por teste automático.

---

## 1. A cadeia de cálculo de uma linha

Para cada item o sistema calcula, **nesta ordem**:

| # | Coluna | Como é calculada |
|:-:|---|---|
| 1 | **Valor líquido** (não aparece como coluna; vira o "Total Geral Líquido") | **Quantidade × Preço unit. × câmbio** da moeda da linha |
| 2 | **BDI (R$)** | Valor líquido × **BDI da linha** (o percentual final do BDI escolhido) |
| 3 | **Frete nacional (R$)** e **Frete internacional (R$)** | Pelo critério de cada frete: **% do valor líquido** ou **valor por linha** (nos internacionais, na moeda do frete, convertido pelo câmbio) |
| 4 | **Preço total s/ trib. (R$)**, a **base** | Valor líquido + BDI + fretes |
| 5 | **Total parcial (R$)** | Base ÷ (1 − **soma das alíquotas dos tributos ligados**) |
| 6 | **Tributos (R$)** | Total parcial − base |
| 7 | **Total geral (R$)** | Total parcial × (1 + **Provisão eng.**) |

Três consequências importantes:

1. **O BDI incide só sobre o valor líquido**, e não sobre o frete.
2. **O frete soma à base antes dos tributos**, então também paga tributos.
3. **A provisão de engenharia vem por último** e incide sobre o total já com tributos.

Se uma coluna **não faz parte do Mapa** (por exemplo, foi excluída em *Gerenciar colunas*), o cálculo usa um valor padrão para ela: Tipo = *Fornecimento*, Natureza = *Nacional*, Moeda = *Real*, sem BDI, sem frete, provisão zero.

---

## 2. Os campos de cada linha

### 2.1 Quantidade e Preço unitário

Digite a **Quantidade** na unidade da PQ e o **Preço unit.** na **moeda da linha**. Ao lado do preço, a grade mostra o símbolo da moeda (`R$`, `US$`).

### 2.2 Moeda e câmbio

A lista **Moeda** oferece as moedas cadastradas no projeto. O **câmbio** é o valor de 1 unidade da moeda em reais. O sistema converte o valor líquido para **reais**: no exemplo, o britador custa **US$ 850.000** e entra com **1 × 850.000 × 5,20 = R$ 4.420.000,00**.

Os indicadores em US$ do topo da grade usam o câmbio do dólar do projeto. Mudou o câmbio? Atualize em **Parâmetros** (o atalho **Editar câmbio** fica ao lado dos indicadores); todos os totais se recalculam.

> **Moeda sem câmbio = linha com erro.** Se a moeda da linha tem o câmbio em branco, o Check mostra **Erro** e a linha fica de fora dos totais.

### 2.3 Tipo de Trabalho e Natureza

Estes dois campos decidem **quais tributos incidem** na linha.

| Tipo de Trabalho | Conta como |
|---|---|
| **(F) Fornecimento** | Fornecimento |
| **(C) Construção**, **(S) Serviços**, **(T) Turn-key**, **(M) Montagem** | **Serviço** |

| Natureza | Significa |
|---|---|
| **(N) Nacional** | Produto ou serviço nacional |
| **(I) Importado** | Produto ou serviço importado |

Um tributo **começa ligado** em uma linha quando o **tipo bate** (fornecimento ou serviço) **e** a **natureza bate** (nacional ou importado) com as caixas marcadas na tabela de tributos do projeto. No exemplo, com os tributos que vêm prontos:

| Linha | Tipo / Natureza | Tributos ligados | Alíquota total |
|---|---|---|---:|
| Escavação, Aterro, Concreto | Construção / Nacional | PIS 1,65% + COFINS 7,60% + ISS 5,00% | **14,25%** |
| Aço, Correia | Fornecimento / Nacional | PIS 1,65% + COFINS 7,60% (IPI e ICMS em 0%) | **9,25%** |
| Britador | Fornecimento / Importado | PIS 1,65% + COFINS 7,60% (II, IPI e ICMS em 0%) | **9,25%** |

### 2.4 Frete nacional e Frete internacional

Em cada coluna você escolhe um dos **fretes cadastrados** no projeto, ou deixa **sem frete**. No exemplo há três fretes:

| Frete | Critério | Valor | Usado em |
|---|---|---|---|
| Rodoviário (3% do líquido) | % do valor líquido | 3,00% | Aço e Correia |
| Santos → obra | Valor por linha | R$ 18.500,00 | Britador |
| Marítimo China → Santos | Valor por linha | US$ 45.000,00 | Britador |

![Fretes cadastrados no projeto](img/09-01-fretes-do-projeto.png)

Resultado: no **Aço**, o frete é 3% × R$ 568.400,00 = **R$ 17.052,00**; no **Britador**, o frete nacional é **R$ 18.500,00** e o internacional, US$ 45.000 × 5,20 = **R$ 234.000,00**.

> Um frete **internacional em moeda sem câmbio** também deixa a linha com erro.

### 2.5 BDI

Na coluna **BDI** você escolhe uma das composições cadastradas no projeto, que aparece com o percentual final (por exemplo, *BDI Obras Civis (14,45%)*). *"-"* significa **sem BDI**. O valor em reais aparece em **BDI (R$)**.

No exemplo, as três linhas de obra civil usam o **BDI Obras Civis**, de **14,4493%**: AC 3,00% + Seguros 0,80% + Garantias 0,50% + Riscos 1,00%, vezes (1 + Despesas financeiras 1,20%), vezes (1 + Lucro 7,40%), menos 1. A escavação, por exemplo, tem BDI de 88.800,00 × 14,4493% = **R$ 12.830,98**.

![Região de preço, origem e BDI da grade](img/09-02-grade-preco-e-bdi.png)

### 2.6 Provisão eng.

É um acréscimo de **engenharia** (uma folga para o que o projeto ainda não definiu), em porcentagem **sobre o total já com tributos**. Digite `5` para 5%. No exemplo, o **concreto** tem 5%: o total parcial de R$ 952.398,41 vira R$ 952.398,41 × 1,05 = **R$ 1.000.018,33**.

### 2.7 Os tributos, linha a linha

A coluna **Tributos (R$)** soma os tributos ligados na linha. Para ver ou mudar **cada tributo**, insira as colunas por tributo (por exemplo, *ISS (R$)*) em **Gerenciar colunas** ([capítulo 8](08-a-grade-de-trabalho.md)). Cada uma traz uma **caixinha**:

![Tributo ligado e desligado por linha](img/09-04-tributo-por-linha.png)

- Marcada: o tributo **incide** nesta linha.
- Desmarcada: **não incide**. Um pequeno ponto **•** ao lado da caixinha avisa que a escolha foi **manual**, diferente da regra do tributo.

Use quando a regra geral não vale para a linha (por exemplo, um serviço isento de ISS). No exemplo, desligar o ISS da escavação baixa a alíquota de 14,25% para 9,25% e o total geral da linha vai de R$ 118.520,10 para **R$ 111.990,07**. A mudança entra no **desfazer**.

> A soma das alíquotas **ligadas** precisa ser **menor que 100%**; se chegar a 100% ou mais, a linha fica com **Erro**.

---

## 3. A linha completa, passo a passo

**Concreto estrutural fck 30 MPa** (linha 5): 620,50 m³ a R$ 1.150,00, Construção / Nacional, BDI Obras Civis, provisão de 5%.

| Passo | Conta | Resultado |
|---|---|---:|
| Valor líquido | 620,50 × 1.150,00 × 1 (real) | R$ 713.575,00 |
| BDI (14,4493%) | 713.575,00 × 14,4493% | R$ 103.106,64 |
| Frete | sem frete | R$ 0,00 |
| **Base** (preço total s/ trib.) | 713.575,00 + 103.106,64 | **R$ 816.681,64** |
| Tributos ligados | PIS 1,65% + COFINS 7,60% + ISS 5,00% | 14,25% |
| **Total parcial** | 816.681,64 ÷ (1 − 0,1425) | **R$ 952.398,41** |
| Tributos | 952.398,41 − 816.681,64 | R$ 135.716,77 |
| Provisão eng. (5%) | 952.398,41 × 1,05 | |
| **Total geral** | | **R$ 1.000.018,33** |

**Britador de mandíbulas** (linha 8): 1 un a US$ 850.000,00, Fornecimento / Importado, fretes nacional e internacional, sem BDI nem provisão.

| Passo | Conta | Resultado |
|---|---|---:|
| Valor líquido | 1 × 850.000,00 × 5,20 | R$ 4.420.000,00 |
| Frete nacional | valor por linha | R$ 18.500,00 |
| Frete internacional | US$ 45.000,00 × 5,20 | R$ 234.000,00 |
| **Base** | 4.420.000,00 + 18.500,00 + 234.000,00 | **R$ 4.672.500,00** |
| Tributos ligados | PIS 1,65% + COFINS 7,60% | 9,25% |
| **Total parcial = Total geral** | 4.672.500,00 ÷ (1 − 0,0925) | **R$ 5.148.760,33** |
| Tributos | 5.148.760,33 − 4.672.500,00 | R$ 476.260,33 |

Na grade, depois do BDI, dos fretes e da provisão, cada linha fica assim:

![Preço total, tributos e totais](img/09-03-grade-totais.png)

---

## 4. Os totais do Mapa

| Indicador | Valor |
|---|---:|
| Total Geral **Líquido** (quantidade × preço × câmbio) | R$ 6.901.175,00 |
| (+) BDI | R$ 130.733,71 |
| (+) Fretes | R$ 299.792,00 |
| (=) Soma das bases (preço total s/ trib.) | R$ 7.331.700,71 |
| (+) Tributos | R$ 813.842,24 |
| (+) Provisão de engenharia | R$ 47.619,92 |
| **(=) Total Geral Bruto** | **R$ 8.193.162,87** |

Os subtotais dos títulos são: *TERRAPLENAGEM* R$ 255.191,92, *OBRAS CIVIS* R$ 1.645.144,50 e *EQUIPAMENTOS* R$ 6.292.826,45.

---

## 5. A coluna Check em detalhe

| Check | Quando | O que o mouse mostra |
|---|---|---|
| **OK** | Todos os campos obrigatórios preenchidos e valores válidos | Os tributos ligados e a alíquota total, o frete e o BDI usados |
| **Incompleto** | Falta Quantidade, Preço unit., Moeda, Natureza ou Tipo de Trabalho | *"Campos obrigatórios vazios: …. A linha só calcula depois de preenchidos."* |
| **Erro de classificação** | Valor inválido | A mensagem do problema, abaixo |
| **Título** | Linha de agrupamento | *"Linha de título (agrupador)… não entra nos totais."* |

Mensagens de **erro** que o sistema pode mostrar:

| Mensagem | Causa | Correção |
|---|---|---|
| *Natureza = "X" não é válida. Escolha (N) Nacional ou (I) Importado.* | A natureza veio escrita de outra forma (por exemplo, numa importação) | Escolha na lista |
| *Tipo de Trabalho = "X" não é válido. Escolha (F), (C), (S), (T) ou (M).* | Idem, para o tipo | Escolha na lista |
| *Moeda "X" não tem câmbio cadastrado.* | A moeda não existe no projeto ou está sem câmbio | Cadastre o câmbio em **Parâmetros** ou escolha outra moeda |
| *O frete "X" está em USD, que não tem câmbio cadastrado.* | Frete internacional em moeda sem câmbio | Cadastre o câmbio dessa moeda |
| *A soma dos tributos ligados é N%: precisa ser menor que 100%.* | Alíquotas ligadas somam 100% ou mais | Desligue algum tributo na linha ou corrija as alíquotas |

Linhas **Incompletas** e com **Erro** **não entram nos totais**. Por isso os indicadores avisam *"N incompletas"* e *"N com erro"*: clique neles para ver quais são.

---

## 6. Conferir à mão

Para conferir um total, refaça a cadeia da [seção 1](#1-a-cadeia-de-cálculo-de-uma-linha) com uma calculadora, ou compare as colunas calculadas entre si:

- **Preço total s/ trib.** = valor líquido + BDI (R$) + Frete nacional (R$) + Frete internacional (R$).
- **Tributos** = Total parcial − Preço total s/ trib.
- **Total geral** = Total parcial × (1 + provisão).

Passe o mouse no **cabeçalho** de cada coluna calculada (marcada com **fx**): o sistema mostra a fórmula.

---

## 7. Escalation: o reajuste até a data do gasto

O **Total geral** é o custo **na data-base** do preço. Se o gasto acontece depois, o preço tende a subir, e o **escalation** estima quanto. Ele fica **à parte**: não muda o Total geral, o Check nem os subtotais; aparece nas colunas do grupo **Escalation** e no indicador **Total com Escalation (R$)** (que só surge quando alguma linha tem escalation).

> **Escalation (R$) = Total geral × ((1 + taxa)<sup>anos</sup> − 1)**  ·  **Total com escalation = Total geral + Escalation**

- **taxa** é a taxa ao ano escolhida na linha ([capítulo 5, seção 8](05-padroes-e-parametros.md#8-escalation-reajuste-de-preços-no-tempo));
- **anos** é o número de dias entre a **Data-base do preço** e a **Data do gasto**, dividido por 365,25. A Data do gasto vem, nesta ordem, da **própria linha**, do **Cronograma** (pela Área da linha, se a opção estiver ligada em *Dados do Mapa*) ou da **data padrão do Mapa**;
- se o gasto for **antes** da data-base, são **0 ano** (o sistema não reduz preços);
- como incide sobre o **Total geral**, o reajuste alcança também o **BDI, o frete, os tributos e a provisão** da linha, proporcionalmente.

**Exemplo.** Uma linha de fornecimento nacional com valor líquido de R$ 1.000,00 e tributos de 9,25% tem Total geral de **R$ 1.101,93** (1.000 ÷ 0,9075). Com a taxa *Obras civis* de **5% ao ano**, data-base **01/01/2026** e gasto em **01/01/2030** (4 anos): fator = 1,05⁴ = 1,2155; **Escalation = R$ 237,47** e **Total com escalation = R$ 1.339,40**.

**Taxa por ano e índice mensal.** Se a taxa tem **taxa por ano**, o período é dividido nos anos civis e cada pedaço usa a taxa do seu ano. Se tem **índice mensal**, o fator é o produto das variações mensais entre a data-base e o mês do gasto ([capítulo 5, seção 8](05-padroes-e-parametros.md#8-escalation-reajuste-de-preços-no-tempo)). Linha ligada a uma **CPU** com taxa por insumo usa a média ponderada dos fatores dos insumos.

**Efeito cambial (R$).** Para linhas em **moeda estrangeira**, o Total geral usa o câmbio **de hoje**. Se a moeda tem **câmbio previsto por ano** ([capítulo 5, seção 3](05-padroes-e-parametros.md#3-moedas-e-câmbio)), a coluna **Efeito cambial (R$)** mostra quanto a variação do câmbio até o ano do gasto muda o valor, **separada** do escalation (que reajusta o preço na moeda original):

> **Efeito cambial (R$) = Total geral × fator do escalation × (câmbio previsto no ano do gasto ÷ câmbio atual − 1)**  ·  **Total com escalation = Total geral + Escalation + Efeito cambial**

Exemplo: £ 100 × 10 a R$ 7,00 (Total geral R$ 7.000,00 sem tributos), gasto em 2029 com câmbio previsto de R$ 8,40 e sem taxa de escalation: Efeito cambial = 7.000 × (8,40 ÷ 7,00 − 1) = **R$ 1.400,00**. Sem Data do gasto, ou em moeda sem projeção, ou em R$, não há efeito cambial. O indicador **Total com Escalation (R$)** passa a aparecer também quando só há efeito cambial.

Linhas sem taxa, de título ou incompletas **não têm escalation** (a coluna *Total com escalation* repete o Total geral nas linhas completas). A taxa escolhida sem datas **não calcula** nada e a célula mostra **⚠**.

---

## O que observar

- ⚠️ **Tributos "por dentro".** O FCapEx calcula o total com tributos dividindo a base por (1 − soma das alíquotas): a alíquota incide sobre o preço **já com** o tributo. Essa é a forma usual de formar preço de venda, mas o **tratamento correto depende do seu regime tributário** e do que o seu orçamento representa. Valide com o seu tributarista.
- ⚠️ **Créditos tributários não são modelados.** O sistema soma os tributos ligados ao custo; ele **não abate créditos recuperáveis** (por exemplo, de PIS/COFINS ou ICMS no regime não cumulativo). Se o seu orçamento deve refletir o **custo líquido de créditos**, converse com o tributarista sobre como parametrizar as alíquotas ou desligar tributos nas linhas. O Anexo C lista esse e outros limites.
- **Preencha o Tipo e a Natureza com cuidado.** São eles que ligam (ou não) o ISS, o IRRF e outros tributos. Um erro de classificação muda o total.
- **BDI sobre o líquido, frete fora do BDI.** Se o seu critério é aplicar BDI também sobre o frete, isso **não** é o que o sistema faz hoje.
- **A revisão em edição usa sempre os parâmetros de hoje; a emitida, os da emissão.** Ao **emitir uma revisão**, o FCapEx congela os itens, o **total geral do momento**, as composições de **BDI** e uma foto do **câmbio, dos tributos, dos fretes, das taxas de escalation e das datas padrão** ([capítulo 11](11-revisoes-comparacao-e-saidas.md)). Se o câmbio mudar depois, o Mapa em edição muda, mas as revisões já emitidas não. Revisões emitidas **antes** dessa função não têm a foto e continuam sendo recalculadas com os valores de hoje.
- **Arredondamento.** Os cálculos usam o valor completo; só a exibição arredonda a 2 casas. Por isso a soma visual das parcelas pode diferir R$ 0,01 do total.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| Os totais ficaram em R$ 0,00 | Todas as linhas estão incompletas ou com erro | Passe o mouse no Check de uma linha e corrija |
| Uma linha em US$ entrou como erro | A moeda não tem câmbio no projeto | **Editar câmbio** (Parâmetros) |
| O total da linha parece alto demais | Tributos "por dentro" e provisão no final | Reveja as alíquotas ligadas e use a [seção 3](#3-a-linha-completa-passo-a-passo) para conferir |
| O ISS não aparece numa linha de serviço | O tributo foi desligado manualmente (ponto •) ou o tipo da linha é Fornecimento | Confira o Tipo e a caixinha do tributo |
| Mudei o BDI nos Padrões da empresa e o Mapa não mudou | Os Padrões só valem para projetos **novos**; o Mapa usa o BDI **do projeto** | Altere o BDI na aba **BDI** do projeto ([capítulo 5](05-padroes-e-parametros.md)) |
| O BDI cadastrado não aparece na lista da linha | A composição não está no projeto | Crie-a na aba **BDI** do projeto, ou use **Copiar de outro projeto…** |

## Veja também

- Capítulo anterior: [8. A grade de trabalho](08-a-grade-de-trabalho.md). Próximo: [10. Maturidade e classe AACE](10-maturidade-e-classe-aace.md).
- No curso: [Módulo 3. Do preço ao custo total](../curso/03-do-preco-ao-custo-total.md) (BDI, tributos "por dentro" e o exercício completo de uma linha) e, para quem vem das finanças, [Módulo 0B](../curso/00-nivelamento.md).
