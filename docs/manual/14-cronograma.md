# 14. Cronograma

**Para que serve:** montar a **EAP** do projeto (pacotes, atividades e marcos), ligar as atividades por **dependências**, descobrir o **caminho crítico** e a **data de início da operação**, e obter o **desembolso do CapEx por ano de obra**, que alimenta os estudos do Modelo de Negócio.
**Quem faz:** **Administrador** e **Orçamentista** montam e alteram. **Gerência** e **Somente leitura** veem a tela completa, mas sem os botões de edição.
**Quanto tempo leva:** 45 minutos para montar um cronograma de uns dez itens.
**Antes de começar:** ter o **Mapa de Preços** do CapEx com as **Áreas** definidas ([capítulo 9](09-do-preco-ao-total-geral.md)) e saber, em linhas gerais, a duração de cada fase da obra.
**Depois deste capítulo:** você monta a EAP, informa a data de partida, liga as atividades, lê o caminho crítico e a folga, distribui o custo das Áreas do Mapa entre as atividades e aplica o resultado aos estudos.

> O exemplo é a obra da **Planta de Britagem**, com partida em **01/03/2027**. Os números do texto (dias, datas, folgas e desembolso) foram conferidos por teste automático.
>
> **⚠️ Durações para revisão.** As durações do exemplo (60, 270, 150 dias…) são **ilustrativas**. Em um projeto real, use as de quem planeja a obra (planejamento, suprimentos, construção). O sistema calcula; ele não estima prazo.

---

## 1. O que é o Cronograma e onde fica

O **Cronograma** é uma aba do **projeto** (ao lado de Mapas de Preços, OpEx e Modelo de Negócio). É **um por projeto**: todos os estudos do projeto podem usá-lo.

Ele responde a três perguntas:

1. **Quanto tempo leva a obra** até a operação começar?
2. **Quais atividades mandam nesse prazo**, ou seja, qual atraso atrasa a partida?
3. **Em que ano de obra cai cada parte do CapEx?**

A terceira pergunta é a que mais importa para o estudo: o **desembolso por ano** muda o VPL (valor presente líquido), porque dinheiro gasto mais cedo pesa mais.

Na primeira vez, a aba está vazia e oferece dois caminhos:

![Aba Cronograma vazia, com as duas formas de começar](img/14-01-cronograma-vazio.png)

- **Começar com uma EAP inicial:** cria 5 pacotes (*Engenharia, Suprimentos, Obras civis, Montagem* e *Comissionamento*). Você renomeia, apaga e acrescenta à vontade.
- **Começar do zero (um pacote):** cria só um pacote, para quem prefere desenhar a própria estrutura.

---

## 2. Passo a passo: montar o cronograma

### 2.1 Informe a data de partida

No primeiro indicador do topo, preencha a **Data de partida do projeto**: o dia em que a obra começa. No exemplo, **01/03/2027**. Ela vale para o projeto inteiro e define o **ano 1** dos estudos. Ao sair do campo, o sistema grava.

> **Cuidado com o formato da data.** O campo segue o idioma do navegador. Em português ele mostra dia/mês/ano. Confira que o dia e o mês não foram trocados.

### 2.2 Crie as atividades dentro dos pacotes

Os três tipos de linha:

| Tipo | Para que serve | Tem duração? | Tem custo? |
|---|---|---|---|
| **Pacote** | Agrupa atividades (uma fase). Mostra o resumo: início do primeiro filho, término do último | Não digita; é a soma do período dos filhos | Soma dos filhos |
| **Atividade** | Trabalho com duração | Sim, em **dias corridos** | Pode ter |
| **Marco** | Evento sem duração (ex.: *Início da operação*) | Zero | Não |

1. Clique no **pacote** (a linha fica selecionada).
2. Clique em **+ Atividade** (ou **+ Marco**). A nova linha entra dentro do pacote.
3. Escreva o **nome** e a **duração** direto na tabela.

Os **códigos** (1, 1.1, 2, 2.1…) são gerados sozinhos, na ordem da tabela. No exemplo:

