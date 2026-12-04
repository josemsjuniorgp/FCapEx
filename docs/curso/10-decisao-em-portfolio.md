# Módulo 10. Decisão em portfólio

> Os números dos exemplos e dos exercícios são conferidos por um teste automático (`src/dominio/curso_modulo10.test.ts`), que roda o motor do FCapEx. Se o motor mudar, o teste avisa e o texto é revisto.
>
> **Pontos para revisão especializada** estão marcados com ⚠️. Os projetos **Alfa-I, Beta, Gama e Delta** (em R$ mi) são didáticos: o CapEx de cada um sai num só ano e o IL é o VPL dividido pelo CapEx, sem desconto, para o raciocínio ficar visível. A carteira da **Planta de Britagem** (seção 6) vem do motor do sistema.

**Para quem:** orçamentista, engenheiro de custos, analista de investimentos e gestor.
**Tempo estimado:** 2h (leitura 50 min, exercícios 70 min).
**Pré-requisito:** [Módulo 7](07-matematica-financeira.md) (VPL, TIR, índice de lucratividade) e [Módulo 8](08-fluxo-de-caixa.md). Recomendado: [Módulo 9](09-incerteza-e-risco.md). Para executar no sistema: [manual, capítulo 20](../manual/20-carteira-de-investimentos.md).
**Depois deste módulo você será capaz de:**

- explicar por que uma empresa **não faz todos os projetos de VPL positivo**;
- montar o **orçamento de capital por ano** e ler quanto cada projeto consome dele;
- ordenar projetos pelo **índice de lucratividade (IL)** e saber **quando essa ordem falha**;
- tratar **alternativas excludentes** (um só estudo por projeto);
- comparar o ranking com a **melhor combinação** e decidir entre os dois;
- aplicar uma **taxa única** para comparar estudos de taxas diferentes;
- apresentar a decisão ao comitê, com o que ficou **de fora** e por quê.

---

## 1. Por que escolher?

Se o dinheiro fosse infinito, a regra seria simples: faça **todo** projeto com VPL positivo ([módulo 7](07-matematica-financeira.md)). Na prática o capital é **escasso**: há um **orçamento de investimentos** por ano, e os projetos competem por ele. A pergunta muda de *"este projeto vale a pena?"* para *"entre os que valem a pena, quais cabem?"*.

Isso se chama **racionamento de capital**. Três consequências:

1. **VPL positivo não basta.** Um projeto bom pode ficar de fora porque outro, melhor, ocupou o dinheiro.
2. **A ordem importa**, e há mais de uma maneira de ordenar (por VPL, por IL, por TIR).
3. **O orçamento é por ano.** A sobra de 2027 não financia a obra de 2028.

---

## 2. O orçamento por ano

O orçamento de capital é uma lista **ano a ano**, em ano-calendário: *"2027: R$ 12 mi; 2028: R$ 8 mi"*. Cada projeto consome do orçamento o **CapEx inicial** do ano em que é gasto, conforme o cronograma de obra.

- **Só o CapEx inicial conta.** Reinvestimentos e paradas de anos futuros ficam fora desta conta: eles vêm do caixa do projeto ou de orçamentos futuros ([módulo 8](08-fluxo-de-caixa.md)).
- **Ano sem orçamento = nada financiado nele.** Se o projeto gasta em 2028 e 2028 não tem valor, ele não entra.
- **A sobra não passa de um ano para o outro** (ver exemplo na seção 5.2).

Dois estudos do mesmo tamanho podem pesar diferente no orçamento, se um gasta tudo em 2027 e o outro divide em 2027 e 2028. Por isso o FCapEx converte o CapEx de cada estudo para **ano-calendário** a partir da data de partida do projeto ([manual, capítulo 17](../manual/17-resultados.md), seção 4).

---

## 3. O ranking por índice de lucratividade

O **índice de lucratividade** (IL) mede **quanto valor cada real investido cria**:

> **IL = VPL ÷ valor presente do CapEx inicial**

Um projeto de IL 0,70 cria R$ 0,70 de VPL para cada R$ 1,00 de CapEx. Quando o capital é escasso, o critério natural é **gastar o orçamento onde ele rende mais**: ordene os projetos pelo IL, do maior ao menor, e financie **de cima para baixo enquanto couber**.

### 3.1 O exemplo didático

