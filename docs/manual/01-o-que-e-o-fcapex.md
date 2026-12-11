# 1. O que é o FCapEx e como ele pensa

**Para que serve:** dar a visão geral do sistema antes de qualquer clique: o que ele faz, em que ordem se trabalha e onde cada coisa fica.
**Quem lê:** todos. É o capítulo-guia: se você só tiver tempo para um, leia este.
**Quanto tempo leva:** 10 minutos de leitura.
**Depois deste capítulo:** você sabe o caminho **do orçamento à decisão de investimento** e qual capítulo do manual abrir em cada etapa.

---

## 1. A ideia em uma página

Toda decisão de investimento em obra ou ativo industrial começa com uma pergunta: **"quanto custa, e vale a pena?"**. Para responder, três coisas precisam andar juntas:

1. **O custo de implantar** (CapEx): quanto custa construir, comprar e montar.
2. **O custo e o resultado de operar** (OpEx e receitas): quanto custa manter funcionando e quanto isso rende ou economiza.
3. **O quando**: o cronograma, porque dinheiro gasto em anos diferentes vale diferente.

O FCapEx junta as três em um só lugar, para que o orçamento **alimente** a decisão sem retrabalho de planilha:

| Etapa | O que você faz | Onde fica |
|---|---|---|
| **Orçar** | Monta os **Mapas de Preços** (orçamentos de CapEx) a partir da PQ, com câmbio, fretes, BDI e tributos | aba **CapEx** |
| **Confiar** | Avalia o quanto do orçamento tem **preço firme**, em relação à classe de estimativa | aba **Maturidade** |
| **Operar** | Monta os custos de operação (mão de obra, frota, energia, outros) | aba **OpEx** |
| **Planejar** | Monta o cronograma e o desembolso por ano | aba **Cronograma** |
| **Decidir** | Roda o estudo de viabilidade: VPL, TIR, payback, risco, cenários | aba **Modelo de Negócio** |
| **Priorizar** | Compara os estudos de todos os projetos dentro do orçamento disponível | menu **Carteira de Investimentos** |

---

## 2. Os quatro elementos

Tudo no FCapEx se organiza em uma escada:

```
Empresa
 └─ Cliente
     └─ Projeto
         ├─ Mapas de Preços (CapEx)
         ├─ OpEx
         ├─ Cronograma
         └─ Estudos (Modelo de Negócio)
```

- **Cliente:** de quem é o investimento.
- **Projeto:** um investimento específico, com fase e classe de estimativa.
- **Mapa de Preços:** um orçamento de CapEx. É uma tabela com cada item da PQ (descrição, quantidade, preço, moeda, tipo, natureza, frete, BDI, tributos) e o **Total geral** calculado. Tem **revisões**.
- **Estudo:** uma análise de viabilidade. O estudo **puxa** o CapEx dos Mapas, o OpEx e o cronograma, e gera os indicadores.

Detalhes no [capítulo 4](04-clientes-e-projetos.md).

---

## 3. Mapa das telas

### O menu lateral

| Item | Para que serve | Quem vê |
|---|---|---|
| **Projetos** | Clientes e projetos. É a tela de trabalho | todos |
| **Biblioteca** | Arquivos de PQ (planilhas de quantidades) enviados para importar | todos |
| **Padrões da empresa** | BDIs, CPUs, taxas de escalation, moedas, tributos e fretes que cada projeto novo recebe de cópia | Administrador |
| **Carteira de Investimentos** | Compara os estudos e mostra o que cabe no orçamento de investimento | Administrador e Gerência |
| **Equipe** | Quem faz parte da empresa e o papel de cada um | todos |

### As abas do projeto

| Aba | Para que serve | Capítulos |
|---|---|---|
| **Visão geral** | Resumo e atalhos | 4 |
| **CapEx** | Mapas de Preços (orçamentos) | 6 a 11 |
| **OpEx** | Custos de operação e montadores | 12 e 13 |
| **Cronograma** | Atividades, prazos e caminho crítico | 14 |
| **BDI**, **CPU**, **Escalation** e **Parâmetros** | Regras de cálculo do projeto e composições de preços | 5 |
| **Maturidade** | Fase, classe e avaliação das cotações firmes | 10 |
| **Modelo de Negócio** | Estudos de viabilidade | 15 a 19 |

---

## 4. Como o FCapEx "pensa"

Alguns princípios explicam quase tudo o que você vai ver. Vale conhecê-los antes:

**1. O orçamento é uma tabela que se calcula sozinha.** Você preenche quantidade, preço, moeda, tipo e natureza; o sistema calcula frete, BDI, tributos e o Total geral. Uma coluna **Check** diz se a linha está **OK**, **Incompleta** ou com **Erro**, e explica o motivo.

