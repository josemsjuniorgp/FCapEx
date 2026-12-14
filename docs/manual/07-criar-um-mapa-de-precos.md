# 7. Criar um Mapa de Preços

**Para que serve:** criar o orçamento de CapEx do projeto: a tabela (o **Mapa de Preços**) onde você coloca preço, moeda, tipo de trabalho e tudo o que leva do item da PQ ao **Total geral**.
**Quem faz:** **Administrador** e **Orçamentista**. **Gerência** e **Somente leitura** abrem e consultam os Mapas, sem criar, renomear nem excluir.
**Quanto tempo leva:** 5 minutos.
**Antes de começar:** ter o projeto criado ([capítulo 4](04-clientes-e-projetos.md)) e, de preferência, câmbio, tributos, fretes e BDI do projeto revisados ([capítulo 5](05-padroes-e-parametros.md)). Ter a PQ na Biblioteca ajuda, mas não é obrigatório para criar o Mapa ([capítulo 6](06-biblioteca-e-importacao.md)).
**Depois deste capítulo:** você tem um Mapa criado na **Rev 0**, escolhe as colunas que ele terá e sabe o que cada botão do cabeçalho faz.

---

## 1. O que é um Mapa de Preços

O **Mapa de Preços** é um orçamento de CapEx. É uma tabela em que **cada linha é um item da PQ** e as colunas vão do que você digita (descrição, quantidade, preço) ao que o sistema calcula (frete, BDI, tributos, **Total geral**). Cada Mapa tem:

- um **código** e um **nome**;
- um **conjunto de colunas** (o "modelo");
- **revisões**, que são versões emitidas e congeladas ([capítulo 11](11-revisoes-comparacao-e-saidas.md)). O Mapa nasce na **Rev 0**, em edição.

Um projeto pode ter **vários Mapas**: por exemplo, um para obras civis, outro para equipamentos, outro para montagem. O estudo de viabilidade soma os Mapas que você escolher ([capítulo 16](16-capex-receitas-e-opex-do-estudo.md)).

> **Quantos Mapas criar?** O sistema não impõe nada. Uma prática comum é separar por **disciplina** ou por **pacote de contratação**, para que cada responsável cuide do seu e as revisões andem de forma independente. Se o orçamento é pequeno, um Mapa só resolve.

---

## 2. Criar o Mapa

1. Abra o projeto e entre na aba **CapEx**.

   ![Aba CapEx de um projeto sem Mapas](img/07-01-capex-vazio.png)

2. Clique em **Novo Mapa de Preços**.
3. Preencha a janela:

   ![Janela Novo Mapa de Preços](img/07-02-novo-mapa.png)

   | Campo | O que colocar |
   |---|---|
   | **Código do Mapa** (obrigatório) | O identificador do orçamento, do jeito que a sua empresa usa: letras, números e símbolos, até 250 caracteres. **Não pode repetir** o código de outro Mapa da empresa (*"Já existe um Mapa com o código …"*) |
   | **Nome do Mapa** (obrigatório) | Um nome legível, por exemplo *Planta de Britagem: estimativa classe 4* |
   | **Projeto** | O projeto dono do Mapa. Vem preenchido com o projeto em que você está |