(R$ mi; o desembolso é todo em 2027.)

| Projeto | CapEx | VPL | **IL** |
|---|---|---|---|
| **Alfa-I** | 6 | 4,2 | **0,70** |
| **Beta** | 5 | 3,3 | **0,66** |
| **Gama** | 5 | 3,3 | **0,66** |
| Beta (alternativa maior) | 8 | 4,4 | 0,55 |
| **Delta** | 4 | −0,4 | negativo |

- **Delta** tem VPL negativo: **fica de fora**, qualquer que seja o orçamento (salvo decisão estratégica, seção 7).
- **Beta (alternativa maior)** é outra versão do **mesmo projeto** Beta: só uma pode entrar (seção 4).

### 3.2 Três orçamentos

| Orçamento de 2027 | Quem entra (ranking por IL) | CapEx usado | VPL da carteira |
|---|---|---|---|
| **R$ 20 mi** | Alfa-I, Beta, Gama | 16 (80%) | **10,8** |
| **R$ 12 mi** | Alfa-I e Beta (ou Gama, empate) | 11 (92%) | **7,5** |
| **R$ 10 mi** | **só o Alfa-I** | 6 (60%) | **4,2** |

Com R$ 20 mi, o orçamento **sobra** e o ranking não importa: todo projeto positivo entra. Com R$ 12 mi, o orçamento é **apertado** e o ranking decide. Com R$ 10 mi, aparece o **problema** da seção 5.

---

## 4. Alternativas excludentes

Um **projeto** pode ter várias **alternativas** (estudos): *"Peneiramento enxuto"* e *"Peneiramento completo"*, *"Planta com frota própria"* e *"Planta terceirizada"*. São **excludentes**: não se faz as duas coisas.

Regra: **no máximo uma alternativa por projeto** entra na carteira. No ranking por IL, entra a de **maior IL** que couber, e as outras ficam marcadas como **alternativa** (já entrou outra do mesmo projeto).

No exemplo, o **Beta** tem duas alternativas: a de CapEx 5 (IL 0,66) e a de CapEx 8 (IL 0,55). Com R$ 20 mi entra a primeira, e a segunda fica de fora **mesmo cabendo no orçamento**, porque o projeto já está financiado.

> **Atenção:** a alternativa de **maior IL** não é necessariamente a de **maior VPL**. A de CapEx 8 gera VPL 4,4 (contra 3,3), mas usa mais dinheiro por real de valor. Se a **sobra** de orçamento não tem outro uso, a de maior VPL pode ser melhor. O ranking por IL **não enxerga** isso: veja a seção 5.

---

## 5. Quando o ranking por IL falha

### 5.1 O problema do orçamento que não fecha

Com **R$ 10 mi** no exemplo, o ranking por IL põe o **Alfa-I** (CapEx 6) em primeiro. Sobram R$ 4 mi: **pouco para o Beta (5) e pouco para o Gama (5)**. O orçamento fica **40% parado**, e o VPL é 4,2.

Mas **Beta + Gama** juntos custam exatamente 10 e rendem **6,6**: **R$ 2,4 mi de VPL a mais**, mesmo sendo projetos de IL **menor** que o do Alfa-I.

| Critério | Quem entra | CapEx | VPL |
|---|---|---|---|
| **Ranking por IL** | Alfa-I | 6 | 4,2 |
| **Ordenar por VPL** | Beta (alternativa maior, VPL 4,4) | 8 | 4,4 |
| **Melhor combinação** | **Beta + Gama** | **10** | **6,6** |

Os projetos são **indivisíveis**: não se faz "83% do Alfa-I". Por isso o ranking, que é uma regra **gulosa** (decide uma vez, de cima para baixo, sem olhar o conjunto), pode deixar dinheiro parado. A **melhor combinação** testa os conjuntos que cabem e escolhe o de **maior VPL total**.

### 5.2 O orçamento é por ano

Suponha dois projetos de CapEx 5, cada um com VPL 3,3: o **Beta gasta em 2027** e o **Gama gasta em 2028**.

- Orçamento **2027: R$ 8 mi; 2028: R$ 3 mi** (total 11): o Beta entra (sobram 3 em 2027); o Gama **não** entra, falta R$ 2 mi em 2028. As duas sobras somam R$ 6 mi, **mas não se juntam**.
- Orçamento **2027: R$ 5 mi; 2028: R$ 5 mi** (total 10): os dois entram, cada um no seu ano.