**2. Cada projeto tem as suas regras.** Câmbio, tributos, fretes e BDI são **copiados** do padrão da empresa quando o projeto nasce e a partir daí são **do projeto**. Assim, um orçamento antigo não muda sozinho quando o dólar muda ([capítulo 5](05-padroes-e-parametros.md)).

**3. Orçamento tem versões.** Cada Mapa tem **revisões** emitidas e congeladas. A revisão que você está editando é o rascunho de trabalho; ao emitir, ela vira registro e uma nova é aberta ([capítulo 11](11-revisoes-comparacao-e-saidas.md)).

**4. Nem todo preço vale o mesmo.** Cada linha registra a **origem do preço** (contrato, cotação firme, composição, histórico, benchmark…). O sistema mede quanto do valor tem preço firme e compara com o que a **classe de estimativa** do projeto pede ([capítulo 10](10-maturidade-e-classe-aace.md)).

**5. O estudo se alimenta do orçamento.** O CapEx do estudo vem dos Mapas, o OpEx dos orçamentos de operação, e o desembolso do cronograma. Se o orçamento mudar, o estudo reflete a mudança.

**6. Tudo é por empresa.** Os dados de uma empresa não aparecem em outra, e cada pessoa vê o que o seu papel permite ([capítulo 3](03-equipe-e-permissoes.md)).

**7. O sistema avisa em vez de adivinhar.** Moeda sem câmbio, tributos somando 100%, estudo sem horizonte: em vez de gerar um número duvidoso, o FCapEx marca o problema e diz como corrigi-lo.

---

## 5. O caminho completo, passo a passo

Se fosse montar tudo do zero, esta seria a ordem:

| # | Etapa | Capítulo |
|:---:|---|:---:|
| 1 | Criar a conta e a empresa | 2 |
| 2 | Convidar a equipe e definir papéis | 3 |
| 3 | Criar o cliente e o projeto (fase e classe) | 4 |
| 4 | Acertar câmbio, tributos, fretes e BDI | 5 |
| 5 | Enviar a PQ para a Biblioteca | 6 |
| 6 | Criar o Mapa de Preços e importar a PQ | 7 |
| 7 | Trabalhar a grade: preços, tipo, natureza, frete, BDI | 8 e 9 |
| 8 | Informar a origem dos preços e avaliar a maturidade | 10 |
| 9 | Emitir a revisão e comparar com a anterior | 11 |
| 10 | Montar o OpEx (e os montadores) | 12 e 13 |
| 11 | Montar o cronograma | 14 |
| 12 | Criar o estudo de viabilidade e ler os resultados | 15 a 19 |
| 13 | Comparar com os outros projetos na Carteira | 20 |
| 14 | Exportar e apresentar | 21 |

O **Anexo A** refaz esse caminho inteiro com um projeto fictício, com os números esperados em cada etapa.

---

## 6. O que o FCapEx não faz

É importante saber o limite para não esperar o que o sistema não entrega. O **Anexo C** traz a lista completa; por enquanto, tenha em mente que o FCapEx **não** é:

- um sistema de **controle de obra ou de contratos** (ele orça e analisa; não acompanha a execução);
- um **ERP** ou sistema contábil;
- um **simulador de financiamento do projeto**, nem de **capital de giro**;
- uma **auditoria tributária**: as alíquotas são **suas** e devem ser validadas pelo seu tributarista;
- um simulador de **Monte Carlo**: o risco é analisado por **sensibilidade (tornado) e cenários** ([capítulo 18](18-risco-e-cenarios.md)).

---

## 7. Como usar este manual com o curso

O **manual** ensina **a usar o sistema**: onde clicar e o que cada campo faz. O **curso teórico** ensina **o porquê**: o que é uma classe de estimativa, como funciona o BDI, o que significa VPL. Eles se complementam:

- Cada capítulo do manual termina com **"Veja também"** apontando o módulo do curso correspondente.
- Cada módulo do curso termina com **"No FCapEx"**, apontando o capítulo do manual que aplica o conceito.

| Se você é… | Comece por |
|---|---|
| **Orçamentista** | Capítulos 1 a 11; curso: módulos 0A, 1, 2, 3 e 4 |
| **Engenheiro de custos** | Capítulos 1 a 14; curso: módulos 0A e 1 a 6 |
| **Analista de investimentos** | Capítulos 1 a 5 e 12 a 21; curso: módulos 0B, 1, 3 (resumo), 5 e 7 a 10 |
| **Gestor** | Capítulos 1, 3, 4, 17, 20 e 21; curso: leitura rápida dos módulos 1, 7, 9 e 10 |

---

## Veja também

- Próximo capítulo: [2. Primeiros passos](02-primeiros-passos.md).
- No curso: [Módulo 0. Nivelamento e como usar o curso](../curso/00-nivelamento.md).
