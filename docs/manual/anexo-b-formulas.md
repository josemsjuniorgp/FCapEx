# Anexo B. Fórmulas do sistema

**Para que serve:** reunir, em um só lugar, as contas que o FCapEx faz: a **linha do orçamento**, o **fluxo de caixa** do estudo, os **indicadores** e a **seleção da Carteira**. É a referência para quem quer **conferir um número à mão** ou explicar a um auditor como ele nasce.
**Quem lê:** engenheiro de custos, analista de investimentos e quem precisa auditar um resultado.
**Quanto tempo leva:** 15 minutos para ler; consulta por seção.
**Depois deste anexo:** você consegue refazer à mão qualquer linha do Mapa e qualquer ano do fluxo do estudo.

> Todas as fórmulas foram **conferidas contra o código do cálculo**. O exemplo numérico da seção 5 (um **projeto mini**, em R$ mil) é verificado por teste automático (`src/dominio/anexos_numeros.test.ts`); os exemplos de linha são os do [capítulo 9](09-do-preco-ao-total-geral.md).

**Notação.** *t* = ano do projeto (1, 2, 3…); *n* = anos de obra + anos de operação; *i* = taxa de desconto ao ano (real); *CapEx<sub>t</sub>* = CapEx pago no ano *t*. Percentuais entram nas contas como frações (5% = 0,05).

---

## 1. A linha do Mapa de Preços

O sistema calcula, **nesta ordem** ([capítulo 9](09-do-preco-ao-total-geral.md)):

| # | Grandeza | Fórmula |
|:-:|---|---|
| 1 | **Valor líquido** | Quantidade × Preço unitário × câmbio da moeda da linha |
| 2 | **BDI (R$)** | Valor líquido × BDI final da composição escolhida (sem BDI = 0) |
| 3 | **Frete** (nacional e internacional) | **% do valor líquido:** líquido × percentual. **Valor por linha:** valor × câmbio da moeda do frete |
| 4 | **Base** (preço total sem tributos) | Líquido + BDI + fretes |
| 5 | **Total parcial** | Base ÷ (1 − Σ alíquotas dos tributos ligados) |
| 6 | **Tributos** | Total parcial − Base; cada tributo = Total parcial × sua alíquota |
| 7 | **Total geral** | Total parcial × (1 + Provisão eng.) |
| 8 | **Escalation (R$)** (à parte do custo-base) | Total geral × ((1 + taxa ao ano)^anos − 1), com anos = dias entre a Data-base do preço e a Data do gasto ÷ 365,25 (gasto antes da data-base = 0 ano) |
| 9 | **Efeito cambial (R$)** (à parte; só moeda com câmbio por ano) | Total geral × fator do escalation × (câmbio previsto no ano do gasto ÷ câmbio atual − 1) |
| 10 | **Total com escalation (R$)** | Total geral + Escalation + Efeito cambial |

**Condições do cálculo.** A linha só calcula se tiver **quantidade, preço, moeda, tipo e natureza**, se a moeda (e a do frete por valor) tiver **câmbio**, e se a soma das alíquotas ligadas for **menor que 100%**. Senão, o Check mostra **Incompleto** ou **Erro**, e a linha fica de fora dos totais ([capítulo 8](08-a-grade-de-trabalho.md)).

### 1.1 BDI final da composição

> **BDI final = (1 + AC + S + G + R + extras) × (1 + DF) × (1 + L) − 1**

AC = administração central; S = seguros; G = garantias; R = riscos; DF = despesas financeiras; L = lucro; *extras* = parcelas personalizadas (somadas junto com AC, S, G, R). Os **tributos não** entram no BDI: são calculados à parte, em cada linha.

**Exemplo** (BDI Obras Civis): (1 + 0,03 + 0,008 + 0,005 + 0,01) × 1,012 × 1,074 − 1 = **14,4493%**.

### 1.2 Quais tributos ficam ligados

Um tributo começa **ligado** em uma linha quando **as duas** condições valem:

- o **tipo de trabalho** da linha está marcado no tributo (**F** = fornecimento; **C, S, T, M** = serviço);
- a **natureza** da linha está marcada no tributo (**N** = nacional; **I** = importado).

A caixinha de cada tributo na linha **sobrepõe** essa regra (ponto **•** = escolha manual).

### 1.3 Exemplo: concreto estrutural (capítulo 9)

620,50 m³ × R$ 1.150,00 = **713.575,00** (líquido) → BDI 14,4493% = 103.106,64 → base **816.681,64** → ÷ (1 − 0,1425) = **952.398,41** → × 1,05 (provisão) = **1.000.018,33**.

Os totais do Mapa somam o **Total geral** de todas as linhas calculadas.

---

## 2. O fluxo de caixa do estudo

O estudo calcula **um ano de cada vez**, de *t* = 1 até *n*, **em termos reais** (sem inflação) e com o fluxo no **fim do ano**.

### 2.1 CapEx do ano

> **CapEx total = (CapEx dos Mapas + CapEx adicional) × (1 + ajuste de CapEx do cenário)**
> **CapEx inicial do ano *t* = CapEx total × fração<sub>t</sub> ÷ Σ frações**   (para *t* nos anos de obra)

