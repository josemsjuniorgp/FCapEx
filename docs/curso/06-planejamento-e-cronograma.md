# Módulo 6. Planejamento e cronograma

> Os números dos exemplos e dos exercícios são conferidos por um teste automático (`src/dominio/curso_modulo6.test.ts`). Se o motor do FCapEx mudar, o teste avisa e o texto é revisto.
>
> **Pontos para revisão especializada** estão marcados com ⚠️. As **durações** dos exemplos são ilustrativas: quem estima prazo de obra é o planejamento da empresa. O método (caminho crítico) é clássico; o sistema só o calcula.

**Para quem:** orçamentista, engenheiro de custos, analista de investimentos e gestor.
**Tempo estimado:** 2h (leitura 50 min, exercícios 70 min).
**Pré-requisito:** [Módulo 2](02-estrutura-do-orcamento.md) (EAP) e [Módulo 3](03-do-preco-ao-custo-total.md). Para executar no sistema: [manual, capítulo 14](../manual/14-cronograma.md).
**Depois deste módulo você será capaz de:**

- montar uma **EAP** com pacotes, atividades e marcos, e justificar cada duração;
- ligar atividades por **dependências** e calcular o **prazo total** pelo método do **caminho crítico** (CPM), fazendo a "ida" e a "volta";
- explicar o que é **folga** e dizer quanto uma atividade pode atrasar sem atrasar a partida;
- avaliar o efeito de **atrasar** ou **acelerar** uma atividade (e por que o ganho de acelerar pode parar);
- converter o cronograma em **desembolso do CapEx por ano de obra**;
- entender os **anos de obra**, o **ano de transição** e por que a **data de partida** importa para o estudo.

---

## 1. Por que o prazo entra numa análise de investimento

O prazo da obra afeta o resultado financeiro de **três** maneiras:

1. **Quando a receita começa.** Cada mês de atraso na partida é um mês sem receita, enquanto o CapEx já foi gasto.
2. **Quando o dinheiro sai.** O mesmo CapEx gasto mais cedo ou mais tarde tem **valor presente** diferente ([Módulo 7](07-matematica-financeira.md)).
3. **Quanto custa a obra.** Obra mais longa costuma custar mais (administração, canteiro, juros durante a construção).

O estudo precisa, portanto, de **três** dados do cronograma: **quantos anos de obra**, **quanto do CapEx cai em cada ano** e **em que ponto do ano a operação começa**. Digitar isso "de cabeça" é a fonte de muitos erros. O **Cronograma** do FCapEx calcula os três a partir das atividades.

> ⚠️ Este módulo trata do cronograma **para fins de investimento** (macro, de dezenas de atividades). Um cronograma de execução de obra (milhares de atividades, recursos, restrições) é outro nível e é feito em outras ferramentas.

---

## 2. A estrutura: EAP, pacotes, atividades e marcos

A **EAP** (Estrutura Analítica do Projeto) já apareceu no [Módulo 2](02-estrutura-do-orcamento.md): a divisão hierárquica do escopo. No cronograma ela organiza o **prazo**:

| Elemento | O que é | Duração | Custo |
|---|---|---|---|
| **Pacote** | Grupo de atividades (uma fase ou disciplina) | Resumo: do início do primeiro ao fim do último filho | Soma dos filhos |
| **Atividade** | Trabalho com começo, fim e duração | Em dias corridos | Opcional |
| **Marco** | Evento de duração zero (decisão, entrega, partida) | Zero | Não |

**Boas práticas:**

- **Poucas atividades, bem escolhidas.** Para uma análise de investimento, de 10 a 30 atividades bastam. O que importa é capturar **os gargalos**: projeto, **equipamentos de longo prazo de entrega**, obras civis, montagem, comissionamento.
- **Uma atividade, uma duração justificável.** Se ninguém sabe explicar o número, ele é um chute. Registre a fonte (cotação do fabricante, histórico de obras, planejamento).
- **Marque o fim com um marco:** *Início da operação*. É a data que o estudo usa.
- **Use pacotes para ler**, e atividades para calcular. A estrutura de pacotes do FCapEx (Engenharia, Suprimentos, Obras civis, Montagem, Comissionamento) é um ponto de partida comum.

