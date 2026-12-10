# 10. Maturidade e classe AACE

**Para que serve:** dizer **quanto do seu orçamento está amarrado a preço firme** e comparar isso com o que se espera da **classe de estimativa** do projeto. É o indicador que mostra se o orçamento está "no ponto" para a fase em que o projeto está.
**Quem faz:** **Administrador** e **Orçamentista** informam a **origem do preço** em cada linha e a **fase e classe** do projeto. Todos os papéis veem os indicadores.
**Quanto tempo leva:** 15 minutos para ler; preencher a origem do preço leva alguns segundos por linha.
**Antes de começar:** ter um Mapa com itens calculados ([capítulo 9](09-do-preco-ao-total-geral.md)) e saber a **classe** do projeto ([capítulo 4](04-clientes-e-projetos.md)). Se a ideia de classe AACE for nova para você, leia antes o [Módulo 1 do curso](../curso/01-estimativa-e-maturidade.md).
**Depois deste capítulo:** você sabe preencher a origem do preço, ler o indicador de maturidade no Mapa, no projeto e na Carteira, e interpretar as quatro situações: *Muito abaixo*, *Abaixo*, *Dentro* e *Acima da meta*.

> ⚠️ **Para validação de um especialista.** As **faixas de maturidade do projeto** por classe seguem a recomendação AACE 18R-97 (reproduzidas de memória; confirmar com a norma antes de publicar). A **meta de cotações firmes por classe** (0%, 0 a 20%, 40 a 60%, 70 a 90%, 90 a 100%) **não é da AACE**: é uma regra de trabalho adotada pelo FCapEx. Se a sua empresa usa outra meta, trate o indicador como orientação e não como regra.
>
> O exemplo continua sendo a **Planta de Britagem** (FEL 2, Classe 4) do capítulo 9. Todos os números foram conferidos por teste automático.

---

## 1. O que o sistema mede

O FCapEx calcula, para cada Mapa de Preços:

> **Maturidade do orçamento = valor com preço firme ÷ valor total do Mapa**

- **Valor** é o **Total geral** de cada linha ([capítulo 9](09-do-preco-ao-total-geral.md)), não a quantidade de linhas. Uma linha de R$ 5 milhões pesa mais do que cem linhas de R$ 1 mil.
- **Preço firme** são as linhas cuja **origem do preço** é *Contrato ou pedido de compra emitido* ou *Cotação firme de fornecedor*. Todas as outras origens contam como estimativa.
- Entram só as linhas **calculadas** (com Check **OK**). Títulos e linhas **Incompletas** ou com **Erro** ficam de fora.

O resultado é comparado com a **meta de cotações firmes da classe** do projeto, e o sistema diz se você está **dentro**, **abaixo** ou **acima** dela.

> Não confunda com a **maturidade do projeto** (grau de definição da engenharia, por exemplo 1% a 15% na Classe 4). Essa é só **informativa**: aparece na tela para dar contexto, mas **não entra na conta**. A aderência compara **apenas** as cotações firmes com a meta.

---

## 2. Informar a origem do preço em cada linha

A coluna **Origem do preço** fica no bloco **Cotação** do Mapa ([capítulo 7](07-criar-um-mapa-de-precos.md)). Em cada linha, escolha na lista:

| Origem | Conta como firme? | Quando usar |
|---|:-:|---|
| **Contrato ou pedido de compra emitido** | ✅ Sim | O fornecedor já está contratado e o valor está fechado |
| **Cotação firme de fornecedor** | ✅ Sim | Proposta formal, com validade e escopo definidos |
| **Cotação orçamentária** | Não | O fornecedor deu um valor indicativo, sem compromisso |
| **Composição de preços unitários** (CPU) | Não | Preço montado pela equipe (insumos × coeficientes). Ao escolher uma CPU na linha, esta origem é marcada **automaticamente** ([capítulo 5](05-padroes-e-parametros.md#7-cpu-composição-de-preços-unitários)) |
| **Histórico de projetos anteriores** | Não | Valor de obra semelhante, atualizado |
| **Benchmark de mercado** | Não | Referência de publicação ou base de preços |
| **Estimativa paramétrica** | Não | Relação simples (R$/m², R$/kW, % do total) |

No exemplo, a equipe informou:

| Linha | Origem do preço |
|---|---|
| 1.1.1 Escavação · 1.1.2 Aterro · 1.2.1 Concreto | Composição de preços unitários |
| 1.2.2 Aço CA-50 · 1.3.1 Britador | Cotação orçamentária |
| 1.3.2 Correia transportadora | **Cotação firme de fornecedor** |

![Coluna Origem do preço na grade](img/10-02-coluna-origem.png)

> **A coluna não está no seu Mapa?** Ela faz parte do **modelo de colunas** do Mapa. Abra **Gerenciar colunas** e marque **Origem do preço** ([capítulo 8](08-a-grade-de-trabalho.md)). Se ela vier na planilha de quantidades, o cabeçalho deve ser *Origem do preço*, *Fonte do preço* ou *Tipo de cotação* na importação ([capítulo 6](06-biblioteca-e-importacao.md)). Um cabeçalho só *Origem* vira **Natureza**.
>
> **Linha sem origem** conta como **não firme** e aparece como *"sem origem do preço informada"* no detalhe. Ela **não** gera erro nem alerta na grade.

---

## 3. Ler o indicador no Mapa

Acima da grade, ao lado dos totais, há o cartão de **Maturidade**. Ele mostra a fase, a classe, o **percentual firme** e a situação em relação à meta.

Logo que o Mapa é criado, ainda **sem nenhuma origem informada**, o cartão mostra:

![Indicador de maturidade sem nenhuma origem informada](img/10-01-indicador-sem-origem.png)

> ⚠️ **Atenção: "Dentro da meta" com 0% firme.** Na **Classe 4** a meta é de **0% a 20%**. Como 0% está dentro dessa faixa, o indicador mostra **Dentro da meta** mesmo que **nenhuma origem tenha sido informada**. Não é um erro do sistema: é a consequência de a meta incluir o zero. Antes de confiar no selo, confira no detalhe (seção 4) se aparece *"N linhas sem origem do preço informada"*.

Depois de informar as origens, o cartão passa a refletir o orçamento:

![Indicador de maturidade com a correia em cotação firme](img/10-03-indicador-dentro.png)

Aqui só a correia está em cotação firme: **R$ 1.144.066,12** de **R$ 8.193.162,87**, ou seja, **14,0%** do valor. A meta da Classe 4 é de 0% a 20%, portanto: **Dentro da meta**.

**Clique no cartão** para abrir o detalhe.

---

## 4. O detalhe da maturidade

O clique leva à aba **Maturidade** do projeto, com o Mapa selecionado:

![Detalhe da maturidade do Mapa](img/10-04-cartao-maturidade.png)

De cima para baixo:

| Elemento | O que mostra |
|---|---|
| **Selo** (canto superior direito) | A situação: *Muito abaixo da meta*, *Abaixo da meta*, *Dentro da meta* ou *Acima da meta* |
| **Fase e classe** | Os dados do projeto, com a maturidade do projeto (**1% a 15%**) e a **meta de cotações firmes** (**0% a 20%**) |
| **Número grande** | O percentual firme e os valores: *"R$ 1.144.066,12 de R$ 8.193.162,87"* |
| **Barra** | De 0% a 100%. A parte **tracejada** é a **faixa da meta**; a parte cheia é o valor atual |
| **Barra de composição** e legenda | O valor do Mapa por **origem do preço**, em percentual e em reais |
| **Rodapé** | Quantas linhas têm valor e quantas estão **sem origem informada** |

Abaixo do cartão, a página lista os **Mapas de Preços do projeto**, cada um com sua barra, percentual e situação, ao lado da tabela **Referência AACE**, com a classe do projeto em destaque:

![Lista de Mapas e tabela de referência AACE](img/10-05-lista-e-referencia.png)

Os botões do cartão: **Fechar** (esconde o detalhe) e **Abrir Mapa** (volta à grade).

### As quatro situações

| Situação | Quando acontece | Como ler |
|---|---|---|
| **Muito abaixo da meta** | Percentual firme **mais de 20 pontos percentuais** abaixo do mínimo da meta | Há muita estimativa para o que a classe pede |
| **Abaixo da meta** | Abaixo do mínimo, mas por até 20 pontos | Faltam cotações firmes |
| **Dentro da meta** | Entre o mínimo e o máximo da meta (inclusive) | O orçamento está no ponto da classe |
| **Acima da meta** | Acima do máximo da meta | Há **mais** preço firme do que a classe pede |

"Acima" **não é um problema de qualidade**. Significa que o orçamento está mais firme do que a classe declarada. Duas leituras são possíveis: ou o projeto **já avançou** e a classe pode ser revista para cima (por exemplo, de 4 para 3), ou foi gasto esforço de cotação **antes da hora**.

---

## 5. O que acontece quando o preço firme sobe

Veja o mesmo Mapa depois que o **britador** (a linha de maior valor) passa de *Cotação orçamentária* para **Cotação firme**:

![Indicador acima da meta](img/10-06-indicador-acima.png)

![Detalhe acima da meta](img/10-07-cartao-acima.png)

| | Antes | Depois |
|---|---:|---:|
| Valor firme | R$ 1.144.066,12 | R$ 6.292.826,45 |
| Percentual firme | 14,0% | **76,8%** |
| Situação na Classe 4 (0% a 20%) | Dentro da meta | **Acima da meta** |

Os **números do Mapa não mudam**: o total é o mesmo R$ 8.193.162,87. Só mudou **a confiança** no preço de uma linha que pesa 63% do orçamento. O percentual de maturidade é, portanto, **muito sensível às poucas linhas grandes**: uma única cotação firme de um equipamento principal basta para mudar a situação.

### O mesmo percentual em outras classes

O selo depende da **classe do projeto**. Com 76,8% de preço firme:

| Classe | Meta de cotações firmes | Situação |
|:-:|:-:|---|
| 5 | 0% | Acima da meta |
| 4 | 0% a 20% | Acima da meta |
| 3 | 40% a 60% | Acima da meta |
| 2 | 70% a 90% | **Dentro da meta** |
| 1 | 90% a 100% | Abaixo da meta |

---

## 6. Fase e classe do projeto

A fase e a classe ficam na aba **Maturidade** do projeto, no bloco **Fase e classe do projeto** ([capítulo 4](04-clientes-e-projetos.md)):

- **Fase** é texto livre (*FEL 2*, *Projeto Básico*…).
- **Classe AACE** é uma escolha de 1 a 5.
- O botão **Salvar** só aparece para **Administrador** e **Orçamentista**. Quem tem papel de **gerência** ou **leitura** consulta, mas não grava alterações.
- Ao mudar a classe e clicar em **Salvar**, **todos os selos do projeto são recalculados** na hora.

A tabela de referência que o sistema usa:

| Classe | Nome usual | Maturidade do projeto (informativa) | Meta de cotações firmes |
|:-:|---|:-:|:-:|
| 5 | Ordem de grandeza | 0% a 2% | 0% |
| 4 | Estudo | 1% a 15% | 0% a 20% |
| 3 | Orçamento | 10% a 40% | 40% a 60% |
| 2 | Controle | 30% a 75% | 70% a 90% |
| 1 | Verificação | 65% a 100% | 90% a 100% |

> Para **copiar a fase e a classe** de outro projeto, use **Copiar de outro projeto…** no projeto de destino ([capítulo 5](05-padroes-e-parametros.md)). Elas só vêm de **outro projeto**, nunca dos Padrões da empresa.

---

## 7. Onde mais a maturidade aparece

| Onde | O que aparece |
|---|---|
| **Cabeçalho do Mapa** | O cartão de Maturidade, com o percentual e o selo |
| **Visão geral do projeto** | O percentual firme **somando todos os Mapas** do projeto, e o selo |
| **Aba Maturidade do projeto** | O detalhe de cada Mapa e a tabela de referência |
| **Carteira** (Administrador e Gerência) | Um chip por estudo: *"Cl. 4 · 14% firme"* ([capítulo 20](20-carteira-de-investimentos.md)) |
| **Excel exportado** | Quadro **Maturidade do Mapa** (fase, classe, % firme, meta e situação) e o valor **por origem do preço** ([capítulo 11](11-revisoes-comparacao-e-saidas.md)); só aparece se a coluna *Origem do preço* estiver no Mapa |

---

## O que observar

- ⚠️ **A meta por classe é uma regra do FCapEx**, não da AACE. Mostre-a como referência; a decisão de "o orçamento está maduro o suficiente" continua sendo do responsável técnico.
- ⚠️ **As faixas de precisão e de maturidade da AACE** variam com o setor e o processo; valide com o especialista da sua empresa antes de citá-las em documentos externos.
- **A conta é por valor, não por linhas.** Poucas linhas grandes dominam o resultado. Se a lista de equipamentos principais ainda está sem cotação firme, o percentual vai ficar baixo mesmo com centenas de linhas "firmes".
- **Cotação firme tem validade.** O sistema não controla datas: se a proposta venceu, mude a origem para *Cotação orçamentária* (ou outra), senão o indicador **superestima** a maturidade.
- **CPU não é preço firme.** Composição detalhada depende dos insumos e dos coeficientes que a equipe escolheu; não é compromisso de fornecedor.
- **Sem origem = não firme.** Linhas em branco não geram alerta, mas puxam o percentual para baixo e aparecem no rodapé do detalhe.
- **Só linhas calculadas entram.** Uma linha Incompleta ou com Erro não conta nem no total nem no firme ([capítulo 9](09-do-preco-ao-total-geral.md)).
- **Sem classe, sem selo.** Com a classe em branco, o cartão mostra o percentual e o aviso *"informe a classe"*.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| Selo **Dentro da meta** com 0% firme | Classes 4 e 5 aceitam 0%; ninguém informou origem | Preencha a origem do preço e confira o rodapé do detalhe |
| *"N linhas sem origem do preço informada"* | Existem linhas com a origem em branco | Complete a coluna *Origem do preço* |
| *"informe a classe"* no lugar do selo | O projeto não tem classe | Aba **Maturidade** do projeto › escolha a **Classe AACE** › **Salvar** |
| Não encontro a coluna *Origem do preço* | O Mapa foi criado sem essa coluna | **Gerenciar colunas** › marque *Origem do preço* |
| O percentual não bate com o que eu esperava | Linhas incompletas ou com erro não entram | Corrija as linhas pendentes ([capítulo 9](09-do-preco-ao-total-geral.md)) |
| **Acima da meta** e eu achava que era bom | O orçamento está mais firme do que a classe pede | Avalie se a classe do projeto pode ser revista |

## Veja também

- Capítulo anterior: [9. Do preço unitário ao total geral](09-do-preco-ao-total-geral.md). Próximo: [11. Revisões, comparação e saídas](11-revisoes-comparacao-e-saidas.md).
- No curso: [Módulo 1. Estimativa e maturidade](../curso/01-estimativa-e-maturidade.md) (classes AACE, faixas de erro e a conta da maturidade) e [Módulo 4. Analisar um orçamento](../curso/04-analisar-um-orcamento.md).