As frações vêm do **desembolso** (do Cronograma ou digitadas) e são **normalizadas** para somar 100%. Sem anos de obra, tudo cai no ano 1.

> **CapEx do ano = CapEx inicial do ano + reinvestimentos do ano + paradas tratadas como CapEx do ano**

Reinvestimentos e paradas-CapEx são multiplicados pelo mesmo ajuste de CapEx.

### 2.2 Receita, economia e OpEx do ano

Para cada linha do estudo (receita, economia ou OpEx), no ano *t*:

> **Valor = Quantidade × Preço × câmbio × (1 + reajuste real)<sup>(t − ano inicial)</sup>**
> × **fator da rampa**, se a linha for **variável** (obra = 0; 1º ano de operação = 1º valor da rampa; depois da rampa = 100%)
> × **fração de operação**, só no **ano de transição** (partida no meio do ano)
> × **(1 − dedução sobre a venda)**, só em **receitas**

- A linha só vale entre o **ano inicial** (vazio = 1º ano de operação) e o **ano final** (vazio = último ano).
- **Tipo "com receita":** conta a receita e ignora a economia. **Tipo "redução de custo":** o contrário.
- **Ajustes de cenário e tornado:** receita × (1 + preço) e, nas linhas variáveis, × (1 + volume); OpEx variável × (1 + ajuste de OpEx) × (1 + volume); OpEx fixo × (1 + ajuste de OpEx).
- **Parada tratada como despesa:** soma-se ao OpEx do ano (e entra no **EBITDA**).

### 2.3 EBITDA, depreciação e imposto de renda

> **EBITDA = receita + economia − OpEx**
> **Depreciação do CapEx inicial = CapEx total ÷ anos de depreciação**, por esse número de anos, a partir do **1º ano de operação**
> **Depreciação de cada reinvestimento = valor ÷ anos de depreciação**, a partir do ano seguinte ao do reinvestimento (e nunca antes do início da operação)
> **Base do IR = máximo(0; EBITDA − depreciação)**
> **IR = Base do IR × alíquota de IR + CSLL do ano**

Duas consequências: o IR **nunca é negativo** (ano de prejuízo paga zero) e **não há compensação de prejuízo** entre anos ([Anexo C](anexo-c-limites.md)).

**No ano de transição**, a depreciação do CapEx começa já nesse ano, **proporcional à parte do ano em operação**, e segue até depreciar tudo.

**Incentivo fiscal.** Nos anos em que vale: **alíquota do ano = IR − mínimo(parcela; IR) × redução**. Com os valores do exemplo do capítulo 19: 34% − 25% × 75% = **15,25%**. O incentivo começa no 1º ano de operação, no 1º ano com lucro tributável ou em um ano informado, e dura o número de anos informado.

### 2.4 Caixa do ano

> **Caixa<sub>t</sub> = EBITDA − IR − CapEx do ano + valor residual**
> **Valor residual** (só no último ano *n*) = CapEx total × % de valor residual (sem imposto)

---

## 3. Indicadores

| Indicador | Fórmula |
|---|---|
| **VPL** | Σ Caixa<sub>t</sub> ÷ (1 + i)<sup>t</sup>, para *t* = 1…*n* |
| **VPL com desconto na data do gasto** (opção das premissas) | Σ Caixa<sub>t</sub> ÷ (1 + i)<sup>t</sup> + Σ CapEx inicial<sub>t</sub> × [(1 + i)<sup>−t</sup> − (1 + i)<sup>−τ</sup>], onde τ é o momento do gasto em anos desde o início do ano 1 (CapEx dos Mapas: ponto médio do custo do ano no Cronograma, ou *t* − 0,5; escalation e câmbio: média das datas das linhas ponderada pelo valor, ou *t* − 0,5). O VP do CapEx usa τ no lugar de *t* |
| **TIR** | Taxa *i* que torna o VPL igual a zero. Calculada por **bisseção** entre −99% e 1.000% a.a. Sem TIR ("—") se o fluxo não tem gasto ou não tem ganho, ou se o VPL tem o mesmo sinal nos dois extremos |
| **Payback simples** | 1º ano em que o caixa **acumulado** volta a ser ≥ 0, depois de ter sido negativo |
| **Payback descontado** | O mesmo, com o caixa acumulado **descontado** |
| **VP do CapEx** | Σ CapEx inicial<sub>t</sub> ÷ (1 + i)<sup>t</sup> (**sem** reinvestimentos) |
| **IL (índice de lucratividade)** | VPL ÷ VP do CapEx (sem IL se o CapEx é zero) |
| **Custo do ciclo de vida (LCC)** | CapEx total + reinvestimentos + Σ OpEx de todos os anos (**sem desconto**) |
| **OpEx e receita de ano cheio** | Valores do primeiro ano em que a operação está a 100% da rampa |

### 3.1 Tornado e cenários

