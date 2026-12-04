# 5. Padrões da empresa e parâmetros do projeto

**Para que serve:** cadastrar as "regras de cálculo" que o orçamento usa: **câmbio** das moedas, **tributos**, **fretes** e **BDI**. É o que transforma o preço de tabela de cada item no custo total.
**Quem faz:** o **Administrador** cuida dos **Padrões da empresa**. O **Administrador** e o **Orçamentista** ajustam os parâmetros **de cada projeto**.
**Quanto tempo leva:** 15 a 30 minutos na primeira vez; depois, só atualizações.
**Antes de começar:** ter a empresa criada. Ter à mão as alíquotas de tributos que a empresa usa, o câmbio do dia e a composição do BDI. Se tiver dúvida sobre o que é cada um, veja o [Módulo 3 do curso](../curso/03-do-preco-ao-custo-total.md).
**Depois deste capítulo:** a empresa tem o seu modelo de parâmetros, e cada projeto tem a sua cópia pronta para uso nos Mapas de Preços.

---

## 1. Dois níveis: o padrão da empresa e o do projeto

Os parâmetros existem em **dois lugares**, e entender a diferença evita confusão:

| | **Padrão da empresa** | **Parâmetros do projeto** |
|---|---|---|
| **É o quê** | O **modelo**: o ponto de partida | Os valores que **de fato** calculam os Mapas daquele projeto |
| **Onde fica** | Em **Projetos**, botão **Padrões da empresa** | Dentro do projeto, abas **BDI** e **Parâmetros** |
| **Quem altera** | Só o **Administrador** | **Administrador** e **Orçamentista** |
| **Quando é usado** | **Todo projeto novo** nasce com uma **cópia** destes valores | Em todos os cálculos dos Mapas, OpEx e estudos do projeto |
| **Mudou aqui, e agora?** | **Não altera** projetos que já existem | Vale só para **este projeto** |

Por que assim? Porque um orçamento precisa ser **reprodutível**: se o dólar do padrão da empresa mudar amanhã, o orçamento que você apresentou ao cliente ontem **não pode mudar sozinho**. Cada projeto guarda os seus próprios valores, e você decide quando atualizá-los.

> **Regra prática:** acerte o **padrão da empresa** uma vez, no começo. Depois, trabalhe nos parâmetros de **cada projeto**.

---

## 2. Os Padrões da empresa

1. Em **Projetos**, clique em **Padrões da empresa** (só aparece para o Administrador).

   ![Padrões da empresa](img/05-01-padroes.png)

2. A tela tem duas abas: **Parâmetros** (moedas, tributos e fretes) e **BDI**.

Quem não é Administrador pode **consultar** os parâmetros do projeto, mas vê o aviso de que só o Administrador altera os padrões.

---

## 3. Moedas e câmbio

![Moedas e câmbio](img/05-02-moedas.png)

O câmbio é o **valor de 1 unidade da moeda em reais** (R$). Toda nova empresa começa com três moedas:

| Código | Moeda | Câmbio inicial (R$) |
|---|---|---:|
| **BRL** | Real | 1,00 (fixo: não se altera nem se exclui) |
| **USD** | Dólar | 5,20 |
| **EUR** | Euro | 6,00 |

> Os valores iniciais são só um ponto de partida: **atualize o câmbio** para a data do seu orçamento.

**Alterar o câmbio:** edite o número na coluna **Câmbio (R$)** e saia do campo; o sistema grava sozinho.

**Adicionar uma moeda:** preencha **Código (3 letras maiúsculas, ex.: GBP)**, **Nome**, **Símbolo** (ex.: £) e **Câmbio**, e clique em **Adicionar moeda**. Se o código já existir, o sistema avisa para alterar o câmbio na tabela.

> ⚠️ **Moeda sem câmbio deixa a linha com erro.** Se um item usa uma moeda cujo câmbio está em branco, a coluna **Check** do Mapa mostra **Erro** e a linha não entra nos totais. Veja o capítulo [9](09-do-preco-ao-total-geral.md).

**Excluir:** o botão **Excluir** da linha (menos o **BRL**) retira a moeda.

---

## 4. Tributos

![Tributos](img/05-03-tributos.png)

Cada tributo tem um **nome**, uma **alíquota** e quatro caixas que dizem **onde ele se aplica**:

| Caixa | Quando o tributo se aplica |
|---|---|
| **Fornecimento** | à linha cujo **Tipo de Trabalho** é F (fornecimento) |
| **Serviço** | às linhas de serviço: C (construção), S (serviços), T (turn-key) ou M (montagem) |
| **Nacional** | à linha cuja **Natureza** é N (nacional) |
| **Importado** | à linha cuja **Natureza** é I (importado) |

O tributo se aplica a uma linha quando **as duas condições** são verdadeiras: o tipo bate **e** a natureza bate. Por exemplo, o **ISS** vem marcado em *Serviço* e *Nacional/Importado*, então incide sobre serviços, mas não sobre fornecimento.

