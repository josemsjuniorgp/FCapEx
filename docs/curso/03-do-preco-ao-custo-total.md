# Módulo 3. Do preço ao custo total

> Os números dos exemplos e dos exercícios são conferidos por um teste automático (`src/dominio/curso_modulo3.test.ts`). Se o motor do FCapEx mudar, o teste avisa e o texto é revisto.
>
> **Pontos para revisão especializada** estão marcados com ⚠️ (**tributos e legislação**, composição do BDI, tratamento do câmbio e da provisão). O cálculo é uma **modelagem do FCapEx** e **não substitui a orientação do seu contador ou tributarista**.

**Para quem:** orçamentista, engenheiro de custos, analista de investimentos e gestor.
**Tempo estimado:** 2h50 (leitura 75 min, exercícios 95 min). É o módulo mais importante de quem orça.
**Pré-requisito:** [Módulo 0B](00-nivelamento.md) (vocabulário de obras) e [Módulo 2](02-estrutura-do-orcamento.md) (estrutura da PQ).
**Depois deste módulo você será capaz de:**

- explicar como um **preço unitário** vira **custo total** de uma linha, na ordem certa;
- converter preços em **moeda estrangeira** e entender o efeito do câmbio;
- calcular **fretes** (em % do valor ou por valor fixo, nacionais e internacionais);
- compor e aplicar um **BDI**, e dizer sobre o quê ele incide;
- calcular os **tributos "por dentro"** e explicar por que a conta "por fora" subestima o custo;
- aplicar a **provisão** de engenharia e conferir à mão o total de uma linha;
- estimar o **escalation** (reajuste de preços até a data do gasto) e explicar por que ele aparece **à parte** do custo-base.

---

## 1. A cadeia de cálculo

O preço que você digita ou recebe do fornecedor **não é** o custo do projeto. Entre o preço unitário e o custo total existem cinco camadas, aplicadas **sempre nesta ordem**:

```
preço unitário × quantidade × câmbio   →  valor líquido
valor líquido × BDI                    →  + BDI
frete nacional + frete internacional   →  + fretes
(líquido + BDI + fretes)               →  base  (preço sem tributos)
base ÷ (1 − soma das alíquotas)        →  total parcial  (com tributos)
total parcial × (1 + provisão)         →  TOTAL GERAL
```

| # | Etapa | Fórmula |
|:-:|---|---|
| 1 | **Valor líquido** | Quantidade × Preço unitário × Câmbio da moeda da linha |
| 2 | **BDI** | Valor líquido × BDI da linha |
| 3 | **Fretes** | Frete nacional + Frete internacional (por % do líquido ou valor fixo) |
| 4 | **Base** | Líquido + BDI + Fretes |
| 5 | **Total parcial** | Base ÷ (1 − soma das alíquotas dos tributos ligados) |
| 6 | **Total geral** | Total parcial × (1 + Provisão) |

> **Por que a ordem importa?** Cada etapa incide sobre o resultado da anterior. O BDI é calculado **antes** dos fretes (por isso não incide sobre eles); os tributos vêm **depois** de tudo (incidem sobre o preço já com BDI e frete); a provisão fecha a conta (incide sobre o total com tributos).

O **escalation** (reajuste de preços no tempo) vem **depois**, à parte, e está na seção 8. Cada uma das etapas está nas seções abaixo. O [capítulo 9 do manual](../manual/09-do-preco-ao-total-geral.md) mostra onde cada resultado aparece na grade.

---

## 2. Moeda e câmbio

Um equipamento pode ser cotado em dólar ou em euro. Para somar tudo, o orçamento converte cada linha para **reais**, usando o **câmbio da moeda da linha**:

> **Valor líquido (R$) = quantidade × preço unitário × câmbio**

### Exemplo: o britador

Um britador de mandíbulas custa **US$ 850.000**; o câmbio do projeto é **R$ 5,20 por dólar**.

> 1 × 850.000 × 5,20 = **R$ 4.420.000,00**

### O efeito do câmbio

O câmbio é uma **premissa** do orçamento, e não um fato. Se o dólar sobe de 5,20 para **5,50**, a mesma linha passa a custar 850.000 × 5,50 = **R$ 4.675.000,00**: **R$ 255.000,00 a mais** (+5,77%) sem que nada tenha mudado no equipamento. O frete internacional em dólar também se atualiza.

Algumas práticas:

- **Defina uma data-base** do câmbio e registre-a (por exemplo, nas Observações do Mapa). Um orçamento sem data-base de câmbio não pode ser comparado com outro.
- **Mostre a sensibilidade** quando houver muita parcela em moeda estrangeira: "a cada R$ 0,10 no dólar, o CapEx muda R$ X".
- ⚠️ **Qual câmbio usar** (cotação do dia, média, projeção para a data do desembolso) é uma **decisão de política da empresa**, não uma regra do sistema. O FCapEx usa o câmbio **cadastrado no projeto** e o **congela** ao emitir uma revisão: mudar o câmbio depois não altera as revisões emitidas ([manual, capítulo 11](../manual/11-revisoes-comparacao-e-saidas.md)). Se você quiser estimar o câmbio **na data do gasto**, o sistema aceita um **câmbio previsto por ano** e mostra o efeito à parte, como **efeito cambial** (seção 8.2).

---

## 3. Fretes

**Frete** é o custo de levar o item do fornecedor até a obra. No FCapEx ele **soma à base**, **antes** dos tributos, e pode ser **nacional** (UF) e/ou **internacional** (país de origem), cada um escolhido numa coluna própria da linha.

Há dois critérios de cálculo:

