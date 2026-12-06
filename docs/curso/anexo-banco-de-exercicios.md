# Anexo. Banco de exercícios

> Este anexo reúne os exercícios do curso em um **índice por tema** e acrescenta **exercícios integradores**, que combinam vários módulos. Os números dos exercícios integradores são conferidos por teste automático (`src/dominio/anexos_numeros.test.ts`).
>
> ⚠️ Os projetos dos exercícios são **fictícios** e os valores são ilustrativos.

**Para quem:** todos os perfis, para treinar e revisar.
**Tempo estimado:** 2h para os exercícios integradores.

---

## 1. Índice de exercícios por módulo

Cada módulo tem exercícios **com gabarito** e uma **autoavaliação**. A tabela mostra o que cada um treina.

| Módulo | Exercícios | Temas |
|---|:-:|---|
| [0. Nivelamento](00-nivelamento.md) | 0A e 0B | 0A: valor no tempo, taxa equivalente, taxa real, parcela de financiamento. 0B: quantitativo, tipo e natureza, cotação firme × orçamentária, revisões, documento de origem |
| [1. Estimativa e maturidade](01-estimativa-e-maturidade.md) | 5 | Meta da classe, cálculo da maturidade, classificação em faixas, intervalo de custo por classe, reflexão |
| [2. Estrutura do orçamento](02-estrutura-do-orcamento.md) | 7 | EAP, PQ, taxas, subtotais, balanço, erro de unidade |
| [3. Do preço ao custo total](03-do-preco-ao-custo-total.md) | 8 | Câmbio, BDI, tributo por dentro × por fora, classificação, linha completa, sensibilidade |
| [4. Analisar um orçamento](04-analisar-um-orcamento.md) | 8 | Curva ABC, composição, fator, câmbio, preço × quantidade, revisões |
| [5. Custos operacionais](05-custos-operacionais.md) | 8 | Classificação fixo × variável, alavancagem, até o destino, efetivo, comprar × alugar, diesel, energia |
| [6. Planejamento e cronograma](06-planejamento-e-cronograma.md) | 9 | Caminho crítico, atrasos, aceleração, datas, desembolso, ano de transição |
| [7. Matemática financeira](07-matematica-financeira.md) | 10 | VP e VF, taxa real, WACC, indicadores, IL, LCC, TIR × VPL, várias TIRs |
| [8. Fluxo de caixa](08-fluxo-de-caixa.md) | 10 | Montar o fluxo, rampa, imposto, depreciação, valor residual, paradas, transição, incentivo |
| [9. Incerteza e risco](09-incerteza-e-risco.md) | 9 | Sensibilidade, tornado, equilíbrio, cenários, soma × combinado, limites |
| [10. Decisão em portfólio](10-decisao-em-portfolio.md) | 10 | IL, ranking, orçamento por ano, combinação, decisão forçada |
| [11. Estudo de caso integrado](11-estudo-de-caso-integrado.md) | 10 | Do orçamento à recomendação |

---

## 2. Trilhas de revisão por objetivo

| Se você quer... | Faça os exercícios de... |
|---|---|
| Dominar o **cálculo de uma linha** | Módulo 3 (todos) e Módulo 4 (3, 4 e 5) |
| Treinar **leitura de orçamento** | Módulo 4 (todos) e Módulo 1 (3 e 4) |
| Dominar **VPL, TIR e payback** | Módulo 7 (4, 5, 8 e 9) e este anexo (I1 a I4) |
| Dominar o **fluxo e o imposto** | Módulo 8 (todos) e este anexo (I5 e I6) |
| Preparar uma **apresentação ao comitê** | Módulo 9 (4, 5 e 9), Módulo 10 (5 e 9) e Módulo 11 (7 e 10) |

---

## 3. Exercícios integradores

### O projeto mini

Um projeto de **1 ano de obra** e **3 de operação**, em **R$ mil**: CapEx **1.000** (todo no ano 1); receita **700** por ano e OpEx **200** por ano nos anos 2 a 4; taxa de desconto **10%**; IR + CSLL **34%**; depreciação linear em **3 anos**; sem valor residual e sem rampa. (É o mesmo projeto do [Anexo B do manual](../manual/anexo-b-formulas.md).)

**Exercício I1 (o fluxo e os indicadores).** **a)** Monte o caixa de cada ano. **b)** Calcule o VPL a 10%. **c)** Em que ano é o payback? **d)** Calcule o IL.

**Exercício I2 (a TIR).** **a)** A TIR é maior ou menor que 10%? Sem calcular, como você sabe? **b)** Com a calculadora, a TIR é próxima de 15,7%. Qual o VPL a **15%** e a **20%**? **c)** O que os sinais dizem?

**Exercício I3 (preço).** O preço cai 10% (receita de 630). **a)** Qual o novo caixa por ano de operação? **b)** Qual o novo VPL? **c)** O que isso diz sobre a margem de segurança do projeto?

**Exercício I4 (valor residual).** O ativo é vendido no fim por **10% do CapEx**. **a)** Quanto entra no caixa do ano 4? **b)** Quanto o VPL aumenta?

**Exercício I5 (depreciação).** A vida contábil é **4 anos** (e não 3), mas só há 3 de operação. **a)** Quanto do CapEx é depreciado nos 3 anos? **b)** O VPL sobe ou cai? **c)** Por quê?

