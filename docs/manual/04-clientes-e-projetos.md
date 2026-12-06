# 4. Clientes e projetos

**Para que serve:** organizar o trabalho. Todo orçamento, custo de operação, cronograma e estudo do FCapEx mora dentro de um **projeto**, e todo projeto pertence a um **cliente**.
**Quem faz:** o **Administrador** cria clientes. O **Administrador** e o **Orçamentista** criam e editam projetos.
**Quanto tempo leva:** 5 minutos.
**Antes de começar:** ter a empresa criada ([capítulo 2](02-primeiros-passos.md)). Saber o nome do cliente e do projeto e, se já souber, a **fase** e a **classe de estimativa** (veja o [Módulo 1 do curso](../curso/01-estimativa-e-maturidade.md)).
**Depois deste capítulo:** você tem um projeto criado e conhece cada aba do espaço de trabalho dele.

---

## 1. Como o FCapEx organiza as coisas

O sistema trabalha com quatro "níveis", do maior para o menor:

```
Empresa
 └─ Cliente
     └─ Projeto
         ├─ Mapas de Preços (CapEx)     ← cada Mapa é um orçamento, com revisões
         ├─ OpEx                        ← orçamentos de custos de operação
         ├─ Cronograma                  ← atividades, marcos e prazos
         └─ Estudos (Modelo de Negócio) ← viabilidade: VPL, TIR, payback…
```

| Nível | O que é | Exemplo |
|---|---|---|
| **Cliente** | Quem é dono do investimento (pode ser a sua própria empresa ou um cliente da consultoria) | Siderúrgica Exemplo |
| **Projeto** | Um investimento específico, em uma **fase** e uma **classe de estimativa** | Planta de Britagem · FEL 2 · Classe 4 |
| **Mapa de Preços** | Um orçamento de CapEx do projeto (por exemplo, um por disciplina ou por pacote) | PX-0001 Obras civis |
| **Estudo** | Uma análise de viabilidade do projeto (pode haver várias alternativas) | Alternativa A, Alternativa B |

Ao **excluir** um cliente ou um projeto, tudo o que está dentro dele é excluído junto. O sistema sempre pergunta antes e mostra quantos itens serão perdidos.

---

## 2. Criar um cliente

> Só o **Administrador** cria e exclui clientes.

1. No menu lateral, abra **Projetos**.
2. No fim da coluna de clientes (à esquerda), clique em **+ Novo cliente**.
3. Digite o nome do cliente.

   ![Novo cliente](img/04-01-novo-cliente.png)

4. Clique em **Criar cliente** (ou aperte Enter). Para desistir, **Cancelar** ou Esc.

O cliente aparece na lista, com o resumo *"N projetos · M Mapas"*. Clique no nome dele para ver os projetos.

**Excluir cliente:** passe pelo ícone de lixeira ao lado do nome e confirme em **Excluir cliente**. O aviso mostra quantos projetos e Mapas serão apagados com ele.

---

## 3. Criar um projeto

1. Selecione o cliente na lista à esquerda.
2. Clique em **Novo projeto**, no alto da tela.
3. Preencha:

   | Campo | O que colocar |
   |---|---|
   | **Nome do projeto** | O nome pelo qual todos conhecem o investimento. Obrigatório. |
   | **Fase** | Texto livre: *FEL 2*, *Projeto Básico*, *Estudo de Viabilidade*… (até 120 caracteres). Opcional. |
   | **Classe AACE** | De **5** (menos definida) a **1** (mais definida). Opcional. |

   ![Formulário de novo projeto](img/04-02-novo-projeto.png)

4. Clique em **Criar projeto**.

> **Fase e classe podem ficar em branco** e ser preenchidas depois, mas sem a classe o sistema **não avalia a maturidade** do orçamento (veja o capítulo [10. Maturidade e classe AACE](10-maturidade-e-classe-aace.md)). Se não tiver certeza, escolha a classe que melhor descreve o estágio atual de definição do projeto; você pode mudar depois.

> **O projeto nasce com uma cópia dos Padrões da empresa:** BDI, moedas e câmbio, tributos e fretes. Cada projeto passa a ter os seus próprios, que podem ser ajustados sem afetar os outros ([capítulo 5](05-padroes-e-parametros.md)).

### O cartão do projeto

Cada projeto aparece como um cartão na lista do cliente:

![Cartão do projeto](img/04-07-cartao-projeto.png)

- O **nome** é um link para abrir o projeto.
- A etiqueta mostra a **fase e a classe** (*"FEL 2 · Classe 4"*, ou *"fase não informada"* e *"sem classe"* quando em branco).
- Embaixo, a contagem de **Mapas de Preços** e **estudos**.
- **Abrir projeto** entra no espaço de trabalho. **Excluir projeto** (Administrador e Orçamentista) pede confirmação e apaga também os Mapas e os estudos do projeto.