| Critério | Como calcula | Quando usar |
|---|---|---|
| **% do valor líquido** | Percentual × valor líquido da linha | O frete acompanha o valor do material |
| **Valor por linha** | Valor fixo, **independente da quantidade** (nos internacionais, na moeda do frete, convertido pelo câmbio) | Frete cotado como valor fechado por carga |

### Exemplos

- **Correia transportadora** (240 m × R$ 4.200 = R$ 1.008.000,00) com *Rodoviário, 3% do líquido*: frete = 3% × 1.008.000 = **R$ 30.240,00**.
- **Britador** com *Santos → obra, R$ 18.500 por linha* e *Marítimo China → Santos, US$ 45.000 por linha*: frete nacional **R$ 18.500,00**; frete internacional 45.000 × 5,20 = **R$ 234.000,00**.

> ⚠️ **Escopo do frete.** O que o frete cobre (até o porto, até a obra, com ou sem seguro e desembaraço) depende das **condições comerciais** da cotação (os *incoterms*, como FOB e CIF). Um preço de fornecedor "posto na obra" já inclui o frete; somar outro frete sobre ele **duplica o custo**. Confirme em cada cotação.

---

## 4. BDI

**BDI** (Benefícios e Despesas Indiretas) é o percentual que cobre as despesas indiretas e o lucro do **executor**, aplicado sobre o custo direto. No FCapEx ele **incide sobre o valor líquido** da linha.

### A composição

| Parcela | Sigla | Como entra |
|---|:-:|---|
| Administração central | AC | Soma |
| Seguros | S | Soma |
| Garantias | G | Soma |
| Riscos | R | Soma |
| Parcelas personalizadas (ex.: mobilização) | + | Soma |
| Despesas financeiras | DF | **Multiplica** a soma anterior |
| Lucro | L | **Multiplica** por último |

> **BDI = (1 + AC + S + G + R + parcelas personalizadas) × (1 + DF) × (1 + L) − 1**

Os **tributos não entram** no BDI do FCapEx: são calculados à parte, linha a linha (seção 5).

### Exemplo: BDI Obras Civis

AC 3,00% + S 0,80% + G 0,50% + R 1,00% = 5,30%; DF 1,20%; L 7,40%.

> (1 + 0,053) × (1 + 0,012) × (1 + 0,074) − 1 = **14,4493%**

Aplicado ao concreto estrutural (valor líquido de R$ 713.575,00): BDI = 713.575 × 14,4493% = **R$ 103.106,64**.

### Pontos de atenção

- **Soma × produto.** Repare que AC, S, G e R **somam**, mas DF e L **multiplicam**. Somar tudo (3 + 0,8 + 0,5 + 1 + 1,2 + 7,4 = 13,9%) dá um resultado diferente (14,45% pelo método correto).
- **BDI sobre o líquido, não sobre o frete.** O frete é somado **depois** do BDI. Se a política da empresa é aplicar BDI também sobre o frete, isso **não** é o que o sistema faz hoje (veja o exercício 7).
- **Não dobre o BDI.** Se a cotação do fornecedor ou da empreiteira **já inclui** o BDI dela, não aplique outro BDI por cima. Isso é comum em **cotações de serviço**. Em **fornecimento** de equipamentos, o preço do fabricante geralmente já inclui a margem dele; muitas empresas então **não** aplicam BDI nas linhas de fornecimento (como no exemplo do manual, em que só as linhas de obras civis têm BDI).
- ⚠️ **A composição do BDI** (quais parcelas e quanto) varia por empresa, setor e tipo de contrato. O que está acima é a **fórmula do FCapEx**, não uma norma. Confirme com o responsável pelo orçamento antes de adotar.

---

## 5. Tributos "por dentro"

### O que são

Na linha, o sistema **liga** os tributos que se aplicam, conforme o **Tipo de Trabalho** (fornecimento ou serviço) e a **Natureza** (nacional ou importado), como visto no [Módulo 0B](00-nivelamento.md). Os valores iniciais do FCapEx:

| Tributo | Alíquota | Aplica-se a |
|---|---:|---|
| II | 0,00% | fornecimento · importado |
| IPI | 0,00% | fornecimento · nacional e importado |
| PIS | 1,65% | fornecimento e serviço · nacional e importado |
| COFINS | 7,60% | fornecimento e serviço · nacional e importado |
| ICMS | 0,00% | fornecimento · nacional e importado |
| ISS | 5,00% | serviço · nacional e importado |
| IRRF | 15,00% | serviço · importado |

> ⚠️ **Preencha com a sua realidade.** II, IPI e ICMS começam em zero porque dependem do item, do estado e do regime tributário. As demais são um ponto de partida comum. **Valide com o contador ou tributarista.**

### "Por dentro" × "por fora"

Há duas formas de calcular um tributo sobre uma base:

- **Por fora:** soma-se à base o percentual da própria base. Ex.: base 100.000 × (1 + 14,25%) = **114.250,00**.
- **Por dentro:** a alíquota incide sobre o **preço final, que já contém o tributo**. O preço é a base dividida por (1 − alíquota).

> **Total parcial = base ÷ (1 − soma das alíquotas ligadas)**

Com base de R$ 100.000,00 e ISS 5% + PIS 1,65% + COFINS 7,60% = **14,25%**:

| | Cálculo | Total com tributos | Tributos |
|---|---|---:|---:|
| **Por fora** | 100.000 × 1,1425 | 114.250,00 | 14.250,00 |
| **Por dentro** (FCapEx) | 100.000 ÷ (1 − 0,1425) | **116.618,08** | **16.618,08** |

