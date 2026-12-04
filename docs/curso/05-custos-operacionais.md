# Módulo 5. Custos operacionais (OpEx)

> Os números dos exemplos e dos exercícios são conferidos por um teste automático (`src/dominio/curso_modulo5.test.ts`). Se o motor do FCapEx mudar, o teste avisa e o texto é revisto.
>
> **Pontos para revisão especializada** estão marcados com ⚠️: os encargos, a cobertura de férias, o financiamento da frota, a margem de locação e os fatores de demanda de energia são **valores iniciais sugeridos**, não regras. As faixas de precisão do OpEx também são convenções. Confirme com Recursos Humanos, Contabilidade, Compras, Manutenção e Engenharia elétrica antes de usar numa decisão.

**Para quem:** orçamentista, engenheiro de custos, analista de investimentos e gestor.
**Tempo estimado:** 2h30 (leitura 60 min, exercícios 90 min).
**Pré-requisito:** [Módulo 3](03-do-preco-ao-custo-total.md) e [Módulo 4](04-analisar-um-orcamento.md). Para executar no sistema: [manual, capítulos 12 e 13](../manual/12-opex-do-projeto.md).
**Depois deste módulo você será capaz de:**

- explicar o que é **OpEx**, por que ele pesa tanto numa decisão de investimento e como difere do CapEx;
- separar custo **fixo** de **variável** e prever o que acontece com o custo por tonelada quando a produção muda;
- organizar o OpEx em **grupos de custo** e **áreas**, e distinguir o custo **industrial** do custo **até o destino**;
- dimensionar o **efetivo** de uma operação (turnos, cobertura de férias, encargos);
- comparar **comprar financiado** com **alugar** um equipamento, e estimar manutenção e diesel;
- estimar o consumo de **energia** a partir das cargas e do fator de demanda;
- escolher o **método de estimativa** adequado à fase do projeto e dizer a faixa de erro.

---

## 1. O que é OpEx e por que ele decide

**CapEx** é o dinheiro que **constrói** a planta. **OpEx** (despesa operacional) é o dinheiro que a **mantém funcionando**: pessoas, energia, diesel, peças, manutenção, frete, administração.

A diferença muda a análise:

| | CapEx | OpEx |
|---|---|---|
| Quando ocorre | Na obra (alguns anos) | Todo ano da operação (20 anos ou mais) |
| Se repete? | Não (salvo reinvestimentos) | Sim, a cada ano |
| Cresce com a produção? | Em degraus (nova linha, nova planta) | Em parte, continuamente |
| Quem decide | Projeto e engenharia | Operação, manutenção e suprimentos |

Na **Planta de Britagem** deste módulo, o CapEx é de **R$ 8,19 milhões**, uma vez. O OpEx, em ano de produção plena (1.200.000 t), é de **R$ 17,86 milhões por ano** até o destino. Um único ano de operação plena já custa **2,2 vezes** o CapEx, e a planta vai operar muitos anos.

> ⚠️ A relação entre CapEx e OpEx do exemplo é **didática**. Em projetos reais ela varia muito com o setor (mineração, energia, saneamento, indústria de processo). O ponto geral vale: **um projeto com CapEx baixo e OpEx alto pode ser pior que o contrário**, e só uma análise que olha os dois mostra isso.

Por isso o orçamento de OpEx merece o mesmo cuidado do orçamento de CapEx: **classificação, origem do preço e análise de sensibilidade**.

---

## 2. Custo fixo × custo variável

### 2.1 A ideia

- **Custo variável:** muda **com o volume produzido**. Dobrou a produção, dobrou o custo. Exemplos: energia das máquinas, diesel, peças de desgaste, frete por tonelada.
- **Custo fixo:** **não** muda com o volume (dentro da faixa de operação). Está lá com a planta parada ou a pleno vapor. Exemplos: salários, contratos de manutenção, administração, aluguel de equipamentos.

No FCapEx, cada linha de OpEx tem o campo **Comportamento** (*fixo* ou *variável*), e a linha variável é multiplicada pela **rampa de partida** quando a produção ainda não é plena ([manual, capítulo 12](../manual/12-opex-do-projeto.md)).

### 2.2 O exemplo

O OpEx industrial da Planta de Britagem, com os quatro orçamentos juntos (linhas livres, mão de obra, frota e energia):

| | R$ por ano | % do industrial |
|---|---:|---:|
| Custo **fixo** | 6.844.352 | 62,5% |
| Custo **variável** | 4.111.880 | 37,5% |
| **Custo industrial** | **10.956.232** | 100% |