| Código | Item | Duração |
|---|---|---|
| 1 | Engenharia | — |
| 1.1 | Projeto executivo | 60 dias |
| 2 | Suprimentos | — |
| 2.1 | Fabricação e entrega dos equipamentos | 270 dias |
| 3 | Obras civis | — |
| 3.1 | Terraplenagem | 60 dias |
| 3.2 | Fundações e estruturas | 150 dias |
| 4 | Montagem | — |
| 4.1 | Montagem eletromecânica | 150 dias |
| 5 | Comissionamento | — |
| 5.1 | Comissionamento e partida | 50 dias |
| 5.2 | Início da operação | marco |

Os botões **+ Pacote**, **Subir nível**, **Descer nível**, **↑** e **↓** reorganizam a estrutura: selecione a linha e clique. O triângulo ao lado do pacote (**▾** / **▸**) recolhe e abre o pacote.

---

## 3. Dependências: quem espera quem

Sem dependências, todas as atividades começariam no dia 0. Ligue cada atividade ao que ela **precisa que termine antes**.

1. Clique em **Editar** na linha da atividade.
2. Em **Predecessoras**, clique em **+ Predecessora** e escolha a **atividade anterior**.
3. Se houver espera, preencha a **Defasagem (dias)**: positiva é espera, negativa é antecipação.
4. Clique em **Salvar**.

![Janela de edição da atividade 4.1, com duas predecessoras](img/14-03-editar-atividade.png)

O sistema só aceita um tipo de ligação: **Término → Início** (a atividade começa quando a anterior termina, mais a defasagem). Na prática cobre quase todos os casos de uma obra.

Quando há **mais de uma predecessora**, a atividade começa quando a **última** delas termina. A coluna **Início resultante** mostra a data de cada uma e marca com **← define o início** a que manda. No exemplo, a **Montagem eletromecânica (4.1)** espera as **Fundações (3.2)**, que terminam em 26/11/27, e a **Fabricação (2.1)**, que termina em 25/01/28. A montagem começa em **25/01/28**, porque a fabricação demora mais.

Dependências do exemplo:

| Atividade | Espera por |
|---|---|
| 2.1 Fabricação | 1.1 Projeto executivo |
| 3.1 Terraplenagem | 1.1 Projeto executivo |
| 3.2 Fundações | 3.1 Terraplenagem |
| 4.1 Montagem | 3.2 Fundações **e** 2.1 Fabricação |
| 5.1 Comissionamento | 4.1 Montagem |
| 5.2 Início da operação | 5.1 Comissionamento |

> **O sistema não deixa criar um círculo.** Se A depende de B, B não pode depender de A, direta ou indiretamente. A lista de atividades anteriores já omite as opções que fechariam um círculo. Se, por algum motivo, existir um, a tela mostra *Há dependências em círculo; o cálculo está suspenso* e para de calcular até você corrigir.

---

## 4. Caminho crítico, folga e Gantt

O sistema calcula tudo sozinho a cada alteração. Os cinco indicadores do topo resumem o resultado:

![Indicadores do cronograma](img/14-05-indicadores.png)

| Indicador | No exemplo | O que significa |
|---|---|---|
| **Data de partida do projeto** | 01/03/2027 | Dia 0 da obra |
| **Duração até a partida** | 17,4 meses · 530 dias corridos | Do dia 0 até o fim do caminho crítico |
| **Início da operação** | 12/08/2028 | Data de partida + 530 dias |
| **Caminho crítico** | 4 atividades | Atividades com folga zero (em vermelho no Gantt) |
| **CapEx programado** | R$ 8,19 mi · 100% do CapEx dos Mapas ✓ | Quanto do CapEx dos Mapas já foi distribuído (seção 5) |

### 4.1 O que é folga

**Folga** é quanto uma atividade pode atrasar **sem atrasar a partida da operação**.

- **Folga zero** = **atividade crítica**. Qualquer dia de atraso nela atrasa a partida em um dia.
- **Folga positiva** = há margem.