> ⚠️ Duração em **dias corridos**, e não úteis: inclua feriados, chuvas e fins de semana na duração, pelo histórico de obras da região.

---

## 3. Dependências: quem espera quem

Atividades não são independentes. A **dependência** diz que uma atividade só pode começar depois de outra.

O tipo mais comum (e o único que o FCapEx usa) é **término → início**: a atividade **B** começa quando a **A** termina. Pode haver uma **defasagem** (*lag*):

- **Defasagem positiva:** espera adicional (cura do concreto: 14 dias entre a concretagem e a montagem).
- **Defasagem negativa:** antecipação (começar a montar quando a estrutura está 90% pronta).

Quando uma atividade tem **várias predecessoras**, ela começa quando **a última** delas termina. Daí vem o raciocínio do caminho crítico: **a mais lenta manda**.

> **Sem círculos.** A depende de B e B depende de A é uma contradição: nenhuma das duas poderia começar. O sistema impede isso.

---

## 4. Caminho crítico (CPM)

### 4.1 A rede do exercício

Usaremos uma rede pequena, de cinco atividades, que cabe na cabeça. É a mesma dos exercícios.

| Atividade | Duração (dias) | Espera por |
|:-:|---:|---|
| **A** Projeto executivo | 120 | — |
| **B** Equipamentos principais (fabricação e entrega) | 200 | A |
| **C** Obras civis | 90 | A |
| **D** Montagem eletromecânica | 240 | B e C |
| **E** Comissionamento | 60 | D |

Soma das durações: 120 + 200 + 90 + 240 + 60 = **710 dias**. Mas a obra **não** dura 710 dias, porque B e C acontecem **ao mesmo tempo**. Quanto dura? É o que o método responde.

### 4.2 A ida: o mais cedo possível

Na **ida** (*forward pass*), começamos no dia 0 e calculamos o **início mais cedo (IC)** e o **término mais cedo (TC)** de cada atividade:

- IC = o maior TC entre as predecessoras (ou 0 se não houver).
- TC = IC + duração.

| Atividade | IC | Duração | TC | Como |
|:-:|---:|---:|---:|---|
| A | 0 | 120 | **120** | Sem predecessora |
| B | 120 | 200 | **320** | Espera A (120) |
| C | 120 | 90 | **210** | Espera A (120) |
| D | **320** | 240 | **560** | Espera B (320) **e** C (210): vale o maior, 320 |
| E | 560 | 60 | **620** | Espera D |

**Prazo total = 620 dias** (20,4 meses). É o término mais cedo da última atividade.

### 4.3 A volta: o mais tarde possível

Na **volta** (*backward pass*), partimos do fim (620) e perguntamos: **qual o último momento em que cada atividade pode terminar, sem atrasar o prazo?**

- **Término mais tarde (TT)** = o menor início mais tarde entre as sucessoras (ou o prazo total, se for a última).
- **Início mais tarde (IT)** = TT − duração.

| Atividade | TT | IT | Como |
|:-:|---:|---:|---|
| E | 620 | 560 | Última |
| D | 560 | 320 | Tem de acabar quando E precisa começar (560) |
| B | 320 | 120 | Tem de acabar quando D precisa começar (320) |
| C | **320** | **230** | Idem: D só começa em 320. C dura 90: pode começar até 230 |
| A | 120 | 0 | Mais cedo entre B (120) e C (230): 120 |

### 4.4 A folga e o caminho crítico

**Folga total = início mais tarde − início mais cedo** (ou TT − TC).

| Atividade | IC | IT | **Folga** |
|:-:|---:|---:|---:|
| A | 0 | 0 | **0** |
| B | 120 | 120 | **0** |
| C | 120 | 230 | **110** |
| D | 320 | 320 | **0** |
| E | 560 | 560 | **0** |

- **Atividade crítica = folga zero.** Qualquer atraso nela atrasa a obra. A, B, D e E formam o **caminho crítico**: 120 + 200 + 240 + 60 = **620 dias**.
- **C tem 110 dias de folga:** termina no dia 210, mas só é necessária no dia 320 (110 dias depois). Pode atrasar até 110 dias sem mudar a partida.

