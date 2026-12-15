# 16. CapEx, receitas e OpEx do estudo

**Para que serve:** dizer ao estudo **quanto custa construir** (CapEx), **quanto custa operar** (OpEx) e **quanto entra** (receita) ou **quanto deixa de sair** (economia). É a matéria-prima do fluxo de caixa.
**Quem faz:** **Administrador** e **Orçamentista**. **Gerência** e **Somente leitura** só veem.
**Quanto tempo leva:** 30 minutos, se os Mapas de Preços e os orçamentos de OpEx já existem.
**Antes de começar:** o estudo criado e as premissas preenchidas ([capítulo 15](15-criar-o-estudo.md)).
**Depois deste capítulo:** você escolhe os Mapas do CapEx, acrescenta o que está fora deles, define o desembolso por ano de obra, escolhe os orçamentos de OpEx, lança a receita (ou a economia) e sabe ler cada coluna da grade.

> O exemplo é a **Alternativa base** da Planta de Britagem. O CapEx dos Mapas é **R$ 8.193.162,87**; o OpEx de ano cheio é **R$ 17.856.232**; a receita líquida de ano cheio é **R$ 21.780.000**. Os números foram conferidos por teste automático.
>
> **⚠️ Receita e licenças são ilustrativas.** O preço de **R$ 20/t**, a dedução de **9,25%** (PIS e COFINS) e o adicional de **R$ 1,5 mi** para licenças e terreno são **hipóteses do exemplo**. Em um estudo real, o preço vem da área comercial (contratos, curva de preços) e as deduções, da área tributária.

---

## 1. As quatro abas de dados do estudo

| Aba | O que você faz nela | De onde vêm os números |
|---|---|---|
| **CapEx** | Escolhe os Mapas, soma um adicional, define o desembolso e lança reinvestimentos | Dos **Mapas de Preços** do projeto ([capítulos 7 a 9](09-do-preco-ao-total-geral.md)) |
| **OpEx** | Escolhe os orçamentos de OpEx e lança um OpEx adicional | Dos **orçamentos de OpEx** do projeto ([capítulos 12 e 13](12-opex-do-projeto.md)) |
| **Receitas** (ou **Economias**) | Lança o que entra (ou o que deixa de sair) | Da área comercial; no caso de economia, dos custos de hoje |
| **Premissas** | Já visto no [capítulo 15](15-criar-o-estudo.md) | Da área financeira |

---

## 2. CapEx do estudo

### 2.1 Escolher os Mapas de Preços

Na aba **CapEx**, o cartão **Mapas de Preços do projeto** lista os Mapas. Cada um tem uma caixa **Usar**. O CapEx do estudo é a soma do **Total geral** ([capítulo 9](09-do-preco-ao-total-geral.md)) dos Mapas marcados.

![Cartão Mapas de Preços e CapEx adicional](img/16-01-capex-mapas-e-adicional.png)

- Marque os Mapas que pertencem **a esta alternativa**. Se a alternativa é "sem a subestação nova", desmarque o Mapa da subestação.
- O estudo acompanha o Mapa: se o **Total geral** do Mapa mudar, o CapEx do estudo muda junto.

**Custo do CapEx dos Mapas: real ou nominal.** Logo abaixo da lista de Mapas, o campo **Custo do CapEx dos Mapas** tem duas opções:

- **Real** (padrão): o CapEx é o **Total geral** dos Mapas, a preços da data-base de cada preço. A taxa de desconto do estudo é real.
- **Nominal**: soma também o **escalation** e o **efeito cambial** de cada linha dos Mapas ([capítulo 9, seção 7](09-do-preco-ao-total-geral.md#7-escalation-o-reajuste-até-a-data-do-gasto)), no **ano do projeto da data do gasto** da linha. O CapEx total passa a mostrar *"inclui escalation e câmbio de R$ …"*. Esse valor adicional é depreciado, descontado e entra no VPL, na TIR e no payback como o resto do CapEx; o cenário de CapEx (±%) também o reajusta. **Use uma taxa de desconto nominal** neste regime. Linhas sem data do gasto não têm escalation; datas antes do ano 1 caem no ano 1 e depois do horizonte caem no último ano. Na **Carteira**, o CapEx desse estudo aparece com a marca *nom.*; com a opção **Desconto do CapEx inicial: na data média do gasto** ([capítulo 15](15-criar-o-estudo.md#43-cartão-finanças)), o ano do projeto e o momento de cada gasto vêm da **data exata** da linha

### 2.2 CapEx adicional

O **CapEx adicional (R$, fora dos Mapas)** serve para o que não passou pela orçamentação: **licenças ambientais, terreno, estudos, capital de giro inicial, custo do proprietário**. Escreva a **Descrição do adicional** para que quem ler o estudo saiba o que é.

No exemplo, **R$ 1.500.000** de *Licenças ambientais e terreno*.

> **CapEx total = Mapas + adicional**, e é o que aparece no indicador **CapEx** do topo.

| Parte | Valor (R$) |
|---|---|
| Mapa de Preços (Total geral) | 8.193.162,87 |
| CapEx adicional | 1.500.000,00 |
| **CapEx total do estudo** | **9.693.162,87** |

### 2.3 Cronograma de desembolso

O CapEx não sai todo no mesmo ano. O cartão **Cronograma de desembolso** diz **quanto de cada ano de obra** ([capítulo 14](14-cronograma.md)).

![Cronograma de desembolso](img/16-02-desembolso.png)

- **Estudo vinculado ao Cronograma:** o desembolso vem das atividades. No exemplo, **82,3%** no ano 1 e **17,7%** no ano 2 (R$ 7.980.833 e R$ 1.712.330).
- **Estudo sem vínculo:** você digita a **porcentagem de cada ano**. A soma deve fechar **100%**; o cartão mostra a **Soma** e a destaca quando não fecha (nesse caso o sistema **proporcionaliza** os valores para a soma virar 100%). O padrão é **50% e 50%**.

Mais CapEx **cedo** significa VPL **menor**: o dinheiro gasto no ano 1 pesa mais que o do ano 2.

### 2.4 Reinvestimentos

No fim da aba **CapEx** está o cartão **Reinvestimentos ao longo da vida** (trocas e reformas, paradas de manutenção). Ele tem capítulo próprio: [capítulo 19](19-incentivo-e-paradas.md).

---

## 3. OpEx do estudo

Na aba **OpEx**, o cartão **Orçamentos de OpEx do projeto** lista os orçamentos (o livre e os montadores). Marque os que valem para **esta alternativa**.

No exemplo da **Alternativa base** estão marcados os quatro orçamentos: *OpEx base da planta*, *Mão de obra da operação*, *Frota e equipamentos* e *Energia elétrica*. O **OpEx de ano cheio** é de **R$ 17.856.232**.

### 3.1 O que mudar para outra alternativa

A **Alternativa terceirizada** contrata o carregamento em vez de ter frota própria. Para montá-la:

1. **Desmarque** *Frota e equipamentos* (R$ 3.858.752 por ano a menos).
2. Em **OpEx adicional deste estudo**, insira uma linha *Carregamento terceirizado*, 1 ano, R$ 4.200.000.

![Orçamentos do OpEx: sem a frota própria](img/16-04-opex-sem-frota.png)

O OpEx de ano cheio passa a **R$ 18.197.480** (17.856.232 − 3.858.752 + 4.200.000). O CapEx dos Mapas e a receita são os mesmos. Quem ganha? O [capítulo 18](18-risco-e-cenarios.md) compara.

### 3.2 O OpEx adicional

O **OpEx adicional deste estudo** é uma grade igual à do orçamento livre ([capítulo 12](12-opex-do-projeto.md)): serve para custos que só existem nesta alternativa. O que for **comum a todas as alternativas** deve ficar no orçamento do projeto, para ser lançado uma vez só.

As linhas de OpEx adicional, de Receitas e de Economias também têm a **ficha da linha**: dois cliques na linha, ou um clique no número dela, abrem uma janela com todos os campos, onde você edita vários de uma vez e só grava ao clicar em **Salvar** (descrita no [capítulo 12](12-opex-do-projeto.md)).

---

## 4. Receitas (ou economias)

Na aba **Receitas** (ou **Economias**, no tipo *redução de custo*), cada linha é um produto ou serviço vendido. A grade funciona como a do OpEx: **Inserir linha**, preencher e **Enter**.

![Grade de receitas da Alternativa base](img/16-03-receitas.png)

### 4.1 As colunas

| Coluna | O que é | No exemplo |
|---|---|---|
| **Item** | Número de controle (opcional) | |
| **Produto ou serviço vendido** | O nome da linha | Brita graduada |
| **Fixo / Variável** | **Variável** acompanha a rampa; **Fixo** não | Variável |
| **Unid** | Unidade | t |
| **Quantidade por ano** | Quanto se vende por ano, a plena capacidade | 1.200.000 |
| **Preço unit.** | Preço por unidade, em **moeda de hoje** | 20 |
| **Moeda** | BRL, USD etc. (convertida pelo câmbio dos Padrões) | BRL |
| **Dedução s/ venda** | Impostos e deduções sobre a venda (PIS, COFINS, ICMS…) | 9,25% |
| **Ano inicial** / **Ano final** | Anos do projeto em que a linha vale. **Vazio** = do 1º ano de operação ao fim | vazio |
| **Reajuste real a.a.** | Quanto o preço sobe **acima da inflação**, por ano | 0% |
| **Origem do preço** | De onde veio (contrato, cotação, estimativa), para auditoria | |
| **Valor** | Receita líquida anual de ano cheio | R$ 21.780.000 |

### 4.2 Como o sistema usa a linha

**Receita de um ano pleno** = quantidade × preço × (1 − dedução):

> 1.200.000 t × R$ 20 × (1 − 9,25%) = **R$ 21.780.000**

Daí em diante vale o que o [capítulo 15](15-criar-o-estudo.md) explicou: a rampa multiplica a quantidade das linhas **Variáveis** nos primeiros anos, e o ano de transição ([capítulo 17](17-resultados.md)) proporciona o ano da partida.

**Reajuste real.** Com reajuste de 2% ao ano, o preço no ano *t* é o preço inicial × 1,02 elevado ao número de anos desde o **ano inicial** da linha. Use quando você tem uma razão para o preço subir acima da inflação (escassez, contrato com escalonador). Na dúvida, deixe 0%.

**Moeda.** Uma linha em dólar usa o câmbio dos **Padrões** ([capítulo 5](05-padroes-e-parametros.md)). Se a moeda estiver sem câmbio, a linha mostra erro e não entra no cálculo até você corrigir.

### 4.3 Economias

No tipo **redução de custo**, a aba chama-se **Economias** e a grade é a mesma, mas a coluna **Dedução s/ venda** desaparece (economia de custo não tem imposto sobre venda). Cada linha é um **custo de hoje que deixa de existir** (o diesel que não será mais comprado, por exemplo).

---

## O que observar

- **Escalation: real ou nominal.** Por padrão, o CapEx do estudo é o **Total geral**, a preços da data-base, e o escalation do Mapa ([capítulo 9, seção 7](09-do-preco-ao-total-geral.md#7-escalation-o-reajuste-até-a-data-do-gasto)) aparece só no Mapa. Para levá-lo ao estudo, escolha **Custo do CapEx dos Mapas: Nominal** ([seção 2.1](#21-escolher-os-mapas-de-preços)) e use uma **taxa de desconto nominal**.
- **Total geral dos Mapas, não só o preço.** O CapEx do estudo vem do **Total geral** (com BDI, frete, tributos e provisão), não do preço de tabela.
- **Mapas e orçamentos marcados.** Estudo novo marca tudo: confira o que **não** pertence à alternativa antes de olhar o VPL.
- **Fixo × Variável decide o risco.** Uma linha **Fixa** não acompanha a rampa nem o volume; na planta o custo fixo é o que faz o projeto sofrer quando a produção cai.
- **Receita líquida, não bruta.** A dedução sobre a venda (PIS, COFINS, ICMS) já está dentro do valor. O IR vem depois, sobre o lucro.
- **Ano inicial vazio.** Significa "do 1º ano de operação". Preencha só quando a linha tem outra data (um contrato que começa só no ano 5, por exemplo).
- **A terceirização troca CapEx por OpEx.** Aqui, a alternativa terceirizada não mexe no CapEx dos Mapas, mas aumenta o OpEx: sai de R$ 17,86 mi para R$ 18,20 mi por ano.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| O **CapEx** do estudo é zero | Nenhum Mapa marcado e nenhum adicional | Marque os Mapas na aba **CapEx** |
| O CapEx do estudo é maior do que o esperado | Mapas que não são desta alternativa estão marcados | Desmarque-os |
| A **Soma** do desembolso aparece destacada | Os percentuais por ano não fecham 100% | Corrija até a soma ser 100% (enquanto isso o sistema proporcionaliza) |
| A linha de receita aparece com erro | Falta quantidade ou preço, ou a moeda está sem câmbio | Preencha a linha ou cadastre o câmbio nos Padrões |
| *Ano final antes do inicial* | Os anos da linha estão invertidos | Corrija **Ano inicial** e **Ano final** |
| O VPL não reage à rampa | Nenhuma linha está como **Variável** | Marque como Variável as linhas que dependem da produção |
| O OpEx está contado duas vezes | O mesmo custo está no orçamento do projeto **e** no OpEx adicional | Deixe cada custo em um lugar só |
| O OpEx do estudo não bate com o orçamento de OpEx | O estudo inclui orçamentos a mais (ou a menos) | Confira as caixas **Usar** |

## Veja também

- Capítulo anterior: [15. Criar o estudo](15-criar-o-estudo.md). Próximo: [17. Resultados](17-resultados.md).
- Antes: [9. Do preço ao total geral](09-do-preco-ao-total-geral.md) (o CapEx) e [12. OpEx do projeto](12-opex-do-projeto.md) (o OpEx).
- No curso: [Módulo 8. Fluxo de caixa do projeto](../curso/08-fluxo-de-caixa.md) (receita, OpEx, EBITDA e CapEx no caixa).