A diferença é de **R$ 2.368,08** (2,03% do preço). A conta "por dentro" tem uma propriedade útil: **retirando os tributos do preço final, sobra exatamente a base** (116.618,08 − 16.618,08 = 100.000,00). É como funciona quando o tributo é calculado **sobre o preço de venda**.

> ⚠️ **Dois limites a validar com o tributarista.** (1) O tratamento "por dentro" é a modelagem do FCapEx; o tratamento correto depende do regime tributário e do que o orçamento representa. (2) O modelo **não abate créditos tributários recuperáveis** (por exemplo, de PIS/COFINS ou ICMS no regime não cumulativo): ele soma o tributo ao custo. Se o orçamento deve refletir o **custo líquido de créditos**, parametrize as alíquotas ou desligue tributos nas linhas conforme orientação do especialista.

### A classificação muda o resultado

A **mesma base de R$ 100.000,00** produz totais bem diferentes, conforme o Tipo e a Natureza:

| Linha | Tributos ligados | Soma | Total com tributos |
|---|---|---:|---:|
| **F**ornecimento **N**acional | PIS + COFINS | 9,25% | 110.192,84 |
| **C**onstrução **N**acional | PIS + COFINS + ISS | 14,25% | 116.618,08 |
| **M**ontagem **I**mportada | PIS + COFINS + ISS + IRRF | 29,25% | 141.342,76 |

Entre a primeira e a última há **R$ 31.149,92** (28%) de diferença só por classificação. Por isso o Tipo e a Natureza devem ser preenchidos com cuidado.

### Limite

A soma das alíquotas ligadas numa linha deve ser **menor que 100%**. Se chegar a 100% ou mais, a conta **não fecha** (divisão por zero ou negativa) e a linha fica com **Erro**.

---

## 6. Provisão de engenharia

A **provisão** é um percentual aplicado **ao final**, sobre o total parcial, para cobrir **incertezas de escopo e de quantidade** que o projeto ainda não resolveu. Ela cresce quando a definição é baixa e diminui com a maturidade (ligação com o [Módulo 1](01-estimativa-e-maturidade.md)).

> **Total geral = total parcial × (1 + provisão)**

No exemplo, o concreto estrutural recebe **5%** de provisão: total parcial R$ 952.398,41 × 1,05 = **R$ 1.000.018,33**. A provisão da linha é **R$ 47.619,92**.

⚠️ **Provisão não é reserva de risco nem contingência gerencial.** No FCapEx ela é um campo **por linha**, de engenharia: "esta quantidade pode crescer". Reservas para eventos de risco do projeto (greves, clima, câmbio) ou a contingência do gestor devem ser tratadas **separadamente** e declaradas como tal. Misturar tudo na provisão esconde o que cada percentual significa. A política (que percentual para qual classe) deve ser definida pela empresa.

---

## 7. Três linhas completas, passo a passo

### 7.1 Correia transportadora: fornecimento nacional, com frete

240 m × R$ 4.200,00; Tipo **F**, Natureza **N**; frete rodoviário de 3%; sem BDI; sem provisão.

| Etapa | Cálculo | R$ |
|---|---|---:|
| Valor líquido | 240 × 4.200,00 | 1.008.000,00 |
| BDI | (sem BDI) | 0,00 |
| Frete nacional | 3% × 1.008.000 | 30.240,00 |
| **Base** | 1.008.000 + 30.240 | **1.038.240,00** |
| Alíquotas ligadas | PIS 1,65% + COFINS 7,60% | 9,25% |
| **Total parcial** | 1.038.240 ÷ (1 − 0,0925) | **1.144.066,12** |
| Tributos | 1.144.066,12 − 1.038.240,00 | 105.826,12 |
| Provisão | (0%) | 0,00 |
| **Total geral** | | **1.144.066,12** |

### 7.2 Concreto estrutural: construção nacional, com BDI e provisão

620,5 m³ × R$ 1.150,00; Tipo **C**, Natureza **N**; BDI Obras Civis (14,4493%); sem frete; provisão de 5%.

| Etapa | Cálculo | R$ |
|---|---|---:|
| Valor líquido | 620,5 × 1.150,00 | 713.575,00 |
| BDI | 713.575 × 14,4493% | 103.106,64 |
| Fretes | (sem frete) | 0,00 |
| **Base** | 713.575 + 103.106,64 | **816.681,64** |
| Alíquotas ligadas | PIS 1,65% + COFINS 7,60% + ISS 5% | 14,25% |
| **Total parcial** | 816.681,64 ÷ (1 − 0,1425) | **952.398,41** |
| Tributos | 952.398,41 − 816.681,64 | 135.716,77 |
| Provisão | 5% × 952.398,41 | 47.619,92 |
| **Total geral** | | **1.000.018,33** |

### 7.3 Britador: fornecimento importado, em dólar, com dois fretes

1 un × **US$ 850.000**; Tipo **F**, Natureza **I**; câmbio 5,20; frete nacional *Santos → obra* (R$ 18.500 por linha) e frete internacional *Marítimo China → Santos* (US$ 45.000 por linha); sem BDI e sem provisão.

| Etapa | Cálculo | R$ |
|---|---|---:|
| Valor líquido | 1 × 850.000 × 5,20 | 4.420.000,00 |
| Frete nacional | valor por linha | 18.500,00 |
| Frete internacional | 45.000 × 5,20 | 234.000,00 |
| **Base** | 4.420.000 + 18.500 + 234.000 | **4.672.500,00** |
| Alíquotas ligadas | PIS 1,65% + COFINS 7,60% | 9,25% |
| **Total parcial = Total geral** | 4.672.500 ÷ (1 − 0,0925) | **5.148.760,33** |
| Tributos | 5.148.760,33 − 4.672.500,00 | 476.260,33 |