### 5.3 Regra prática

1. **Comece pelo ranking por IL.** É simples, justificável e quase sempre é a resposta.
2. **Confira a sobra de orçamento.** Se sobra dinheiro em algum ano, procure uma combinação melhor.
3. **Compare o VPL total** do ranking com o da melhor combinação. Se a diferença é pequena, fique com o ranking (mais simples de explicar); se é grande, a combinação merece ser discutida.
4. ⚠️ **A diferença é uma informação, não uma ordem.** A combinação ignora o que o modelo não vê: dependência entre projetos, estratégia, obrigações legais, risco ([módulo 9](09-incerteza-e-risco.md)).

---

## 6. A carteira da Planta de Britagem

Na carteira de exemplo do manual ([capítulo 20](../manual/20-carteira-de-investimentos.md)), há quatro projetos (a Planta tem ainda uma alternativa terceirizada, que fica de fora por ser do mesmo projeto):

| Estudo | VPL (R$ mi) | **IL** |
|---|---|---|
| **Planta de Britagem**, alternativa base | 10,67 | **1,23** |
| **Peneiramento enxuto** | 7,21 | **0,92** |
| **Pátio de estocagem** | 4,65 | **0,89** |
| Peneiramento completo (outra alternativa do Peneiramento) | 11,63 | 0,84 |
| Despoeiramento | −0,69 | negativo |

A Planta gasta **R$ 7,00 mi em 2027** e **R$ 2,70 mi em 2028**.

### 6.1 Orçamento de R$ 12 mi em 2027 e R$ 8 mi em 2028

Entram a **Planta** e o **Peneiramento enxuto** (VPL da carteira **R$ 17,88 mi**, CapEx de R$ 18,69 mi, **93%** do orçamento usado). Os demais ficam de fora, **cada um por um motivo**:

| Estudo | Situação | Motivo |
|---|---|---|
| Pátio de estocagem | Sem orçamento | Estouraria 2027 em R$ 2,5 mi (7,0 + 4,5 + 3,0 = 14,5 contra 12) |
| Peneiramento completo | Alternativa | Já entrou o enxuto, do mesmo projeto |
| Despoeiramento | VPL negativo | Não paga a taxa |

Aqui **não há combinação melhor**: o ranking já é o ótimo.

### 6.2 Orçamento de R$ 8 mi em cada ano

A Planta entra primeiro (IL 1,23) e **fecha** o orçamento de 2027 (R$ 7,0 de 8). O VPL da carteira é de **R$ 10,67 mi**. Mas a **combinação Peneiramento enxuto + Pátio** gasta R$ 7,5 mi em cada ano (R$ 4,5 mi do enxuto + R$ 3,0 mi do Pátio), cabe nos R$ 8 mi e rende **R$ 11,86 mi**: **R$ 1,19 mi a mais**. O FCapEx mostra essa sugestão, e o botão **Aplicar esta combinação** a transforma em decisões.

Fica a decisão para o comitê: a Planta tem **maior IL**, mas ocupa quase todo o orçamento; a combinação gera **mais VPL absoluto**, com dois projetos menores. Qual é preferível depende do **risco** de cada um ([módulo 9](09-incerteza-e-risco.md)) e da **estratégia** da empresa.

### 6.3 IL da carteira

O **IL da carteira** é o VPL total dividido pelo valor presente do CapEx financiado. No cenário 6.1 é **1,08**: cada R$ 1,00 do orçamento gerou R$ 1,08 de valor.

---

## 7. Decisões que o modelo não toma

O FCapEx permite duas **decisões** sobre cada estudo:

- **Forçar entrada:** o estudo entra mesmo que o ranking o deixasse de fora, **inclusive com VPL negativo**. Serve para projetos **obrigatórios** (segurança, licença ambiental, norma) e **estratégicos**. No exemplo, forçar o Delta (VPL −0,4) com R$ 20 mi baixa o VPL da carteira de 10,8 para **10,4**: esse é **o preço** da decisão, e deve ser dito.
- **Excluir:** tira o estudo da disputa, por motivo que o modelo não vê (falta de equipe, dependência de outro projeto).

**Regra de ouro:** toda decisão manual deve ter **motivo registrado** e o seu **custo** em VPL à vista.