> **O caminho crítico é o caminho mais longo da rede.** Ele define o prazo, e não a soma de tudo. A atividade C, mesmo custosa ou importante, **não manda no prazo** enquanto tiver folga.

A folga **pertence ao caminho**, não só à atividade: se duas atividades em sequência têm folga de 110, **elas dividem os mesmos 110 dias**. Gastar a folga da primeira reduz a da segunda. Por isso o sistema mostra a folga como um valor por atividade, e não como uma "reserva" que se pode gastar duas vezes.

---

## 5. Atrasar e acelerar

O caminho crítico serve para **decidir onde agir**.

### 5.1 Atrasos

| Se… | Prazo | Por quê |
|---|---:|---|
| C atrasar **110 dias** | 620 (igual) | Consome toda a folga de C |
| C atrasar **111 dias** | 621 (+1) | 1 dia além da folga |
| C atrasar **130 dias** | **640 (+20)** | C passa a ser crítica; o excesso (20 dias) vai para o prazo |
| B atrasar **30 dias** | **650 (+30)** | B é crítica: atraso integral |

Repare em C a 130 dias: o prazo sobe só 20 dias (e não 130), porque 110 foram absorvidos pela folga. E a atividade **B passa a ter folga de 20 dias**, pois agora o caminho de C é o mais longo. **O caminho crítico pode mudar** quando as durações mudam.

### 5.2 Aceleração e o ganho que para

Acelerar só ajuda se for no **caminho crítico**:

- Reduzir **B em 30 dias** (de 200 para 170): o prazo cai **30 dias**, para **590**. C continua com folga (80 dias).
- Reduzir **B em 120 dias** (de 200 para 80): o prazo cai só **110 dias**, para **510**. Por quê? Quando B passa a durar 80, termina no dia 200, **antes** de C (dia 210). O caminho de C vira o crítico, e acelerar B não ajuda mais. **O ganho para quando outro caminho assume.**

Duas lições para a gestão:

1. **Acelerar uma atividade com folga não adianta.** Pagar horas extras na obra civil (C), que tem folga, não adianta o prazo.
2. **Acelerar o caminho crítico pode revelar o "segundo caminho crítico".** Acima de certo ponto, é preciso acelerar **dois** caminhos juntos.

> ⚠️ Acelerar tem custo (turnos extras, frete aéreo, mais equipamentos). O cronograma do FCapEx não calcula o custo de aceleração: decida se vale a pena comparando o custo extra com o valor de antecipar a receita ([Módulo 8](08-fluxo-de-caixa.md)).

### 5.3 Defasagens

Uma **defasagem de +30 dias** entre D e E (por exemplo, um período de testes) leva o prazo a **650**. Uma **defasagem de −20 dias** (comissionamento começando 20 dias antes do fim da montagem) leva a **600**. Defasagens são um jeito honesto de representar esperas e sobreposições **sem** criar atividades artificiais.

---

## 6. Datas: da duração ao calendário

O prazo está em dias; o estudo precisa de **datas**. Para isso o projeto tem uma **data de partida** (dia 0 da obra). O início de cada atividade é a data de partida mais o seu IC.

Com partida em **01/07/2027**:

| Marco | Dia | Data |
|---|---:|---|
| Partida da obra | 0 | 01/07/2027 |
| Início de B e C (fim do projeto executivo) | 120 | 29/10/2027 |
| Início da montagem (D) | 320 | 16/05/2028 |
| Início da operação | 620 | **12/03/2029** |

O primeiro ano de obra (365 dias) termina em 30/06/2028.

> **A data de partida não muda a duração**, só o **calendário**: partindo em março ou em julho, a obra dura os mesmos 620 dias; muda o ano em que cada parte do dinheiro cai e a data de início da operação.

---

## 7. Do cronograma ao desembolso por ano

### 7.1 O custo de cada atividade

Cada atividade com custo é distribuída **linearmente** entre o início e o término dela: o mesmo valor por dia. Exemplo: a atividade B custa R$ 3.200.000 em 200 dias: **R$ 16.000 por dia**.

No FCapEx, o custo da atividade pode vir de uma **Área do Mapa de Preços** (com uma % de participação) ou ser digitado. Para este exemplo, os custos são:

| Atividade | Custo (R$) |
|:-:|---:|
| A | 600.000 |
| B | 3.200.000 |
| C | 900.000 |
| D | 4.800.000 |
| E | 500.000 |
| **Total** | **10.000.000** |

### 7.2 Os anos de obra

O estudo trabalha em **anos**. Os **anos de obra** são janelas de **365 dias** contadas da partida: o ano 1 vai do dia 0 ao 364; o ano 2, do 365 ao 729. O **número de anos de obra** é a duração dividida por 365, **arredondada para cima**:

| Duração (dias) | 100 | 365 | 366 | 620 | 730 | 731 |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Anos de obra | 1 | 1 | 2 | **2** | 2 | 3 |

### 7.3 A conta do desembolso

Para cada ano de obra, soma-se o custo da parte de cada atividade que **cai dentro da janela**:

| Atividade | Dias | Janela | No ano 1 | No ano 2 |
|:-:|---:|---|---:|---:|
| A | 0–120 | ano 1 | 600.000 | — |
| B | 120–320 | ano 1 | 3.200.000 | — |
| C | 120–210 | ano 1 | 900.000 | — |
| D | 320–560 | **dividida**: 45 dias no ano 1 (320 a 365) e 195 no ano 2 | 4.800.000 × 45 ÷ 240 = **900.000** | 4.800.000 × 195 ÷ 240 = **3.900.000** |
| E | 560–620 | ano 2 | — | 500.000 |
| **Total** | | | **5.600.000 (56%)** | **4.400.000 (44%)** |

Esse **56% / 44%** é o desembolso que o estudo usa no lugar de um "50% / 50%" digitado.

### 7.4 O efeito de atrasar: o dinheiro se move

Se **B** demorar 60 dias a mais (260 dias, em vez de 200), toda a cadeia se desloca: D começa no dia 380 (e não 320), e o prazo vai a **680 dias**. O desembolso do ano 1 cai de 56% para **45,2%** (R$ 4.515.385): mais dinheiro sai no ano 2. Atrasar a obra não só adia a receita como **move o CapEx**, e o estudo de investimento vê as duas coisas.

---

## 8. O ano de transição

Uma obra de 620 dias dura 1 ano **e mais 255 dias**. A operação começa **no meio do ano 2**. O que fazer com esse ano? Duas escolhas:

1. **Arredondar a obra para anos inteiros** (2 anos de obra, operação a partir do ano 3). Simples, mas perde **110 dias de operação** que na prática existem.
2. **Usar um ano de transição**: o ano 2 ainda recebe CapEx e já opera uma **fração** do ano.

O FCapEx adota a segunda quando o cronograma está vinculado ao estudo. A fração de operação do ano de transição é:

**fração = (365 − dias de obra no último ano) ÷ 365**

Para 620 dias: 620 − 365 = 255 dias de obra no ano 2; (365 − 255) ÷ 365 = **110 ÷ 365 = 30,1%**. Nesse ano, receita, OpEx e depreciação entram proporcionalmente (com a rampa de partida).

| Duração da obra | Fração do último ano em operação |
|---:|---:|
| 100 dias | 72,6% (1 ano de obra) |
| 365 dias | **0%** (sem transição: a operação começa no ano 2) |
| 400 dias | 90,4% |
| 530 dias (Planta de Britagem) | 54,8% |
| **620 dias** | **30,1%** |
| 730 dias | **0%** (sem transição) |

Um exemplo de efeito: se a planta rende R$ 20 milhões por ano em operação plena, o ano de transição de 620 dias entra com **R$ 6,03 milhões** de receita (20 × 30,1%), e não com zero (arredondando a obra para cima) nem com os 20 (arredondando para baixo). A diferença aparece no **VPL**, e o estudo mostra o VPL **com** e **sem** o ano de transição para você ver quanto vale o detalhe.

---

## 9. Boas práticas e armadilhas

