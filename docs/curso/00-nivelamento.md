# Módulo 0. Nivelamento e como usar o curso

> Os números dos exemplos e dos exercícios do 0A são conferidos por um teste automático (`src/dominio/curso_modulo0.test.ts`).

**Para quem:** todos. Cada pessoa faz a parte que lhe falta: **0A** para quem vem da engenharia, **0B** para quem vem das finanças.
**Tempo estimado:** 1h (0A: 35 min; 0B: 25 min).
**Pré-requisito:** nenhum.

---

## Como usar o curso

O curso explica **o porquê** de tudo o que o FCapEx faz: o que é uma classe de estimativa, como se forma o custo de uma linha, o que significa VPL. O **manual** explica **onde clicar**. Os dois andam juntos.

**Como cada módulo é organizado**

| Parte | O que tem |
|---|---|
| **Objetivos** | O que você será capaz de fazer ao terminar |
| **Conceitos** | A teoria, com exemplos do dia a dia de obra |
| **Exemplo numérico** | Um caso resolvido passo a passo |
| **Exercícios** | Problemas para você resolver, **com gabarito** no fim |
| **Autoavaliação** | 5 questões de múltipla escolha, com gabarito |
| **Erros típicos** | O que costuma dar errado |
| **No FCapEx** | O capítulo do manual que aplica o conceito |

**Regra de ouro:** todo número usado nos exemplos e nos gabaritos é conferido por testes automáticos contra o próprio motor do FCapEx. Se você refizer o exemplo no sistema, vai encontrar o mesmo resultado do texto.

**Não há prova nem certificado.** A autoavaliação é para você mesmo: acertou 4 de 5 questões, siga; errou mais, releia os conceitos.

### Trilhas por perfil

| Perfil | Módulos |
|---|---|
| **Orçamentista** | 0A, 1, 2, 3 e 4 (depois 5 e 6) |
| **Engenheiro de custos** | 0A e 1 a 6 |
| **Analista de investimentos** | 0B, 1, 3 (resumo), 5 e 7 a 10 |
| **Gestor** (trilha executiva) | leitura rápida dos módulos 1, 7, 9 e 10 |

### Um aviso sobre tributos e legislação

Os trechos sobre **tributos e incentivos fiscais** são **didáticos**: explicam o raciocínio de cálculo e mostram como o FCapEx trata a conta. **Não substituem a orientação do seu contador ou tributarista.** Alíquotas e regras mudam, variam por estado, por regime e por tipo de item.

---

# 0A. Matemática financeira essencial

*Para quem vem da engenharia e precisa de uma base antes de falar em VPL e TIR.*

**Objetivos.** Ao terminar, você será capaz de:

- explicar por que **R$ 100 hoje valem mais que R$ 100 daqui a um ano**;
- levar um valor para o futuro e trazê-lo para o presente com **juros compostos**;
- converter taxas entre **mês e ano**;
- distinguir **taxa nominal** de **taxa real**;
- calcular a **parcela** de um financiamento.

## Conceitos

### O dinheiro tem preço no tempo

R$ 100 hoje podem ser aplicados e render. Por isso valem mais do que R$ 100 em um ano. A **taxa de juros** mede esse preço: com 10% ao ano, R$ 100 hoje equivalem a R$ 110 daqui a um ano.

### Juros compostos

Os juros de cada período incidem sobre o valor **já com os juros** dos períodos anteriores:

> **Valor futuro: VF = VP × (1 + i)ⁿ**
> **Valor presente: VP = VF ÷ (1 + i)ⁿ**

onde **i** é a taxa por período e **n** é o número de períodos. **Trazer a valor presente** (dividir) é o que se chama **descontar**, e a taxa usada é a **taxa de desconto**. Descontar é a base de todo o estudo de viabilidade do FCapEx.

### Equivalência de taxas

Taxas só podem ser comparadas se estiverem **no mesmo período**. A conversão é **composta**, e não uma multiplicação simples:

> **Taxa anual = (1 + taxa mensal)¹² − 1**

### Taxa nominal e taxa real

A **taxa nominal** inclui a inflação. A **taxa real** é o ganho **acima** da inflação. Elas se relacionam assim:

> **(1 + nominal) = (1 + real) × (1 + inflação)**