---

## 8. Taxa de comparação

Cada estudo tem **a sua taxa de desconto**, que reflete o risco dele ([módulo 7](07-matematica-financeira.md)). Mas, ao competir pelo mesmo orçamento, **estudos com taxas diferentes não são comparáveis**: um projeto de taxa 8% parece melhor do que um de 12% só por causa da taxa.

O FCapEx oferece a **taxa única**: recalcula o VPL e o IL de todos os estudos com **uma mesma taxa** (por exemplo, o custo de capital da empresa). Na Planta, trocar 10% por **12% a.a.** muda o VPL de R$ 10,67 mi para **R$ 7,90 mi** e o IL de 1,23 para **0,93**.

> **Boa prática:** use a taxa de cada projeto para decidir *"vale a pena?"*, e a **taxa única** para decidir *"qual vai na frente?"*. ⚠️ A escolha da taxa de comparação é uma decisão financeira da empresa, não do modelo.

---

## 9. Como apresentar a decisão

1. **O orçamento e a taxa** usados.
2. **O ranking por IL**, com a situação de cada estudo.
3. **O que entrou**: CapEx por ano, VPL e IL da carteira, % do orçamento usado.
4. **O que ficou de fora e por quê**: *"Sem orçamento: Pátio, VPL R$ 4,65 mi"* ajuda a diretoria a decidir se amplia o orçamento.
5. **A melhor combinação**, se diferente, e o ganho de VPL.
6. **As decisões manuais** e o custo delas.
7. **O risco**: o tornado e os cenários dos projetos principais ([módulo 9](09-incerteza-e-risco.md)).

---

## 10. Boas práticas e armadilhas

- **Compare no mesmo critério.** Mesma taxa, mesma data-base, mesma moeda real.
- **Cuidado com a sobra.** Orçamento parado é VPL perdido: procure combinações.
- **Não confunda IL com VPL.** O IL ordena a eficiência do capital; o VPL mede o valor absoluto. Em orçamento folgado, vale o VPL.
- **Só uma alternativa por projeto.** Compare as alternativas **antes** (capítulo de comparar alternativas do manual) e leve à carteira a que fizer sentido.
- **O orçamento é por ano.** Mover a obra de ano muda quem cabe.
- **Reinvestimentos ficam fora da conta.** Se são grandes, avalie à parte ([módulo 8](08-fluxo-de-caixa.md)).
- **Projetos dependentes** (um só vale com o outro) não são tratados pelo modelo: trate como **um só estudo** ou use decisões manuais.
- **O ranking muda com as premissas.** Refaça a carteira quando mudar preço, taxa ou orçamento.

---

## Exercícios

Use o exemplo didático (Alfa-I, Beta, Gama, Delta e Beta com CapEx 8) das seções 3 a 5.

**Exercício 1 (IL).** Calcule o IL do **Gama** (CapEx 5, VPL 3,3) e do **Delta** (CapEx 4, VPL −0,4). O que o sinal do Delta indica?

**Exercício 2 (ranking).** Ordene os cinco estudos pelo IL.

**Exercício 3 (orçamento folgado).** Com R$ 20 mi em 2027: **a)** quem entra? **b)** qual o CapEx usado e o VPL da carteira? **c)** o Beta de CapEx 8 entra? Por quê?

**Exercício 4 (orçamento apertado).** Com R$ 12 mi: **a)** quantos projetos entram? **b)** qual o VPL da carteira? **c)** a melhor combinação é diferente?

**Exercício 5 (o ranking falha).** Com R$ 10 mi: **a)** o que o ranking financia, e quanto do orçamento fica parado? **b)** qual combinação é melhor e quanto vale a mais? **c)** por que o ranking não a encontra?

**Exercício 6 (VPL × IL).** Ordenar por VPL com R$ 10 mi dá que carteira? Compare com o IL e com a melhor combinação.

**Exercício 7 (orçamento por ano).** O Beta gasta R$ 5 mi em 2027 e o Gama gasta R$ 5 mi em 2028. **a)** Com R$ 8 mi em 2027 e R$ 3 mi em 2028, quem entra? **b)** Quanto falta em 2028? **c)** Com R$ 5 mi + R$ 5 mi, quem entra?

