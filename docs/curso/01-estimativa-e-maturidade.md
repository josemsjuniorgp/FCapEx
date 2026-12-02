# Módulo 1. Estimativa de custos e classes de maturidade

> **Módulo-piloto.** Estilo e profundidade para aprovação. Os números dos exemplos e dos exercícios são conferidos por um teste automático (`src/dominio/curso_modulo1.test.ts`): se o motor do FCapEx mudar, o teste avisa e o texto é revisto.
>
> **Pontos para revisão especializada** estão marcados com ⚠️ (faixas de precisão da AACE e a relação entre fase do projeto e classe).

**Para quem:** orçamentista, engenheiro de custos, analista de investimentos e gestor.
**Tempo estimado:** 1h30 (leitura 40 min, exercícios 50 min).
**Pré-requisito:** nenhum. Se você nunca fez um orçamento de obra, leia antes o Módulo 0B (vocabulário de obras).
**Depois deste módulo você será capaz de:**

- explicar por que uma estimativa de custo **nunca é um número único**, e sim uma faixa;
- dizer em qual **classe de estimativa** (5 a 1) está um orçamento e o que se pode esperar dele;
- classificar cada preço do orçamento pela sua **origem** (contrato, cotação firme, histórico…);
- calcular a **maturidade** de um orçamento (percentual do valor com preço firme) e compará-la com a **meta** da classe;
- ler o aviso de aderência do FCapEx e decidir o que fazer para melhorar o orçamento.

---

## 1. Por que estimar é diferente de somar

Um orçamento é uma **previsão** de quanto vai custar algo que ainda não foi construído. Como toda previsão, tem **incerteza**. A pergunta útil não é *"quanto vai custar?"*, e sim:

> **"Quanto vai custar, com que grau de certeza, e o que falta para ter mais certeza?"**

A incerteza diminui à medida que o projeto é **definido**: com mais engenharia, mais cotações de fornecedores, mais contratos assinados. No início, só se sabe o tamanho aproximado da obra. No fim, quase tudo já foi comprado.

Por isso o mesmo projeto é orçado várias vezes ao longo da vida, cada vez com **mais precisão**, e cada versão serve a uma decisão diferente:

| Momento | Decisão que o orçamento apoia |
|---|---|
| Ideia | "Vale a pena estudar este investimento?" |
| Estudo de viabilidade | "Qual alternativa técnica escolher? O retorno compensa?" |
| Projeto básico | "Aprovar o investimento e liberar o orçamento." |
| Projeto executivo e compras | "Contratar, comprar e controlar o gasto." |

Usar um orçamento de ideia para **aprovar verba** (ou cobrar o gerente de obra por ele) é um dos erros mais comuns e mais caros da engenharia de custos.

---

## 2. As cinco classes de estimativa

A **AACE International** (associação internacional de engenharia de custos) organizou essa progressão em **cinco classes**, da menos definida (Classe 5) à mais definida (Classe 1). O FCapEx usa essa classificação.

| Classe | Nome usual | Maturidade da definição do projeto | Para que serve |
|---|---|---|---|
| **5** | Ordem de grandeza | 0% a 2% | Triagem de ideias; comparar conceitos |
| **4** | Estudo | 1% a 15% | Estudo de viabilidade; escolher alternativas |
| **3** | Orçamento | 10% a 40% | Aprovação de verba; pedido de financiamento |
| **2** | Controle | 30% a 75% | Controle do projeto; licitação e contratação |
| **1** | Verificação | 65% a 100% | Verificação final antes da execução; propostas firmes |

> **Maturidade da definição do projeto** é quanto da engenharia já foi feita (por exemplo, 2% = quase nada; 100% = engenharia completa). Não confunda com a *maturidade do orçamento*, que aparece mais adiante e mede preços firmes.

### Quanto de erro esperar

Cada classe tem uma **faixa típica de precisão**: quanto o custo final pode ficar abaixo (*low*) e acima (*high*) do orçamento. Quanto mais definido o projeto, mais estreita a faixa:

| Classe | Faixa inferior típica | Faixa superior típica |
|---|---|---|
| 5 | −20% a −50% | +30% a +100% |
| 4 | −15% a −30% | +20% a +50% |
| 3 | −10% a −20% | +10% a +30% |
| 2 | −5% a −15% | +5% a +20% |
| 1 | −3% a −10% | +3% a +15% |

> ⚠️ **Para revisão.** As faixas acima são os valores usuais da recomendação AACE 18R-97 para indústrias de processo. Variam com o setor, a complexidade e a qualidade do processo de estimativa. Confirmar com o especialista antes de publicar, e citar a norma completa na versão final.

Duas observações importantes:

1. A faixa é **assimétrica**: o custo tende a estourar mais do que a sobrar. Por isso a faixa superior é maior.
2. A faixa **não é uma garantia**. Ela só vale se o orçamento for bem feito para a sua classe. Um orçamento mal feito pode estar fora da faixa mesmo na Classe 1.

---

## 3. Origem do preço: de onde vem cada número

Um orçamento é uma lista de itens, e cada item tem um preço. **Nem todo preço tem a mesma confiabilidade.** Um preço de pedido já emitido é quase certo; um preço copiado de um projeto de cinco anos atrás é uma aposta.

O FCapEx pede, em cada linha do Mapa de Preços, a **origem do preço**, da mais firme para a menos firme:

| Origem | O que significa | Firme? |
|---|---|---|
| **Contrato ou pedido de compra emitido** | O fornecedor está contratado, o valor está fechado | ✅ Sim |
| **Cotação firme de fornecedor** | Proposta formal, com validade e escopo definidos | ✅ Sim |
| **Cotação orçamentária** | Fornecedor deu um valor indicativo, sem compromisso | Não |
| **Composição de preços unitários (CPU)** | Preço montado pela equipe (insumos × coeficientes) | Não |
| **Histórico de projetos anteriores** | Valor de uma obra semelhante, atualizado | Não |
| **Benchmark de mercado** | Referência de publicação ou base de preços | Não |
| **Estimativa paramétrica** | Valor por uma relação simples (R$/m², R$/kW, % do total) | Não |

Só as duas primeiras são **preço firme**. As demais são estimativas: legítimas, mas com incerteza.

> **Atenção à CPU.** Muita gente acha que uma composição de preços unitários é "firme" por ser detalhada. Não é: ela depende dos coeficientes e dos preços de insumo que você mesmo escolheu. Detalhe não é o mesmo que compromisso do fornecedor.

---

## 4. Maturidade do orçamento

Defina:

> **Maturidade do orçamento = valor com preço firme ÷ valor total do orçamento**

"Preço firme" é a soma dos itens cuja origem é *contrato/pedido emitido* ou *cotação firme*. O cálculo é feito **pelo valor** (Total geral de cada item), e não pela quantidade de linhas: uma única linha de equipamento de R$ 2 milhões pesa mais do que cem linhas de parafusos.

### Exemplo numérico

Um projeto de **R$ 10 milhões**, com seis grupos de itens:

| Grupo | Valor (R$) | Origem do preço | Firme? |
|---|---:|---|---|
| Equipamentos principais | 2.000.000 | Contrato/pedido | ✅ |
| Subestação | 1.500.000 | Cotação firme | ✅ |
| Tubulações e válvulas | 3.000.000 | Cotação orçamentária | |
| Civil | 1.800.000 | CPU | |
| Montagem eletromecânica | 1.000.000 | Histórico | |
| Comissionamento e partida | 700.000 | Paramétrica | |
| **Total** | **10.000.000** | | |

Valor firme = 2.000.000 + 1.500.000 = **R$ 3.500.000**.
Maturidade = 3.500.000 ÷ 10.000.000 = **35%**.

Isso significa: *35% do valor do orçamento está amarrado a um compromisso real de fornecedor; os outros 65% ainda são estimativa.*

---

## 5. A meta de cada classe

Se a maturidade é 35%, isso é bom ou ruim? **Depende da classe do projeto.** Um estudo de ideia (Classe 4) não precisa de cotações firmes; um orçamento para licitação (Classe 2) precisa de muitas.

O FCapEx adota esta **meta de cotações firmes** por classe:

| Classe | Meta (% do valor com preço firme) |
|---|---|
| 5 | 0% (não se espera nenhuma cotação firme) |
| 4 | 0% a 20% |
| 3 | 40% a 60% |
| 2 | 70% a 90% |
| 1 | 90% a 100% |

> ⚠️ **Para revisão.** A AACE define a maturidade da *definição do projeto* (tabela da seção 2), mas **não fixa** uma porcentagem de cotações firmes por classe. A meta acima é uma **regra de trabalho do FCapEx**, derivada da prática do setor. Convém validá-la com o especialista e ajustá-la, se for o caso, aos padrões da empresa.

### Como o FCapEx avalia

O sistema compara a maturidade com a meta da classe e responde em quatro níveis:

| Situação | Quando | O que fazer |
|---|---|---|
| **Dentro da meta** | A maturidade está dentro da faixa | Nada: o orçamento tem a firmeza esperada |
| **Acima da meta** | Mais firme do que a classe exige | Bom sinal; verifique se a classe declarada não está subestimada |
| **Abaixo da meta** | Menos firme do que a classe exige, por até 20 pontos | Buscar mais cotações firmes antes de usar o orçamento para a decisão |
| **Muito abaixo da meta** | Mais de 20 pontos abaixo | O orçamento **não sustenta** a decisão da classe; refaça ou reclassifique |