- **Durações sem dono.** Peça a cada área (engenharia, suprimentos, construção) a **sua** duração e a **sua** premissa.
- **Esquecer o item de longo prazo de entrega.** Em muitas obras o **equipamento principal** define o caminho crítico, e não a construção. Cote o prazo de entrega **junto** com o preço.
- **Dependências demais ou de menos.** Sem dependências, tudo parte do dia 0 e o prazo fica irrealisticamente curto. Com dependências desnecessárias, o prazo infla. Pergunte: *"essa atividade realmente não pode começar antes?"*.
- **Cronograma sem folga de contingência.** O método calcula o prazo **sem imprevistos**. O estudo deve tratar o risco de prazo à parte, em cenários ([Módulo 9](09-incerteza-e-risco.md)).
- **Custo que não fecha.** Conferir que o custo distribuído às atividades soma o CapEx do Mapa: o indicador do FCapEx (*CapEx programado*) mostra **100% ✓** quando fecha.
- **Estudo desvinculado.** Se o estudo continua com o desembolso digitado à mão, **mudar o cronograma não muda o estudo**. Vincule, ou refaça os números.

---

## Exercícios

Resolva primeiro, sem olhar o gabarito. Use a rede da seção 4: A(120) → B(200) e C(90); D(240) espera B e C; E(60) espera D. Partida em 01/07/2027.

**Exercício 1 (ida e volta).** **a)** Calcule IC e TC de cada atividade. **b)** Qual o prazo total e quanto é em meses (30,44 dias por mês)? **c)** Calcule a folga de cada uma e diga quais são críticas.

**Exercício 2 (efeito de atrasos).** **a)** O fornecedor de C (obras civis) pede 120 dias adicionais de prazo. O que acontece com o prazo? **b)** E se pedir 130 dias? Qual atividade vira crítica? **c)** O fabricante do equipamento B atrasa 30 dias. Qual o prazo?

**Exercício 3 (acelerar).** **a)** Se a engenharia reduzir **B** em 30 dias, qual o novo prazo? **b)** Se uma aceleração pudesse reduzir **B** em 120 dias (para 80), qual o novo prazo e por que o ganho é menor que 120? **c)** Se a gerência paga para reduzir **C** em 50 dias, o prazo muda? Por quê?

**Exercício 4 (defasagem).** Um período de testes de 30 dias entre a montagem (D) e o comissionamento (E) é representado como **defasagem de +30**. **a)** Qual o novo prazo? **b)** E se, em vez disso, o comissionamento puder começar 20 dias antes do fim da montagem (defasagem de −20)?

**Exercício 5 (datas).** **a)** Em que data começa a operação, com partida em 01/07/2027? **b)** Em que data começa a montagem (D)? **c)** Se a partida fosse 01/03/2027, a duração mudaria?

**Exercício 6 (desembolso).** Custos: A 600.000 · B 3.200.000 · C 900.000 · D 4.800.000 · E 500.000. **a)** Qual o custo por dia de B? **b)** Quantos anos de obra? **c)** Quanto do CapEx cai no ano 1 e no ano 2? (Dica: só D é dividida entre os anos.)

**Exercício 7 (efeito do atraso no desembolso).** Se B demorar 260 dias (em vez de 200): **a)** Qual o novo prazo? **b)** Quanto do CapEx cai no ano 1 (dica: A e C continuam no ano 1; B vai do dia 120 ao 380; D só começa depois do dia 365)? **c)** O que isso significa para o estudo?

**Exercício 8 (ano de transição).** **a)** Qual a fração do ano 2 em operação para a obra de 620 dias? **b)** Se a receita em operação plena é de R$ 20 milhões por ano, quanto entra no ano de transição? **c)** Para uma obra de 730 dias, há ano de transição? Por quê?

**Exercício 9 (reflexão).** O gerente de obras diz: *"Vamos adiantar a obra civil, contratando mais uma equipe, para chegar mais cedo à operação"*. Com a rede acima, o que você responde? Que informação pediria antes de aprovar o gasto?

### Gabarito

**Exercício 1.** **a)** A: IC 0, TC 120 · B: IC 120, TC 320 · C: IC 120, TC 210 · D: IC **320** (o maior entre B = 320 e C = 210), TC 560 · E: IC 560, TC 620. **b)** **620 dias**, ou 620 ÷ 30,44 = **20,4 meses**. **c)** Folgas: A 0, B 0, C **110** (pode começar até o dia 230 e terminar até o 320; 320 − 210 = 110), D 0, E 0. **Críticas: A, B, D e E** (120 + 200 + 240 + 60 = 620). Observe que a soma de todas as durações (710) é 90 dias maior que o prazo: são os 90 dias de C, que correm em paralelo.