---

## 4. O espaço de trabalho do projeto

Ao abrir o projeto, você vê o **cabeçalho** (o caminho *Projetos › Cliente*, o nome, a fase e a classe, e as contagens) e uma **linha de abas**:

![Visão geral do projeto](img/04-03-visao-geral.png)

![Abas do projeto](img/04-04-abas.png)

| Aba | Para que serve | Capítulo |
|---|---|---|
| **Visão geral** | Resumo do projeto: CapEx, pendências, resultado do estudo e maturidade | este capítulo |
| **CapEx** | Os Mapas de Preços (orçamentos) do projeto | 6 a 11 |
| **OpEx** | Orçamentos de custos de operação, com os montadores | 12 e 13 |
| **Cronograma** | Atividades, dependências e caminho crítico | 14 |
| **BDI** | BDIs do projeto | 5 |
| **Parâmetros** | Moedas, tributos e fretes do projeto | 5 |
| **Maturidade** | Fase, classe e avaliação das cotações firmes | 10 |
| **Modelo de Negócio** | Estudos de viabilidade (VPL, TIR, payback, risco) | 15 a 19 |

### A Visão geral

É a tela de entrada. Tem quatro indicadores no alto:

- **CapEx:** soma do Total geral de todos os Mapas do projeto, com a contagem de Mapas.
- **Itens com pendência:** quantas linhas estão incompletas ou com erro nos Mapas.
- **Modelo de Negócio:** o VPL e a TIR do melhor estudo (ou *"nenhum estudo ainda"*).
- **Maturidade:** o percentual de preço firme e o selo de aderência à meta da classe.

Logo abaixo:

- **Montadores deste projeto:** uma tabela com CapEx, OpEx, Cronograma e Modelo de Negócio, cada um com a sua situação e o botão **Abrir**.
- **Configuração própria do projeto:** botões de atalho para as abas **BDI**, **Parâmetros** e **Maturidade**. O botão **Copiar de outro projeto…** fica dentro de cada uma dessas abas.

### Nome e data de partida

No fim da Visão geral (visível para quem pode editar), você altera o **nome do projeto** e a **data de partida**.

![Nome e data de partida](img/04-05-nome-partida.png)

> **A data de partida é o início da obra.** Ela é o dia 0 do cronograma e a base dos anos de obra e do orçamento por ano-calendário da Carteira. Quando você cria o projeto, ela começa com a **data de hoje**: ajuste para a data real prevista antes de montar o cronograma e os estudos.

### Fase e classe

Para mudar a fase e a classe depois de criar o projeto, abra a aba **Maturidade**:

![Fase e classe do projeto](img/04-06-fase-classe.png)

Altere a **Fase**, escolha a **Classe AACE** e clique em **Salvar**. Logo abaixo o sistema mostra a regra da classe escolhida (*"Classe 4: maturidade do projeto 1% a 15% · meta de cotações firmes 0% a 20%"*).

---

## O que observar

- **Uma classe por projeto.** A classe vale para todos os Mapas do projeto. Se um mesmo investimento está em fases diferentes em partes diferentes, o mais comum é criar projetos separados.
- **Atualize a classe quando o projeto evoluir.** Ao passar de *FEL 2* para *Projeto Básico*, mude a fase e a classe: a meta de cotações firmes muda junto, e o aviso de maturidade passa a cobrar mais.
- **A data de partida mexe em vários resultados** (cronograma, anos de obra, orçamento da Carteira). Confira-a antes de apresentar números.
- **Quem só consulta** (Gerência e Somente leitura) vê tudo, mas não tem os botões de criar, editar ou excluir.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| *"Nenhum cliente cadastrado."* | Ainda não há clientes e você não é Administrador | Peça a um Administrador para criar o cliente |
| O botão **Novo projeto** não aparece | Nenhum cliente está selecionado, ou o seu papel é de consulta | Clique no cliente na lista; verifique o seu papel ([capítulo 3](03-equipe-e-permissoes.md)) |
| *"fase não informada"* e *"sem classe"* no cartão | Fase e classe foram deixadas em branco | Preencha na aba **Maturidade** |
| *"informe a classe"* no indicador de maturidade | O projeto não tem classe | Escolha a classe na aba **Maturidade** |
| Excluí um projeto sem querer | A exclusão apaga Mapas e estudos | Não há desfazer. Por isso o sistema pede confirmação e mostra as quantidades antes de excluir |

## Veja também

- Capítulo anterior: [3. Equipe e permissões](03-equipe-e-permissoes.md). Próximo: [5. Padrões da empresa e parâmetros do projeto](05-padroes-e-parametros.md).
- No curso: [Módulo 1. Estimativa de custos e classes de maturidade](../curso/01-estimativa-e-maturidade.md).