**Exercício I6 (prejuízo no meio).** A receita só começa no **ano 3** (e não no 2). **a)** Qual o EBITDA e o IR do ano 2? **b)** O prejuízo do ano 2 reduz o IR do ano 3? **c)** O que isso diz sobre o limite do modelo?

**Exercício I7 (a linha).** Uma linha de **construção nacional** tem **base de R$ 250.000** (valor líquido + BDI + fretes), tributos PIS 1,65% + COFINS 7,60% + ISS 5,00% e **provisão de 4%**. **a)** Qual a alíquota total? **b)** O total parcial e os tributos? **c)** O total geral? **d)** Quanto daria "por fora" (base × (1 + alíquota))?

**Exercício I8 (portfólio).** Quatro projetos disputam um orçamento de **R$ 10 mi** em um só ano (R$ mi): **Alfa-I** (CapEx 6, VPL 4,2), **Beta** (5; 3,3), **Gama** (5; 3,3) e **Delta** (4; −0,4). **a)** Quem o ranking por IL financia? **b)** Qual a melhor combinação? **c)** Quanto o ranking deixa de ganhar?

### Gabarito

**I1.** **a)** Ano 1: **−1.000**. Anos 2 a 4: EBITDA 500; depreciação 1.000 ÷ 3 = 333,33; base do IR 166,67; IR 56,67; caixa **443,33** em cada ano. **b)** VPL = −1.000 ÷ 1,10 + 443,33 ÷ 1,10² + 443,33 ÷ 1,10³ + 443,33 ÷ 1,10⁴ = −909,09 + 366,39 + 333,08 + 302,80 = **93,19**. **c)** O acumulado é −1.000; −556,67; −113,33; **+330**: payback no **ano 4**. **d)** VP do CapEx = 1.000 ÷ 1,10 = 909,09; IL = 93,19 ÷ 909,09 = **0,1025**.

**I2.** **a)** **Maior**: o VPL a 10% é positivo, logo a taxa que o zera é maior que 10%. **b)** A 15%: VPL ≈ **+10,63**; a 20%: ≈ **−55,1**. **c)** O VPL muda de sinal entre 15% e 20%, o que confirma a TIR em **15,74%**: até lá o projeto paga a taxa; acima, não.

**I3.** **a)** EBITDA = 630 − 200 = 430; IR = 34% × (430 − 333,33) = 32,87; caixa = **397,13**. **b)** VPL = −909,09 + 397,13 × (1/1,21 + 1/1,331 + 1/1,4641) = **−11,26**. **c)** Uma queda de **10%** no preço **zera o valor**: a margem de segurança do preço é **menor que 10%**. O projeto é frágil ao preço.

**I4.** **a)** 10% × 1.000 = **100**, sem imposto, somados ao caixa do ano 4. **b)** 100 ÷ 1,10⁴ = **+68,30** (o VPL vai de 93,19 a 161,49).

**I5.** **a)** Depreciação de 1.000 ÷ 4 = 250 por ano, em 3 anos: **750**. Os outros **250 nunca são deduzidos**. **b)** **Cai**: o VPL vai a **29,13**. **c)** Com menos dedução por ano, o lucro tributável é maior e o IR sobe (85 por ano, contra 56,67), e a parte não depreciada não gera economia de imposto nenhuma.

**I6.** **a)** EBITDA do ano 2 = 0 − 200 = **−200**; IR = **0** (o IR nunca é negativo). **b)** **Não**: o modelo **não compensa** prejuízo de um ano no seguinte; o ano 3 paga o IR cheio sobre o seu lucro. **c)** Que o modelo **superestima** o IR em projetos com prejuízo no começo da operação e, portanto, **subestima** o VPL ([Anexo C do manual](../manual/anexo-c-limites.md)). Aqui o VPL é de **−438,49**.

**I7.** **a)** 1,65% + 7,60% + 5,00% = **14,25%**. **b)** Total parcial = 250.000 ÷ (1 − 0,1425) = **R$ 291.545,19**; tributos = **R$ 41.545,19**. **c)** Total geral = 291.545,19 × 1,04 = **R$ 303.207,00**. **d)** Por fora: 250.000 × 1,1425 = **R$ 285.625,00**: o "por dentro" dá **R$ 5.920,19** a mais de total parcial (291.545,19 − 285.625,00).

**I8.** **a)** O ranking financia só o **Alfa-I** (IL 0,70, CapEx 6): VPL **4,2**, e **R$ 4 mi** do orçamento ficam parados. **b)** **Beta + Gama** (CapEx 10): VPL **6,6**. **c)** O ranking deixa de ganhar **R$ 2,4 mi** de VPL. É a limitação da regra gulosa em projetos indivisíveis ([módulo 10](10-decisao-em-portfolio.md)).

---

## 4. Como estudar com este banco

1. **Faça sem olhar o gabarito**, com papel e calculadora. Depois confira.
2. **Erre de propósito** uma premissa (o câmbio, a alíquota, a taxa) e veja o efeito. É a melhor forma de aprender o que pesa.
3. **Refaça no sistema** os exercícios que têm número, com o [Anexo A do manual](../manual/anexo-a-caso-completo.md): o seu resultado deve bater com o do texto.
4. **Explique em voz alta** a um colega o que cada resultado significa: se não consegue explicar, ainda não entendeu.

---

## Veja também

- [Anexo do curso: Fórmulas em uma página](anexo-formulas.md) e [Glossário](anexo-glossario.md).
- [Anexo do curso: Leituras sugeridas](anexo-leituras.md).