Os três resultados são os mesmos da Planta de Britagem do [manual, capítulo 9](../manual/09-do-preco-ao-total-geral.md).

## 8. Escalation: o reajuste até a data do gasto

Todo preço vale **na data em que foi dado**: a cotação do fornecedor, a tabela do mês, o contrato antigo. Mas o dinheiro só será gasto **mais tarde**, às vezes anos depois. Nesse intervalo os preços sobem (ou, mais raramente, caem). O **escalation** é a estimativa desse reajuste.

Ele precisa de três informações por linha:

| Informação | O que é |
|---|---|
| **Taxa de escalation** | O reajuste esperado **ao ano** para aquela categoria de custo (por exemplo, obras civis 5% a.a., equipamentos 8% a.a.) |
| **Data-base do preço** | A data a que o preço digitado se refere |
| **Data do gasto** | Quando se prevê pagar por aquele item |

> **anos = dias entre a data-base e a data do gasto ÷ 365,25**
> **fator = (1 + taxa)^anos**
> **Escalation = Total geral × (fator − 1)**  ·  **Total com escalation = Total geral + Escalation**

Pontos que valem a atenção:

- **O escalation fica à parte.** O **Total geral** continua sendo o custo na data-base; o escalation aparece em colunas e indicadores próprios. Assim o orçamento mostra **quanto é custo e quanto é reajuste esperado**, e cada um pode ser discutido separadamente.
- **Incide sobre o Total geral.** O reajuste alcança tudo o que está na linha (BDI, frete, tributos e provisão), proporcionalmente.
- **Gasto antes da data-base = 0 ano.** O sistema não "deflaciona" um preço.
- **Não é provisão nem contingência.** A provisão cobre incerteza de **quantidade e de escopo**; a contingência cobre **eventos de risco**; o escalation cobre a **passagem do tempo** sobre o preço. Misturar os três esconde o que cada um significa.
- ⚠️ **A taxa é uma premissa.** Ela vem de índices de preços (por exemplo, o INCC para obras) e do seu julgamento; o sistema não busca índices. Registre a fonte e a data da premissa. Por padrão a taxa é **única** para todo o período; as variações (taxa por ano, índice mensal) estão na seção 8.1. O escalation incide sobre o valor **já convertido** pelo câmbio cadastrado: a variação do câmbio entre hoje e a data do gasto **não** está nele, e só aparece se você informar o câmbio previsto (seção 8.2).

**Exemplo 1: o concreto estrutural (seção 7.2).** Total geral de R$ 1.000.018,33. Taxa de 5% ao ano, preço de 01/01/2026 e gasto em 01/01/2030 (4 anos exatos):

| Etapa | Cálculo | R$ |
|---|---|---:|
| Fator | 1,05⁴ | 1,215506 |
| **Escalation** | 1.000.018,33 × (1,215506 − 1) | **215.510,20** |
| **Total com escalation** | 1.000.018,33 + 215.510,20 | **1.215.528,53** |

**Exemplo 2: a correia (seção 7.1).** (O sistema calcula com os valores sem arredondar, por isso os centavos podem diferir em 1 de uma conta feita com os totais já arredondados.) Total geral de R$ 1.144.066,12, com a taxa *Equipamentos* de 8% ao ano pelos mesmos 4 anos: fator 1,08⁴ = 1,360489; escalation de **R$ 412.423,20**; total com escalation de **R$ 1.556.489,32**.

**O Mapa com as duas linhas:** Total geral R$ 2.144.084,45; escalation **R$ 627.933,40** (29,3% do custo-base); total com escalation **R$ 2.772.017,85**. É essa diferença que a gestão precisa enxergar ao pedir o orçamento do investimento aprovado, e não só o preço de tabela de hoje.

### 8.1 Taxa por ano e índice mensal