- **Tornado:** recalcula o VPL com **uma** premissa variando por vez: preço, volume, CapEx, OpEx fixo e OpEx variável em **±20%**, e a taxa em **±2 pontos percentuais**. As barras ficam em **ordem de amplitude** (|VPL alto − VPL baixo|).
- **Cenários:** recalcula o estudo com os **quatro ajustes juntos** (preço, volume, CapEx, OpEx). Padrões: **pessimista** preço −10%, volume −10%, CapEx +15%, OpEx +10%; **otimista** +10%, +5%, −5%, −5%.

---

## 4. A Carteira de Investimentos

| Regra | Como funciona |
|---|---|
| **Ordem do ranking** | Maior **IL** primeiro; em empate, maior VPL |
| **CapEx que conta** | Só o **CapEx inicial** de cada ano-calendário (sem reinvestimentos e paradas) |
| **Orçamento** | Cada ano tem o seu limite; **ano sem valor = nada disponível**; a sobra de um ano **não passa** para o outro |
| **Seleção automática** | 1º os estudos com **forçar entrada**; depois, do maior IL para o menor: entra se **couber em todos os anos** em que gasta |
| **Fica de fora** | **VPL ≤ 0** (salvo forçado); **outra alternativa do mesmo projeto** já entrou; **excluído** por decisão; **sem orçamento** (e o quanto estoura, por ano) |
| **Melhor combinação** | Busca a combinação de **maior VPL total** dentro do orçamento (uma alternativa por projeto; forçar fica dentro; excluir e VPL ≤ 0 ficam fora). A busca tem um **limite de passos**: passando dele, mostra a melhor achada e avisa que foi limitada |
| **IL da carteira** | VPL dos financiados ÷ VP do CapEx dos financiados |
| **Taxa única** | Recalcula o VPL de **cada estudo** com a taxa informada, no lugar da taxa própria |
| **Aplicar combinação** | Vira decisões: quem entra = **forçar**; os demais candidatos = **excluir** |

---

## 5. Conferência numérica: o "projeto mini"

Um projeto de **1 ano de obra** e **3 de operação**, em R$ mil, para refazer à mão cada passo. Dados: CapEx **1.000** (todo no ano 1); receita **700** por ano e OpEx **200** por ano nos anos 2 a 4; taxa **10%**; IR + CSLL **34%**; depreciação em **3 anos**; sem valor residual e sem rampa.

| Ano | Fase | EBITDA | Depreciação | Base do IR | IR (34%) | CapEx | **Caixa** |
|:-:|---|---:|---:|---:|---:|---:|---:|
| 1 | obra | 0 | 0 | 0 | 0 | 1.000,00 | **−1.000,00** |
| 2 | operação | 500,00 | 333,33 | 166,67 | 56,67 | 0 | **443,33** |
| 3 | operação | 500,00 | 333,33 | 166,67 | 56,67 | 0 | **443,33** |
| 4 | operação | 500,00 | 333,33 | 166,67 | 56,67 | 0 | **443,33** |

**VPL** = −1.000 ÷ 1,10 + 443,33 ÷ 1,10² + 443,33 ÷ 1,10³ + 443,33 ÷ 1,10⁴
= −909,09 + 366,39 + 333,08 + 302,80 = **93,19**.

| Indicador | Cálculo | Resultado |
|---|---|---:|
| **VP do CapEx** | 1.000 ÷ 1,10 | **909,09** |
| **IL** | 93,19 ÷ 909,09 | **0,1025** |
| **Acumulado** | −1.000; −556,67; −113,33; +330,00 | |
| **Payback** | 1º ano com acumulado ≥ 0 | **ano 4** |
| **TIR** | taxa que zera o VPL | **15,74% a.a.** |
| **LCC** | 1.000 + 3 × 200 | **1.600** |

Três variações que mostram as regras:

- **Valor residual de 10%:** soma **100** (10% × 1.000) ao caixa do ano 4, sem imposto.
- **Sem receita no ano 2:** o EBITDA do ano 2 é −200, o IR é **0**, e o prejuízo **não abate** o IR dos anos seguintes.
- **Incentivo 75% sobre a parcela de 25 p.p.:** a alíquota cai de 34% para **15,25%** nos anos do benefício.

---

## O que observar

- **Tudo é em reais de hoje** (termos reais). Taxa, preços, reajustes e custos estão na mesma base.
- **O fluxo é no fim do ano**, com *t* começando em 1: o CapEx do ano 1 já é descontado um período.
- **Arredondamentos:** o sistema calcula com a precisão completa; as telas mostram duas casas (ou uma, nos cartões). Ao conferir à mão, arredonde só no fim.
- **Câmbio, alíquotas e fretes** do projeto entram **vivos** na conta: mudar o parâmetro muda o resultado, inclusive o de revisões antigas ([capítulo 11](11-revisoes-comparacao-e-saidas.md)).

## Veja também

- Anexos: [A. Caso completo](anexo-a-caso-completo.md) e [C. Limites do modelo](anexo-c-limites.md).
- No curso: [Módulo 7](../curso/07-matematica-financeira.md) e [Módulo 8](../curso/08-fluxo-de-caixa.md) explicam o porquê de cada conta.
