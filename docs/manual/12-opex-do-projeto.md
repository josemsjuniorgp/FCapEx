# 12. OpEx do projeto

**Para que serve:** registrar quanto custa **operar** o ativo depois que a obra termina (pessoal, energia, manutenção, insumos, fretes, administração), em **orçamentos de OpEx** que os estudos de viabilidade escolhem e usam.
**Quem faz:** **Administrador** e **Orçamentista** criam, editam, renomeiam e excluem orçamentos de OpEx. **Gerência** e **Somente leitura** veem tudo, mas não alteram.
**Quanto tempo leva:** 30 minutos.
**Antes de começar:** ter o projeto criado ([capítulo 4](04-clientes-e-projetos.md)) e, se houver custo em dólar ou outra moeda, o câmbio cadastrado em **Parâmetros** ([capítulo 5](05-padroes-e-parametros.md)).
**Depois deste capítulo:** você sabe montar um orçamento de OpEx na grade, separar custo **fixo** de **variável**, classificar cada linha por **grupo de custo** e **área**, ler o **custo por tonelada** e escolher quais orçamentos entram em cada estudo.

> O exemplo continua sendo a **Planta de Britagem**, agora com a operação: produção de **1.200.000 toneladas por ano** e dólar a **R$ 5,20**. Os números foram conferidos por teste automático.

---

## 1. O que é um orçamento de OpEx

O **CapEx** é o que se gasta para **construir** (os Mapas de Preços). O **OpEx** é o que se gasta todo ano para **operar**. No FCapEx o OpEx tem a mesma lógica do CapEx: você monta **orçamentos** no projeto e, depois, cada **estudo** do Modelo de Negócio **escolhe** quais deles usar.

| | CapEx | OpEx |
|---|---|---|
| Onde se monta | Aba **CapEx** do projeto (Mapas de Preços) | Aba **OpEx** do projeto (orçamentos de OpEx) |
| Unidade de trabalho | Itens da PQ, com quantidade e preço | Linhas de custo **por ano** |
| Quem usa | Estudos escolhem os Mapas | Estudos escolhem os orçamentos de OpEx |

Um projeto pode ter **vários orçamentos de OpEx**. É útil separar por assunto: um para a operação em geral, um para a mão de obra, outro para a frota. Assim cada estudo combina só o que faz sentido para a alternativa que ele representa.

Na **Visão geral** do projeto, a linha *OpEx — custos de operação* mostra quantos orçamentos existem.

---

## 2. A aba OpEx e os quatro tipos de orçamento

Abra o projeto e clique na aba **OpEx**. Sem nenhum orçamento, a tela está vazia:

![Aba OpEx vazia](img/12-01-aba-opex-vazia.png)

O botão **Novo orçamento de OpEx ▾** oferece quatro caminhos:

![Menu de novo orçamento de OpEx](img/12-02-menu-novo-orcamento.png)

| Opção | Para que serve | Onde está explicado |
|---|---|---|
| **Em branco** | Grade livre, linha a linha | Este capítulo |
| **Mão de obra** *(montador)* | Cargos, turnos, encargos e efetivo | [Capítulo 13](13-montadores.md) |
| **Frota e equipamentos** *(montador)* | Ativo, locação, manutenção e diesel | [Capítulo 13](13-montadores.md) |
| **Energia elétrica** *(montador)* | Potência, fator de demanda e consumo em MWh | [Capítulo 13](13-montadores.md) |

Um **montador** é uma tela que calcula o custo a partir de dados técnicos (quantas pessoas, quantos equipamentos, quantos kW) e **gera as linhas** do orçamento sozinha. O orçamento **em branco** é o que você preenche à mão.

### Criar um orçamento em branco

1. Clique em **Novo orçamento de OpEx ▾** e escolha **Em branco**.
2. Digite o nome (o sistema sugere *OpEx base*):

![Janela de novo orçamento de OpEx](img/12-03-novo-orcamento.png)

3. Clique em **Criar orçamento**. A grade abre vazia.

