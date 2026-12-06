# Anexo A. Caso completo passo a passo

**Para que serve:** percorrer, em um só roteiro, **todo o caminho do FCapEx** com o projeto fictício usado no manual (a **Planta de Britagem**), do cadastro à Carteira, dizendo **o número esperado em cada etapa**. Serve para **conferir se você fez certo** (os seus números devem bater) e para treinar uma equipe nova.
**Quem faz:** Administrador e Orçamentista (a Carteira, só o Administrador edita).
**Quanto tempo leva:** de 3 a 4 horas, seguindo os capítulos indicados.
**Antes de começar:** uma empresa criada e o arquivo de exemplo **PQ-Britagem_Rev0.xlsx** ([capítulo 6](06-biblioteca-e-importacao.md)).
**Depois deste anexo:** você tem um projeto completo no sistema, com estudo, risco, cenários e carteira, e sabe que o seu resultado confere com o do manual.

> **Como usar.** Cada etapa diz **o que fazer** (em uma linha), **o capítulo** que explica como, e **o número esperado**. Se o seu número for diferente, volte ao capítulo indicado: quase sempre é um parâmetro ou uma marcação de caixa. Os números do manual são conferidos por **testes automáticos** (`manual_numeros.test.ts` e `manual_numeros_estudo.test.ts`); os valores em reais seguem as premissas do exemplo (câmbio **US$ 1 = R$ 5,20**, tributos e BDI do capítulo 5).
>
> ⚠️ O projeto é **fictício**. Preços, durações, taxa (10% a.a.), IR + CSLL (34%), depreciação (10 anos) e rampa (70% e 90%) são **ilustrativos**: em um caso real, use os da sua empresa.

---

## Parte 1. Preparar

| # | O que fazer | Capítulo | Número esperado |
|:-:|---|:-:|---|
| 1 | Criar a **empresa** e convidar a equipe | [2](02-primeiros-passos.md), [3](03-equipe-e-permissoes.md) | Papéis: Administrador, Orçamentista, Gerência, Somente leitura |
| 2 | Criar o **cliente** *Siderúrgica Exemplo* e o **projeto** *Planta de Britagem*, fase *FEL 2*, **Classe 4** | [4](04-clientes-e-projetos.md) | Etiqueta do projeto: *FEL 2 · Classe 4* |
| 3 | Conferir **câmbio**, **tributos**, **fretes** e **BDI** do projeto | [5](05-padroes-e-parametros.md) | USD = R$ 5,20; PIS 1,65%; COFINS 7,60%; ISS 5,00% (só serviço); **BDI Obras Civis = 14,4493%** |
| 4 | Enviar `PQ-Britagem_Rev0.xlsx` para a **Biblioteca** | [6](06-biblioteca-e-importacao.md) | O sistema lê a planilha e mostra **3 títulos e 7 itens** |

**Conferência rápida de tributo "por dentro"** (capítulo 5): base de R$ 100.000 com PIS e COFINS (9,25%) dá total parcial de **R$ 110.192,84** e tributos de **R$ 10.192,84**.

---

## Parte 2. Orçar o CapEx

| # | O que fazer | Capítulo | Número esperado |
|:-:|---|:-:|---|
| 5 | Criar o **Mapa de Preços** `A1-1000-C-BR-0001` e importar a PQ | [7](07-criar-um-mapa-de-precos.md) | Mapa na **Rev 0, em edição** |
| 6 | Preencher a grade: preço, moeda, tipo, natureza, fretes, BDI e provisão | [8](08-a-grade-de-trabalho.md), [9](09-do-preco-ao-total-geral.md) | Concreto: **R$ 1.000.018,33**. Britador (US$ 850.000): líquido **R$ 4.420.000,00**, base **R$ 4.672.500,00** |
| 7 | Conferir o **Total geral** do Mapa | [8](08-a-grade-de-trabalho.md) | **R$ 8.193.162,87** |
| 8 | Informar a **origem do preço** e olhar a **Maturidade** | [10](10-maturidade-e-classe-aace.md) | Só a correia em cotação firme: **R$ 1.144.066,12 = 14,0%** → *Dentro da meta* (Classe 4: 0% a 20%). Com o britador em cotação firme: **76,8%** |
| 9 | **Emitir a Rev 0** e, depois de alterar, comparar com a Rev 1 | [11](11-revisoes-comparacao-e-saidas.md) | Rev 0: *6 itens, total R$ 8.193.162,87*. Rev 1: escavação 4.800 → 5.200 m³; aço R$ 9,80 → R$ 10,40/kg |