4. Escolha o **Modelo** ([seção 3](#3-escolher-o-modelo-e-as-colunas)).
5. Em **Começar de**, escolha:
   - **Mapa vazio (importe a PQ depois)**: o normal para um Mapa novo;
   - ou **Copiar itens de …** outro Mapa do projeto: o novo Mapa já nasce com os itens da revisão em edição do Mapa escolhido, com as colunas que você definiu. Útil para criar uma **alternativa** (outra opção técnica do mesmo escopo).
6. Clique em **Criar Mapa**. O sistema abre o Mapa na **Rev 0 · em edição**.

> O botão **Criar Mapa** só habilita quando código, nome e projeto estão preenchidos.

---

## 3. Escolher o modelo e as colunas

O **modelo** define **quais colunas** o Mapa terá. Há três caminhos:

| Modelo | Quando usar |
|---|---|
| **Mapa Padrão** (35 colunas) | O caso normal. Traz tudo o que o FCapEx calcula. Também aparecem aqui os **modelos da empresa** que alguém tenha salvo |
| **Importar modelo** | O cliente exige um formato próprio. Você escolhe um Excel e o sistema lê o **cabeçalho** dele; o Mapa ganha as colunas reconhecidas, mais as obrigatórias. Se nada for reconhecido, o aviso é *"Não encontrei cabeçalhos reconhecíveis no arquivo."* |
| **Montar no sistema** | Você marca, uma a uma, as colunas que quer |

Ao escolher **Montar no sistema**, a janela mostra as colunas por grupo:

![Montar o Mapa escolhendo as colunas](img/07-03-montar-colunas.png)

Seis colunas são **sempre** incluídas (aparecem marcadas e travadas): **Nº**, **Descrição**, **Quantidade**, **Preço unit.**, **Total geral (R$)** e **Check**. As demais são opcionais.

Em **Importar modelo** e **Montar no sistema**, a opção **Salvar como modelo da empresa** guarda essa combinação de colunas com o nome que você der, e ela passa a aparecer como modelo para os próximos Mapas.

### As 35 colunas do Mapa Padrão

| Grupo | Colunas | O que são |
|---|---|---|
| Identificação | **Nº**, **Documento de Origem**, **Item PQ** | Nº é o sequencial do Mapa; Documento de Origem diz de qual PQ veio a linha ([capítulo 6](06-biblioteca-e-importacao.md)); Item PQ guarda a numeração original |
| Código EAP | **Área**, **Subárea**, **Ativo** | Onde o item está na estrutura da obra |
| Item | **Descrição**, **Unid** | O que é e como se mede |
| Quantidades | **Quantidade**, **Provisão eng.**, **HH** | Quanto; o acréscimo de engenharia (em %); as horas-homem, quando existirem |
| Contratação | **Pacote**, **Tipo de Trabalho**, **Natureza**, **Moeda** | Como será contratado: fornecimento ou serviço, nacional ou importado, em que moeda |
| Frete | **Frete nacional**, **Frete internacional** (e os dois **(R$)**) | A regra de frete da linha e o valor calculado |
| Cotação | **Origem do preço**, **CPU** | De onde vem o preço (contrato, cotação firme, histórico…), que alimenta a **maturidade** ([capítulo 10](10-maturidade-e-classe-aace.md)); e a **CPU** (composição de preços unitários) que, se escolhida, fornece o preço ([capítulo 5](05-padroes-e-parametros.md#7-cpu-composição-de-preços-unitários)) |
| Preço | **Preço unit.**, **BDI**, **BDI (R$)**, **Preço total s/ trib. (R$)** | O preço digitado, o BDI escolhido e o valor calculado sem tributos |
| Tributos | **Tributos (R$)** | A soma dos tributos da linha |
| Totais | **Total parcial (R$)**, **Total geral (R$)**, **Check** | O total com tributos, o total com a provisão e o semáforo da linha |
| Escalation | **Taxa de escalation**, **Data-base do preço**, **Data do gasto**, **Escalation (R$)**, **Efeito cambial (R$)**, **Total com escalation (R$)** | O reajuste de preços e o câmbio previsto até a data do gasto, mostrados à parte do custo-base ([capítulo 9, seção 7](09-do-preco-ao-total-geral.md#7-escalation-o-reajuste-até-a-data-do-gasto)) |

Dessas 35 colunas, **23 são de entrada** (você ou a importação preenchem), **11 são calculadas** (o sistema preenche; não se digita nelas) e **1** é o Nº. O significado de cada uma e a ordem dos cálculos estão no [capítulo 9](09-do-preco-ao-total-geral.md).

> **As colunas ficam "congeladas" no Mapa.** O Mapa guarda uma **cópia** das colunas do modelo no momento em que é criado. Se depois alguém alterar o modelo da empresa, os Mapas que já existem **não** mudam. Para mudar as colunas de um Mapa que já existe, use **Gerenciar colunas** na grade ([capítulo 8](08-a-grade-de-trabalho.md)).

---

## 4. O Mapa recém-criado

Depois de **Criar Mapa**, você cai na tela do Mapa, ainda vazia:

![Mapa recém-criado, ainda vazio](img/07-04-mapa-vazio.png)

### O cabeçalho

| Elemento | O que é |
|---|---|
| **Trilha** (*Projetos › Cliente › Projeto › CapEx*) | Cada nome é um atalho para voltar ao nível correspondente. A seta à esquerda volta ao CapEx do projeto |
| **Nome** e **lápis** | O nome do Mapa. O lápis abre a correção de **código e nome** |
| **Código** com o botão de copiar | O código do Mapa; o botão o copia para a área de transferência |
| **Rev 0 · em edição** | A revisão em que você está trabalhando |
| **Mapa Padrão** | O modelo usado |
| **Atualizada em** | Data e hora da última alteração |

### Os indicadores e a barra de botões

Abaixo do cabeçalho ficam os **indicadores**: Total Geral Bruto e Líquido em R$ e em US$, número de itens, a **Maturidade** do Mapa, os contadores **ok / incompletas / com erro** (que filtram a grade ao clicar) e o **Câmbio** em uso. Eles são explicados nos capítulos [9](09-do-preco-ao-total-geral.md) e [10](10-maturidade-e-classe-aace.md).

A barra de botões da grade:

| Botão | Para que serve | Capítulo |
|---|---|---|
| **Inserir item** | Acrescenta uma linha à mão | 8 |
| **Importar PQ** | Traz os itens de uma planilha da Biblioteca | 6 |
| **Excluir PQ** | Tira de uma vez as linhas de uma PQ importada | 11 |
| **↶ Desfazer / ↷ Refazer** | Volta ou refaz as últimas alterações (Ctrl+Z e Ctrl+Y) | 8 |
| **Gerenciar colunas** | Inclui e exclui colunas do Mapa, e oculta colunas só na sua tela | 8 |
| **Exportar Excel** | Gera o Excel do Mapa | 11 |
| **Emitir nova revisão** | Congela a revisão atual e abre a próxima | 11 |
| **Dados do Mapa** | Painel com código, nome, projeto, observações, lista de revisões (com **Abrir** e **Comparar com a atual**) e exclusão do Mapa | seção 5 |

A comparação de revisões não fica na barra do Mapa: o botão **Comparar** está no **cartão do Mapa**, na aba **CapEx** do projeto (capítulo 11).
Quem tem papel de consulta (**Gerência**, **Somente leitura**) vê a grade e os indicadores, mas **não vê** os botões de edição.

---

## 5. Gerenciar o Mapa depois de criado

### Na lista de Mapas do projeto

Na aba **CapEx**, cada Mapa é um **cartão**:

![Cartão do Mapa na aba CapEx](img/07-06-cartao-do-mapa.png)

O cartão mostra o **nome**, o **código** e a **revisão atual**, o **total geral**, o modelo, o resumo do Check (*N ok*, *N incompletas*, *N com erro*, ou *Sem itens*) e a data da última atualização. Os botões:

- **Editar** (ou **Abrir**, para quem só consulta): abre o Mapa.
- **Comparar**: compara duas revisões do Mapa (capítulo 11). Fica desativado enquanto o Mapa só tem uma revisão.
- **Revisões**: lista todas as revisões do Mapa. Em cada uma é possível **Abrir** (as emitidas abrem somente para leitura) e **Baixar Excel**.
- **Renomear**: corrige o código e o nome no próprio cartão. **Enter** salva, **Esc** cancela. Os dois campos são obrigatórios (*"Código e nome são obrigatórios."*).

  ![Renomear o Mapa](img/07-07-renomear.png)

- **Excluir**: pede confirmação (*"Excluir o Mapa … e todas as revisões dele?"*). **Não há desfazer**: exclui o Mapa, as revisões e os itens.

### Dados do Mapa

Dentro do Mapa, o botão **Dados do Mapa** abre um painel com:

![Painel Dados do Mapa](img/07-05-dados-do-mapa.png)

- **Código** e **Nome**, que podem ser corrigidos;
- **Projeto**: permite **mover o Mapa para outro projeto**;
- **Modelo**: só para ver o modelo e a quantidade de colunas;
- **Observações**: um campo livre para anotar premissas, fontes e pendências do orçamento;
- **Revisões**: as revisões já emitidas, com data e total, e os botões **Abrir** (consulta a revisão em modo só leitura) e **Comparar com a atual** (veja o [capítulo 11](11-revisoes-comparacao-e-saidas.md)); a revisão em edição aparece marcada;
- **Excluir Mapa**: o mesmo botão do cartão, com a mesma confirmação.

As alterações só valem depois de clicar em **Salvar**.

Quem tem papel de consulta vê o painel com os campos bloqueados e sem os botões **Salvar** e **Excluir Mapa**.

---

## O que observar

- **O código é a identidade do Mapa.** Ele aparece nos cartões, nos relatórios e nas exportações, e não pode repetir dentro da empresa. Combine com o seu time um padrão de código (por exemplo, por área, disciplina e sequência) antes de criar muitos Mapas.
- **Um Mapa por escopo coerente.** Misturar no mesmo Mapa itens com **moedas, fases ou donos** muito diferentes dificulta a leitura da maturidade e das revisões.
- **Alternativas.** Para comparar duas opções técnicas, crie o segundo Mapa com **Copiar itens de …** e altere o que difere. Assim os dois partem da mesma base.
- **Mapas de outro projeto.** O novo Mapa copia itens apenas de Mapas **do mesmo projeto**.
- **O modelo "Importar modelo" lê só os cabeçalhos.** Os itens do Excel do cliente não são trazidos por ele. Para trazer itens, use **Importar PQ** dentro do Mapa.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| O botão **Novo Mapa de Preços** não aparece | O seu papel é de consulta | Peça a um Administrador ou Orçamentista ([capítulo 3](03-equipe-e-permissoes.md)) |
| *"Já existe um Mapa com o código …"* | Outro Mapa da empresa usa o mesmo código | Escolha um código diferente |
| **Criar Mapa** continua desabilitado | Falta código, nome ou projeto (ou, em *Importar modelo*, o arquivo) | Preencha o que falta |
| *"Não encontrei cabeçalhos reconhecíveis no arquivo."* | O Excel do modelo não tem títulos de coluna conhecidos | Confira os cabeçalhos ([capítulo 6, seção 3](06-biblioteca-e-importacao.md#3-como-preparar-a-pq-para-ser-bem-lida)) ou use *Montar no sistema* |
| *"Não consegui ler … Use um arquivo .xlsx sem senha."* | Arquivo em formato antigo, com senha ou corrompido | Salve como `.xlsx` sem senha |
| Falta uma coluna no Mapa | O Mapa foi criado sem ela | **Gerenciar colunas** na grade |
| Excluí um Mapa sem querer | A exclusão apaga revisões e itens | Não há desfazer; por isso o sistema pede confirmação |

## Veja também

- Capítulo anterior: [6. Biblioteca e importação da PQ](06-biblioteca-e-importacao.md). Próximo: [8. A grade de trabalho](08-a-grade-de-trabalho.md).
- No curso: [Módulo 2. Estrutura do orçamento](../curso/02-estrutura-do-orcamento.md).