Em R$ por tonelada, com a produção de 1.200.000 t por ano: o custo industrial é **R$ 9,13/t**.

### 2.3 Por que a separação importa: o custo por tonelada muda com a produção

Esse é o ponto central do módulo. O **custo fixo é diluído** quando a produção sobe e **pesa mais** quando ela cai:

| Produção | Toneladas | Fixo | Variável | Industrial | R$/t |
|---:|---:|---:|---:|---:|---:|
| 50% | 600.000 | 6.844.352 | 2.055.940 | 8.900.292 | **14,83** |
| **100%** | **1.200.000** | 6.844.352 | 4.111.880 | **10.956.232** | **9,13** |
| 120% | 1.440.000 | 6.844.352 | 4.934.256 | 11.778.608 | **8,18** |

Com **metade** da produção, o custo total cai só **19%** (de 10,96 para 8,90 milhões), mas o custo **por tonelada** sobe **62%**. É a **alavancagem operacional**: quem tem muito custo fixo ganha muito quando vende bem e sofre muito quando vende mal.

Duas leituras práticas:

- **Custo médio × custo marginal.** O custo médio é R$ 9,13/t, mas **cada tonelada adicional** custa só a parte variável: 4.111.880 ÷ 1.200.000 = **R$ 3,43/t**. Para decidir se vale produzir (ou vender) uma tonelada a mais, o número certo é o marginal.
- **A rampa de partida pesa.** Nos primeiros anos, com a planta abaixo da capacidade, o fixo está inteiro e o variável não. O OpEx por tonelada é muito maior que o do ano cheio ([manual, capítulo 12](../manual/12-opex-do-projeto.md)). Exemplo: o frete de R$ 5.400.000 (variável) cai para R$ 2.700.000 com a rampa em 50%, e os materiais de manutenção (fixos) continuam em R$ 900.000.

### 2.4 Cuidados com a classificação

- **Fixo e variável são aproximações.** Na prática há custos **semifixos**: a manutenção cresce um pouco com as horas, a energia tem uma parte de **demanda contratada** (fixa) e outra de consumo (variável). O modelo trabalha com duas categorias; escolha a que **melhor descreve** a linha e **documente** a decisão.
- **"Fixo" vale numa faixa.** Dobrar a produção além da capacidade exige nova linha, novo turno, novos equipamentos. Os custos fixos "saltam".
- **A classificação decide resultados de cenário.** Se você marca como fixo algo que de fato varia, o estudo de **volume baixo** fica mais pessimista do que deveria (e o de volume alto, mais otimista). Revise antes de rodar cenários ([Módulo 9](09-incerteza-e-risco.md)).

---

## 3. Grupos de custo, áreas e o custo por tonelada

### 3.1 Grupos e áreas: duas formas de cortar o mesmo total

Cada linha de OpEx pertence a um **grupo de custo** (o *quê*: energia, diesel, mão de obra, peças…) e a uma **área** (o *onde*: britagem, carga e transporte, utilidades, administração…).

- O corte **por grupo** responde: *em que tipo de coisa gastamos?*
- O corte **por área** responde: *qual parte da planta é cara?*

Os dois somam o mesmo total. Escolha o corte conforme a pergunta. O quadro do FCapEx mostra os dois ([manual, capítulo 12, seção 6](../manual/12-opex-do-projeto.md)).

Na Planta de Britagem, por grupo (custo industrial):

| Grupo | R$ por ano | % do industrial | Comportamento |
|---|---:|---:|---|
| Mão de obra (própria 2.016.000 + terceirizada 729.600) | 2.745.600 | 25,1% | Fixo |
| Locação de equipamentos (frota) | 2.598.752 | 23,7% | Fixo |
| Peças de desgaste | 1.872.000 | 17,1% | Variável |
| Diesel | 1.260.000 | 11,5% | Variável |
| Materiais de manutenção | 900.000 | 8,2% | Fixo |
| Energia elétrica | 979.880 | 8,9% | Variável |
| Contratos de manutenção | 600.000 | 5,5% | Fixo |

### 3.2 Custo industrial × custo até o destino

Nem todo OpEx é "custo de produzir". Alguns grupos são de **entregar e administrar**:

- **Frete e logística**, **portos e terminais** e **SG&A / overhead** (administração geral) são o custo **até o destino**.
- O **custo industrial** é fixo + variável **sem** esses três.

