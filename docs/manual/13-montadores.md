# 13. Os montadores

**Para que serve:** calcular o OpEx a partir de **dados técnicos** (quantas pessoas, quantos equipamentos, quantos kW) em vez de digitar o valor final. O montador faz a conta e **gera as linhas** do orçamento de OpEx sozinho.
**Quem faz:** **Administrador** e **Orçamentista** montam. **Gerência** e **Somente leitura** só consultam.
**Quanto tempo leva:** 40 minutos (10 a 15 por montador).
**Antes de começar:** conhecer o orçamento de OpEx em branco ([capítulo 12](12-opex-do-projeto.md)).
**Depois deste capítulo:** você sabe montar **mão de obra** (efetivo com turnos, férias e encargos), **frota e equipamentos** (financiamento ou locação, manutenção e diesel) e **energia elétrica** (cargas, fator de demanda e MWh), e entende como o resultado chega ao estudo.

> O exemplo é a operação da **Planta de Britagem**: 1.200.000 t por ano em 8.000 horas de operação (150 t/h). Os números foram conferidos por teste automático.
>
> **⚠️ Valores sugeridos para revisão.** Os **padrões** que o sistema traz (encargos de 2,40 e 3,20 sobre o salário, cobertura de férias de 8,33%, reserva de 5%, financiamento de 9% em 5 anos, margem de 25%, fatores de demanda por tipo de carga) são **pontos de partida**, não regras. Confirme com Recursos Humanos, Contabilidade, Compras e Engenharia elétrica antes de usá-los numa decisão.

---

## 1. Como todo montador funciona

Os três montadores seguem o mesmo desenho:

1. Você cria o orçamento pelo menu **Novo orçamento de OpEx ▾** ([capítulo 12](12-opex-do-projeto.md)), escolhendo o tipo. Ele já vem com um nome sugerido (*Mão de obra da operação*, *Frota e equipamentos*, *Energia elétrica*) que você pode trocar.
2. A tela traz **indicadores** no topo, **parâmetros** gerais, um **resumo por área** e a tabela dos **itens** (cargos, equipamentos ou cargas).
3. **A cada alteração**, o sistema grava e **refaz as linhas** do orçamento: cada linha já sai com **grupo de custo**, **área** e a classificação **fixo** ou **variável** corretos.
4. Essas linhas entram no OpEx dos estudos que usam o orçamento e no **quadro de custo por tonelada** ([capítulo 12, seção 6](12-opex-do-projeto.md#6-o-custo-por-tonelada)), onde aparecem identificadas como *montador de mão de obra*, *montador de frota* ou *montador de energia*.

![Lista de orçamentos de OpEx com os montadores](img/13-05-lista-de-orcamentos.png)

Na lista, o cartão de um montador mostra a etiqueta **montador**, um resumo (*4 cargos · 18 pessoas*, *2 equipamentos · 3 unidades*, *3 cargas · 380 kW de demanda*) e o custo anual.

> **Não edite as linhas geradas à mão.** Elas são **substituídas** a cada alteração no montador. Para mudar um valor, mude o dado técnico que o originou. Para um custo que o montador não cobre, use um orçamento em branco ou o **OpEx adicional** do estudo.

As colunas de texto das tabelas (função, área, equipamento) são estreitas e podem mostrar só o começo do nome. O texto inteiro está lá: clique no campo para vê-lo.

---

## 2. Mão de obra

O montador de mão de obra transforma **cargos** em **pessoas** e as pessoas em **custo anual com encargos**.

![Montador de mão de obra](img/13-01-mao-de-obra.png)

### 2.1 Parâmetros: regime e encargos

| Parâmetro | Padrão | Para que serve |
|---|---:|---|
| **Turnos por dia (padrão)** | 4 | Quantidade de turnos que um cargo de turno cobre. Um posto que funciona 24 horas por dia, 7 dias por semana, costuma precisar de 4 turmas (depende da escala adotada) |
| **Cobertura de férias (%)** | 8,33 | Pessoas extras para cobrir as férias (1 mês em 12) |
| **Reserva (%)** | 5,00 | Pessoas extras para afastamentos e rotatividade |
| **Encargos · próprio** | 2,40 | Multiplica o salário base do funcionário próprio: encargos e benefícios |
| **Encargos · terceiro** | 3,20 | Multiplica o salário base do terceirizado. O padrão é maior que o do próprio porque o contrato costuma embutir custos e margem da empresa contratada |

### 2.2 Cargos

Clique em **+ Cargo** e preencha:

| Coluna | O que colocar |
|---|---|
| **Função** | Nome do cargo |
| **Vínculo** | **Próprio** ou **Terceiro** (muda o fator de encargos e o grupo de custo) |
| **Área** | Área do processo (com sugestões) |
| **Regime** | **Turno** (recebe cobertura de férias e reserva) ou **Adm.** (administrativo: não recebe) |
| **Pos./turno** | Quantas pessoas devem estar presentes **em cada turno** |
| **Turnos** | Quantos turnos o cargo cobre. Em regime **Adm.** é sempre 1 |
| **Base** | Calculado: posições × turnos |
| **Efetivo** | Calculado: quantas pessoas é preciso **contratar** |
| **Salário (R$/mês)** | Salário base, **sem** encargos |
| **Custo anual (R$)** | Calculado: efetivo × salário × fator de encargos × 12 |

**As contas:**

- **Regime de turno:** efetivo = **⌈ base × (1 + férias + reserva) ⌉**, arredondado **para cima**, cargo a cargo.
- **Regime administrativo:** efetivo = posições.
- **Custo anual** = efetivo × salário × fator (2,40 ou 3,20) × 12.

No exemplo:

| Cargo | Vínculo · regime | Base | Efetivo | Conta do custo anual | Custo anual |
|---|---|---:|---:|---|---:|
| Operador de britagem | Próprio · turno, 2 por turno, 4 turnos | 8 | **10** | 10 × 4.500 × 2,4 × 12 | R$ 1.296.000 |
| Operador de carregadeira | Terceiro · turno, 1 por turno, 4 turnos | 4 | **5** | 5 × 3.800 × 3,2 × 12 | R$ 729.600 |
| Supervisor de planta | Próprio · administrativo, 1 | 1 | **1** | 1 × 12.000 × 2,4 × 12 | R$ 345.600 |
| Mecânico de manutenção | Próprio · administrativo, 2 | 2 | **2** | 2 × 6.500 × 2,4 × 12 | R$ 374.400 |
| **Total** | | | **18** | | **R$ 2.745.600** |

Repare em **8 × 1,1333 = 9,07, que vira 10**: o arredondamento é sempre para cima, porque não existe 0,07 de pessoa. Por isso uma posição a mais por turno pode somar **mais de uma pessoa**: com 3 operadores por turno, a base é 12 e o efetivo é 14 (12 × 1,1333 = 13,6).

O quadro **Efetivo por área e regime** reparte as 18 pessoas: 15 em turno e 3 administrativas, com os custos por área. Ele equivale à tabela de efetivo de um relatório de OpEx.

### 2.3 O que o montador entrega ao orçamento

**Uma linha fixa por vínculo e por área**, com grupo *Mão de obra própria* ou *Mão de obra terceirizada*. No exemplo, são quatro linhas:

| Linha gerada | Valor anual |
|---|---:|
| Mão de obra própria · Administração | R$ 345.600 |
| Mão de obra própria · Britagem e preparação | R$ 1.296.000 |
| Mão de obra própria · Utilidades e apoio | R$ 374.400 |
| Mão de obra terceirizada · Carga e transporte | R$ 729.600 |

A mão de obra é **fixa**: a equipe de turno existe com ou sem produção plena ([capítulo 12, seção 4](12-opex-do-projeto.md#4-custo-fixo-e-custo-variável)).

---

## 3. Frota e equipamentos

O montador de frota calcula, para cada tipo de equipamento móvel, o custo do **ativo** (compra financiada ou locação), a **manutenção** por hora trabalhada e o **diesel**.

### 3.1 Parâmetros

| Parâmetro | Padrão | Para que serve |
|---|---:|---|
| **Taxa do financiamento (% a.a.)** | 9,00 | Juros anuais do financiamento dos equipamentos comprados |
| **Prazo (anos)** | 5 | Prazo do financiamento |
| **Margem sobre locação e manutenção (%)** | 25,00 | Acréscimo para administração, seguros e imprevistos da frota |
| **Preço do diesel (R$ por litro)** | 0,00 | **Precisa ser informado**, senão o diesel não entra |

Enquanto houver consumo de diesel e o preço estiver zerado, a tela mostra o aviso:

![Aviso: informe o preço do diesel](img/13-02-frota-aviso-diesel.png)

### 3.2 Equipamentos

Clique em **+ Equipamento**:

| Coluna | O que colocar |
|---|---|
| **Equipamento** e **Área** | Nome e área do processo |
| **Qtd.** | Número de unidades |
| **Ativo** | **Compra**: o valor da coluna seguinte é o **valor de cada unidade**. **Locação**: é o **valor mensal de cada unidade** |
| **Valor (R$)** | Conforme o tipo de ativo |
| **Horas/ano** | Horas trabalhadas por ano, **por unidade** |
| **Diesel l/h** | Litros por hora, por unidade |
| **Manut. R$/h** | Peças e serviços de manutenção por hora trabalhada |
| **Locação (R$/ano)** | Calculado (todas as unidades) |
| **Diesel (R$/ano)** | Calculado (todas as unidades) |

**As contas:**

- **Ativo comprado** = parcela anual do financiamento: **valor × i ÷ (1 − (1 + i)<sup>−n</sup>)** por unidade (com taxa zero, valor ÷ prazo).
- **Ativo locado** = valor mensal × 12.
- **Manutenção** = unidades × horas por ano × manutenção por hora.
- **Locação e manutenção** (custo **fixo**) = **(ativo + manutenção) × (1 + margem)**.
- **Diesel** (custo **variável**) = unidades × horas × litros por hora × preço do litro.

![Montador de frota e equipamentos](img/13-03-frota.png)

No exemplo (diesel a R$ 5,00 por litro):

| Equipamento | Ativo | Manutenção | Locação e manutenção | Diesel |
|---|---:|---:|---:|---:|
| 2 carregadeiras 980, **compra** de R$ 3.102.000 cada, 4.000 h, 30 l/h, R$ 40/h | 2 × R$ 797.500,80 = R$ 1.595.001,60 | 2 × 4.000 × 40 = R$ 320.000 | (1.595.001,60 + 320.000) × 1,25 = **R$ 2.393.752,00** | 240.000 l = **R$ 1.200.000** |
| 1 empilhadeira, **locação** de R$ 12.000 por mês, 2.000 h, 6 l/h, R$ 10/h | 12.000 × 12 = R$ 144.000 | 1 × 2.000 × 10 = R$ 20.000 | (144.000 + 20.000) × 1,25 = **R$ 205.000** | 12.000 l = **R$ 60.000** |
| **Total** (3 unidades) | | | **R$ 2.598.752,00** | **R$ 1.260.000** |

O custo anual do orçamento é **R$ 3.858.752**. Uma nota abaixo da tabela mostra a parcela anual de cada equipamento comprado (*Carregadeira 980 R$ 797.501 por unidade*).

> **O montador de frota não inclui os operadores.** Eles entram no **montador de mão de obra** (no exemplo, o *Operador de carregadeira*, vínculo terceiro).

### 3.3 O que o montador entrega ao orçamento

**Por área**, uma linha **fixa** de grupo *Locação de equipamentos* (valor anual) e uma linha **variável** de grupo *Diesel (equipamentos móveis)* (quantidade em litros × preço do litro). Só são geradas as linhas que têm valor. **Sem preço do diesel, a linha de diesel não é gerada.**

---

## 4. Energia elétrica

O montador de energia parte da **potência instalada** de cada carga, aplica o **fator de demanda** e as **horas de operação** para chegar ao consumo em **MWh por ano** e ao custo.

### 4.1 Parâmetros

| Parâmetro | Padrão | Para que serve |
|---|---:|---|
| **Preço da energia (R$ por MWh)** | 0,00 | **Precisa ser informado**, senão o custo não entra (a tela avisa) |
| **Horas de operação por ano (padrão)** | 8.000 | Vale para toda carga que não tiver horas próprias |
| **Produtividade da planta (t/h, opcional)** | 0 | Só serve para mostrar o consumo específico em **kWh/t** |

### 4.2 Cargas

Clique em **+ Carga**:

| Coluna | O que colocar |
|---|---|
| **Equipamento** e **Área** | Nome e área do processo |
| **Qtd.** | Número de unidades |
| **Tipo de carga** | Define o **fator de demanda** sugerido (tabela abaixo) |
| **kW (un.)** | Potência instalada de cada unidade |
| **FD** | Fator de demanda: parte da potência instalada que realmente está em uso. Vem do tipo, mas **pode ser ajustado** (entre 0 e 1). **Trocar o tipo de carga traz de volta o FD da tabela**, apagando um ajuste feito antes |
| **Horas/ano** | **Vazio** = usa as horas gerais. Preencha quando a carga trabalha menos (por exemplo, iluminação) |
| **Dem. (kW)** | Calculado: quantidade × kW × FD |
| **MWh/ano** | Calculado: demanda × horas ÷ 1.000 |
| **Custo (R$/ano)** | Calculado: MWh × preço |

**Fatores de demanda sugeridos por tipo de carga:**

| Tipo | FD | Tipo | FD |
|---|---:|---|---:|
| Motor de uso geral | 0,80 | Compressor | 0,70 |
| Bomba sem inversor | 0,90 | Tomada de solda | 0,30 |
| Bomba com inversor | 0,90 | Válvula, talha, ponte | 0,30 |
| Correia transportadora | 0,85 | Máquina móvel | 0,70 |
| Eletroímã | 1,00 | Iluminação e A/C | 1,00 |
| Resistência em geral | 1,00 | Outro (FD livre) | 1,00 |

![Montador de energia elétrica](img/13-04-energia.png)

No exemplo (preço de R$ 340 por MWh, 8.000 h, 150 t/h):

| Carga | Instalada | FD | Demanda | Horas | Consumo | Custo anual |
|---|---:|---:|---:|---:|---:|---:|
| Britador de mandíbulas (1 × 250 kW, motor) | 250 kW | 0,80 | 200 kW | 8.000 | 1.600 MWh | R$ 544.000 |
| Correias (3 × 55 kW, correia) | 165 kW | 0,85 | 140,25 kW | 8.000 | 1.122 MWh | R$ 381.480 |
| Iluminação e A/C (1 × 40 kW) | 40 kW | 1,00 | 40 kW | **4.000** | 160 MWh | R$ 54.400 |
| **Total** | **455 kW** | | **380,25 kW** | | **2.882 MWh** | **R$ 979.880** |

O **consumo específico** é 2.882.000 kWh ÷ (150 t/h × 8.000 h) = **2,40 kWh/t**. Serve de conferência: se o valor destoa do que a sua indústria costuma consumir, reveja as cargas.

### 4.3 O que o montador entrega ao orçamento

**Por área, uma linha variável** de grupo *Energia elétrica*, em MWh × preço do MWh. No exemplo: *Britagem e preparação* (2.722 MWh) e *Utilidades e apoio* (160 MWh), ambas a R$ 340. A energia é **variável**: acompanha a produção.

---

## 5. Os quatro orçamentos juntos

Marcados no estudo ([capítulo 12, seção 7](12-opex-do-projeto.md#7-escolher-os-orçamentos-no-estudo)), os quatro orçamentos do exemplo formam o OpEx da planta:

| Orçamento | Custo anual |
|---|---:|
| OpEx base da planta (grade em branco) | R$ 10.272.000 |
| Mão de obra da operação | R$ 2.745.600 |
| Frota e equipamentos | R$ 3.858.752 |
| Energia elétrica | R$ 979.880 |
| **Total (até o destino)** | **R$ 17.856.232** |

Dessa soma, R$ 6.900.000 são frete e SG&A. O **custo industrial** é **R$ 10.956.232** (R$ 9,13 por tonelada), sendo R$ 6.844.352 **fixos** (62,5%) e R$ 4.111.880 **variáveis** (37,5%). O quadro de custo do capítulo 12 mostra o detalhe por grupo e por área.

---

## O que observar

- **Os padrões são sugestões.** Encargos, margem, financiamento e fatores de demanda precisam de validação da sua empresa.
- **Preço do diesel e preço da energia têm de ser informados.** Sem eles, a tela avisa e o custo não vai para o orçamento.
- **O efetivo sempre arredonda para cima, cargo a cargo.** Vários cargos pequenos podem somar mais pessoas que um cargo grande equivalente.
- **Salário é o base**, sem encargos. Não aplique o fator por conta própria.
- **Horas por ano da frota são por unidade.** A quantidade multiplica depois.
- **Operadores de equipamentos móveis ficam na mão de obra**, não na frota.
- **As linhas geradas não se editam à mão**: mude o dado técnico.
- **Excluir um cargo, equipamento ou carga** recalcula tudo e atualiza as linhas na hora, mas não pede confirmação.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| *Informe o preço do diesel* | Há consumo de diesel e o preço está zerado | Preencha **Preço do diesel (R$ por litro)** |
| *Informe o preço da energia* | Há consumo e o preço do MWh está zerado | Preencha **Preço da energia (R$ por MWh)** |
| O efetivo é maior que "posições × turnos" | É a cobertura de férias e a reserva, arredondadas para cima | Esperado. Para tirar a cobertura de um cargo, mude o regime para **Adm.** ou ajuste os percentuais |
| O custo de um cargo administrativo parece sem cobertura | O regime **Adm.** não recebe férias nem reserva | Esperado |
| O orçamento do montador não aparece no custo do estudo | O orçamento não está marcado no estudo | Aba **OpEx** do estudo, marque-o ([capítulo 12](12-opex-do-projeto.md)) |
| Mudei uma linha gerada e ela voltou | As linhas são refeitas a cada alteração | Altere o dado técnico no montador |
| Não consigo editar | Seu papel é Gerência ou Somente leitura | Peça a um Administrador ou Orçamentista |
| O custo da frota parece baixo | Os operadores não estão na frota | Cadastre-os na mão de obra (vínculo terceiro, se for o caso) |

## Veja também

- Capítulo anterior: [12. OpEx do projeto](12-opex-do-projeto.md). Próximo: [14. Cronograma](14-cronograma.md).
- No curso: [Módulo 5. Custos operacionais (OpEx)](../curso/05-custos-operacionais.md) (dimensionar efetivo, financiar ou alugar frota, consumo de energia).