### Os tributos que vêm prontos

| Tributo | Alíquota inicial | Aplica-se a |
|---|---:|---|
| II | 0,00% | fornecimento · importado |
| IPI | 0,00% | fornecimento · nacional e importado |
| PIS | 1,65% | fornecimento e serviço · nacional e importado |
| COFINS | 7,60% | fornecimento e serviço · nacional e importado |
| ICMS | 0,00% | fornecimento · nacional e importado |
| ISS | 5,00% | serviço · nacional e importado |
| IRRF | 15,00% | serviço · importado |

> ⚠️ **Preencha as alíquotas com a sua realidade.** Os valores iniciais de II, IPI e ICMS são zero de propósito, porque dependem do item, do estado e do regime tributário da empresa. As demais alíquotas são um ponto de partida comum, e **não substituem a orientação do seu contador ou tributarista**.

**Alterar:** edite a **Alíquota (%)** (de 0 a menos de 100) ou marque e desmarque as caixas. Cada mudança é gravada na hora.

**Criar um tributo novo** (por exemplo, CSLL, INSS ou uma taxa municipal): em **Novo tributo**, digite o **Nome**, a **Alíquota (%)**, marque onde se aplica e clique em **Adicionar tributo**. Ele passa a valer no cálculo igual aos demais e vira uma coluna disponível na grade.

**Excluir:** o tributo sai do cálculo de **todos** os Mapas do projeto (ou da empresa, no padrão). O sistema pede confirmação.

### Como o tributo entra no cálculo ("por dentro")

Os tributos do FCapEx são calculados **por dentro**: a alíquota incide sobre o preço **já com** o tributo. Isso muda o resultado em relação à conta "de fora".

> **Exemplo.** Uma linha de fornecimento nacional tem **base de R$ 100.000,00** (preço + BDI + fretes). Estão ligados PIS (1,65%) e COFINS (7,60%), somando **9,25%**.
>
> - Preço com tributos (parcial) = 100.000 ÷ (1 − 0,0925) = **R$ 110.192,84**
> - PIS = 110.192,84 × 1,65% = **R$ 1.818,18**
> - COFINS = 110.192,84 × 7,60% = **R$ 8.374,66**
> - Total de tributos = **R$ 10.192,84**
>
> Se a conta fosse "de fora" (100.000 × 9,25%), os tributos seriam R$ 9.250,00: **R$ 942,84 a menos**. Por isso o FCapEx faz por dentro: assim, descontando os tributos do preço final, sobra exatamente a base.

> A soma das alíquotas **ligadas** em uma linha precisa ser **menor que 100%**. Se chegar a 100% ou mais, a linha fica com erro e o sistema orienta a desligar algum tributo. Na grade, cada linha pode **ligar ou desligar** cada tributo individualmente; a regra da tabela só define como ele **começa**.

---

## 5. Fretes

![Fretes](img/05-04-fretes.png)

Há duas listas: **Fretes nacionais** (com **Estado/UF**) e **Fretes internacionais** (com **País de origem**). Cada frete pode ser escolhido nas linhas do Mapa, nas colunas **Frete nacional** e **Frete internacional**.

Cada frete tem um **critério**:

| Critério | Como calcula | Quando usar |
|---|---|---|
| **Valor por linha** | Um valor fixo **por linha**, independente da quantidade (nos internacionais, na moeda escolhida, convertido pelo câmbio) | Frete cotado como valor fechado, por carga |
| **% do valor líquido** | Um percentual sobre **quantidade × preço × câmbio** | Frete que acompanha o valor do material |

O frete **soma à base**, **antes** dos tributos (veja a fórmula completa no capítulo [9](09-do-preco-ao-total-geral.md)).

**Criar:** em **Novo frete nacional/internacional**, preencha **Nome** (ex.: *Rodoviário SP → MG*), **UF** ou **País**, **Critério** e **Valor**, e clique para adicionar. **Alterar** o critério zera o valor: informe o novo valor depois.

> ⚠️ **Frete internacional em moeda sem câmbio** também deixa a linha com erro: cadastre o câmbio da moeda do frete.

---

## 6. BDI

BDI é o percentual que cobre as despesas indiretas e o lucro do executor, aplicado sobre o valor líquido da linha. No FCapEx você cadastra **composições** de BDI e escolhe uma delas em cada linha do Mapa (coluna **BDI**).