| | R$ por ano | R$/t |
|---|---:|---:|
| Custo industrial | 10.956.232 | **9,13** |
| Frete e logística | 5.400.000 | 4,50 |
| SG&A / overhead | 1.500.000 | 1,25 |
| **Custo até o destino** | **17.856.232** | **14,88** |

**Para que serve a separação:**

- **Comparar com referências.** O custo "porteira da planta" (industrial) compara-se com concorrentes e *benchmarks* do setor; o "até o destino" compara-se com o **preço de venda entregue** ao cliente.
- **Margem por ponto de venda.** Vender na porteira ou entregue muda o preço e muda o custo que deve ser comparado a ele.
- **Entender a estrutura.** Se o frete pesa 30% do custo até o destino, **localização e logística** são decisões tão importantes quanto o processo.

No quadro **por área** do FCapEx, as linhas de destino ficam de fora: a soma das áreas é o custo industrial.

### 3.3 Custo por tonelada: a conta e os cuidados

**R$/t = custo anual ÷ produção anual de referência.** A produção de referência é um dado do estudo (no FCapEx, o campo *Produção de referência* do quadro de custo).

> ⚠️ O custo por tonelada é uma **métrica de estrutura**, em **ano cheio**, sem rampa, sem reajuste e sem paradas. Para decidir, use o **fluxo de caixa** ano a ano ([Módulo 8](08-fluxo-de-caixa.md)). Compare R$/t sempre na **mesma base**: moeda, data-base, mesma definição de produto (tonelada de minério bruto × de produto final), industrial × até o destino.

---

## 4. Mão de obra

### 4.1 Do posto de trabalho à pessoa

Uma operação que funciona 24 horas por dia não é tocada por uma pessoa por posto. O raciocínio é:

1. **Posições** = quantas pessoas precisam estar no posto **ao mesmo tempo** (por turno).
2. **Turnos** = quantas turmas se revezam. Operação contínua costuma usar **4 turmas** para cobrir 24 horas, 7 dias por semana, com folgas.
3. **Base** = posições × turnos.
4. **Cobertura** = acréscimo para **férias** e para **ausências** (reserva para afastamentos, faltas e rotatividade). Quando alguém sai de férias, outra pessoa cobre.
5. **Efetivo** = base × (1 + cobertura de férias + reserva), **arredondado para cima**, pois não existe 0,07 de pessoa.

Os padrões do FCapEx: férias **1/12** (8,33%, um mês em doze) e reserva de **5%**. ⚠️ São sugestões: confirme com o RH.

**Cargos administrativos** (supervisor, mecânico de dia) trabalham em horário comercial: **sem turnos e sem cobertura**. O efetivo é o número de posições.

### 4.2 Do efetivo ao custo: salário × encargos

O **fator de encargos** multiplica o **salário base** para chegar ao **custo total** da pessoa para a empresa: encargos sociais, benefícios, equipamentos de proteção, treinamento, alimentação, transporte. Padrões: **2,40** para o pessoal próprio e **3,20** para o terceirizado (o contrato embute encargos **e** a margem da empresa contratada). ⚠️ Os fatores variam com o regime tributário, o sindicato, a região e os benefícios.

**Custo anual do cargo = efetivo × salário base × fator × 12.**

### 4.3 O exemplo da Planta de Britagem

| Cargo | Vínculo | Posições × turnos | Base | Efetivo | Salário | Custo anual (R$) |
|---|---|:-:|:-:|:-:|---:|---:|
| Operador de britagem | Próprio | 2 × 4 | 8 | 10 | 4.500 | 1.296.000 |
| Operador de carregadeira | Terceiro | 1 × 4 | 4 | 5 | 3.800 | 729.600 |
| Supervisor de planta | Próprio | 1 (adm.) | 1 | 1 | 12.000 | 345.600 |
| Mecânico de manutenção | Próprio | 2 (adm.) | 2 | 2 | 6.500 | 374.400 |
| **Total** | | | | **18** | | **2.745.600** |

Conta de um cargo, o operador de britagem: 8 × 1,1333 = 9,07, arredondado para **10**; 10 × 4.500 × 2,40 × 12 = **R$ 1.296.000**.

Dois pontos para observar:

- **O arredondamento é por cargo.** Quatro cargos pequenos podem somar mais pessoas que um cargo grande equivalente. Um cargo de 12 de base vira 14; um de 20 vira 23.
- **O custo médio por pessoa** é R$ 2.745.600 ÷ 18 = **R$ 152.533 por ano** (R$ 12.711 por mês, bem acima do salário médio, por causa dos encargos). Uma conta de bolso útil para checar a ordem de grandeza.

### 4.4 Próprio × terceiro

O mesmo cargo custa mais caro como terceiro **por pessoa** (fator 3,20 contra 2,40, **+33%**). Em troca, o terceiro tende a ser **flexível**: contrata-se e desmobiliza-se com o contrato. A decisão depende da **natureza da atividade** (permanente ou eventual), da **disponibilidade de mão de obra** na região e do **risco trabalhista**. A planilha só mede o custo; a decisão é gerencial.

---

## 5. Frota e equipamentos móveis

Equipamentos móveis (carregadeiras, caminhões, empilhadeiras) têm três custos: o **ativo** (o dinheiro que vale o equipamento), a **manutenção** e o **diesel**. O **operador** fica na mão de obra, e não aqui.

### 5.1 O ativo: financiar ou alugar

Duas formas de ter o equipamento:

- **Compra financiada:** paga-se uma **parcela anual** durante o prazo do financiamento. No FCapEx: sistema **Price**, parcelas iguais:

  **parcela = valor × i ÷ (1 − (1 + i)<sup>−n</sup>)**

  com *i* a taxa anual e *n* o prazo em anos.
- **Locação:** paga-se um **valor mensal** por unidade (× 12 para o ano).

Exemplo: uma **carregadeira de R$ 3.102.000**, financiada a **9% ao ano em 5 anos**:

| | Valor |
|---|---:|
| Parcela anual | **R$ 797.500,80** |
| Equivalente mensal | R$ 66.458,40 |
| Soma das 5 parcelas | R$ 3.987.504 |
| Juros pagos | R$ 885.504 (28,5% do valor do equipamento) |

Para comparar com um aluguel, converta tudo para a **mesma base**: se uma locadora cobra menos de R$ 66.458,40 por mês por uma máquina equivalente, a locação é mais barata **no período do financiamento** (e sem o risco de revenda). Se cobra mais, comprar compensa, **desde que** a máquina seja usada intensamente e o capital esteja disponível. Um prazo maior reduz a parcela: a 8 anos, a mesma máquina custa R$ 560.451,92 por ano, mas paga-se por mais tempo.

> ⚠️ A comparação completa de "comprar × alugar" inclui **valor residual** da máquina, **IR e depreciação**, **disponibilidade** e **custo de oportunidade** do capital. O montador faz a comparação **de custo anual**; o valor residual e os impostos entram no fluxo de caixa ([Módulo 8](08-fluxo-de-caixa.md)).

### 5.2 Manutenção e a margem

- **Manutenção** = horas por ano × R$ por hora (peças e serviços), por unidade, vezes a quantidade.
- O montador soma ativo e manutenção e aplica uma **margem** (padrão **25%**): *Locação e manutenção = (ativo + manutenção) × (1 + margem)*. A margem cobre **administração, seguros e imprevistos** da frota. ⚠️ É um parâmetro seu: confirme com Compras e Manutenção.

Na Planta de Britagem, para 2 carregadeiras (4.000 horas por ano cada):

| | R$ por ano |
|---|---:|
| Ativo (2 parcelas de 797.500,80) | 1.595.001,60 |
| Manutenção (2 × 4.000 h × R$ 40) | 320.000,00 |
| Subtotal | 1.915.001,60 |
| **Com margem de 25%** | **2.393.752,00** |

### 5.3 Diesel

**Litros = quantidade × horas por ano × litros por hora.** **Custo = litros × preço do litro.** O diesel é **variável**: se a planta produz menos, as máquinas rodam menos.

Carregadeiras: 2 × 4.000 h × 30 l/h = **240.000 litros**; a R$ 5,00/litro, **R$ 1.200.000**.

A frota completa do exemplo (carregadeiras e empilhadeira) custa **R$ 3.858.752 por ano**: **R$ 2.598.752** em locação e manutenção (fixo) e **R$ 1.260.000** em diesel (variável). O diesel é **33%** do custo da frota e **R$ 1,05 por tonelada**. Um preço do diesel 10% maior (R$ 5,50) soma **R$ 126.000** por ano: o diesel é uma **premissa de mercado** que merece análise de sensibilidade.

---

## 6. Energia elétrica

### 6.1 Da carga instalada ao MWh