A taxa única é uma simplificação. Quando a sua premissa muda de um ano para o outro, ou você quer seguir um índice publicado, o FCapEx tem duas alternativas à taxa única ([manual, capítulo 5, seção 8](../manual/05-padroes-e-parametros.md#8-escalation-reajuste-de-preços-no-tempo)):

- **Taxa diferente por ano.** Cada ano do calendário tem a sua taxa; os anos que não estão na lista usam a taxa-padrão. Um gasto que **atravessa a virada do ano** usa a taxa de cada ano, **dia a dia**: o fator é o produto dos fatores de cada pedaço.
- **Índice mensal (INCC, IPCA, IGP-M…).** Você cola a variação de **cada mês** e o fator é o **produto das variações dos meses depois do mês da data-base até o mês do gasto**. O **dia não conta**: só o mês.

**Exemplo 3: taxa por ano.** Concreto estrutural (Total geral R$ 1.000.018,33): 6% em 2026 e 4% em 2027, preço de 01/01/2026 e gasto em 01/01/2028. O gasto cobre exatamente 2026 e 2027: fator = 1,06 × 1,04 = **1,102326** (com a taxa única de 5%, seria ≈ 1,1024). Escalation: 1.000.018,33 × 0,102326 = **R$ 102.328,32**; total com escalation: **R$ 1.102.346,65**. (Quando o período não cobre anos inteiros, cada pedaço entra com os seus dias.)

**Exemplo 4: índice mensal.** Três meses seguidos de 0,45%, entre a data-base (20/01/2026) e o gasto (05/04/2026), contam **fevereiro, março e abril**: fator = 1,0045³ = **1,013561**. O dia 20 e o dia 5 não mudam nada.

### 8.2 Câmbio previsto por ano e efeito cambial

Numa linha em moeda estrangeira, o escalation corrige o **preço em dólar** (por exemplo, o reajuste do fabricante), mas o **dólar** também muda até a data da compra. O sistema separa os dois efeitos, para você poder discuti-los separadamente:

- Você informa o **câmbio previsto por ano** (por exemplo, dólar a R$ 5,80 em 2030).
- A linha ganha o **efeito cambial**, mostrado à parte do escalation:

> **fator de câmbio = câmbio previsto do ano do gasto ÷ câmbio atual**
> **Efeito cambial = Total geral × fator de escalation × (fator de câmbio − 1)**

A multiplicação pelo fator de escalation existe porque o efeito do câmbio incide sobre o preço **já reajustado**. Se o ano do gasto não tem previsão, vale a do último ano anterior que tem; antes do primeiro ano previsto, vale o câmbio atual (efeito zero).

**Exemplo 5: o britador (seção 7.3).** Total geral R$ 5.148.760,33; escalation de 4% ao ano por 4 anos (fator 1,169859, **R$ 874.561,02**); dólar atual R$ 5,20 e previsto de R$ 5,80 em 2030. Fator de câmbio: 5,80 ÷ 5,20 = 1,115385. Efeito cambial: 5.148.760,33 × 1,169859 × 0,115385 = **R$ 694.998,62**. Total com escalation e câmbio: 5.148.760,33 + 874.561,02 + 694.998,62 = **R$ 6.718.319,97**.

> ⚠️ A previsão do câmbio é uma **premissa de política da empresa** (qual fonte, qual cenário). O efeito cambial aparece apenas nas linhas dos **Mapas**; as receitas e o OpEx do estudo usam o câmbio atual. Veja o [capítulo 16 do manual](../manual/16-capex-receitas-e-opex-do-estudo.md) para levar o escalation e o efeito cambial ao estudo (CapEx **nominal**).

---

## 9. CPU: compondo o preço de uma linha sem cotação

Nem todo preço vem de uma cotação. Em obras e serviços, o preço unitário muitas vezes é **composto**: quanto de bloco, de argamassa e de horas de mão de obra entra em **1 m²** de parede. Essa composição é a **CPU** (composição de preços unitários). A CPU responde "de onde vem este preço?" e permite **atualizar** um insumo (o cimento subiu) sem redigitar nada.

Cada **insumo** da CPU tem: tipo (material, mão de obra, equipamento…), **coeficiente** (quanto entra em 1 unidade do serviço), **preço** do insumo, **moeda** e **perda**.

> **Custo do insumo = coeficiente × preço × câmbio da moeda × (1 + perda)**
> **Preço da CPU (por unidade) = soma do custo de todos os insumos**
> **Custo da linha = quantidade × preço da CPU**

**Exemplo 6: alvenaria de bloco de concreto (por m²).**

| Insumo | Cálculo | R$ por m² |
|---|---|---:|
| Bloco de concreto (12,5 un, 5% de perda) | 12,5 × 3,20 × 1,05 | 42,00 |
| Argamassa de assentamento (0,03 m³, 10% de perda) | 0,03 × 450 × 1,10 | 14,85 |
| Pedreiro (0,9 h) | 0,9 × 38 | 34,20 |
| Servente (0,9 h) | 0,9 × 24 | 21,60 |
| **Preço da CPU** | | **112,65** |

Material: 56,85; mão de obra: 55,80. Uma parede de **850 m²** custa 850 × 112,65 = **R$ 95.752,50** antes de BDI, tributos e provisão, que o sistema aplica depois, como em qualquer linha (seção 7).

Pontos de atenção:

- **A perda é do material, não do serviço.** Ela cobre quebra e desperdício (5% a mais de blocos), e fica visível, em vez de embutida no coeficiente.
- **Insumo em dólar** é convertido pelo câmbio do projeto, como qualquer linha em moeda estrangeira (seção 2).
- **Linha ligada à CPU tem preço travado.** O preço da linha passa a ser o da CPU; para mudar, altere a composição. Se um insumo mudar de preço, o sistema avisa e você **atualiza** os preços.
- **Escalation por insumo.** Material e mão de obra não sobem na mesma taxa. Cada insumo pode ter a sua taxa de escalation, e o escalation da linha é a **média dos fatores ponderada pelo custo de cada insumo na CPU**. Na alvenaria, com material a 4% e mão de obra a 8% ao ano por 3 anos, o fator da linha é ≈ **1,1917**: acima do que o material sozinho daria (1,04³ = 1,1249) e abaixo do que a mão de obra sozinha daria (1,08³ = 1,2597).

---

## Exercícios

Resolva primeiro, sem olhar o gabarito. Use as alíquotas iniciais da seção 5.

**Exercício 1 (câmbio).** O dólar do projeto passa de R$ 5,20 para R$ 5,50. Para o britador (US$ 850.000), qual é o novo valor líquido, de quanto foi o aumento em reais e em percentual? E o frete internacional de US$ 45.000, quanto passa a valer em reais?

**Exercício 2 (BDI).** Monte um BDI com AC 4%, S 1%, G 0,5%, R 1%, DF 1% e L 8%. **a)** Qual é o BDI final? **b)** Quanto de BDI se soma a um valor líquido de R$ 250.000? **c)** Se for acrescentada uma parcela personalizada de 1% (mobilização), qual é o novo BDI?

**Exercício 3 (por dentro × por fora).** Uma linha de serviço nacional tem base de R$ 100.000 e tributos de 14,25% (PIS, COFINS e ISS). Calcule o total com tributos **por dentro** e **por fora**. Qual é a diferença? Um colega diz que "a conta de fora é mais simples e dá quase o mesmo": o que você responde?

**Exercício 4 (classificação).** Para uma base de R$ 100.000, calcule o total com tributos de **(a)** fornecimento nacional, **(b)** construção nacional e **(c)** montagem importada. Quanto custa a diferença entre (c) e (a)?