---

## Parte 3. Operar e planejar

| # | O que fazer | Capítulo | Número esperado |
|:-:|---|:-:|---|
| 10 | Montar o **OpEx**: orçamentos livres e os três montadores (mão de obra, frota, energia) | [12](12-opex-do-projeto.md), [13](13-montadores.md) | **OpEx de ano cheio: R$ 17.856.232**, sendo **R$ 8.344.352 fixos** e **R$ 9.511.880 variáveis** |
| 11 | Ler o **quadro de custo** | [12](12-opex-do-projeto.md), [13](13-montadores.md) | **Custo industrial R$ 10.956.232 (R$ 9,13/t)**; frete e SG&A somam **R$ 6.900.000** (custo até o destino) |
| 12 | Montar o **Cronograma**, com partida em **01/03/2027** | [14](14-cronograma.md) | Obra de **530 dias**; operação em **12/08/2028**; Áreas 10, 20 e 30 somam **R$ 8.193.162,87** (100% do CapEx programado) |

---

## Parte 4. Decidir

| # | O que fazer | Capítulo | Número esperado |
|:-:|---|:-:|---|
| 13 | Criar o **estudo** *Alternativa base*: tipo com receita, 2 anos de obra, 20 de operação, rampa 70%; 90%, taxa 10%, IR + CSLL 34%, depreciação 10 anos | [15](15-criar-o-estudo.md) | Horizonte de **22 anos** |
| 14 | Marcar o Mapa, o OpEx e o **CapEx adicional** de R$ 1,5 mi; vincular o desembolso ao Cronograma; lançar a **receita** (1.200.000 t × R$ 20/t, dedução de 9,25%) | [16](16-capex-receitas-e-opex-do-estudo.md) | **CapEx = R$ 9.693.162,87** (Mapa + R$ 1.500.000). Desembolso **82,3% / 17,7%** (sem vínculo, 50% / 50%) |
| 15 | Ler os **indicadores** | [17](17-resultados.md) | **VPL R$ 10,7 mi · TIR 23,5% · payback ano 6 · IL 1,23 · LCC R$ 374 mi**; receita de ano cheio R$ 21,8 mi |
| 16 | Conferir o **ano de transição** | [17](17-resultados.md) | Sem transição: VPL **R$ 8,66 mi**, TIR 19,9%, payback ano 7 |
| 17 | Ler o **tornado** | [18](18-risco-e-cenarios.md) | **O preço** é a premissa dominante; o CapEx é a última barra (±20% mexe só R$ 1,4 mi) |
| 18 | Ler os **cenários** | [18](18-risco-e-cenarios.md) | Pessimista **−R$ 18,85 mi** (sem TIR e payback) · base **R$ 10,67 mi** · otimista **R$ 29,52 mi** |
| 19 | Criar a **Alternativa terceirizada** e **comparar** | [18](18-risco-e-cenarios.md) | VPL **R$ 8,70 mi**, TIR 20,9%, payback ano 7, IL 1,00 (CapEx igual, R$ 9,69 mi) |
| 20 | Ligar o **incentivo fiscal** (75% sobre 25 p.p., 10 anos) | [19](19-incentivo-e-paradas.md) | Alíquota **15,25%**; VPL **R$ 13,13 mi** (+ R$ 2,46 mi) |
| 21 | Testar **reinvestimento** e **paradas** | [19](19-incentivo-e-paradas.md) | Reinvestimento de R$ 2 mi no ano 12: VPL **R$ 10,16 mi** (−0,50), IL 1,17. Paradas de R$ 600 mil a cada 3 anos: **6 paradas** (anos 5, 8, 11, 14, 17, 20; R$ 3,6 mi). Como CapEx: VPL **R$ 9,67 mi**; como despesa: **R$ 9,86 mi** |

