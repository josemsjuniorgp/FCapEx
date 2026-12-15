# Anexo C. Limites do modelo

**Para que serve:** dizer com clareza **o que o FCapEx não faz** (ou faz de forma simplificada), para ninguém tomar o resultado como mais do que ele é, e para saber **onde complementar** com outra análise.
**Quem lê:** todos que apresentam ou usam um resultado, em especial analistas de investimentos, gestores e auditores.
**Quanto tempo leva:** 10 minutos.
**Depois deste anexo:** você sabe quais simplificações o modelo faz, qual o efeito delas e o que fazer quando o seu caso exige mais.

> Cada limite abaixo foi conferido no cálculo do sistema. Quando o texto diz **"não há"**, significa que o recurso **não existe hoje** no FCapEx (e não que está desligado). O que **faz** parte do modelo está no [Anexo B](anexo-b-formulas.md).

---

## 1. Em uma tabela

| Tema | O que o FCapEx faz | O que **não** faz | O que fazer |
|---|---|---|---|
| **Imposto de renda** | Alíquota única (IR + CSLL) sobre o lucro tributável do ano; incentivo opcional | **Não compensa prejuízo fiscal** de anos anteriores; IR nunca é negativo; não modela regimes especiais (o incentivo só reduz uma parcela da alíquota, como no capítulo 19) | Se o prejuízo fiscal for relevante, estime à parte o efeito sobre o VPL e registre nas Observações do estudo |
| **Inflação** | Estudo em **termos reais** (padrão), com taxa real. Opcionalmente, o **CapEx dos Mapas em termos nominais**: soma o escalation (taxa ao ano, taxa por ano ou índice mensal, como INCC, IPCA e IGP-M) e o efeito cambial de cada linha | Não projeta a **inflação geral** das receitas e do OpEx: eles ficam em moeda de hoje, com só o reajuste real que você informar em cada linha. O sistema também não busca índices | Para um estudo nominal completo, use taxa de desconto **nominal** e informe o reajuste das linhas de receita e de OpEx; senão, fique no estudo real |
| **Câmbio** | Um câmbio **atual** por moeda e, opcionalmente, o **câmbio previsto por ano**, que gera o **efeito cambial** nas linhas dos Mapas (à parte do escalation, e dentro do CapEx nominal do estudo) | As **receitas e o OpEx** do estudo em moeda estrangeira usam o câmbio atual em todo o horizonte; o sistema não busca nem projeta câmbio sozinho | Rode cenários com câmbios diferentes e compare |
| **Capital de giro** | Não há | Estoques, contas a receber e a pagar não entram no fluxo | Se for relevante, inclua como CapEx adicional ou OpEx e documente |
| **Financiamento** | Fluxo do **projeto** (antes do financiamento) | Não há juros, amortização, estrutura de capital, nem fluxo do acionista | Analise o financiamento em outra ferramenta; o FCapEx mostra o retorno do projeto |
| **Risco** | Sensibilidade (tornado) e **3 cenários** | **Sem Monte Carlo**; sem distribuições de probabilidade nem correlação entre premissas | Use os cenários como teste de estresse, e leia o [módulo 9](../curso/09-incerteza-e-risco.md) |
| **Tributos do orçamento** | Os tributos ligados entram no custo da linha ("por dentro") | Não há mecanismo de **crédito de tributo recuperável**: o tributo ligado compõe o custo | Se há crédito (ex.: ICMS, PIS e COFINS), desligue o tributo na linha ou trate no cadastro |
| **Alíquotas e incentivos** | Aplica o que **você informa** | Não valida a legislação nem a elegibilidade a incentivos | Valide com a contabilidade e o tributarista ([capítulo 19](19-incentivo-e-paradas.md)) |
| **Prazo** | Cronograma com dependências e caminho crítico | Sem recursos, sem nivelamento, sem simulação de atraso probabilístico | Use um software de planejamento para o detalhe |
| **Obra e contratos** | Orça e analisa | **Não** controla execução, medições, pedidos nem pagamentos | Use o sistema de gestão de obras e de contratos |
| **Carteira** | Ranking por IL e melhor combinação, com orçamento por ano | **Não** trata projetos **dependentes** entre si; só **uma alternativa por projeto**; só o CapEx inicial conta no orçamento | Trate projetos dependentes como **um só estudo** ou use decisões manuais |
| **Relatório** | Excel do estudo e da carteira | **Ainda não há relatório em PDF** do estudo | Monte a apresentação a partir do Excel e das telas |

---

## 2. Os limites em detalhe

### 2.1 Imposto de renda sem compensação de prejuízo