**Exercício 5 (linha completa).** Seis **quadros elétricos** importados (Tipo F, Natureza I), **US$ 12.500** cada, dólar a R$ 5,20. Frete internacional *Marítimo EUA → Santos* de **US$ 8.000 por linha**; frete nacional de **2% do valor líquido**; sem BDI; **provisão de 3%**. Calcule: valor líquido, fretes, base, total parcial, tributos, provisão e total geral.

**Exercício 6 (sensibilidade a tributo).** No concreto estrutural (seção 7.2), o ISS do município é reduzido de 5% para **3%**. Qual é a nova soma das alíquotas, o novo total geral e a economia (em R$ e em %)?

**Exercício 7 (BDI e frete).** Suponha que o concreto da seção 7.2 tenha um frete rodoviário de **3% do valor líquido**. **a)** Quanto vale esse frete? **b)** Quanto de BDI a mais seria somado se o BDI incidisse sobre (líquido + frete) em vez de só sobre o líquido? O que você faria se a sua empresa adota esse critério?

**Exercício 8 (reflexão).** A diretoria pede para "colocar 10% de folga em tudo". Um colega propõe digitar 10% na coluna de provisão de todas as linhas. Que problemas isso traz?

**Exercício 9 (escalation).** O britador (seção 7.3) tem Total geral de R$ 5.148.760,33. A compra será feita 4 anos depois da cotação (data-base 01/01/2026, gasto em 01/01/2030) e a taxa de escalation de equipamentos é de **4% ao ano**. Calcule o fator, o escalation e o total com escalation.

**Exercício 10 (datas).** Use o concreto estrutural (Total geral R$ 1.000.018,33) com taxa de 5% ao ano. **a)** Qual o escalation se o gasto for em 01/01/2034, com data-base em 01/01/2026? **b)** E se o gasto fosse em 01/01/2025, antes da data-base? **c)** Se a data do gasto não for preenchida (nem na linha nem nos dados do Mapa), o que o sistema faz?

**Exercício 11 (reflexão).** Um colega propõe "já digitar nos preços unitários o valor reajustado até a data do gasto" e deixar a coluna de escalation vazia, porque "dá o mesmo total". Que problemas isso traz?

**Exercício 12 (CPU).** Monte a CPU do **reboco** (por m²): argamassa **0,025 m³** a R$ 450 por m³ com **10%** de perda; **pedreiro 0,6 h** a R$ 38; **servente 0,6 h** a R$ 24. Qual é o preço da CPU? Quanto custam **400 m²** de reboco (antes de BDI, tributos e provisão)?

**Exercício 13 (taxa por ano e câmbio).** **a)** O concreto estrutural (Total geral R$ 1.000.018,33) tem taxa de 6% em 2026 e 4% em 2027; preço de 01/01/2026 e gasto em 01/01/2028. Qual é o escalation? **b)** O britador (seção 7.3 e exercício 9, escalation de 4% ao ano) tem o dólar previsto em R$ 5,80 no ano do gasto (atual: R$ 5,20). Qual é o efeito cambial e o total com escalation e câmbio?

### Gabarito

**Exercício 1.** Novo valor líquido: 850.000 × 5,50 = **R$ 4.675.000,00**. Aumento: 4.675.000 − 4.420.000 = **R$ 255.000,00**, ou **+5,77%** (255.000 ÷ 4.420.000). O frete internacional: 45.000 × 5,50 = **R$ 247.500,00** (era R$ 234.000,00: **+R$ 13.500,00**). Moeda estrangeira afeta o produto **e** o frete.

**Exercício 2.** **a)** AC + S + G + R = 4 + 1 + 0,5 + 1 = 6,5%. BDI = (1,065) × (1,01) × (1,08) − 1 = **16,1702%**. **b)** 250.000 × 16,1702% = **R$ 40.425,50**. **c)** Com a parcela de 1%: (1,075) × (1,01) × (1,08) − 1 = **17,2610%**. (Note que a parcela entra na soma **dentro** do primeiro parêntese, antes de DF e L.)

**Exercício 3.** **Por dentro:** 100.000 ÷ (1 − 0,1425) = **R$ 116.618,08** (tributos: R$ 16.618,08). **Por fora:** 100.000 × 1,1425 = **R$ 114.250,00** (tributos: R$ 14.250,00). Diferença: **R$ 2.368,08**, ou 2,03% do preço final. Resposta ao colega: a conta de fora **subestima** o tributo quando ele incide sobre o preço final; em um orçamento de milhões, o erro vira dezenas de milhares. Antes de escolher o método, confirme com o tributarista como o tributo realmente incide.

**Exercício 4.** **(a)** F/N: PIS + COFINS = 9,25% → 100.000 ÷ 0,9075 = **R$ 110.192,84**. **(b)** C/N: + ISS = 14,25% → **R$ 116.618,08**. **(c)** M/I: PIS + COFINS + ISS + IRRF = 29,25% → 100.000 ÷ 0,7075 = **R$ 141.342,76**. Diferença entre (c) e (a): **R$ 31.149,92**. A classificação incorreta de Tipo e Natureza muda o custo em dezenas de milhares de reais por R$ 100 mil de base.

**Exercício 5.** Valor líquido: 6 × 12.500 × 5,20 = **R$ 390.000,00**. Frete nacional: 2% × 390.000 = **R$ 7.800,00**. Frete internacional: 8.000 × 5,20 = **R$ 41.600,00**. Base: 390.000 + 7.800 + 41.600 = **R$ 439.400,00**. Alíquotas: F importado liga PIS + COFINS (II, IPI e ICMS estão em 0%) = 9,25%. Total parcial: 439.400 ÷ 0,9075 = **R$ 484.187,33**. Tributos: **R$ 44.787,33**. Provisão: 3% × 484.187,33 = **R$ 14.525,62**. **Total geral: R$ 498.712,95.**