### Voltando ao exemplo (maturidade de 35%)

| Se o projeto é Classe… | Meta | Resultado | Leitura |
|---|---|---|---|
| 5 | 0% | **Acima da meta** | Mais firme do que o necessário para uma ordem de grandeza |
| 4 | 0% a 20% | **Acima da meta** | Idem |
| 3 | 40% a 60% | **Abaixo da meta** | Falta pouco: 5 pontos |
| 2 | 70% a 90% | **Muito abaixo da meta** | Faltam 35 pontos; ainda é um orçamento de estudo |
| 1 | 90% a 100% | **Muito abaixo da meta** | Longe de qualquer verificação final |

O mesmo orçamento pode ser **adequado para uma decisão e inadequado para outra**. É por isso que o FCapEx pede que você declare a classe do projeto: sem ela, a maturidade é só um número, sem julgamento.

---

## 6. Como melhorar a maturidade

Priorize pelo **valor**, não pelo número de linhas. O caminho mais curto é:

1. **Ordene os itens do maior para o menor valor.** Os poucos itens maiores concentram a maior parte do dinheiro (é o princípio de Pareto).
2. **Comece pelos itens grandes que estão como estimativa.** No exemplo, as tubulações e válvulas (R$ 3 milhões em cotação orçamentária) são o maior candidato a virar cotação firme.
3. **Peça cotação firme com escopo claro** (especificação, quantidades, prazo, condições). Cotação firme sem escopo definido não é firme.
4. **Atualize a origem** no Mapa de Preços assim que o pedido ou a proposta chegar. A maturidade só melhora se o sistema souber.
5. **Não "melhore" a maturidade mudando só a origem.** Marcar como firme um preço que não é firme torna a avaliação enganosa e o orçamento perigoso.

---

## Exercícios

Resolva primeiro, sem olhar o gabarito.

**Exercício 1.** No projeto do exemplo (Classe 3), quanto precisa virar preço firme para o orçamento **entrar na meta**? Se R$ 500 mil das tubulações passarem de cotação orçamentária para cotação firme, qual é a nova maturidade e qual é a avaliação?

**Exercício 2.** Um orçamento de R$ 8 milhões tem R$ 5 milhões em estimativa paramétrica e R$ 3 milhões em linhas **sem origem informada**. Qual é a maturidade? Esse orçamento está adequado a uma Classe 5? E a uma Classe 4? E a uma Classe 3?

**Exercício 3.** Para a Classe 2 (meta de 70% a 90%), classifique a maturidade de: **a)** 70%, **b)** 90%, **c)** 50%, **d)** 49%, **e)** 91%.

**Exercício 4.** Um estudo de Classe 4 chegou a R$ 10 milhões. Usando as faixas da seção 2, entre quais valores o custo final deve ficar? Explique por que o intervalo não é simétrico em torno de R$ 10 milhões.

**Exercício 5 (reflexão).** O gestor pediu "o número do orçamento" para aprovar o investimento. O orçamento é Classe 4. O que você responde?

### Gabarito

**Exercício 1.** Meta mínima da Classe 3 = 40% de R$ 10 milhões = R$ 4.000.000. Hoje há R$ 3.500.000 firmes, então **faltam R$ 500.000**. Passando esse valor para cotação firme, o firme sobe para R$ 4.000.000, a maturidade passa a **40%** e a avaliação é **Dentro da meta**. (Observe que a avaliação mudou de *Abaixo* para *Dentro* sem mudar o valor total, só a firmeza dele.)

**Exercício 2.** Firme = 0, então a maturidade é **0%**. Linhas sem origem **contam como não firmes** (o sistema informa quantas linhas estão "sem origem do preço informada"). Classe 5: **Dentro da meta** (a meta é 0%). Classe 4: **Dentro da meta** (0% a 20%). Classe 3: **Muito abaixo da meta** (0% está 40 pontos abaixo de 40%). Conclusão: adequado para triagem e estudo, não para aprovação de verba. Além disso, o ideal seria informar a origem das linhas pendentes.

**Exercício 3.** **a)** 70%: Dentro da meta (limite inferior incluído). **b)** 90%: Dentro da meta (limite superior incluído). **c)** 50%: **Abaixo da meta** (exatamente 20 pontos abaixo; ainda não é "muito abaixo"). **d)** 49%: **Muito abaixo da meta** (mais de 20 pontos abaixo). **e)** 91%: **Acima da meta**.