> **Atenção:** nominal ≠ real + inflação. A soma simples só é uma aproximação.

Por que isso importa no FCapEx: os estudos trabalham com **taxa de desconto real** e valores a preços constantes (sem inflação). Misturar fluxo em reais constantes com taxa nominal é um dos erros mais comuns de análise de investimento.

### Série uniforme: a parcela

Quando se paga um valor em **parcelas iguais**, a parcela anual (sistema *price*) é:

> **Parcela = V × i ÷ (1 − (1 + i)⁻ⁿ)**

É a mesma conta usada no **montador de frota** do FCapEx para o financiamento de equipamentos.

## Exemplo numérico

**1. Valor futuro.** Aplicando R$ 100.000 a 10% ao ano por 3 anos:

> VF = 100.000 × 1,10³ = 100.000 × 1,331 = **R$ 133.100,00**

**2. Valor presente.** Fazendo o caminho de volta, R$ 133.100 daqui a 3 anos, a 10% ao ano, valem hoje:

> VP = 133.100 ÷ 1,10³ = **R$ 100.000,00**

**3. Taxa equivalente.** Uma aplicação paga 1% ao mês. Em um ano:

> (1,01)¹² − 1 = **12,68% ao ano** (e não 12%, que seria a conta simples)

**4. Taxa nominal e real.** Uma taxa real de 10% ao ano com inflação de 4,5% corresponde a uma taxa nominal de:

> (1,10 × 1,045) − 1 = **14,95% ao ano** (e não 14,5%)

**5. Parcela.** Um financiamento de R$ 1.000.000 a 9% ao ano em 5 anos tem parcela anual de:

> 1.000.000 × 0,09 ÷ (1 − 1,09⁻⁵) = **R$ 257.092,46**

O total pago é 5 × 257.092,46 = **R$ 1.285.462,28**. Os R$ 285.462,28 a mais são os juros. Conferindo pelo caminho inverso: o valor presente das 5 parcelas, a 9%, é exatamente R$ 1.000.000.

## Exercícios

**1.** Quanto valem hoje R$ 500.000 que serão recebidos daqui a 4 anos, com taxa de desconto de 8% ao ano?

**2.** Qual é a taxa anual equivalente a 0,8% ao mês?

**3.** Uma taxa nominal de 16,6% ao ano, com inflação de 6% ao ano, equivale a qual taxa real?

**4.** Qual é a parcela anual de um financiamento de R$ 2.000.000, a 10% ao ano, em 4 anos?

**5.** E se o financiamento do exercício 4 fosse **sem juros**?

### Gabarito

1. VP = 500.000 ÷ 1,08⁴ = **R$ 367.514,93**.
2. (1,008)¹² − 1 = **10,03% ao ano**.
3. 1,166 ÷ 1,06 − 1 = **10,0% ao ano** (real).
4. 2.000.000 × 0,10 ÷ (1 − 1,10⁻⁴) = **R$ 630.941,61** por ano.
5. Sem juros, a parcela é o valor dividido pelo prazo: 2.000.000 ÷ 4 = **R$ 500.000,00**. (O FCapEx faz exatamente isso quando a taxa é zero.)

## Autoavaliação

1. R$ 100 hoje, comparados com R$ 100 daqui a um ano, valem:
   a) o mesmo b) mais hoje c) mais daqui a um ano d) depende da cor do dinheiro
2. Uma taxa de 2% ao mês equivale a:
   a) 24% ao ano b) menos de 24% ao ano c) mais de 24% ao ano d) 12% ao ano
3. A taxa real é:
   a) a nominal mais a inflação b) a nominal menos a inflação, exatamente c) o ganho acima da inflação, calculado por (1 + nominal) ÷ (1 + inflação) − 1 d) sempre igual à nominal
4. Descontar um fluxo futuro significa:
   a) dar um abatimento no preço b) trazê-lo a valor presente c) levá-lo ao futuro d) ignorar a inflação
5. Se a taxa é zero, a parcela de um financiamento de R$ 600.000 em 3 anos é:
   a) zero b) R$ 200.000 c) R$ 600.000 d) R$ 1.800.000

**Gabarito:** 1-b · 2-c (1,02¹² − 1 = 26,82%) · 3-c · 4-b · 5-b.

