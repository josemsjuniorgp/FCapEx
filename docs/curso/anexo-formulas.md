# Anexo. Fórmulas em uma página

> Resumo de todas as fórmulas do curso, na ordem do orçamento à decisão. Cada uma aponta o módulo que explica o **porquê**. As fórmulas do sistema, com os detalhes de cálculo (como o FCapEx as aplica), estão no [Anexo B do manual](../manual/anexo-b-formulas.md). Os números do exemplo (projeto mini) são conferidos por teste automático (`src/dominio/anexos_numeros.test.ts`).
>
> ⚠️ As fórmulas de **tributos** e de **BDI** são a **modelagem do FCapEx**; as alíquotas e a composição são **da sua empresa** e devem ser validadas pelo tributarista.

**Para quem:** todos os perfis, de consulta.
**Tempo estimado:** 10 minutos.

---

## 1. Orçamento de CapEx (módulos 1 a 4)

| Grandeza | Fórmula | Módulo |
|---|---|:-:|
| **Maturidade do orçamento** | valor com preço firme ÷ valor total do orçamento | [1](01-estimativa-e-maturidade.md) |
| **Valor líquido da linha** | quantidade × preço unitário × câmbio | [3](03-do-preco-ao-custo-total.md) |
| **BDI final** | (1 + AC + S + G + R + parcelas personalizadas) × (1 + DF) × (1 + L) − 1 | [3](03-do-preco-ao-custo-total.md) |
| **BDI (R$)** | valor líquido × BDI final | [3](03-do-preco-ao-custo-total.md) |
| **Frete** | % do valor líquido, **ou** valor por linha × câmbio do frete | [3](03-do-preco-ao-custo-total.md) |
| **Base** (preço sem tributos) | valor líquido + BDI + fretes | [3](03-do-preco-ao-custo-total.md) |
| **Total parcial** ("por dentro") | base ÷ (1 − soma das alíquotas ligadas) | [3](03-do-preco-ao-custo-total.md) |
| **Tributos** | total parcial − base (cada um: total parcial × sua alíquota) | [3](03-do-preco-ao-custo-total.md) |
| **Total geral** | total parcial × (1 + provisão) | [3](03-do-preco-ao-custo-total.md) |
| **Escalation** (reajuste até a data do gasto) | Total geral × ((1 + taxa ao ano)^anos − 1), com anos = dias entre a data-base e a data do gasto ÷ 365,25 (gasto antes da data-base = 0 ano) | [3](03-do-preco-ao-custo-total.md) |
| **Total com escalation** | Total geral + escalation (+ efeito cambial, se houver câmbio previsto) | [3](03-do-preco-ao-custo-total.md) |
| **Escalation com taxa por ano** | fator = produto dos fatores de cada ano do calendário, cada um com a sua taxa; **com índice mensal**: produto das variações dos meses depois da data-base até o mês do gasto | [3](03-do-preco-ao-custo-total.md) |
| **Efeito cambial** | Total geral × fator de escalation × (câmbio previsto do ano do gasto ÷ câmbio atual − 1) | [3](03-do-preco-ao-custo-total.md) |
| **Custo do insumo (CPU)** | coeficiente × preço × câmbio × (1 + perda); preço da CPU = soma dos insumos | [3](03-do-preco-ao-custo-total.md) |
| **Fator multiplicador de uma linha** | total parcial ÷ valor líquido (ex.: fornecimento nacional sem BDI = 1 ÷ 0,9075 = 1,1019) | [4](04-analisar-um-orcamento.md) |
| **Taxa de uma quantidade** (ex.: kg/m³) | quantidade A ÷ quantidade B | [2](02-estrutura-do-orcamento.md) |

**Exemplo de escalation:** total geral de R$ 1.000.018,33, taxa de 5% ao ano, 4 anos: 1.000.018,33 × (1,05⁴ − 1) = **R$ 215.510,20**.

**Exemplo de conferência** (uma linha de fornecimento nacional, base de R$ 100.000, PIS 1,65% + COFINS 7,60%): total parcial = 100.000 ÷ (1 − 0,0925) = **R$ 110.192,84**; tributos = **R$ 10.192,84**. "Por fora" daria R$ 9.250,00.

---

## 2. Custos de operação (módulo 5)

| Grandeza | Fórmula |
|---|---|
| **Custo por tonelada** | custo anual ÷ produção anual de referência |
| **Custo marginal** (por tonelada adicional) | parte **variável** do custo ÷ produção |
| **Efetivo de um cargo** | arredondar para cima: posições × turnos × (1 + cobertura de férias + reserva) |
| **Parcela de financiamento** (tabela Price) | valor × i ÷ (1 − (1 + i)<sup>−n</sup>) |
| **Demanda de energia** | potência instalada × fator de demanda |
| **Consumo de energia (MWh/ano)** | demanda (kW) × horas de operação ÷ 1.000 |
| **Custo de energia** | consumo (MWh) × preço do MWh |
| **OpEx de uma linha, em um ano** | quantidade × preço × câmbio (× rampa, se variável) |