**Exercício 2.** **a)** C passa a durar 90 + 120 = 210 dias e a terminar no dia 330, **10 dias depois** de B (320). O prazo vai a **630 dias (+10)**: dos 120 dias de atraso, 110 são absorvidos pela folga e 10 passam para o prazo. **b)** Com 130 dias a mais: C dura 220 e termina no dia 340; D começa em 340, o prazo é **640 (+20)**. **C vira crítica**, e B passa a ter **20 dias de folga**. **c)** B atrasando 30 dias: o prazo vai a **650 (+30)**, atraso integral, pois B é crítica.

**Exercício 3.** **a)** B com 170 dias: TC = 290; C termina em 210; D começa em 290; prazo = 290 + 240 + 60 = **590** (−30). C passa a ter 80 dias de folga. **b)** B com 80 dias: TC = 200, **antes** de C (210). D começa em 210, o prazo é **510** (−110, e não −120). O ganho para porque o **caminho de C** passa a ser o crítico. **c)** **Não**: C tem folga de 110 dias, e reduzi-la só aumenta a folga (de 110 para 160). Pagar para acelerar uma atividade com folga é desperdício de dinheiro.

**Exercício 4.** **a)** D termina em 560; com defasagem +30, E começa em 590 e termina em 650: prazo **650** (+30). **b)** Com −20, E começa em 540 e termina em 600: prazo **600** (−20).

**Exercício 5.** **a)** 01/07/2027 + 620 dias = **12/03/2029**. **b)** 01/07/2027 + 320 dias = **16/05/2028**. **c)** **Não**: a duração continua 620 dias. Muda o calendário: com partida em 01/03/2027, a operação começaria em 10/11/2028.

**Exercício 6.** **a)** 3.200.000 ÷ 200 = **R$ 16.000 por dia**. **b)** 620 ÷ 365 = 1,70, arredondado para cima: **2 anos de obra**. **c)** Ano 1: A 600.000 + B 3.200.000 + C 900.000 + D (45 de 240 dias) 4.800.000 × 45 ÷ 240 = 900.000, total **R$ 5.600.000 (56%)**. Ano 2: D 3.900.000 + E 500.000 = **R$ 4.400.000 (44%)**. Conferência: 5.600.000 + 4.400.000 = 10.000.000.

**Exercício 7.** **a)** B (260 dias, a partir do dia 120) termina no dia 380; D (240 dias) começa no 380 e termina no 620; E (60 dias) termina no 680: prazo **680 dias**. **b)** Ano 1: A 600.000 + C 900.000 + B (245 dos 260 dias no ano 1, do dia 120 ao 365) 3.200.000 × 245 ÷ 260 = 3.015.385; total **R$ 4.515.385 (45,2%)**. D (dias 380 a 620) cai toda no ano 2. **c)** A obra mais longa **move o CapEx para o ano 2** (menos no ano 1, mais no 2) **e** adia a receita em 60 dias. O estudo vinculado ao cronograma registra os dois efeitos; um estudo com desembolso digitado (56% / 44%) **não** os registraria.

**Exercício 8.** **a)** 620 − 365 = 255 dias de obra no ano 2; (365 − 255) ÷ 365 = **110 ÷ 365 = 30,1%**. **b)** 20.000.000 × 30,1% = **R$ 6,03 milhões**. **c)** **Não**: 730 dias são exatamente 2 anos de 365; a obra preenche o ano 2 inteiro e a operação começa no **ano 3**. A fração de transição é **0%**.

**Exercício 9.** Pela rede, a obra civil (C) tem **110 dias de folga**: reduzir o prazo dela **não adianta a partida** em nenhum dia. Para chegar mais cedo, é preciso acelerar o **caminho crítico** (projeto executivo, equipamentos B, montagem e comissionamento). Antes de aprovar, peça: (1) a duração e a folga de cada atividade no cronograma atualizado; (2) **quanto custa** a aceleração do caminho crítico e quanto se ganha com cada dia de partida antecipado (receita adiantada); (3) o **segundo caminho crítico**: acelerar B em mais de 110 dias deixa de ajudar, pois C assume. A decisão é comparar custo × valor do dia antecipado.