Os **tributos não entram aqui**: eles são calculados à parte, linha a linha ([seção 4](#4-tributos)).

### A composição

| Sigla | Parcela | Observação |
|:---:|---|---|
| **AC** | Administração central | |
| **S** | Seguros | |
| **G** | Garantias | |
| **R** | Riscos | |
| **+** | Parcelas personalizadas | Você cria quantas quiser (ex.: Mobilização) |
| **DF** | Despesas financeiras | Multiplica a soma anterior |
| **L** | Lucro | Multiplica por último |

A fórmula do BDI final:

> **BDI = (1 + AC + S + G + R + parcelas personalizadas) × (1 + DF) × (1 + L) − 1**

### Como criar

1. Na aba **BDI** (do projeto ou dos Padrões), clique em **Novo BDI**.
2. Dê um **nome** (ex.: *BDI Obras Civis*) e preencha os percentuais (em %, ex.: `3,00`).

   ![Cartão de BDI](img/05-05-bdi.png)

3. O cartão mostra o **BDI final** em tempo real e um **exemplo** (*"valor líquido de R$ 100.000,00 → R$ 114.449,31 com BDI"*).
4. Clique em **Criar BDI**.

> **O exemplo da imagem:** AC 3,00% + S 0,80% + G 0,50% + R 1,00% = 5,30%. Então (1 + 0,053) × (1 + 0,012) × (1 + 0,074) − 1 = **14,45%**. Sobre R$ 100.000,00 de valor líquido, o BDI soma R$ 14.449,31.

Cada percentual deve estar **entre 0 e 99,99%**. Você pode **Duplicar** um BDI (para criar variações, como um BDI para serviços e outro para fornecimento) e **Excluir** (as linhas que o usavam ficam sem BDI, mostradas como *"-"*; **revisões já emitidas não mudam**). No rodapé de cada cartão o sistema diz em quantas linhas de Mapa em edição aquele BDI está sendo usado.

---

## 7. Copiar de outro projeto

Para não redigitar tudo a cada projeto novo, use **Copiar de outro projeto…**. O botão aparece na Visão geral do projeto e no topo das abas **BDI**, **Parâmetros** e **Maturidade**.

![Copiar de outro projeto](img/05-07-copiar.png)

1. Em **Copiar de**, escolha a origem: **outro projeto** da empresa ou o **Padrão da empresa**.
2. Em **O que copiar**, marque as partes: **Moedas e câmbio**, **Tributos**, **Fretes**, **BDIs** e/ou **Fase e classe AACE** (esta última só vem de outro projeto).
3. Clique em **Copiar**. O sistema avisa *"Dados copiados. Agora são só deste projeto: edite o que quiser."*

Regras da cópia:

- É uma **cópia**, sem vínculo: depois de copiar, mudar em um projeto **não altera o outro**.
- Itens com o **mesmo nome** são **atualizados**; os que não existem são **criados**; **nada é apagado**.

> **Dica de rotina:** quando o dólar ou uma alíquota mudar, atualize primeiro o **Padrão da empresa** e depois use **Copiar → Padrão da empresa** nos projetos em que você quer aplicar a mudança. Os demais seguem com os valores antigos, sem surpresas.

---

## O que observar

- **Câmbio e alíquotas valem para o projeto inteiro**: ao mudar no projeto, **todos os Mapas** dele são recalculados. Reveja os totais depois.
- **Revisões emitidas não mudam.** Uma revisão já emitida guarda os cálculos da época ([capítulo 11](11-revisoes-comparacao-e-saidas.md)).
- **A data do câmbio é responsabilidade sua.** O FCapEx não busca cotações: registre no seu controle em que data o câmbio foi definido.
- **Tributos e BDI pesam muito no total.** Por isso vale revisá-los com o tributarista e com o financeiro antes de emitir o primeiro orçamento.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| Linhas com **Erro** no Check, falando de moeda | A moeda da linha (ou do frete) está sem câmbio | Cadastre o câmbio em **Moedas e câmbio** |
| Linha com erro de **alíquota** | A soma dos tributos ligados é 100% ou mais | Desligue algum tributo nessa linha, ou corrija as alíquotas |
| Não consigo editar os parâmetros | Seu papel é de consulta (ou é o Padrão da empresa e você não é Administrador) | Veja o [capítulo 3](03-equipe-e-permissoes.md) |
| Mudei o Padrão da empresa e o projeto não mudou | É assim: o padrão só vale para projetos **novos** | Use **Copiar de outro projeto… → Padrão da empresa** no projeto |
| *"Dê um nome ao BDI."* ou *"percentual inválido"* | Falta nome ou há percentual fora de 0 a 99,99% | Preencha o nome e corrija o percentual |
| *"A moeda XYZ já está cadastrada"* | Código repetido | Altere o câmbio na tabela, em vez de adicionar |

## Veja também

- Capítulo anterior: [4. Clientes e projetos](04-clientes-e-projetos.md). Próximo: [6. Biblioteca e importação da PQ](06-biblioteca-e-importacao.md).
- Como esses parâmetros viram o preço final de uma linha: capítulo [9. Do preço unitário ao total geral](09-do-preco-ao-total-geral.md).
- No curso: [Módulo 3. Do preço ao custo total](../curso/03-do-preco-ao-custo-total.md).