## Erros típicos

| Erro | Por que é um problema | Como evitar |
|---|---|---|
| Multiplicar a taxa mensal por 12 | Subestima: 1% ao mês é 12,68% ao ano, não 12% | Use sempre a conversão composta |
| Somar inflação e taxa real | Aproximação que erra o resultado, principalmente com inflação alta | Use (1 + nominal) = (1 + real) × (1 + inflação) |
| Misturar valores constantes com taxa nominal | Distorce o VPL | Defina se o estudo é em termos reais ou nominais e mantenha em tudo |
| Comparar taxas de períodos diferentes | Taxa mensal e taxa anual não são comparáveis diretamente | Converta para o mesmo período antes |

## No FCapEx

- A **taxa de desconto** do estudo é **real** ([capítulo 15](../manual/15-criar-o-estudo.md)).
- A **parcela** da frota usa a fórmula do exemplo 5 ([capítulo 13](../manual/13-montadores.md)).
- O VPL e a TIR (que usam essa matemática) são o assunto do [Módulo 7](07-matematica-financeira.md).

---

# 0B. Vocabulário de obras e suprimentos

*Para quem vem das finanças e vai trabalhar com orçamentos de obra.*

**Objetivos.** Ao terminar, você será capaz de:

- ler uma **PQ** e entender os termos que aparecem nela;
- distinguir **fornecimento** de **serviço** e **nacional** de **importado**;
- explicar a diferença entre **cotação orçamentária** e **cotação firme**;
- entender o que é uma **revisão** de orçamento.

## Conceitos

### Os documentos e a estrutura

| Termo | O que significa |
|---|---|
| **PQ (Planilha de Quantidades)** | A lista dos itens a serem orçados, com descrição, unidade e **quantidade**. É a "lista de compras" do projeto |
| **Quantitativo** | A quantidade de cada item (m³ de concreto, kg de aço, número de bombas) |
| **EAP (Estrutura Analítica do Projeto)** | A divisão hierárquica do projeto em partes menores (por área, disciplina ou entrega). O **WBS** em inglês |
| **Pacote** | Um conjunto de itens que são contratados ou comprados juntos (por exemplo, o "pacote de civil") |
| **Documento de origem** | O documento do qual o item veio (um desenho, uma especificação, uma planilha): permite **rastrear** de onde veio cada linha |
| **Área e subárea** | A classificação do item dentro da EAP |

### O preço e a contratação

| Termo | O que significa |
|---|---|
| **Preço unitário** | O preço de uma unidade do item (R$ por m³, por kg, por unidade) |
| **Cotação** | O preço pedido a um fornecedor ou executor |
| **Cotação orçamentária** | Valor **indicativo**, dado sem compromisso. Serve para estimar |
| **Cotação firme** | Proposta **formal**, com escopo e validade: o fornecedor se compromete |
| **Pedido de compra / contrato** | A compra **fechada**. O preço está definido |
| **CPU (Composição de Preços Unitários)** | Preço montado pela equipe a partir dos insumos (material, mão de obra, equipamento) e dos coeficientes |
| **BDI** | Percentual que cobre despesas indiretas e lucro do executor, aplicado sobre o custo direto |

### Tipo de trabalho e natureza (os códigos do FCapEx)

Cada linha do Mapa de Preços é classificada por **Tipo de Trabalho** e por **Natureza**. Essa classificação decide quais tributos incidem.

| Tipo de Trabalho | Código | Significa |
|---|:---:|---|
| **Fornecimento** | F | Compra de material ou equipamento |
| **Construção** | C | Serviço de construção civil |
| **Serviços** | S | Outros serviços |
| **Turn-key** | T | Contrato "chave na mão" (projeto, fornecimento e montagem juntos) |
| **Montagem** | M | Montagem eletromecânica |

C, S, T e M são tratados como **serviço** nos tributos. Já **F** é **fornecimento**.

| Natureza | Código | Significa |
|---|:---:|---|
| **Nacional** | N | Produzido ou executado no Brasil |
| **Importado** | I | Vindo do exterior (sujeito a câmbio e aos tributos de importação) |

### As versões