---

## Autoavaliação

1. O **caminho crítico** é:
   a) o caminho mais caro b) o caminho mais longo da rede, que define o prazo c) o caminho com mais atividades d) o primeiro caminho montado
2. Uma atividade com **folga zero**:
   a) pode atrasar sem efeito b) atrasa a obra se atrasar c) já foi concluída d) não tem custo
3. Quando uma atividade tem várias predecessoras, ela começa:
   a) quando a primeira termina b) quando a última termina c) na data de partida d) na média das datas
4. Acelerar uma atividade que **não** está no caminho crítico:
   a) reduz o prazo igual b) não reduz o prazo c) aumenta o prazo d) elimina a folga das outras
5. Uma obra de 400 dias tem quantos anos de obra no estudo?
   a) 1 b) 2 c) 3 d) 400
6. O **ano de transição** existe quando:
   a) a obra dura um múltiplo exato de 365 dias b) a operação começa no meio de um ano de obra c) o estudo não tem CapEx d) a data de partida é 1º de janeiro
7. O desembolso por ano de obra é calculado:
   a) dividindo o CapEx igualmente b) distribuindo o custo de cada atividade linearmente entre o início e o fim dela e somando por janela de 365 dias c) pelo ano do orçamento d) digitando
8. Mudar a **data de partida** de março para julho:
   a) muda a duração da obra b) não muda a duração, muda o calendário (ano do dinheiro e data da operação) c) cancela as dependências d) apaga o custo

**Gabarito:** 1-b · 2-b · 3-b · 4-b · 5-b · 6-b · 7-b · 8-b.

---

## Erros típicos

| Erro | Por que é um problema | Como evitar |
|---|---|---|
| Somar as durações para achar o prazo | Ignora o paralelismo: o prazo é o caminho mais longo | Use a ida e a volta |
| Acelerar atividade com folga | Gasta dinheiro sem adiantar a partida | Acelere o caminho crítico |
| Esquecer que o caminho crítico pode mudar | O ganho de acelerar para quando outro caminho assume | Recalcule após cada mudança |
| Duração sem fonte | Vira chute, e o estudo herda o chute | Registre a origem de cada número |
| Meses em vez de dias | O sistema usa dias corridos; "3 meses" ≠ 90 dias | Converta e registre |
| Esquecer o prazo de entrega do equipamento | É frequentemente o caminho crítico | Cote preço e prazo juntos |
| Desembolso digitado e cronograma diferentes | O estudo não reflete o planejamento | Vincule o estudo ou refaça os números |
| Ignorar o ano de transição | Perde parte da receita (ou a conta) | Use o ano de transição quando a obra não for múltipla de 365 dias |
| Distribuir menos de 100% do custo de uma Área | O CapEx do estudo fica menor que o do Mapa | Confira o indicador *CapEx programado* |

---

## No FCapEx

- **Montar a EAP, as dependências, ver o caminho crítico e o desembolso:** [capítulo 14](../manual/14-cronograma.md).
- **Aplicar aos estudos e manter vinculado:** [capítulo 14, seção 7](../manual/14-cronograma.md#7-aplicar-o-cronograma-aos-estudos) e [capítulo 15](../manual/15-criar-o-estudo.md).
- **Áreas do Mapa que alimentam o custo das atividades:** [capítulo 9](../manual/09-do-preco-ao-total-geral.md).
- **Cenários de atraso de obra:** [capítulo 18](../manual/18-risco-e-cenarios.md).

---

## Para ir além

- Estude o **PERT** (três estimativas de duração: otimista, provável e pessimista) para tratar a incerteza de prazo, e o **método da corrente crítica** para tratar contingência. ⚠️ São extensões do método deste módulo; o FCapEx trata o risco de prazo por cenários.
- Procure o histórico de **prazos de obras semelhantes** da sua empresa para calibrar as durações.
- Próximo módulo: **7. Matemática financeira** (por que o dinheiro gasto mais cedo vale diferente, e como se compara fluxos em momentos diferentes).