**Exercício 8 (decisão forçada).** Com R$ 20 mi, a diretoria obriga o Delta (obrigação ambiental). Qual o VPL da carteira, e quanto custou essa decisão?

**Exercício 9 (Planta, R$ 12 + R$ 8 mi).** **a)** Quem entra? **b)** Por que o Pátio fica de fora, em números? **c)** Qual o IL da carteira?

**Exercício 10 (Planta, R$ 8 + R$ 8 mi).** **a)** O que o ranking financia? **b)** Qual a melhor combinação e quanto rende a mais? **c)** Como você apresenta isso ao comitê?

### Gabarito

**Exercício 1.** Gama: 3,3 ÷ 5 = **0,66**. Delta: −0,4 ÷ 4 = **−0,10**. O sinal negativo diz que o Delta **destrói valor** (não paga a taxa): fica de fora, salvo decisão estratégica.

**Exercício 2.** **Alfa-I (0,70) › Beta (0,66) = Gama (0,66) › Beta de CapEx 8 (0,55) › Delta (negativo).**

**Exercício 3.** **a)** Alfa-I, Beta e Gama. **b)** CapEx 6 + 5 + 5 = **16** (80% do orçamento); VPL 4,2 + 3,3 + 3,3 = **10,8**. **c)** **Não**: é outra alternativa do projeto Beta, que já entrou com a de CapEx 5. Ele fica marcado como *alternativa*.

**Exercício 4.** **a)** **Dois**: Alfa-I e um dos dois (Beta ou Gama, que empatam no IL). **b)** 4,2 + 3,3 = **7,5**, com CapEx 11. **c)** **Não**: a melhor combinação também rende 7,5 (por exemplo, Alfa-I + Gama).

**Exercício 5.** **a)** Só o **Alfa-I** (CapEx 6): ficam parados **R$ 4 mi** (40%), e o VPL é 4,2. **b)** **Beta + Gama** (CapEx 5 + 5 = 10): VPL **6,6**, ou seja, **R$ 2,4 mi a mais**. **c)** O ranking é uma regra **gulosa**: decide cada projeto uma vez, de cima para baixo. Depois de pegar o Alfa-I, nenhum dos seguintes cabe nos R$ 4 mi que sobram, e ele nunca volta atrás para testar outra mistura.

**Exercício 6.** Por VPL: Beta de CapEx 8 (VPL 4,4), depois Alfa-I (CapEx 6): 8 + 6 = 14 > 10, não cabe; Beta e Gama (CapEx 5 cada): o Beta já entrou como projeto; o Gama (5) não cabe nos R$ 2 mi que sobram. Fica **só a alternativa de CapEx 8: VPL 4,4**, usando 8 de 10. Resultado: **IL 4,2 · VPL 4,4 · melhor combinação 6,6**. Nenhuma das duas regras simples acha a melhor combinação.

**Exercício 7.** **a)** O **Beta** (2027), com sobra de R$ 3 mi no ano. **b)** O Gama precisa de 5 em 2028 e há 3: **faltam R$ 2 mi**. As sobras (3 + 3 = 6) somariam o suficiente, mas **estão em anos diferentes**. **c)** **Os dois**, cada um no seu ano.

**Exercício 8.** O VPL cai de 10,8 para **10,4** (soma dos três projetos, mais o Delta de −0,4): **a decisão custou R$ 0,4 mi de VPL** (e R$ 4 mi de CapEx). O registro deve dizer que se trata de obrigação ambiental e que o custo é esse.

**Exercício 9.** **a)** **Planta (base)** e **Peneiramento enxuto**: VPL R$ 17,88 mi, CapEx R$ 18,69 mi. **b)** Em 2027, a Planta gasta 7,0, o enxuto 4,5 e o Pátio gastaria 3,0: **14,5 contra um orçamento de 12**, ou seja, estoura em **R$ 2,5 mi**. **c)** **1,08** (93% do orçamento usado).

**Exercício 10.** **a)** Só a **Planta** (VPL R$ 10,67 mi), porque ela ocupa quase todo o orçamento de 2027. **b)** **Peneiramento enxuto + Pátio**: VPL **R$ 11,86 mi**, ou **R$ 1,19 mi a mais**. **c)** Mostrando as duas opções lado a lado (VPL, CapEx por ano, % usado, IL) e o **risco** de cada uma: a Planta concentra tudo em um projeto (de IL maior); a combinação divide o risco em dois projetos menores e rende mais. A decisão é do comitê; o FCapEx mostra o custo de cada escolha.

