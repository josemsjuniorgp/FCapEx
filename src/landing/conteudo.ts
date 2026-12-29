/**
 * Textos da página inicial (landing). Tudo o que está aqui descreve o que o sistema faz de fato
 * (conferido com o manual e com os Termos de Uso). Para mudar um texto, edite aqui; o layout fica em Landing.tsx.
 */
import maturidade from './img/maturidade.webp';
import cronograma from './img/cronograma.webp';
import indicadores from './img/indicadores.webp';
import tornado from './img/tornado.webp';
import carteira from './img/carteira.webp';
import { RESPONSAVEL } from '../dominio/legal';

export const IMG = { maturidade, cronograma, indicadores, tornado, carteira };

export const NAV: [string, string][] = [
  ['#solucao', 'Solução'], ['#como-funciona', 'Como funciona'], ['#para-quem', 'Para quem'], ['#planos', 'Planos'], ['#perguntas', 'Perguntas'], ['#contato', 'Contato'],
];

export const PERFIS: { nome: string; texto: string }[] = [
  { nome: 'Orçamentista', texto: 'Monta o Mapa de Preços linha a linha, com câmbio, BDI, fretes e tributos calculados e um semáforo que mostra o que falta preencher.' },
  { nome: 'Engenheiro de custos', texto: 'Acompanha revisões, compara versões e vê a maturidade do orçamento e a classe da estimativa (AACE).' },
  { nome: 'Analista de investimentos', texto: 'Transforma CapEx, receitas e OpEx em fluxo de caixa, com VPL, TIR, payback, risco e cenários.' },
  { nome: 'Gestor', texto: 'Compara estudos na Carteira de Investimentos e escolhe o que financiar dentro do orçamento de cada ano.' },
];

export interface Recurso { titulo: string; texto: string }
export interface Etapa { id: string; rotulo: string; chamada: string; recursos: Recurso[]; imagem: string; legenda: string }

export const ETAPAS: Etapa[] = [
  {
    id: 'orcar', rotulo: 'Orçar', chamada: 'Monte o orçamento de CapEx com as regras do Brasil',
    imagem: IMG.maturidade, legenda: 'Maturidade do Mapa: quanto do valor tem preço firme e em que classe AACE a estimativa se encaixa.',
    recursos: [
      { titulo: 'Mapas de Preços', texto: 'Importe a planilha de quantidades, trabalhe numa grade com filtros, emita revisões e compare uma com a outra.' },
      { titulo: 'Do preço ao total geral', texto: 'Câmbio, BDI, fretes, tributos “por dentro” e provisão, linha a linha, com um Check que aponta o que está incompleto.' },
      { titulo: 'Maturidade e classe AACE', texto: 'Veja o percentual do valor com preço firme e se o orçamento está dentro da meta da fase do projeto.' },
    ],
  },
  {
    id: 'operar', rotulo: 'Operar', chamada: 'Projete os custos de operação e o cronograma da obra',
    imagem: IMG.cronograma, legenda: 'Cronograma com EAP, caminho crítico, folgas e o CapEx de cada atividade.',
    recursos: [
      { titulo: 'OpEx do projeto', texto: 'Custos fixos e variáveis, com montadores para mão de obra, frota e equipamentos e energia elétrica.' },
      { titulo: 'Cronograma e Gantt', texto: 'EAP, dependências, caminho crítico e folgas, com datas calculadas a partir da partida do projeto.' },
      { titulo: 'Desembolso do CapEx', texto: 'O cronograma distribui o CapEx pelos anos de obra e alimenta o estudo de viabilidade.' },
    ],
  },
  {
    id: 'decidir', rotulo: 'Decidir', chamada: 'Analise a viabilidade e escolha onde investir',
    imagem: IMG.indicadores, legenda: 'Indicadores do estudo: VPL, TIR, payback, CapEx, OpEx, índice de lucratividade e custo do ciclo de vida.',
    recursos: [
      { titulo: 'Modelo de Negócio', texto: 'Fluxo de caixa do projeto com VPL, TIR, payback, índice de lucratividade e custo do ciclo de vida.' },
      { titulo: 'Risco e cenários', texto: 'Gráfico tornado, ponto de equilíbrio e cenários pessimista e otimista para ver o que mais mexe no resultado.' },
      { titulo: 'Carteira de Investimentos', texto: 'Ranking por índice de lucratividade, orçamento por ano e a melhor combinação de projetos.' },
    ],
  },
];

export const DESTAQUES: { id: string; titulo: string; texto: string; itens: string[]; imagem: string; legenda: string }[] = [
  {
    id: 'risco', titulo: 'Saiba o que mais mexe no resultado',
    texto: 'Cada premissa varia sozinha e o sistema mostra o efeito no VPL. Assim você discute com o comitê o que realmente importa.',
    itens: ['Gráfico tornado ordenado pela amplitude', 'Ponto de equilíbrio de cada premissa', 'Cenários combinados, sem somar efeitos isolados'],
    imagem: IMG.tornado, legenda: 'Tornado: o preço do produto pesa mais que o CapEx.',
  },
  {
    id: 'carteira', titulo: 'Priorize a carteira dentro do orçamento de cada ano',
    texto: 'Compare estudos lado a lado, force ou exclua decisões e veja se existe uma combinação melhor que o ranking simples.',
    itens: ['Ranking por índice de lucratividade', 'Orçamento disponível por ano-calendário', 'Decisões de forçar entrada ou excluir'],
    imagem: IMG.carteira, legenda: 'Carteira de Investimentos com decisões e situação de cada estudo.',
  },
];