**Exercício 6.** Nova soma: PIS 1,65% + COFINS 7,60% + ISS 3% = **12,25%**. Novo total parcial: 816.681,64 ÷ 0,8775 = **R$ 930.691,33**; com provisão de 5%: **R$ 977.225,89**. Economia: 1.000.018,33 − 977.225,89 = **R$ 22.792,44**, ou **2,28%** do total da linha. Uma queda de 2 pontos na soma das alíquotas reduziu o custo total da linha em pouco mais de 2%.

**Exercício 7.** **a)** 3% × 713.575 = **R$ 21.407,25**. **b)** BDI sobre líquido + frete: (713.575 + 21.407,25) × 14,4493% = R$ 106.199,84; o sistema aplica só sobre o líquido (R$ 103.106,64). A diferença é **R$ 3.093,20** a menos no sistema. Se a empresa adota o critério de BDI sobre o frete, isso **não é calculado hoje** pelo FCapEx: você pode compensar embutindo o efeito no preço unitário ou usando um BDI específico para essas linhas, **registrando a premissa** nas Observações do Mapa, até que o sistema suporte o critério.

**Exercício 8.** Problemas: **(1) Mistura de conceitos.** A provisão do FCapEx é de **engenharia** (incerteza de quantidade e de escopo), por linha; "folga de 10% em tudo" é contingência **gerencial**. Misturadas, ninguém sabe o que cada percentual cobre. **(2) Linhas já firmes.** Uma linha com **contrato fechado** não tem incerteza de preço, e uma folga de 10% nela é custo inventado. **(3) Perde a informação.** O que se quer saber (onde está o risco) fica escondido. Melhor: provisão **diferenciada por linha** (maior onde a definição é pior), e a folga gerencial, se existir, **declarada à parte** e explicitada na decisão. ⚠️ A política de percentuais por classe é decisão da empresa.

**Exercício 9.** Fator: 1,04⁴ = **1,169859**. Escalation: 5.148.760,33 × 0,169859 = **R$ 874.561,02**. Total com escalation: **R$ 6.023.321,35**. O escalation é calculado sobre o valor **já em reais**: se o dólar também subir até a data da compra, esse efeito **não** está aí, a menos que você informe o **câmbio previsto** (veja o exercício 13b).

**Exercício 10.** **a)** 8 anos: fator 1,05⁸ = 1,477455; escalation de **R$ 477.464,20** e total com escalation de **R$ 1.477.482,53**. Dobrar o prazo **mais que dobra** o escalation (215.510,20 → 477.464,20), porque o reajuste é **composto**. **b)** Gasto antes da data-base conta como **0 ano**: fator 1, escalation **zero** (o sistema não reduz preços). **c)** Sem data (e com a taxa escolhida), o sistema **não calcula** o escalation daquela linha (fica zero) e mostra um aviso **⚠** na célula da taxa; o Check **não** muda, e o Total com escalation repete o Total geral.

**Exercício 11.** Problemas: **(1) Some o custo-base.** Perde-se o preço **da data-base**, que é o que se compara com cotações, contratos e outras revisões. **(2) Esconde a premissa.** Ninguém mais sabe qual taxa e quais datas foram usadas, nem consegue mudá-las em um só lugar; trocar a taxa exigiria redigitar todos os preços. **(3) Mistura de conceitos.** Preço de fornecedor (fato) e previsão de reajuste (premissa) ficam no mesmo número; a **maturidade** (preço firme × estimado) passa a mentir sobre o quanto do valor é cotação. **(4) Pior para a decisão.** A diretoria precisa ver, à parte, **quanto do custo é reajuste esperado**. Melhor: preço na data-base na coluna de preço e o escalation na coluna própria, com a taxa e as datas visíveis.

**Exercício 12.** Argamassa: 0,025 × 450 × 1,10 = **R$ 12,375**. Pedreiro: 0,6 × 38 = **R$ 22,80**. Servente: 0,6 × 24 = **R$ 14,40**. Preço da CPU: **R$ 49,575 por m²** (o sistema mostra 49,58 na tela, mas calcula com o valor inteiro). 400 m²: 400 × 49,575 = **R$ 19.830,00**. A mão de obra (R$ 37,20) pesa 75% do reboco: neste serviço, o reajuste da mão de obra decide o escalation da linha.

**Exercício 13.** **a)** Fator: 1,06 × 1,04 = **1,102326**; escalation: 1.000.018,33 × 0,102326 = **R$ 102.328,32** (total com escalation: R$ 1.102.346,65). Com a taxa única de 5% o fator seria ≈ 1,1024 e o escalation, ≈ R$ 102.428: a curva por ano muda o resultado e documenta a premissa. **b)** Fator de câmbio: 5,80 ÷ 5,20 = 1,115385. Efeito cambial: 5.148.760,33 × 1,169859 × 0,115385 = **R$ 694.998,62**. Total com escalation e câmbio: 5.148.760,33 + 874.561,02 + 694.998,62 = **R$ 6.718.319,97**. Repare que o efeito cambial incide sobre o valor **já reajustado** (6.023.321,35), e não sobre o Total geral puro.

---

## Autoavaliação

1. Qual é a **ordem** correta dos cálculos de uma linha?
   a) Tributos, BDI, frete, provisão
   b) Valor líquido, BDI, fretes, tributos, provisão
   c) Frete, valor líquido, provisão, tributos
   d) Provisão, tributos, BDI, valor líquido