A conta tem quatro passos, e o fator de demanda é o que as pessoas esquecem:

1. **Potência instalada** (kW) = quantidade × potência de placa.
2. **Demanda** (kW) = instalada × **fator de demanda (FD)**. Nem todo motor trabalha na potência de placa o tempo todo. O FD é a fração da potência que de fato é usada em média (motor 0,8; correia 0,85; iluminação 1,0).
3. **Consumo** (MWh por ano) = demanda × horas de operação ÷ 1.000.
4. **Custo** = MWh × preço do MWh.

Cada tipo de carga tem um FD inicial sugerido pelo FCapEx. ⚠️ Confirme com a Engenharia elétrica: o FD depende do equipamento, do regime e da folga de projeto.

### 6.2 O exemplo

| Carga | Qtd. | kW | FD | Demanda (kW) | Horas | MWh/ano | Custo (R$) |
|---|:-:|---:|:-:|---:|---:|---:|---:|
| Britador de mandíbulas | 1 | 250 | 0,80 | 200,00 | 8.000 | 1.600 | 544.000 |
| Correias transportadoras | 3 | 55 | 0,85 | 140,25 | 8.000 | 1.122 | 381.480 |
| Iluminação e A/C | 1 | 40 | 1,00 | 40,00 | 4.000 | 160 | 54.400 |
| **Total** | | **455** | | **380,25** | | **2.882** | **979.880** |

Ao preço de **R$ 340/MWh**. O custo por tonelada é de **R$ 0,82**, e o consumo específico, **2,40 kWh/t** (2.882.000 kWh ÷ 1.200.000 t).

Conta à mão do britador: 1 × 250 × 0,8 = 200 kW; 200 × 8.000 ÷ 1.000 = 1.600 MWh; 1.600 × 340 = R$ 544.000.

### 6.3 O kWh/t: um indicador de comparação

O **consumo específico (kWh por tonelada)** é a métrica pela qual se compara energia entre plantas e se verifica o dimensionamento. Se o valor de uma estimativa estiver muito distante de plantas parecidas, **verifique o FD, as horas e a lista de cargas** antes de concluir que a planta é diferente.

### 6.4 Sensibilidade

Um aumento de 10% no preço do MWh (de R$ 340 para R$ 374) soma **R$ 97.988** ao ano, **0,9%** do custo industrial. Reduzir as horas de 8.000 para 6.000 corta o consumo em **25%**, na mesma proporção. Energia costuma ser um insumo **negociado** (mercado livre, autoprodução): aqui vale a pena rodar cenários.

> ⚠️ **Demanda contratada.** Parte da conta real de energia é fixa (a demanda contratada com a distribuidora, paga com ou sem uso). O montador trata o custo como **variável**, uma simplificação. Se a demanda contratada for relevante, registre-a como uma linha **fixa** à parte.

---

## 7. Do OpEx do projeto ao OpEx do estudo

O orçamento de OpEx descreve **um ano cheio**. O estudo ([Módulo 8](08-fluxo-de-caixa.md)) transforma isso em **valores ano a ano** aplicando:

| Mecanismo | O que faz | Exemplo |
|---|---|---|
| **Rampa de partida** | Multiplica a parte **variável** pela fração de produção nos primeiros anos | Frete de R$ 5,4 mi vira R$ 2,7 mi com a rampa em 50% |
| **Ano de início e de fim** | A linha vale só entre esses anos (contados do ano 1 do projeto, obra incluída) | Linha com início no ano 4 e fim no 5: vale R$ 100 só nesses dois anos |
| **Reajuste real** | Cresce a % ao ano a partir do ano inicial da linha | R$ 1.000.000 com 2% a.a. chega a R$ 1.040.400 no 3º ano |
| **Câmbio** | Converte linhas em moeda estrangeira | 40 jogos × US$ 9.000 × 5,20 = R$ 1.872.000 |
| **OpEx adicional** | Linhas que valem só para a alternativa daquele estudo | Um custo exclusivo de um cenário |

> **Reajuste real é acima da inflação.** O estudo é feito em moeda constante ([Módulo 7](07-matematica-financeira.md)): o reajuste deve conter só o que **cresce acima** da inflação (escassez de mão de obra, queda de teor, aumento de distância de transporte).

---

## 8. Como estimar o OpEx (e com que erro)

Três métodos, do menos ao mais detalhado:

| Método | Como é | Quando usar | Erro típico ⚠️ |
|---|---|---|---|
| **Por analogia** | R$/t (ou R$/MWh…) de uma planta parecida, ajustada | Estudos iniciais, com pouca definição | Alto: dezenas de % |
| **Paramétrico** | Fórmulas por equipamento ou cargo (como nos montadores) | Estudo de viabilidade | Médio |
| **Detalhado (bottom-up)** | Linha a linha, com cotações, contratos e quadro de pessoal | Projeto básico, decisão final | Menor: o que a classe pede |

> ⚠️ Como no CapEx ([Módulo 1](01-estimativa-e-maturidade.md)), a **precisão do OpEx depende da maturidade da definição**. Não existe uma tabela universal; as faixas variam com o setor e a empresa. A faixa certa é a que **a sua empresa** aceita para cada fase. Confirme com a área de custos e cite a referência adotada na versão final.

Os **montadores** do FCapEx são um caminho paramétrico: pedem dados técnicos (quantas pessoas, quantas máquinas, quantos kW) e fazem a conta. A vantagem é a **rastreabilidade**: cada premissa fica visível e pode ser mudada.

---

## Exercícios

Resolva primeiro, sem olhar o gabarito. Use os números da Planta de Britagem deste módulo (1.200.000 t por ano; custo industrial de R$ 10.956.232).

**Exercício 1 (classificação).** Classifique cada custo como **fixo** ou **variável** e diga em que grupo o FCapEx o colocaria: **a)** salário do supervisor; **b)** diesel das carregadeiras; **c)** contrato anual de manutenção eletromecânica; **d)** revestimentos do britador, que se desgastam com as toneladas britadas; **e)** frete por tonelada até o porto; **f)** administração geral do site.

**Exercício 2 (alavancagem).** A demanda cai e a planta passa a produzir **60%** da capacidade (720.000 t). **a)** Qual o novo custo industrial anual, supondo que fixo e variável se comportam como no texto? **b)** Qual o custo por tonelada e quanto ele subiu em relação aos R$ 9,13? **c)** Qual o custo de **uma tonelada adicional** (custo marginal) quando a planta opera a 100%?

**Exercício 3 (até o destino).** Um cliente paga **R$ 13,00/t** pelo produto **entregue**. **a)** Compare com o custo até o destino do exemplo. **b)** E se o cliente retirasse o produto na porteira da planta e pagasse R$ 13,00/t? **c)** O que cada resposta diz sobre o que você deve comparar com o preço?

**Exercício 4 (efetivo e custo).** Um cargo de **eletricista**, **2 posições por turno** em **3 turnos**, regime de turno, salário **R$ 5.000**, pessoal **próprio** (padrões do sistema). **a)** Qual o efetivo? **b)** Qual o custo anual? **c)** Qual seria o custo anual se fosse **terceirizado**? **d)** Se o cargo fosse **administrativo**, com 2 pessoas, qual seria o custo anual?

**Exercício 5 (comprar × alugar).** Uma carregadeira de **R$ 3.102.000** pode ser financiada a 9% em 5 anos, ou alugada. **a)** Qual a parcela anual e o equivalente mensal? **b)** Qual o total de juros pagos? **c)** Uma locadora oferece uma máquina equivalente por **R$ 70.000/mês**. Qual é mais barata no prazo do financiamento? **d)** O que mais você precisa comparar antes de decidir?

**Exercício 6 (diesel e frota).** Duas carregadeiras trabalham 4.000 horas por ano cada, consumindo 30 litros por hora. **a)** Quantos litros por ano? **b)** Qual o custo a R$ 5,00 por litro? **c)** E se o preço subir 10%? **d)** Esse custo é fixo ou variável, e o que isso diz sobre ele numa rampa de partida de 50%?

**Exercício 7 (energia).** Dois **compressores** de **90 kW** cada, fator de demanda **0,7**, operando **7.000 horas por ano**, com energia a **R$ 340/MWh**. **a)** Qual a demanda em kW? **b)** Qual o consumo em MWh por ano? **c)** Qual o custo anual? **d)** Se o fator de demanda real for 1,0, em quanto o custo estaria subestimado?

**Exercício 8 (reflexão).** O gestor quer cortar o custo por tonelada e propõe: *"vamos demitir a equipe administrativa e reduzir a produção para economizar energia"*. Dê **três** observações sobre essa proposta, usando o que o módulo ensina.

### Gabarito