No exemplo, as **obras civis** (3.1 e 3.2) têm **60 dias de folga**: terminam no dia 270, mas a montagem só pode começar no dia 330, quando a fabricação dos equipamentos termina. As atividades críticas são **1.1 Projeto executivo, 2.1 Fabricação, 4.1 Montagem e 5.1 Comissionamento**. O marco *Início da operação* também fica no caminho crítico.

Na prática, isto muda a conversa:

- Atrasar as **fundações em até 60 dias** não muda a partida.
- Atrasar **61 dias** atrasa a partida em **1 dia**.
- Atrasar a **fabricação em 1 dia** atrasa a partida em **1 dia**.

### 4.2 O Gantt

À direita da tabela está o **Gantt**, o gráfico de barras no tempo.

![EAP e Gantt do exemplo](img/14-02-eap-e-gantt.png)

- **Barras verdes**: atividades. **Vermelhas**: atividades críticas.
- **Traço claro** depois da barra verde: a folga.
- **Losango**: marco. **Barra cinza**: resumo do pacote.
- **Setas**: dependências (podem ser ocultadas).
- **Linha tracejada vertical**: fim de cada ano de obra.

Marque ou desmarque **Dependências**, **Destacar caminho crítico** e **Folgas** para limpar o desenho. **Meses / Trimestres** muda a escala.

---

## 5. O custo das atividades

Para que o cronograma produza **desembolso**, cada atividade precisa saber **quanto custa**. Em **Editar**, a seção **Custo (CapEx) desta atividade** oferece três opções:

| Opção | Quando usar |
|---|---|
| **Vem de uma Área de um Mapa de Preços** | O custo está no Mapa. A atividade usa o **Total geral** da Área e **acompanha o Mapa quando ele muda** |
| **Valor digitado** | Custos fora dos Mapas (licenças, terreno) |
| **Sem custo** | Só prazo (aprovações, esperas) |

### 5.1 Custo vindo de uma Área

Escolha o **Mapa**, a **Área** (código) e a **parte desta atividade** em **%**. Várias atividades podem dividir a mesma Área.

![Custo da atividade vindo de uma Área do Mapa](img/14-04-custo-da-area.png)

No exemplo, a Área **30** (equipamentos e montagem) tem **R$ 6.292.826,45** de total geral. Ela é dividida em duas atividades:

| Atividade | Parte da Área 30 | Custo |
|---|---|---|
| 2.1 Fabricação e entrega | 70% | R$ 4.404.978,51 |
| 4.1 Montagem eletromecânica | 30% | R$ 1.887.847,94 |

As Áreas **10** (terraplenagem, 3.1) e **20** (fundações, 3.2) vão **100%** cada uma. As três Áreas somam **R$ 8.193.162,87**, o total geral do Mapa do [capítulo 9](09-do-preco-ao-total-geral.md).

A janela mostra, em tempo real, a conta (*70,0% de R$ 6.292.826,45 = R$ 4.404.978,51*) e **avisa quando a Área não fecha 100%**: *A Área "30" fica 70,0% distribuída entre as atividades (faltam 30,0%).* Quando todas as Áreas estão 100% distribuídas, o indicador **CapEx programado** mostra **100% do CapEx dos Mapas ✓**.

> **Um aviso não é um erro.** Se você distribuir menos de 100%, o cronograma calcula, mas o CapEx que o estudo recebe fica menor que o do Mapa. Confira o indicador antes de aplicar.

### 5.2 Data do gasto pelo Cronograma (escalation)