O IR de cada ano é **alíquota × máximo(0; EBITDA − depreciação)**. Em um ano de prejuízo, o IR é zero, e **o prejuízo não reduz o IR dos anos seguintes**. Isso **superestima o IR** em projetos com prejuízo nos primeiros anos de operação (rampa lenta, parada grande) e, portanto, **subestima o VPL**. No exemplo do [Anexo B](anexo-b-formulas.md), o ano com EBITDA de −200 paga IR zero e não abate o ano seguinte.

### 2.2 Estudo real por padrão; nominal só no CapEx

O estudo é, por padrão, em **termos reais**: preços em moeda de hoje e taxa de desconto **real**. Se a taxa da sua empresa é **nominal**, converta-a antes ([módulo 7](../curso/07-matematica-financeira.md)). O reajuste real por linha serve para o que sobe **mais ou menos** que a inflação.

A opção **Custo do CapEx dos Mapas: Nominal** ([capítulo 16](16-capex-receitas-e-opex-do-estudo.md)) soma ao CapEx o escalation e o efeito cambial previstos nos Mapas. Ela muda **só o CapEx**: receitas e OpEx continuam como você os informou. Por isso, no regime nominal, use **taxa nominal** e confira se o reajuste das linhas de receita e de OpEx também está nominal. Misturar CapEx nominal com receitas reais, ou o contrário, distorce o VPL.

### 2.3 Câmbio: previsão por ano só nos Mapas

Cada moeda tem um câmbio **atual** e, se você quiser, uma **previsão por ano** ([capítulo 5](05-padroes-e-parametros.md)). A previsão entra nas **linhas dos Mapas** (como efeito cambial, à parte do escalation). As **receitas e o OpEx** do estudo, em moeda estrangeira, usam o câmbio atual em todos os anos e ficam, portanto, **sem variação cambial** no tempo. Use os **cenários** e os Parâmetros do projeto para ver o efeito de outro câmbio.

### 2.4 Fluxo do projeto, não do acionista

O estudo mostra se o **projeto** paga a taxa de desconto, **antes** do financiamento. Não há juros, amortização nem capital próprio. Um projeto de VPL positivo aqui pode ser ou não bom para o acionista, conforme as condições de financiamento.

### 2.5 Incerteza só por sensibilidade e cenários

O tornado varia **uma** premissa por vez; os cenários, **todas juntas**. Nenhum dos dois dá **probabilidade**. Não há simulação de Monte Carlo ([capítulo 18](18-risco-e-cenarios.md)).

### 2.6 O que a Carteira não vê

- **Dependência entre projetos:** a Carteira os trata como independentes.
- **Reinvestimentos futuros:** não entram no orçamento (só o CapEx inicial).
- **Risco:** o ranking é por IL, que não mede risco.
- **Estratégia:** decisões **forçar** e **excluir** existem para o que o modelo não enxerga.
- **Carteiras grandes:** a busca da melhor combinação tem **limite de passos**; o sistema avisa quando foi limitada.

### 2.7 Pontos que dependem de validação da sua empresa

O sistema vem com **padrões** (taxa de 10% a.a., IR + CSLL de 34%, depreciação em 10 anos, rampa de 70% e 90%, variações dos cenários). **São valores de partida**, e não recomendações. Taxa, alíquotas, vida útil, tratamento de paradas (CapEx ou despesa) e incentivos devem ser **definidos pela sua empresa**.

---

## 3. Quando o limite importa

| Se o seu caso... | Então... |
|---|---|
| Tem prejuízo fiscal relevante nos primeiros anos | O VPL real tende a ser **maior** que o mostrado; estime o efeito à parte |
| Depende de financiamento específico | Complemente com fluxo do acionista |
| Tem receita ou custo muito atrelado ao dólar | Rode cenários cambiais e destaque o efeito |
| Exige capital de giro grande | Inclua uma estimativa e documente |
| Tem projetos que só valem juntos | Una-os em um só estudo |
| Vai a um órgão que exige PDF | Gere do Excel; o PDF do estudo ainda não existe |

---

## O que observar

- **Limite não é defeito.** Um modelo simples é fácil de auditar e de explicar. O que importa é **dizer o que ele não faz** ao apresentar o resultado.
- **Registre as simplificações** nas **Observações** do estudo, para quem ler depois.
- **A lista cresce com o sistema.** Se um recurso listado aqui for implementado, este anexo é atualizado.

## Veja também

- Anexos: [A. Caso completo](anexo-a-caso-completo.md) e [B. Fórmulas do sistema](anexo-b-formulas.md).
- No curso: [Módulo 9. Incerteza e risco](../curso/09-incerteza-e-risco.md) e [Módulo 10. Decisão em portfólio](../curso/10-decisao-em-portfolio.md).