| Termo | O que significa |
|---|---|
| **Revisão** | Uma versão do orçamento. Cada vez que o orçamento é emitido, vira uma revisão congelada (Rev 0, Rev 1…) |
| **Emitir** | Congelar a versão atual como registro |
| **Mapa de Preços** | O nome do orçamento de CapEx no FCapEx: uma tabela com os itens da PQ e o custo calculado |

## Exemplo

Uma linha da PQ diz: *"Bomba centrífuga, 120 m³/h — 3 unidades"*. No Mapa de Preços, ela vira:

- **Descrição:** Bomba centrífuga, 120 m³/h
- **Quantidade:** 3 · **Unidade:** un
- **Preço unitário:** US$ 18.000 · **Moeda:** USD
- **Tipo de Trabalho:** F (fornecimento) · **Natureza:** I (importado)
- **Origem do preço:** Cotação firme (o fornecedor mandou proposta formal)
- **Documento de origem:** a folha de dados da bomba

Com esses campos, o sistema sabe converter o dólar, incluir o frete internacional, aplicar os tributos de fornecimento importado e classificar o preço como firme.

## Exercícios

**1.** Em uma PQ, a linha "Concreto fck 30 MPa, 1.200 m³": o que são os "1.200 m³"? Quantitativo, pacote ou cotação?

**2.** Qual é o Tipo de Trabalho e a Natureza de "montagem das tubulações, executada no Brasil por empresa nacional"?

**3.** Um fornecedor enviou um e-mail dizendo "para esse item, algo em torno de R$ 80 mil". É cotação firme ou orçamentária?

**4.** Por que o orçamento tem **revisões**, em vez de só ser editado?

**5.** O que o "documento de origem" permite fazer?

### Gabarito

1. **Quantitativo.** Os 1.200 m³ são a quantidade do item. A descrição junto com a quantidade formam uma linha da PQ. (Pacote seria o conjunto de itens contratados juntos; cotação, o preço pedido ao fornecedor.)
2. **Tipo M (montagem)**, **Natureza N (nacional)**. Por ser montagem, é tratada como serviço nos tributos.
3. **Orçamentária.** "Algo em torno de" é um valor indicativo, sem escopo nem compromisso. Cotação firme é uma proposta formal.
4. Para **preservar o histórico**: cada revisão emitida é um registro do que foi orçado em determinada data. Permite comparar versões, explicar variações e saber qual número foi apresentado ao cliente.
5. **Rastrear a origem** de cada linha: quando alguém pergunta "de onde veio esse número?", o documento mostra a fonte (desenho, especificação, planilha).

## Autoavaliação

1. A "lista de itens com quantidades" de um projeto é:
   a) a EAP b) a PQ c) o BDI d) a CPU
2. Uma cotação firme se distingue da orçamentária porque:
   a) é mais barata b) tem escopo e validade e compromete o fornecedor c) é sempre em dólar d) vem de um histórico
3. "T", no Tipo de Trabalho, significa:
   a) Tributo b) Tempo c) Turn-key d) Transporte
4. Para os tributos, a Montagem (M) é tratada como:
   a) fornecimento b) serviço c) importação d) isenta
5. Uma revisão emitida é:
   a) editável a qualquer momento b) uma versão congelada do orçamento c) uma cotação d) um tipo de BDI

**Gabarito:** 1-b · 2-b · 3-c · 4-b · 5-b.

## Erros típicos

| Erro | Por que é um problema | Como evitar |
|---|---|---|
| Tratar cotação orçamentária como firme | Superestima a certeza do orçamento | Só chame de firme a proposta formal com escopo e validade |
| Classificar errado fornecimento × serviço | Aplica tributos errados | Revise a classificação antes de calcular |
| Esquecer a natureza (N/I) | Perde câmbio, frete internacional e tributos de importação | Preencha sempre; a coluna Check avisa quando falta |
| Editar uma revisão emitida | Destrói o registro | Faça as mudanças na revisão em aberto |

## No FCapEx

- A classificação F/C/S/T/M e N/I: [capítulo 9](../manual/09-do-preco-ao-total-geral.md).
- Importar a PQ: [capítulo 6](../manual/06-biblioteca-e-importacao.md).
- Revisões: [capítulo 11](../manual/11-revisoes-comparacao-e-saidas.md).
- Origem do preço e maturidade: [Módulo 1](01-estimativa-e-maturidade.md).