As atividades ligadas a uma Área também podem **dar a data do gasto** ao Mapa, para o cálculo do escalation ([capítulo 9, seção 7](09-do-preco-ao-total-geral.md#7-escalation-o-reajuste-até-a-data-do-gasto)). No Mapa, abra **Dados do Mapa** e escolha **Data do gasto pelo Cronograma**: **Início**, **Meio** ou **Fim da atividade**.

- A data é calculada a partir da **data de partida** do projeto e das datas da atividade (início, meio ou fim).
- Se uma Área é dividida entre várias atividades, a data é a **média ponderada** pela **parte (%)** de cada uma.
- Atividades **sem custo ligado à Área** e pacotes não entram. Sem data de partida ou com dependências em círculo, nenhuma data é calculada.
- A data digitada na linha **vale mais** que a do Cronograma; a data padrão do Mapa vale para as Áreas sem atividade.
- Ao **emitir a revisão**, as datas ficam **congeladas**: mudar o Cronograma depois não altera as revisões já emitidas (a revisão em edição acompanha o Cronograma).

---

## 6. Desembolso por ano e anos de obra

Com prazo e custo, o sistema calcula o **desembolso do CapEx por ano de obra**.

![Desembolso por ano de obra e ligação com o Modelo de Negócio](img/14-06-desembolso-e-ligacao.png)

**Como a conta é feita:**

1. Cada atividade com custo é distribuída **linearmente** entre o início e o término dela (custo igual em cada dia).
2. Os **anos de obra** são janelas de **365 dias** contadas da data de partida. O ano 1 vai do dia 0 ao 364; o ano 2, do 365 ao 729.
3. O custo de cada atividade é somado nas janelas em que ela cai.

Exemplo: a **montagem** (R$ 1.887.847,94) roda do dia 330 ao 480, ou seja, 150 dias. **35 dias** caem no ano 1 e **115 dias** no ano 2. Assim, 35/150 do custo vai para o ano 1 e 115/150 para o ano 2.

Somando tudo, o exemplo dá:

| Ano de obra | Período | CapEx | Parte |
|---|---|---|---|
| Ano 1 | 03/27 – 02/28 | R$ 6.745.812,79 | 82,3% |
| Ano 2 | 02/28 – 08/28 | R$ 1.447.350,08 | 17,7% |

O aviso amarelo explica: *A obra dura 17,4 meses: o estudo usa 2 anos de obra (o ano 2 é parcial).*

### 6.1 O ano de transição

Como a obra dura 530 dias (1 ano e 165 dias), a operação começa **no meio do ano 2**. O sistema trata o ano 2 como **ano de transição**: ele ainda recebe CapEx, mas já opera a parte do ano que sobra, **200 dias de 365, ou 54,8%**. Nesse ano, receita e OpEx entram proporcionalmente (com a rampa de partida), e a depreciação também.

Quando a obra dura **exatamente** um múltiplo de 365 dias (365, 730…), não há transição: a operação começa no ano seguinte ao último ano de obra.

> **Por que isto importa.** Sem o ano de transição, o estudo só começaria a operar no ano 3 (inteiro) e perderia quase meio ano de receita. A diferença aparece no VPL e é mostrada no estudo (seção 7.2).

---

## 7. Aplicar o cronograma aos estudos

Por padrão, cada estudo tem o desembolso **digitado à mão** (por exemplo, 50% / 50%). O bloco **Ligação com o Modelo de Negócio** troca isso pelos números do cronograma.

### 7.1 Aplicar

1. Confira a tabela do bloco: **Anos de obra**, **Desembolso por ano**, **Ano 1 do projeto** e **Estudos do projeto** (quantos já estão vinculados).
2. Decida sobre a caixa **Manter vinculado: o estudo acompanha o cronograma quando ele mudar**.
3. Clique em **Aplicar a todos os estudos do projeto**.
4. Confirme em **Aplicar**.

![Confirmação ao aplicar o cronograma aos estudos](img/14-07-aplicar-ao-estudo.png)

O sistema troca nos estudos do projeto: os **anos de obra**, o **ano 1** e o **desembolso por ano**.

- Com **Manter vinculado** marcado, o estudo **acompanha** o cronograma: se você mudar uma duração, o estudo se atualiza.
- Sem a marcação, os números são copiados **uma vez** e ficam como digitados.

O botão fica desabilitado se o projeto ainda não tem estudos ou se o cronograma não calcula (dependência em círculo ou sem duração).

### 7.2 No estudo

No estudo, a aba **CapEx** passa a mostrar *Vinculado ao Cronograma do projeto: o desembolso, os anos de obra e o ano 1 acompanham as atividades*, e os campos de desembolso exibem os valores calculados (82,3% e 17,7%).

![Cronograma de desembolso do estudo, vinculado ao Cronograma do projeto](img/14-08-estudo-vinculado.png)

O horizonte do estudo passa a ser **22 anos (2 de obra + 20 de operação)**, e o ano 2 aparece como **Transição (55% em operação)** na tabela de anos. O estudo ainda compara o VPL **com** e **sem** o ano de transição, para você ver quanto vale a data real da partida.

Para voltar ao modo manual, use **Desvincular e digitar à mão**. Os números ficam como estão e passam a ser editáveis.

---

## 8. Outras operações

- **Mover:** selecione a linha e use **↑** e **↓** (move entre as linhas irmãs) ou **Subir nível** e **Descer nível** (muda o pacote).
- **Excluir:** em **Editar**, **Excluir atividade** (ou **Excluir pacote**). O sistema pede confirmação. Excluir uma atividade tira também as dependências dela. Excluir um pacote exclui as linhas dentro dele.
- **Editar direto na tabela:** nome e duração podem ser alterados sem abrir a janela.
- **Marco com dependência:** um marco depende de atividades como qualquer outro item e marca uma data (ex.: *Início da operação*, no dia 530).

---

## O que observar

- **O prazo total é o do caminho crítico**, não a soma das durações. No exemplo as durações somam 740 dias, mas a obra dura 530.
- **Dias são corridos**, não úteis. Considere feriados e chuvas dentro da duração.
- **Folga zero é crítica**, e uma atividade com pouca folga está **quase** crítica. Fique de olho nas de folga pequena.
- **O custo das atividades vem do Mapa.** Se o Mapa mudar, o desembolso muda. Se a Área não fechar 100%, parte do CapEx fica de fora do estudo.
- **O ano 1 é o ano da data de partida**, não o ano em que a operação começa.
- **A data de partida muda o ano-calendário dos estudos**, não a duração da obra.
- **Estudo vinculado acompanha o cronograma.** Mudar uma duração muda o VPL do estudo. Use revisões ([capítulo 11](11-revisoes-comparacao-e-saidas.md)) para registrar a situação antes de uma mudança grande.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| *Há dependências em círculo; o cálculo está suspenso* | Há uma volta A → B → A | Revise as predecessoras; remova uma das ligações |
| *Nenhuma atividade tem custo ainda* | Nenhuma atividade tem custo definido | Em **Editar**, escolha a origem do custo |
| *A Área "30" fica 70,0% distribuída (faltam 30,0%)* | Sobra parte da Área sem atividade | Distribua o restante em outra atividade ou ajuste os percentuais |
| *A Área "X" fica 130% distribuída (sobram 30%)* | As atividades somam mais que a Área | Reduza os percentuais |
| **CapEx programado** abaixo de 100% | Alguma Área não foi totalmente distribuída | Confira cada atividade com custo |
| O botão **Aplicar a todos os estudos do projeto** está cinza | O projeto não tem estudos ou o cronograma não calcula | Crie um estudo ([capítulo 15](15-criar-o-estudo.md)) ou corrija o cronograma |
| A partida não mudou depois de atrasar uma atividade | A atividade tem folga | Esperado. Só o atraso além da folga move a partida |
| O estudo não acompanhou a mudança | O estudo não está vinculado | Aplique de novo, com **Manter vinculado** marcado |
| Os botões de edição não aparecem | Seu papel é Gerência ou Somente leitura | Peça a um Administrador ou Orçamentista |

## Veja também

- Capítulo anterior: [13. Os montadores](13-montadores.md). Próximo: [15. Criar o estudo](15-criar-o-estudo.md).
- Antes: [9. Do preço ao total geral](09-do-preco-ao-total-geral.md) (as Áreas do Mapa que alimentam o custo).
- No curso: [Módulo 6. Planejamento e cronograma](../curso/06-planejamento-e-cronograma.md) (caminho crítico, folga, desembolso e anos de obra).