---

## 3. A grade de OpEx

Cada linha é um custo que **se repete todo ano**. Clique em **Inserir linha** e preencha. No exemplo, o orçamento **OpEx base da planta** tem cinco linhas:

![Grade do orçamento OpEx base da planta](img/12-04-grade-opex.png)

| Coluna | O que colocar |
|---|---|
| **Nº** | Numeração automática |
| **Item** | Código opcional (texto livre) |
| **Descrição do custo** | O que é o custo |
| **Grupo de custo** | Classificação para o quadro de custo por tonelada ([seção 5](#5-grupo-de-custo-e-área)) |
| **Área** | Área do processo onde o custo acontece ([seção 5](#5-grupo-de-custo-e-área)) |
| **Fixo / Variável** | Como o custo reage ao volume produzido ([seção 4](#4-custo-fixo-e-custo-variável)) |
| **Unid** | Unidade da quantidade (ano, t, jogo, MWh…), só para leitura |
| **Quantidade por ano** | Quanto se consome por ano |
| **Preço unit.** | Preço de cada unidade |
| **Moeda** | Moedas cadastradas em **Parâmetros** |
| **Ano inicial / Ano final** | Período em que o custo existe ([seção 4](#4-custo-fixo-e-custo-variável)) |
| **Reajuste real a.a.** | Quanto o preço sobe **acima da inflação** por ano |
| **Origem do preço** | Fonte do preço (cotação, histórico…). **Só documenta**: não altera o cálculo; aparece no Excel do estudo |
| **Custo anual base (R$)** | Resultado da linha: **quantidade × preço × câmbio** |

O valor da última coluna é o **ano cheio, sem rampa de partida e sem reajuste**. É a conta mais simples possível, para você conferir a linha. O ano a ano, com rampa e reajuste, aparece nos **Resultados** do estudo.

No exemplo:

| Linha | Conta | Custo anual base |
|---|---|---:|
| Revestimentos do britador (importados) | 40 jogos × US$ 9.000 × 5,20 | R$ 1.872.000,00 |
| Materiais de manutenção | 1 × R$ 900.000 | R$ 900.000,00 |
| Contrato de manutenção eletromecânica | 1 × R$ 600.000 | R$ 600.000,00 |
| Frete rodoviário até o porto | 1.200.000 t × R$ 4,50 | R$ 5.400.000,00 |
| Administração do site (SG&A) | 1 × R$ 1.500.000 | R$ 1.500.000,00 |
| **Total** | | **R$ 10.272.000,00** |

A linha de rodapé resume: *Fixo R$ 3.000.000,00 · Variável R$ 7.272.000,00*.

### Trabalhando na grade

- **Gravar:** o valor é gravado ao **sair do campo** ou ao apertar **Enter**. **Esc** desfaz o que você digitou naquele campo.
- **Onde inserir:** clique numa linha e use **Inserir linha**; a nova linha entra **depois** dela. Sem linha escolhida, entra no fim.
- **Títulos:** com uma linha escolhida, **Virar título** a transforma em um cabeçalho de grupo (por exemplo, *PESSOAL*, *ENERGIA*). Títulos não têm valor. **Virar linha** desfaz.
- **Excluir:** o botão **Excluir** de cada linha pede confirmação (*Excluir esta linha?*). Aqui **não há desfazer**.

### A ficha da linha: todos os campos numa janela

A grade de OpEx é larga e rola para o lado. A **ficha da linha** reúne **todos os campos daquela linha numa janela só**.

**Como abrir**

- Dê **dois cliques** na linha, em qualquer parte que não seja um campo de digitação; ou
- clique no **número da linha** (coluna **Nº**), que funciona como um link.

![Ficha da linha de OpEx, com um campo alterado](img/12-09-ficha-da-linha-opex.png)

**O que aparece**

- Os campos ficam em quatro grupos: **Identificação** (item, descrição, grupo de custo e área), **Valor** (fixo ou variável, unidade, quantidade, preço e moeda), **Período e reajuste** e **Cotação** (origem do preço).
- O grupo **Resultado** mostra o **custo anual base** e se recalcula **enquanto você digita**, sem gravar nada ainda. O aviso de problema da linha, se houver, aparece ali também.
- Em **Ano inicial** e **Ano final**, o texto cinza mostra o que vale quando o campo fica vazio (início e fim do estudo).
- Numa **linha de título**, só **Item** e **Descrição** podem ser preenchidos.

**Como salvar**

- O botão **Salvar** só habilita quando há mudança. Perto dele, o contador mostra quantos campos foram alterados (*1 campo alterado*, *4 campos alterados*). Se você voltar o campo ao valor original, ele volta a dizer *Nenhuma alteração*.
- **Salvar** grava todas as mudanças de uma vez e fecha a janela.
- **Cancelar** com mudanças pergunta *Descartar as alterações desta linha?*; sem mudanças, apenas fecha.
- Se você só pode ver o orçamento (sem permissão de edição), a ficha abre **somente para leitura**, com o botão **Fechar**.
- Nas linhas geradas por um montador, o grupo de custo e a área vêm dele e aparecem bloqueados.

A mesma ficha vale para as linhas de **OpEx adicional**, **Receitas** e **Economias** dos estudos.

### Quando a linha tem problema

Uma linha com problema **não conta no total** e mostra um aviso amarelo na última coluna:

| Aviso | Causa | Como resolver |
|---|---|---|
| *Falta quantidade ou preço* | Quantidade ou preço em branco | Preencha os dois (zero é um valor válido) |
| *Moeda USD sem câmbio* | A moeda não tem câmbio cadastrado | Cadastre o câmbio em **Parâmetros** ([capítulo 5](05-padroes-e-parametros.md)) |
| *Ano final antes do inicial* | Os anos estão invertidos | Corrija um dos dois |

---

## 4. Custo fixo e custo variável

A coluna **Fixo / Variável** é a decisão mais importante da grade, porque o estudo trata os dois de formas diferentes:

| | **Fixo** | **Variável** |
|---|---|---|
| Reage ao volume produzido? | **Não** | **Sim** |
| Acompanha a **rampa de partida**? | Não: vale o valor cheio desde o 1º ano de operação | **Sim**: nos primeiros anos, é multiplicado pela fração da rampa ([capítulo 15](15-criar-o-estudo.md)) |
| Acompanha o **volume** dos cenários de risco? | Não | **Sim** ([capítulo 18](18-risco-e-cenarios.md)) |
| Exemplos | Pessoal, contratos, seguros, administração | Energia, peças de desgaste, diesel, frete, insumos |

Exemplo com a rampa de partida em **50%** no 1º ano de operação: o **frete** (variável) cai de R$ 5.400.000 para **R$ 2.700.000**, porque só se transporta metade da produção. Os **materiais de manutenção** (fixos) continuam em **R$ 900.000**: a planta precisa deles com ou sem produção plena.

> **Na dúvida, pergunte: "se a planta produzisse metade, esse custo cairia à metade?"** Se sim, é variável. Se ficaria igual, é fixo. Mão de obra costuma ser fixa no curto prazo (a equipe de turno existe de qualquer jeito).

### Ano inicial, ano final e reajuste

- **Ano inicial** e **Ano final** contam **desde o ano 1 do projeto**, **incluindo os anos de obra**. Num projeto com 2 anos de obra, o 1º ano de operação é o **ano 3**. Uma linha com *Ano inicial 4* e *Ano final 5* só existe no 2º e no 3º ano de operação.
- **Vazios** significam **toda a operação do estudo que usar o orçamento**. É o que você quer na maioria das linhas.
- **Reajuste real a.a.** faz o preço crescer acima da inflação, a partir do ano inicial da linha. Com 2% ao ano, uma linha de R$ 1.000.000 vale R$ 1.000.000 no 1º ano de operação e **R$ 1.040.400** no 3º ano de operação (1.000.000 × 1,02²). Os valores são sempre em **termos reais** (moeda de hoje).

---

## 5. Grupo de custo e área

**Grupo de custo** e **Área** não mudam o valor da linha. Servem para **organizar** o custo e montar o **quadro de custo por tonelada** dos Resultados ([seção 6](#6-o-custo-por-tonelada)).

Os dois campos aceitam texto livre e oferecem **sugestões**. Os grupos sugeridos, na ordem em que aparecem no quadro:

| Parte do custo | Grupos |
|---|---|
| **Custo industrial** (dentro do portão da planta) | Matérias-primas · Combustíveis e energia térmica · Energia elétrica · Diesel (equipamentos móveis) · Peças de desgaste · Materiais de produção · Transporte por terceiros · Mão de obra própria · Mão de obra terceirizada · Locação de equipamentos · Contratos de manutenção · Materiais de manutenção |
| **Até o destino** (depois do portão) | **Frete e logística** · **Portos e terminais** · **SG&A / overhead** |

Áreas sugeridas: *Carga e transporte*, *Britagem e preparação*, *Processo principal*, *Expedição e logística*, *Utilidades e apoio* e *Administração*. Você pode usar nomes seus; o campo passa a sugerir também os que você já digitou.

> **Escreva sempre do mesmo jeito.** O sistema ignora diferença de maiúsculas e de espaços nas pontas (*Energia elétrica* e *energia elétrica* são o mesmo grupo), mas *Energia* e *Energia elétrica* são grupos **diferentes**. Prefira escolher na lista de sugestões.

Linhas **sem grupo** entram no quadro em *Sem grupo*, e o quadro avisa quanto dinheiro está ali. Linhas **sem área** ficam em *Sem área*.

---

## 6. O custo por tonelada

No estudo, em **Resultados**, o quadro **Custo por t** reúne **todas as linhas de OpEx do estudo** (orçamentos escolhidos mais o OpEx adicional) por grupo e por área, em **ano cheio**. Para ver o custo **por tonelada**, informe a **Produção de referência** (aqui, 1.200.000 t por ano). A unidade é editável (t, m³, un…). A produção fica salva no estudo.

![Quadro de custo por tonelada](img/12-07-quadro-de-custo.png)

O quadro responde a duas perguntas diferentes:

| Indicador | O que inclui | No exemplo |
|---|---|---|
| **Custo industrial** | Tudo que é custo da planta: variável + fixo, **sem** os grupos "até o destino" | R$ 10.956.232 por ano = **R$ 9,13/t** |
| **Custo até o destino** | O industrial **mais** frete e logística, portos e terminais e SG&A | R$ 17.856.232 por ano = **R$ 14,88/t** |
| **Custo fixo** (parte do industrial) | Fixo ÷ industrial | **62,5%** (R$ 6,84 mi) |
| **Custo variável** (parte do industrial) | Variável ÷ industrial | **37,5%** (R$ 4,11 mi) |

O **custo industrial** serve para comparar a **planta** com outra planta. O **custo até o destino** serve para comparar o **produto entregue** com o preço de venda ou com o concorrente.

A coluna **Origem** diz de onde vem cada grupo: *montador de energia*, *montador de frota*, *montador de mão de obra*, ou *N linhas* quando vem de linhas digitadas.

Logo abaixo, **Por área do processo** reparte o custo industrial pelas áreas:

![Custo por área do processo](img/12-08-quadro-por-area.png)

A soma das áreas é o **custo industrial**. Frete, portos e SG&A **não** entram aqui, porque não pertencem a uma área da planta.

> **Os números deste quadro são de ano cheio**, sem rampa, sem reajuste e sem as paradas de manutenção tratadas como despesa. Eles servem para entender a **estrutura** do custo. O custo de cada ano, com tudo aplicado, está no fluxo de caixa ([capítulo 17](17-resultados.md)).

---

## 7. Escolher os orçamentos no estudo

Cada estudo tem uma aba **OpEx**. Ali você **marca** os orçamentos do projeto que formam o OpEx **daquela alternativa**:

![Escolha dos orçamentos de OpEx no estudo](img/12-06-estudo-escolher-orcamentos.png)

A tabela mostra, para cada orçamento, o número de linhas e o **valor de ano cheio**. No exemplo, os quatro orçamentos (R$ 10.272.000, R$ 2.745.600, R$ 3.858.752 e R$ 979.880) somam **R$ 17.856.232 por ano**.

Regras para não ser surpreendido:

- **Ao criar o estudo**, ele já **marca todos** os orçamentos que existem **naquele momento**.
- Orçamentos criados **depois** do estudo **não** são marcados sozinhos. Abra o estudo e marque.
- **Desmarcar** tira o orçamento do cálculo daquele estudo, sem apagá-lo. Outros estudos continuam usando.
- **Excluir** um orçamento na aba OpEx do projeto o tira de **todos** os estudos que o usavam. O sistema avisa antes.
- Logo abaixo, o **OpEx adicional deste estudo** é uma grade igual à deste capítulo, para custos que valem **só para essa alternativa**. Ele soma-se aos orçamentos marcados.

Os detalhes do estudo estão nos [capítulos 15 e 16](16-capex-receitas-e-opex-do-estudo.md).

---

## 8. Renomear e excluir

Cada orçamento aparece como um cartão na aba OpEx, com o custo por ano e a divisão entre fixo e variável:

![Cartão de um orçamento de OpEx](img/12-05-cartao-opex.png)

- **Abrir** mostra a grade (ou a tela do montador).
- **Renomear** muda só o nome. Os estudos continuam ligados ao orçamento.
- **Excluir** apaga o orçamento e todas as linhas dele. A confirmação lembra que os estudos que o usam deixam de contar esse OpEx. **Não há como recuperar.**

---

## O que observar

- **O OpEx é por ano, em termos reais.** Não coloque inflação na linha; use o **reajuste real** só quando o preço deve subir **acima** dela.
- **Fixo × variável decide o resultado em cenários de volume e de rampa.** Classifique com critério.
- **Linha com aviso não entra no total.** Olhe a última coluna antes de concluir.
- **Grupo e área não mudam o valor**, mas sem eles o quadro de custo por tonelada fica sem sentido.
- **Linha em moeda estrangeira depende do câmbio de hoje** em **Parâmetros**.
- **Estudo novo marca os orçamentos que já existem; orçamento novo não se marca sozinho.**
- **Excluir orçamento afeta todos os estudos que o usam.**

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| O custo da linha ficou em branco e há um aviso amarelo | Falta quantidade ou preço, moeda sem câmbio ou anos invertidos | Leia o aviso e corrija o campo indicado |
| O estudo não mostra o orçamento que acabei de criar | O orçamento foi criado depois do estudo | Abra o estudo, aba **OpEx**, e marque o orçamento |
| O OpEx do estudo está maior que o esperado | Há mais de um orçamento marcado, ou OpEx adicional somando | Confira a tabela da aba **OpEx** do estudo |
| O quadro de custo mostra *Sem grupo* | Há linhas sem grupo de custo | Escolha o grupo nas linhas (campo **Grupo de custo**) |
| Custo por tonelada mostra "—" | A produção de referência está vazia | Informe a produção em **Resultados** |
| O frete e o SG&A não aparecem no custo por área | São custos "até o destino" | É o esperado: eles só entram no **custo até o destino** |
| Os botões **Novo orçamento**, **Inserir linha** e **Excluir** não aparecem | Seu papel é Gerência ou Somente leitura | Peça a um Administrador ou Orçamentista |

## Veja também

- Capítulo anterior: [11. Revisões, comparação e saídas](11-revisoes-comparacao-e-saidas.md). Próximo: [13. Os montadores](13-montadores.md).
- No curso: [Módulo 5. Custos operacionais (OpEx)](../curso/05-custos-operacionais.md) (fixo × variável, custo por tonelada, como pensar cada grupo de custo).