> **Depois das etapas 20 e 21**, desligue o incentivo, o reinvestimento e as paradas: o resto do caso usa o estudo **sem** eles (como no manual).

---

## Parte 5. Priorizar e apresentar

| # | O que fazer | Capítulo | Número esperado |
|:-:|---|:-:|---|
| 22 | Criar os projetos fictícios da carteira (Peneiramento, Pátio de estocagem, Despoeiramento) | [20](20-carteira-de-investimentos.md) | **IL**: Planta base **1,23** › Planta terceirizada **1,00** › Peneiramento enxuto **0,92** › Pátio **0,89** › Peneiramento completo **0,84** › Despoeiramento **negativo** |
| 23 | Orçamento **R$ 12 mi (2027) e R$ 8 mi (2028)** | [20](20-carteira-de-investimentos.md) | Entram **Planta base** e **Peneiramento enxuto**: VPL **R$ 17,88 mi**, CapEx R$ 18,69 mi, **93%** do orçamento, IL da carteira **1,08**. O Pátio estoura 2027 em **R$ 2,5 mi** |
| 24 | Orçamento **R$ 8 mi em cada ano** e **combinação melhor** | [20](20-carteira-de-investimentos.md) | Ranking: só a Planta (**R$ 10,67 mi**). Melhor: **Peneiramento enxuto + Pátio, R$ 11,86 mi (+ R$ 1,19 mi)** |
| 25 | Experimentar **forçar** e **excluir**; **taxa única de 12%** | [20](20-carteira-de-investimentos.md) | Com 12%, a Planta base cai para **VPL R$ 7,90 mi** e IL 0,93 |
| 26 | **Exportar** o Excel do estudo e o da Carteira | [21](21-exportar-e-apresentar.md) | `Viabilidade_Alternativa base.xlsx` (abas: Resumo, Premissas, CapEx, OpEx, Receitas, Fluxo de caixa, Sensibilidade) e `Carteira_AAAA-MM-DD.xlsx` (Ranking, Orçamento por ano, CapEx por ano) |

---

## Se o seu número não bate

| Sintoma | Causa mais provável | Onde olhar |
|---|---|---|
| O Total geral do Mapa é diferente de R$ 8.193.162,87 | Câmbio, BDI ou alíquota diferentes dos do exemplo, ou uma linha incompleta | Parâmetros e Check ([capítulos 5 e 9](05-padroes-e-parametros.md)) |
| O CapEx do estudo é maior que R$ 9.693.162,87 | Há mais de um Mapa marcado, ou o adicional está duplicado | Aba **CapEx** do estudo |
| O OpEx é diferente de R$ 17.856.232 | Falta marcar algum orçamento de OpEx, ou há OpEx contado em dobro | Aba **OpEx** do estudo |
| O VPL é bem diferente de R$ 10,67 mi | A rampa, a taxa, o desembolso ou o vínculo com o Cronograma não são os do exemplo | Aba **Premissas** e aba **CapEx** do estudo |
| O desembolso é 50% / 50% | O estudo não está vinculado ao Cronograma | Aplique o Cronograma ([capítulo 14](14-cronograma.md)) |
| A Carteira tem ordem diferente | Os projetos fictícios ou a taxa de comparação são diferentes | [Capítulo 20](20-carteira-de-investimentos.md) |

Se tudo conferiu, o seu ambiente está funcionando como o do manual.

---

## O que observar

- **Os números são do exemplo.** Em um projeto real eles mudam, mas **o caminho de cálculo é o mesmo** ([Anexo B](anexo-b-formulas.md)).
- **A ordem importa.** Cada etapa alimenta a seguinte: o Mapa alimenta o estudo, o Cronograma alimenta o desembolso, o estudo alimenta a Carteira.
- **O estudo novo marca tudo.** Na etapa 19, a alternativa nova nasce com todos os Mapas e orçamentos marcados: desmarque o que não pertence a ela.

## Veja também

- Anexos: [B. Fórmulas do sistema](anexo-b-formulas.md) e [C. Limites do modelo](anexo-c-limites.md).
- No curso: [Módulo 11. Estudo de caso integrado](../curso/11-estudo-de-caso-integrado.md), que percorre o mesmo caso com as perguntas de análise.