**Exercício 4.** Faixa inferior típica de −15% a −30%: de **R$ 8,5 milhões a R$ 7,0 milhões**. Faixa superior típica de +20% a +50%: de **R$ 12,0 milhões a R$ 15,0 milhões**. O custo final deve ficar, portanto, entre aproximadamente R$ 7,0 e R$ 15,0 milhões, com os extremos pouco prováveis. A faixa é assimétrica porque os riscos (escopo não previsto, inflação, atrasos, condições de terreno, retrabalho) puxam o custo mais para cima do que para baixo: raramente um projeto custa metade do previsto, mas custar 50% a mais acontece.

**Exercício 5.** Uma resposta possível: *"O melhor número hoje é R$ 10 milhões, mas ele é de Classe 4: o custo final pode ficar entre cerca de R$ 7 e R$ 15 milhões. Serve para decidir se vale a pena avançar para o projeto básico. Para aprovar a verba, precisamos chegar à Classe 3, com mais engenharia e cotações firmes dos itens principais. Posso listar o que falta e o custo desse trabalho."* O ponto central é **apresentar a faixa junto com o número** e dizer o que falta para estreitá-la.

---

## Autoavaliação

Responda sem consultar o texto; confira com o gabarito ao final.

1. Qual classe de estimativa tem **maior** definição do projeto e **menor** faixa de incerteza?
   a) Classe 5 b) Classe 3 c) Classe 1 d) Classe 4
2. Quais origens de preço o FCapEx considera **firmes**?
   a) Contrato/pedido emitido e cotação orçamentária
   b) Contrato/pedido emitido e cotação firme de fornecedor
   c) CPU e histórico
   d) Todas as que têm fornecedor
3. A maturidade do orçamento é calculada:
   a) pela quantidade de linhas com preço firme
   b) pelo valor (R$) com preço firme dividido pelo total
   c) pela média das classes dos itens
   d) pelo número de fornecedores consultados
4. Um orçamento de Classe 3 está com 15% de maturidade. A avaliação é:
   a) Dentro da meta b) Acima da meta c) Abaixo da meta d) Muito abaixo da meta
5. Qual afirmação sobre a faixa de incerteza de uma classe é correta?
   a) É sempre simétrica
   b) É uma garantia de que o custo final ficará dentro dela
   c) Costuma ser maior para cima do que para baixo
   d) É a mesma em todas as classes

**Gabarito:** 1-c · 2-b · 3-b · 4-d (15% está 25 pontos abaixo de 40%, mais de 20) · 5-c.

---

## Erros típicos

| Erro | Por que é um problema | Como evitar |
|---|---|---|
| Usar um orçamento Classe 5 ou 4 para aprovar verba | A faixa de erro (de −30% a +50%) é incompatível com um compromisso financeiro | Declare a classe e só use para a decisão que ela sustenta |
| Apresentar um número único, sem faixa | Passa a falsa ideia de exatidão e vira "promessa" | Sempre mostre faixa e classe |
| Marcar tudo como "cotação firme" para a meta fechar | A avaliação perde o sentido; o risco fica escondido | Só marque como firme o que tem proposta formal, com escopo e validade |
| Achar que CPU detalhada é preço firme | Os coeficientes e insumos são escolha sua, não compromisso do fornecedor | Trate como estimativa, a não ser que o insumo venha cotado |
| Deixar linhas sem origem | Contam como não firmes e escondem o estado real do orçamento | Preencha a origem de todas as linhas relevantes |
| Olhar o percentual por **linha** em vez do **valor** | Cem linhas pequenas firmes não compensam um grande item sem cotação | Foque nos itens de maior valor |

---

## No FCapEx

- **Onde informar a classe e a fase:** na aba **Maturidade** do projeto.
- **Onde informar a origem do preço:** na coluna **Origem do preço**, em cada linha do Mapa de Preços (a importação de planilha também reconhece o nome da origem).
- **Onde ver o resultado:** na própria aba **Maturidade** do projeto, que mostra todas as PX com a barra de maturidade, a meta da classe e o aviso de aderência (*Dentro*, *Acima*, *Abaixo* ou *Muito abaixo da meta*), e o detalhe por origem da PX escolhida.
- **Manual:** capítulo 10 (Maturidade e classe AACE).

---

## Para ir além

- AACE International, *Recommended Practice 18R-97: Cost Estimate Classification System – As Applied in Engineering, Procurement, and Construction for the Process Industries* (a norma de referência para as classes). ⚠️ Confirmar edição e citação na versão final.
- Próximo módulo: **2. Estrutura do orçamento** (como organizar os itens para que a estimativa seja auditável).