**Exercício 1.** **a)** **Fixo** · *Mão de obra própria* (regime administrativo). **b)** **Variável** · *Diesel (equipamentos móveis)*. **c)** **Fixo** · *Contratos de manutenção*. **d)** **Variável** · *Peças de desgaste*. **e)** **Variável** · *Frete e logística* (custo até o destino, e não industrial). **f)** **Fixo** · *SG&A / overhead* (também até o destino). Observação: mão de obra de turno é **fixa** no modelo, apesar de às vezes variar na prática, e é um bom exemplo do "semifixo".

**Exercício 2.** **a)** Fixo R$ 6.844.352 + 60% × R$ 4.111.880 = 6.844.352 + 2.467.128 = **R$ 9.311.480**. **b)** 9.311.480 ÷ 720.000 = **R$ 12,93/t**, **+42%** sobre os R$ 9,13 (o custo total cai 15%, mas o custo por tonelada sobe 42%). **c)** O custo marginal é só o variável: 4.111.880 ÷ 1.200.000 = **R$ 3,43/t**.

**Exercício 3.** **a)** O custo **até o destino** é **R$ 14,88/t**; com preço entregue de R$ 13,00 há **prejuízo de R$ 1,88/t** (cerca de R$ 2,3 milhões por ano), antes de qualquer custo de capital. **b)** Na porteira, o comparável é o custo **industrial**, **R$ 9,13/t**; com R$ 13,00 sobra **R$ 3,87/t** de margem operacional (R$ 4,6 milhões por ano). **c)** O preço deve ser comparado com o custo **na mesma base**: preço entregue × custo até o destino; preço na porteira × custo industrial. Comparar R$ 13,00 entregue com o custo industrial daria uma falsa margem, e é erro comum.

**Exercício 4.** **a)** Base 2 × 3 = 6; 6 × (1 + 1/12 + 0,05) = 6,8, arredondado para cima: **7 pessoas**. **b)** 7 × 5.000 × 2,40 × 12 = **R$ 1.008.000**. **c)** 7 × 5.000 × 3,20 × 12 = **R$ 1.344.000** (+33%). **d)** Sem cobertura: 2 × 5.000 × 2,40 × 12 = **R$ 288.000**.

**Exercício 5.** **a)** Parcela anual: **R$ 797.500,80**; mensal: **R$ 66.458,40**. **b)** 5 × 797.500,80 = 3.987.504; juros = 3.987.504 − 3.102.000 = **R$ 885.504** (28,5% do valor). **c)** O financiamento custa R$ 66.458,40/mês contra R$ 70.000/mês do aluguel: o **financiamento é cerca de R$ 3.541,60/mês mais barato** (5,1%), ou R$ 42.499 por ano. **d)** Falta: **valor residual** da máquina ao fim do prazo, **manutenção** e quem a faz, **depreciação e IR**, **capital** disponível e seu custo de oportunidade, **flexibilidade** (mudar a frota) e **risco** de ficar com a máquina ociosa.

**Exercício 6.** **a)** 2 × 4.000 × 30 = **240.000 litros**. **b)** 240.000 × 5 = **R$ 1.200.000**. **c)** 240.000 × 5,50 = R$ 1.320.000, ou seja, **+R$ 120.000** só nas carregadeiras (e +R$ 126.000 em toda a frota, por incluir a empilhadeira). **d)** O diesel é **variável**: com a rampa em 50% ele cai para a metade (R$ 600.000) no 1º ano. A parte de ativo e manutenção da frota é **fixa** e continua cheia.

**Exercício 7.** **a)** 2 × 90 × 0,7 = **126 kW**. **b)** 126 × 7.000 ÷ 1.000 = **882 MWh por ano**. **c)** 882 × 340 = **R$ 299.880**. **d)** Com FD = 1,0, a demanda é 180 kW e o consumo 1.260 MWh (R$ 428.400): o custo estaria **subestimado em R$ 128.520 (−30%)**, ou seja, o FD adotado reduziu o custo a 70% do valor de placa. Por isso o FD merece validação.

**Exercício 8.** (1) **A equipe administrativa é fixa e pequena** no exemplo (supervisor e mecânicos somam R$ 720.000 por ano, 6,6% do industrial): cortá-la economiza pouco e pode prejudicar a manutenção e a segurança; o SG&A (R$ 1,5 milhão, custo até o destino) é um alvo mais relevante, se de fato há excesso. (2) **Reduzir a produção para economizar energia** economiza só a parte variável (energia é 8,9% do industrial), enquanto o fixo (62,5%) permanece e o **custo por tonelada sobe** (alavancagem operacional): o oposto do que o gestor quer. (3) O caminho é **atacar os grandes grupos** (mão de obra, locação de frota, peças), **aumentar a produção** para diluir o fixo, e rodar cenários antes de decidir. Mais uma observação: custo por tonelada **não é** lucro; a decisão correta olha a **margem** e o **fluxo de caixa**.

