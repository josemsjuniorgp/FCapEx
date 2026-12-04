# 6. Biblioteca e importação da PQ

**Para que serve:** guardar as planilhas de quantidades (PQ) da empresa e trazer os itens delas para dentro de um Mapa de Preços, sem digitar linha por linha.
**Quem faz:** **Administrador** e **Orçamentista** enviam arquivos e importam. **Gerência** e **Somente leitura** consultam a Biblioteca, mas não enviam nem excluem.
**Quanto tempo leva:** 10 minutos para a primeira vez; 2 minutos nas seguintes.
**Antes de começar:** ter um **projeto** criado ([capítulo 4](04-clientes-e-projetos.md)) e uma PQ em Excel (`.xlsx`).
**Depois deste capítulo:** você sabe enviar uma PQ para a Biblioteca, conferir como o sistema a leu e importá-la para um Mapa, escolhendo o que entra e o que fica de fora.

> O exemplo deste capítulo é a planilha **PQ-Britagem_Rev0.xlsx**, da Planta de Britagem, com 3 títulos e 7 itens. Os números citados (contagens, percentuais) são conferidos por um teste automático do sistema.

---

## 1. O que é uma PQ

**PQ** é a *planilha de quantidades*: a lista do que será construído, comprado ou montado, com a **numeração** de cada item (`1.1.1`), a **descrição**, a **unidade** e a **quantidade**. Normalmente vem do projeto de engenharia ou do cliente, e ainda **não tem preço**. O trabalho do orçamentista é colocar preço, tipo de trabalho, moeda e o restante em cada linha.

O FCapEx não substitui a PQ: ele a **recebe** e a transforma na grade de um Mapa de Preços. Para os conceitos por trás (EAP, pacote, níveis, codificação), veja o [Módulo 2 do curso](../curso/02-estrutura-do-orcamento.md).

---

## 2. A Biblioteca

A **Biblioteca** é o arquivo de documentos da **empresa**: todos os projetos e todas as pessoas da empresa enxergam os mesmos arquivos. Abra pelo menu lateral, em **Biblioteca**.

![Biblioteca vazia](img/06-01-biblioteca-vazia.png)

À esquerda ficam as **pastas**: *Todos os arquivos*, *Sem pasta* e as que você criar. À direita, a área de envio e a lista de arquivos.

### Criar uma pasta

1. Digite o nome em **Nova pasta** e clique em **Criar pasta** (ou aperte Enter).
2. Não é possível repetir o nome de uma pasta que já existe (*"Já existe uma pasta com esse nome."*).

Para excluir uma pasta, use o botão **Excluir** ao lado dela. Se ela tiver arquivos, o sistema pergunta: **Mover para "Sem pasta"**, **Excluir tudo** ou **Cancelar**.

### Enviar um arquivo

1. Clique na pasta onde o arquivo deve ficar (ou em *Todos os arquivos*, para deixá-lo *Sem pasta*).
2. **Arraste** o arquivo para a área tracejada, ou clique em **escolha no computador**. Dá para enviar vários de uma vez.

![Biblioteca com o arquivo enviado](img/06-02-biblioteca-com-arquivo.png)

Ao enviar uma planilha `.xlsx`, o sistema a **lê na hora** e preenche as colunas da lista:

| Coluna | O que mostra |
|---|---|
| **Tipo** | *Planilha de quantidades* para um `.xlsx` comum. Se a planilha já tem colunas calculadas (tributos, total parcial, total geral), o tipo vira *Mapa anterior*. Qualquer outro formato fica como *Outro* |
| **Itens** | Quantos itens (sem contar os títulos) foram encontrados. Se o arquivo tem várias abas, vale a que tem mais linhas |
| **Situação** | **Pronto** (verde) quando foi lido sem problema; em amarelo, o motivo do alerta |

Situações de alerta:

| Situação | O que significa | O que fazer |
|---|---|---|
| *Sem itens reconhecidos* | O sistema não achou linhas com numeração tipo `1.1.1` | Confira a numeração e o cabeçalho ([seção 3](#3-como-preparar-a-pq-para-ser-bem-lida)) |
| *Revisar extração* | O arquivo não pôde ser lido | Abra no Excel, salve de novo como `.xlsx` sem senha e envie outra vez |
| *Formato .xls antigo: salve como .xlsx para importar* | O formato antigo do Excel (`.xls`) não é lido | No Excel, **Salvar como** → *Pasta de Trabalho do Excel (.xlsx)* |

Na lista, você ainda pode **mudar o arquivo de pasta** (a caixa da coluna *Pasta*) e **excluir** o arquivo. Excluir da Biblioteca **não** mexe nos Mapas que já importaram a PQ: os itens já estão dentro deles.

---

## 3. Como preparar a PQ para ser bem lida

O FCapEx tenta se virar com planilhas bagunçadas, mas uma PQ organizada é lida sem nenhum ajuste. As regras que o sistema segue:

1. **Cabeçalho.** O sistema procura, nas **40 primeiras linhas**, a linha que tem mais títulos de coluna conhecidos (mínimo de 2). Linhas acima dela (título da planilha, nome da obra) são ignoradas. No exemplo, o cabeçalho está na linha 2.
2. **Numeração.** Quando existe uma coluna de item, **só entram as linhas cuja numeração tem o formato `1.1`, `1.1.1`, `2.3.4`…** (números separados por ponto). Linhas de subtotal, observações soltas e linhas em branco são ignoradas. Um número sozinho (`1`) **não** é reconhecido: use `1.0` ou `1.1`.
3. **Itens repetidos são mantidos.** Se a PQ tem dois itens `1.1.2`, os dois entram. O número que identifica a linha dentro do Mapa é o **Nº** (sequencial), não o item da PQ.
4. **Títulos.** Uma linha é tratada como **título** (um grupo, como *OBRAS CIVIS*) quando a **quantidade está vazia, `-` ou zero** **e não há unidade**. Títulos entram só com *Item PQ* e *Descrição*.
5. **Colunas reconhecidas pelo nome.** O sistema entende, entre outros, estes títulos de coluna (sem diferenciar acento ou maiúscula):

   | Destino no Mapa | Exemplos de cabeçalho reconhecido |
   |---|---|
   | **Item PQ** | Item, Cód., Código, Nº, Item PQ |
   | **Área** / **Subárea** / **Ativo** | Área, Subárea, Ativo, Tag do ativo |
   | **Descrição** | qualquer cabeçalho com *descri…*, *especifica…* ou *discrimina…* |
   | **Unid** | Un, Unid, Unidade, UM |
   | **Quantidade** | Quant, Qtde, Qtd |
   | **Preço unit.** | Preço unitário, Valor unit., Custo unitário, P.U. |
   | **Moeda** | Moeda |
   | **Tipo de Trabalho** | Tipo, Tipo de trabalho |
   | **Natureza** | N/I, Nacional, **Origem**, Natureza |
   | **Origem do preço** | Origem do preço, Fonte do preço, Tipo de cotação |
   | **Pacote**, **HH**, **Provisão eng.**, **BDI** | Pacote, HH ou Homem-hora, Provisão, BDI |

6. **Sem cabeçalho, ainda assim funciona.** Se o sistema não achar títulos, ele **deduz** pelo conteúdo: o item pela numeração `1.1.1`; a descrição pela coluna de textos mais longos; a unidade pela coluna com `m`, `m²`, `kg`, `un`…; a quantidade pela coluna numérica seguinte. Na tela aparece *"deduzida pelo conteúdo"*.
7. **Fórmulas.** O sistema lê o **resultado** que está gravado na célula. Se a planilha foi gerada por outro sistema e as fórmulas nunca foram calculadas, abra no Excel e salve antes de enviar.
8. **Várias abas.** O sistema lê todas as abas que tenham itens, da com mais linhas para a com menos, e você escolhe qual importar.

---

## 4. Importar a PQ para o Mapa

A importação acontece **dentro de um Mapa de Preços**, na grade. Se você ainda não tem um Mapa, crie-o antes ([capítulo 7](07-criar-um-mapa-de-precos.md)). Aqui, o Mapa **A1-1000-C-BR-0001** está vazio e na Rev 0, em edição.

### 4.1 Escolher o arquivo

1. Abra o Mapa (aba **CapEx** do projeto → **Editar**).
2. Clique em **Importar PQ**, na barra de botões da grade.
3. A janela lista as planilhas da Biblioteca que são **Planilha de quantidades** ou **Mapa anterior** e estão em `.xlsx`. Os outros tipos de arquivo aparecem como *"N arquivos de outros tipos foram omitidos"*.

![Escolher o arquivo para importar](img/06-03-importar-escolher.png)

4. Clique no arquivo. Se não encontrar linhas numeradas, o sistema avisa *"Não encontrei itens com numeração (1.1.1…)"*.

> Se a lista está vazia, a mensagem é *"Nenhuma planilha na biblioteca. Envie a PQ em Biblioteca primeiro."*

### 4.2 Conferir como o sistema leu as colunas

![Conferir as colunas](img/06-04-importar-colunas.png)

Esta é a tela mais importante da importação. De cima para baixo:

- **Cabeçalho:** *"Cabeçalho na linha 2"* (ou *"Sem cabeçalho: colunas deduzidas pelo conteúdo"*). Se o arquivo tem mais de uma aba, uma caixa permite escolher a aba.
- **Compatibilidade:** a porcentagem das **colunas de entrada do Mapa** que o arquivo preenche. É **faixa de leitura**, não nota de qualidade:

  | Compatibilidade | Rótulo |
  |---|---|
  | 70% ou mais | **Compatível** (verde) |
  | 40% a 69% | **Parcialmente compatível** (amarelo) |
  | menos de 40% | **Pouco compatível** (vermelho) |

  No exemplo, a PQ preenche 5 das 19 colunas de entrada do Mapa Padrão (item, área, descrição, unidade e quantidade): **26%, "Pouco compatível"**. **Isso é normal para uma PQ**: ela traz o *quê* e *quanto*, e não o preço, a moeda, o tipo nem a natureza. Quem traz isso são as cotações, que você preenche depois na grade.
- **Colunas obrigatórias que o arquivo não traz:** o aviso amarelo lista o que vai entrar em branco (no exemplo: *Tipo de Trabalho, Natureza, Moeda, Preço unit.*). Elas aparecem como pendência na coluna **Check** até você preencher.
- **A tabela de colunas:** para cada coluna do arquivo, o **destino** no Mapa (que você pode trocar na caixa) e a **avaliação**:

  | Avaliação | Significado |
  |---|---|
  | **Pertinente ao modelo** (verde) | A coluna será importada para o destino |
  | **Fora do modelo deste Mapa: ignorada** (amarelo) | O Mapa não tem essa coluna (por exemplo, porque você o montou sem ela) |
  | **Sem correspondência: ignorada** (cinza) | O sistema não reconheceu o cabeçalho (no exemplo, *OBSERVAÇÃO*). Para importar, escolha o destino na caixa |
  | **Ignorada por você** (cinza) | Você escolheu *— ignorar —* |
  | **Calculada no sistema: não importa** (azul) | Colunas como *Total geral* ou *Tributos*: o FCapEx calcula; o valor do arquivo **não** é usado |
  | **Duplicada: escolha só uma** (vermelho) | Duas colunas do arquivo apontam para o mesmo destino |

**O que bloqueia a importação** (o botão **Importar** fica desabilitado): nenhuma coluna ligada à **Descrição**; ou colunas **duplicadas**.

### 4.3 Escolher o que entra

Logo abaixo da tabela:

| Opção | O que faz |
|---|---|
| **Documento de Origem** | O texto que vai para a coluna *Documento de Origem* de **todas** as linhas importadas. Vem preenchido com o nome do arquivo (sem `.xlsx`). É por ele que o botão **Excluir PQ** ([capítulo 11](11-revisoes-comparacao-e-saidas.md)) acha as linhas de uma PQ, e é a rastreabilidade de "de onde veio esta linha" |
| **Importar também as linhas de título (3)** | Marcada por padrão. Mantém os grupos (*TERRAPLENAGEM*, *OBRAS CIVIS*…) na grade. Desmarque se quiser só os itens |
| **Importar linhas com quantidade zero ou vazia (1)** | Só aparece se houver essas linhas. **Desmarcada por padrão**: um item com quantidade zero não custa nada e só atrapalharia. No exemplo, *Bota-fora de material excedente* (quantidade 0) fica de fora |
| **Acrescentar no fim, na ordem da PQ** | Os itens novos entram **depois** dos que o Mapa já tem. Use para juntar PQs de disciplinas diferentes no mesmo Mapa |
| **Substituir todos os itens do Mapa (N)** | **Apaga os itens atuais** do Mapa e entra a PQ no lugar. Use quando a PQ foi reemitida |

### 4.4 Conferir a prévia e importar

Ao fim da janela há a **Prévia**, com as primeiras linhas como ficarão (item, descrição, unidade, quantidade, área e subárea), e o botão **Importar N linhas**. No exemplo, com as opções padrão, são **9 linhas**: 3 títulos e 6 itens.

Clique em **Importar 9 linhas**. O sistema avisa *"6 itens importados e 3 títulos."* e a grade se preenche, na ordem da PQ:

![Grade depois da importação](img/06-05-grade-importada.png)

Repare em três coisas:

1. **Nº** é sequencial (1 a 9) e **Item PQ** guarda a numeração original.
2. **Documento de Origem** foi preenchido em todos os itens.
3. O indicador mostra **"6 incompletas"** e os totais estão **zerados**. É esperado: faltam preço, moeda, tipo e natureza. Preenchê-los é o assunto dos próximos capítulos ([8](08-a-grade-de-trabalho.md) e [9](09-do-preco-ao-total-geral.md)).

> **Foi importado errado?** Clique em **↶ (desfazer)** na barra do Mapa: a importação inteira volta como uma só ação. No modo *Substituir*, os itens anteriores também voltam.

### Resumo do exemplo

| Na planilha | Quantidade |
|---|---|
| Títulos (grupos) | 3 |
| Itens | 7 |
| Itens com quantidade zero | 1 (*Bota-fora*) |
| Linhas importadas com as opções padrão | 9 (3 títulos + 6 itens) |
| Linhas importadas marcando "quantidade zero" | 10 |
| Linhas importadas sem títulos | 6 |

---

## O que observar

- **A coluna "Origem" vira Natureza.** Se a PQ tem uma coluna chamada só *Origem* (de *Nacional/Importado*), ela vai para **Natureza**. Se você quer a **origem do preço** (cotação, contrato, histórico), o cabeçalho precisa ser *Origem do preço*, *Fonte do preço* ou *Tipo de cotação*. Confira na tabela de destinos antes de importar.
- **Porcentagens.** Em colunas percentuais (como *Provisão eng.*), valores acima de 1 são entendidos como porcentagem: `5` vira `5%`.
- **Tipo, Natureza e Moeda aceitam o nome por extenso ou abreviado.** Por exemplo: *Fornecimento* ou `F`; *Nacional* ou `N`; *R$*, `BRL` ou *Real*; *US$*, `USD` ou *Dólar*.
- **BDI da planilha.** Se a PQ traz uma coluna BDI, o sistema liga a linha ao **BDI cadastrado** com o mesmo nome ou com o mesmo percentual final. Se não achar, a linha fica **sem BDI** (`-`) até você escolher.
- **Importar não calcula nada novo.** A PQ só preenche as colunas de entrada; frete, BDI, tributos e totais continuam sendo calculados pelo sistema ([capítulo 9](09-do-preco-ao-total-geral.md)).
- **Uma PQ por Documento de Origem.** Importe cada PQ com um nome próprio. Se duas PQs usarem o mesmo Documento de Origem, o **Excluir PQ** trata as duas como uma só.
- **Quem só consulta** (Gerência e Somente leitura) vê a Biblioteca, mas sem a área de envio e sem os botões de excluir.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| *"Nenhuma planilha na biblioteca"* na janela Importar PQ | Não há `.xlsx` do tipo *Planilha de quantidades* ou *Mapa anterior* | Envie a PQ em **Biblioteca** |
| *"Formato .xls antigo"* na Situação | O arquivo é do Excel antigo | Salve como `.xlsx` e envie de novo |
| *"Não encontrei itens com numeração (1.1.1…)"* | A coluna de itens não tem o formato `1.1`, `1.1.1` | Ajuste a numeração na planilha (um `1` sozinho não vale: use `1.0`) |
| *"Nenhuma coluna do arquivo foi ligada à Descrição."* | O cabeçalho da descrição não foi reconhecido | Na tabela de colunas, escolha *Descrição* como destino da coluna certa |
| *"Há colunas do arquivo apontando para o mesmo destino."* | Duas colunas com o mesmo destino (a avaliação mostra *Duplicada*) | Deixe uma em *— ignorar —* |
| Um item que devia vir não apareceu | Tinha quantidade zero ou vazia | Marque **Importar linhas com quantidade zero ou vazia** |
| Um item virou título | A quantidade estava vazia ou zero **e** a unidade em branco | Preencha a unidade na PQ (uma linha com unidade é sempre item, mesmo com quantidade zero) |
| Os totais ficaram zerados depois de importar | A PQ não traz preço | Normal: preencha preço, moeda, tipo e natureza na grade |
| Importei o arquivo errado | — | **↶ desfazer**; no modo *Substituir*, os itens antigos voltam |

## Veja também

- Capítulo anterior: [5. Padrões da empresa e parâmetros do projeto](05-padroes-e-parametros.md). Próximo: [7. Criar um Mapa de Preços](07-criar-um-mapa-de-precos.md).
- No curso: [Módulo 2. Estrutura do orçamento](../curso/02-estrutura-do-orcamento.md) (EAP, PQ, pacotes, codificação e rastreabilidade).