---

## Autoavaliação

1. Com capital escasso, o critério de decisão passa a ser:
   a) fazer todos os projetos de VPL positivo b) escolher, entre os de VPL positivo, os que cabem no orçamento c) fazer só o de maior TIR d) fazer só o de menor CapEx
2. O **índice de lucratividade** é:
   a) VPL ÷ valor presente do CapEx inicial b) TIR ÷ taxa c) CapEx ÷ VPL d) receita ÷ CapEx
3. O ranking por IL **financia** os projetos:
   a) do maior para o menor IL, enquanto couberem no orçamento de cada ano b) do menor para o maior CapEx c) por ordem de entrada d) todos os de VPL positivo
4. O ranking por IL **pode falhar** porque:
   a) o IL está errado b) é uma regra gulosa e os projetos são indivisíveis: pode sobrar dinheiro parado c) só vale para projetos pequenos d) não considera o VPL
5. Dos estudos de um mesmo **projeto** (alternativas), a carteira financia:
   a) todos b) no máximo um c) sempre o de maior VPL d) sempre o de menor CapEx
6. Um orçamento com **R$ 8 mi em 2027 e R$ 3 mi em 2028** pode financiar um projeto de **R$ 5 mi em 2028**?
   a) sim, somando as sobras b) não, o orçamento é por ano c) sim, se o VPL for alto d) só se for forçado
7. **Forçar** a entrada de um estudo de VPL negativo:
   a) é um erro b) é possível, e deve ter motivo registrado e o custo em VPL à vista c) altera o VPL do estudo d) torna o VPL positivo
8. A **taxa única** serve para:
   a) comparar estudos de taxas diferentes na mesma base b) aumentar o VPL c) mudar o CapEx d) excluir estudos

**Gabarito:** 1-b · 2-a · 3-a · 4-b · 5-b · 6-b · 7-b · 8-a.

---

## Erros típicos

| Erro | Por que é um problema | Como evitar |
|---|---|---|
| Fazer todos os projetos de VPL positivo sem olhar o orçamento | O dinheiro não existe para todos | Monte o orçamento por ano e use o ranking |
| Ordenar só por VPL | Favorece projetos grandes que consomem o orçamento | Use o IL e compare com a melhor combinação |
| Aceitar o ranking sem olhar a sobra | Deixa dinheiro parado | Compare com a melhor combinação |
| Somar as sobras de anos diferentes | O orçamento é por ano | Veja o orçamento ano a ano |
| Financiar duas alternativas do mesmo projeto | São excludentes | Leve uma só por projeto |
| Comparar estudos de taxas diferentes | Distorce o ranking | Use a taxa única para ordenar |
| Forçar projetos sem registrar o custo | A decisão some do relatório | Anote o motivo e o VPL cedido |
| Ignorar o risco ao escolher pelo VPL | O de maior VPL pode ser o mais frágil | Veja o tornado e os cenários de cada um ([módulo 9](09-incerteza-e-risco.md)) |

---

## No FCapEx

- **A carteira, o orçamento por ano e o ranking:** [manual, capítulo 20](../manual/20-carteira-de-investimentos.md).
- **Comparar alternativas de um projeto:** [manual, capítulo 18](../manual/18-risco-e-cenarios.md).
- **Exportar a carteira e apresentar:** [manual, capítulo 21](../manual/21-exportar-e-apresentar.md).
- **Perfis:** a Carteira é vista por **Administrador** e **Gerência**; só o **Administrador** edita orçamento e decisões.

---

## Para ir além

- Estude **programação inteira** (*knapsack*) para escolher projetos indivisíveis com **várias restrições** (orçamento por ano, equipe, risco) ao mesmo tempo. ⚠️ O FCapEx testa combinações em uma busca limitada; para carteiras muito grandes, use ferramenta específica.
- Estude **portfólio com risco** (correlação entre projetos, diversificação): o modelo trata cada projeto isoladamente.
- Estude **TIR modificada** e **IL ajustado** quando há reinvestimentos grandes ao longo da vida.
- Próximo módulo: **11. Estudo de caso integrado**, que percorre todo o ciclo, da estimativa à decisão.