2. O BDI do FCapEx incide sobre:
   a) o total com tributos b) o valor líquido da linha c) o frete d) a provisão
3. "Tributo por dentro" significa que:
   a) a alíquota é somada à base
   b) a alíquota incide sobre o preço final, já com o tributo
   c) o tributo não entra no custo
   d) o tributo é dividido entre as linhas
4. Em uma linha de **serviço nacional** (C), os tributos iniciais ligados são:
   a) PIS e COFINS b) PIS, COFINS e ISS c) ISS e IRRF d) todos os tributos
5. O frete é somado:
   a) depois dos tributos b) antes do BDI c) à base, antes dos tributos d) só às linhas importadas
6. Uma linha com alíquotas somando 100% ou mais:
   a) fica com Erro b) tem total zero c) é arredondada d) recebe provisão dobrada
7. A provisão de engenharia incide sobre:
   a) o valor líquido b) a base c) o total parcial (já com tributos) d) o BDI
8. O escalation é calculado sobre:
   a) o valor líquido b) o Total geral da linha c) só o frete d) a provisão
9. Com taxa de 6% ao ano, o fator de escalation para 3 anos exatos é:
   a) 1,18 b) 1,191016 c) 3,06 d) 1,60
10. Quando a data do gasto é anterior à data-base:
   a) o preço é reduzido b) o escalation é zero (0 ano) c) a linha fica com Erro d) o sistema inverte as datas

**Gabarito:** 1-b · 2-b · 3-b · 4-b · 5-c · 6-a · 7-c · 8-b · 9-b · 10-b.

---

## Erros típicos

| Erro | Por que é um problema | Como evitar |
|---|---|---|
| Aplicar BDI sobre uma cotação que já inclui BDI | O custo é inflado em dois níveis | Pergunte ao fornecedor o que o preço inclui |
| Somar frete a um preço "posto na obra" | Custo do frete em duplicidade | Leia as condições comerciais (incoterms) da cotação |
| Somar DF e L ao invés de multiplicar | BDI final errado (menor) | Use a fórmula (1 + AC + S + G + R) × (1 + DF) × (1 + L) − 1 |
| Calcular tributo "por fora" quando ele é "por dentro" | Subestima o custo | Confirme com o tributarista a base de incidência |
| Classificar errado Tipo e Natureza | Tributos errados (dezenas de milhares por R$ 100 mil de base) | Revise o Tipo e a Natureza antes de calcular |
| Esquecer a data-base do câmbio | Orçamentos não comparáveis | Registre o câmbio e a data nas Observações |
| Usar a provisão como "folga geral" | Esconde onde está o risco | Provisão por linha, de engenharia; contingência declarada à parte |
| Tratar escalation como provisão ou contingência | Esconde o que é incerteza de escopo, risco de eventos e passagem do tempo | Cada um à parte: provisão por linha, contingência declarada, escalation em colunas próprias |
| Digitar o preço já reajustado até a data do gasto | Perde a data-base e a premissa; a maturidade deixa de refletir as cotações | Preço na data-base e taxa e datas no escalation |
| Esquecer a data-base de uma cotação antiga | O escalation sai pequeno demais (ou zero) | Preencha a data de cada cotação; a data do Mapa vale só quando a linha não tem a sua |
| Achar que o Check garante o resultado | O Check só detecta campos vazios, valores inválidos e câmbio ausente | Confira ordens de grandeza e faça a conferência à mão em linhas grandes |

---

## No FCapEx

- **Moedas, câmbio, tributos, fretes e BDI:** cadastrados no projeto. [Capítulo 5](../manual/05-padroes-e-parametros.md).
- **Como cada coluna calculada aparece, o Check e a conferência à mão:** [capítulo 9](../manual/09-do-preco-ao-total-geral.md).
- **Ligar e desligar um tributo numa linha:** coluna do tributo (por exemplo, ISS) em **Gerenciar colunas**, [capítulo 8](../manual/08-a-grade-de-trabalho.md).
- **Taxas de escalation, datas e as colunas de escalation:** [capítulo 5, seção 8](../manual/05-padroes-e-parametros.md#8-escalation-reajuste-de-preços-no-tempo) e [capítulo 9, seção 7](../manual/09-do-preco-ao-total-geral.md#7-escalation-o-reajuste-até-a-data-do-gasto).
- **CPU (composição de preços unitários), taxa por ano, índice mensal e câmbio previsto:** [capítulo 5](../manual/05-padroes-e-parametros.md) (seções da CPU, do escalation e do câmbio previsto por ano).
- **Levar escalation e efeito cambial ao estudo (CapEx nominal):** [capítulo 16, seção 2.1](../manual/16-capex-receitas-e-opex-do-estudo.md).
- **O que a revisão congela (itens, BDIs, câmbio, tributos, fretes, escalation):** [capítulo 11](../manual/11-revisoes-comparacao-e-saidas.md).

---

## Para ir além

- Consulte o seu contador ou tributarista sobre a incidência de cada tributo no seu regime, antes de usar as alíquotas iniciais.
- Para o BDI, procure as referências do seu setor (obras públicas, indústria, mineração): as composições e as faixas usuais variam. ⚠️ O FCapEx não adota uma norma específica.
- Para o escalation, procure os índices de preços do seu setor (INCC e IPCA para obras; índices de equipamentos e câmbio para importados) e **registre a fonte** de cada taxa. ⚠️ O FCapEx não busca índices: a taxa é uma premissa sua.
- Próximo módulo: **4. Analisar um orçamento** (curva ABC, indicadores, variações entre revisões e verificações de consistência).