export const DIFERENCIAIS: Recurso[] = [
  { titulo: 'Feito para o orçamento brasileiro', texto: 'Valores em reais, câmbio por moeda, BDI e tributos por linha, calculados “por dentro”.' },
  { titulo: 'Manual e curso dentro do sistema', texto: 'Manual passo a passo e curso teórico de custos e análise de investimento, sempre à mão na área logada.' },
  { titulo: 'Cálculo transparente', texto: 'As fórmulas estão documentadas e os exemplos do manual são conferidos por testes automáticos.' },
  { titulo: 'Equipe com papéis', texto: 'Administrador, Orçamentista, Gerência e Somente leitura: cada pessoa vê e edita o que cabe ao seu papel.' },
  { titulo: 'Exporte em Excel', texto: 'Seus Mapas de Preços e estudos saem em Excel quando você quiser.' },
  { titulo: 'Seus dados são seus', texto: 'Nenhuma empresa enxerga os dados de outra. O que sua equipe cadastra pertence à sua empresa.' },
];

export const PASSOS: Recurso[] = [
  { titulo: 'Crie a conta e a empresa', texto: 'Cadastre-se, confirme o e-mail, crie a empresa e convide a equipe com o papel de cada pessoa.' },
  { titulo: 'Monte o orçamento', texto: 'Cadastre o cliente e o projeto, importe a planilha de quantidades e preencha os preços no Mapa.' },
  { titulo: 'Analise e decida', texto: 'Crie o estudo de viabilidade, teste cenários e compare as alternativas na Carteira.' },
];

export { PLANOS, type Plano } from './planos';

export const PERGUNTAS: { p: string; r: string }[] = [
  { p: 'Preciso instalar algum programa?', r: 'Não. O FCapEx funciona no navegador. Você cria a conta, entra e começa a trabalhar.' },
  { p: 'Os valores são em termos reais ou nominais?', r: 'Em termos reais: moeda de hoje, sem inflação, e a taxa de desconto também é real. Se você tem uma taxa nominal, converta-a antes de informar.' },
  { p: 'O FCapEx substitui o parecer do tributarista?', r: 'Não. O sistema aplica as alíquotas e os incentivos que você informa. A validação tributária continua sendo da sua contabilidade.' },
  { p: 'Quem vê os meus dados?', r: 'Só a sua empresa. Dentro dela, cada pessoa tem um papel (Administrador, Orçamentista, Gerência ou Somente leitura) que define o que pode ver e editar.' },
  { p: 'Como o FCapEx trata dados pessoais (LGPD)?', r: 'Tratamos só o necessário para prestar o serviço: e-mail, senha (guardada criptografada), dados de uso e os contatos que você nos envia. Não vendemos dados pessoais e não usamos o conteúdo dos seus projetos para publicidade. Os detalhes estão na Política de Privacidade.' },
  { p: 'Onde ficam armazenados os meus dados?', r: 'Em servidores do Supabase no Brasil (região de São Paulo), com conexão criptografada e isolamento entre empresas. Alguns prestadores, como a hospedagem do site e o envio de e-mails, operam no exterior; por isso pode haver transferência internacional de dados, com as garantias previstas na LGPD, como explicado na Política de Privacidade.' },
  { p: 'O FCapEx usa cookies ou rastreadores?', r: 'Não usamos cookies de publicidade nem ferramentas de análise de visitas. O navegador guarda apenas o necessário para manter você conectado e lembrar preferências de tela, como filtros e larguras de coluna.' },
  { p: 'Posso pedir a exclusão da minha conta e dos meus dados?', r: `Sim. Escreva para ${RESPONSAVEL.emailPrivacidade}. Você também pode pedir acesso, correção ou portabilidade dos seus dados, e respondemos em até 15 dias. Antes de excluir, você pode exportar em Excel seus Mapas, estudos e a Carteira.` },
  { p: 'Posso levar os dados para o Excel?', r: 'Sim. Os Mapas de Preços e os estudos podem ser exportados em Excel a qualquer momento.' },
  { p: 'Tem material para aprender a usar?', r: 'Sim. O sistema traz um manual passo a passo e um curso teórico, com exercícios e gabarito, na área logada.' },
  { p: 'Posso testar antes de contratar?', r: 'Sim. O plano Grátis permite conhecer o sistema: 1 projeto, até 30 linhas por Mapa de Preços e 1 usuário. A conta Grátis sem nenhum acesso por 30 dias é excluída, com aviso por e-mail 7 dias antes.' },
  { p: 'Qual a diferença entre o plano Individual e o Empresa?', r: 'O Individual é para pessoa física: a compra de um projeto por 12 meses, com 4 usuários, um por papel, e renovação automática no cartão. No Empresa você paga por usuário, cada usuário é uma pessoa, e a cobrança é mensal ou anual.' },
  { p: 'Posso contratar como pessoa física? E se eu desistir?', r: 'Sim. O plano Individual é só para pessoa física; empresas contratam o plano Empresa. Contratando pela internet como consumidor, você pode desistir em até 7 dias corridos da contratação e devolvemos o valor pago. Por isso, para pessoa física, a exportação em Excel é liberada depois desse prazo de 7 dias.' },
  { p: 'O que acontece quando o plano Individual termina?', r: 'Com a renovação automática, o plano renova sozinho no cartão a cada 12 meses, até você cancelar (para cancelar, fale com a nossa equipe). Se o plano terminar, o projeto fica 3 meses em somente leitura e depois os dados são apagados. Antes disso avisamos por e-mail 30, 7 e 1 dia antes, e você pode exportar em Excel seus Mapas e estudos a qualquer momento. A exclusão leva também os arquivos da Biblioteca e as contas de acesso.' },
];

export const INTERESSES: [string, string][] = [
  ['demonstracao', 'Quero ver uma demonstração'], ['individual', 'Plano Individual'], ['empresa', 'Plano Empresa'], ['outro', 'Outro assunto'],
];