---

## 3. Planejamento e cronograma (módulo 6)

| Grandeza | Fórmula |
|---|---|
| **Início cedo (IC)** | o maior término cedo entre as predecessoras (0 se não há) |
| **Término cedo (TC)** | IC + duração |
| **Prazo da obra** | o maior TC (caminho mais longo da rede) |
| **Folga** | quanto a atividade pode atrasar sem atrasar o prazo (início tardio − IC) |
| **Atividade crítica** | folga zero |
| **Custo de uma atividade ao longo dos dias** | custo × dias no ano ÷ duração |
| **Anos de obra** | prazo (dias) ÷ 365, arredondado para cima |
| **Fração do ano de transição que já opera** | (365 − dias de obra no último ano) ÷ 365 |

---

## 4. Matemática financeira (módulo 7)

| Grandeza | Fórmula |
|---|---|
| **Valor presente (VP)** | valor no ano *t* ÷ (1 + i)<sup>t</sup> |
| **VPL** | Σ caixa<sub>t</sub> ÷ (1 + i)<sup>t</sup> (fim do ano; *t* começa em 1). Opção: o CapEx inicial pode ser descontado na **data média do gasto** (t fracionário, ex.: 0,5) |
| **TIR** | a taxa *i* que torna o VPL igual a zero |
| **Payback simples** | 1º ano em que o caixa acumulado é ≥ 0 |
| **Payback descontado** | o mesmo, com o caixa descontado |
| **IL (índice de lucratividade)** | VPL ÷ VP do CapEx inicial |
| **Custo do ciclo de vida (LCC)** | CapEx + reinvestimentos + Σ OpEx (sem desconto) |
| **Taxa real** (de uma taxa nominal) | (1 + nominal) ÷ (1 + inflação) − 1 |

---

## 5. Fluxo de caixa (módulo 8)

| Grandeza | Fórmula |
|---|---|
| **EBITDA** | receita líquida + economia − OpEx |
| **Depreciação** (linear) | CapEx ÷ anos de depreciação, a partir da operação |
| **Base do IR** | máximo(0; EBITDA − depreciação) |
| **IR + CSLL** | base do IR × alíquota |
| **Alíquota com incentivo** | alíquota − mínimo(parcela; alíquota) × redução |
| **Caixa do ano** | EBITDA − IR − CapEx do ano + valor residual (no último ano) |
| **Valor residual** | CapEx total × % de valor residual |
| **Linha com rampa** | valor pleno × fator da rampa (só linhas variáveis) |

**Conferência** (projeto mini, R$ mil: CapEx 1.000 no ano 1; receita 700 e OpEx 200 nos anos 2 a 4; taxa 10%; IR 34%; depreciação em 3 anos): EBITDA **500**; depreciação **333,33**; IR = 34% × 166,67 = **56,67**; caixa = **443,33**. VPL = **93,19**; TIR = **15,74%**; payback no **ano 4**; IL = 93,19 ÷ 909,09 = **0,1025**.

---

## 6. Incerteza e risco (módulo 9)

| Grandeza | Fórmula |
|---|---|
| **Sensibilidade** | VPL com a premissa variada − VPL-base |
| **Amplitude (tornado)** | |VPL no melhor lado − VPL no pior lado| |
| **Ponto de equilíbrio** (de uma premissa) | o valor em que o VPL = 0, mantidas as demais |
| **Margem de segurança** | (valor previsto − valor de equilíbrio) ÷ valor previsto |
| **Cenário** | recálculo com os ajustes de **todas** as premissas ao mesmo tempo |

Atenção: o efeito do cenário **não** é a soma dos efeitos isolados ([módulo 9](09-incerteza-e-risco.md)).

---

## 7. Decisão em portfólio (módulo 10)

| Grandeza | Regra |
|---|---|
| **IL** | VPL ÷ VP do CapEx inicial (ordena o ranking) |
| **Seleção por IL** | forçados primeiro; depois do maior IL para o menor, enquanto couber **no orçamento de cada ano** |
| **Alternativas** | no máximo **uma** por projeto |
| **Fica de fora** | VPL ≤ 0 (salvo forçado), outra alternativa já entrou, excluído, ou sem orçamento |
| **Melhor combinação** | a de maior VPL total que cabe no orçamento de todos os anos |
| **IL da carteira** | VPL dos financiados ÷ VP do CapEx dos financiados |

---

## Veja também

- [Anexo B do manual: Fórmulas do sistema](../manual/anexo-b-formulas.md) (como o FCapEx calcula, em detalhe).
- [Anexo do curso: Glossário](anexo-glossario.md) e [Banco de exercícios](anexo-banco-de-exercicios.md).