---

## Autoavaliação

1. O custo **variável**:
   a) não muda com a produção b) muda com o volume produzido c) é sempre o maior custo d) só existe na obra
2. Quando a produção **cai**, o custo por tonelada normalmente:
   a) cai b) fica igual c) sobe, porque o fixo se dilui em menos toneladas d) depende só do câmbio
3. O custo **industrial** NÃO inclui:
   a) energia b) mão de obra c) frete e SG&A d) peças de desgaste
4. O efetivo de um cargo de turno é calculado com:
   a) posições × turnos, sem acréscimo b) posições × turnos × (1 + cobertura de férias + reserva), arredondado para cima c) o salário ÷ 12 d) o número de máquinas
5. Na frota, o **operador** do equipamento:
   a) fica na frota b) fica na mão de obra c) não é custo d) é energia
6. O **fator de demanda** serve para:
   a) converter moeda b) reduzir a potência de placa à potência efetivamente usada c) calcular o frete d) aplicar o BDI
7. Para saber o custo de **uma tonelada a mais**, o número correto é o custo:
   a) médio b) marginal (só a parte variável) c) até o destino d) fixo
8. Um aluguel de R$ 70.000/mês, comparado a uma parcela de financiamento de R$ 66.458,40/mês:
   a) decide a compra, sem mais análise b) é só uma parte da comparação: falta valor residual, impostos e custo do capital c) é irrelevante d) é sempre mais barato

**Gabarito:** 1-b · 2-c · 3-c · 4-b · 5-b · 6-b · 7-b · 8-b.

---

## Erros típicos

| Erro | Por que é um problema | Como evitar |
|---|---|---|
| Classificar tudo como fixo (ou tudo como variável) | Distorce cenários de volume e a rampa de partida | Classifique linha a linha e registre a decisão |
| Comparar o preço entregue com o custo industrial | Cria uma margem que não existe | Compare na mesma base: entregue × até o destino |
| Usar o custo médio para decidir produzir mais uma tonelada | O que importa é o marginal | Use fixo ÷ variável separados |
| Esquecer a cobertura de férias e a reserva | Subdimensiona o quadro de pessoal e o custo | Aplique a cobertura aos cargos de turno |
| Aplicar encargos duas vezes | Se o salário informado já inclui encargos, o fator os conta de novo e o custo dobra | Informe o salário **base**; o fator multiplica uma vez |
| Esquecer os operadores da frota | O custo do equipamento fica baixo e o de pessoal também | Cadastre os operadores na mão de obra |
| Deixar o preço do diesel ou da energia em zero | O custo não entra no orçamento (o sistema avisa na tela) | Preencha e valide |
| Tratar os padrões (encargos, margem, FD) como verdades | São pontos de partida | Valide com RH, Compras e Engenharia elétrica |
| Ler o custo por tonelada como resultado do projeto | É métrica de estrutura, em ano cheio | Decida pelo fluxo de caixa |

---

## No FCapEx

- **O orçamento de OpEx, grupos, áreas e o quadro de custo por tonelada:** [capítulo 12](../manual/12-opex-do-projeto.md).
- **Os montadores de mão de obra, frota e energia:** [capítulo 13](../manual/13-montadores.md).
- **Como o OpEx entra no estudo** (marcar orçamentos, OpEx adicional, rampa, reajuste): [capítulo 16](../manual/16-capex-receitas-e-opex-do-estudo.md).
- **Cenários de volume** (para ver a alavancagem operacional no VPL): [capítulo 18](../manual/18-risco-e-cenarios.md).

---

## Para ir além

- Procure, no seu setor, referências de custo por tonelada (*benchmarks*) e cite a fonte e a data-base. ⚠️ Confirmar as referências adotadas na versão final.
- Estude a diferença entre **custo contábil** e **custo de caixa** (depreciação não é desembolso): [Módulo 8](08-fluxo-de-caixa.md).
- Próximo módulo: **6. Planejamento e cronograma** (quanto tempo leva a obra, qual atividade manda no prazo e em que ano o CapEx é gasto).
