/**
 * Planos e preços aprovados no plano comercial. Fonte única: usada pela página inicial e pela página "Plano" do sistema.
 * (Sem imagens aqui, para o sistema não baixar o peso da página inicial.)
 */
/** Item de um card de plano: texto comum ou texto em negrito. */
export type ItemPlano = string | { negrito: string };
export const textoDoItem = (i: ItemPlano) => (typeof i === 'string' ? i : i.negrito);

export interface Plano { id: string; nome: string; resumo: string; preco: string; periodo: string; detalhe?: string; destaque?: string; itens: ItemPlano[] }

/** Planos e preços aprovados no plano comercial (valores em R$). Papéis conforme o sistema: Administrador, Orçamentista, Gerência e Somente leitura. */
export const PLANOS: Plano[] = [
  { id: 'gratis', nome: 'Grátis', resumo: 'Para conhecer o sistema.', preco: 'R$ 0', periodo: '',
    itens: ['1 projeto', 'Até 30 linhas por Mapa de Preços', '1 usuário'] },
  { id: 'individual', nome: 'Individual', resumo: 'Para pessoa física: o consultor ou o projeto avulso, com compra por projeto.', preco: 'R$ 1.990', periodo: 'por projeto · 12 meses',
    detalhe: 'Equivale a cerca de R$ 166 por mês. Plano só para pessoa física.', destaque: '4 usuários',
    itens: [{ negrito: 'Um usuário por papel: Administrador, Orçamentista, Gerência e Somente leitura' }, 'Uso ilimitado dentro do projeto', 'Renovação automática no cartão a cada 12 meses, até você cancelar', 'Depois dos 12 meses, 3 meses em somente leitura; antes de apagar, avisamos por e-mail 30, 7 e 1 dia antes e você baixa tudo em Excel'] },
  { id: 'empresa', nome: 'Empresa', resumo: 'Para a equipe: preço por usuário.', preco: 'R$ 350', periodo: 'por usuário padrão/mês',
    detalhe: 'Usuário premium: R$ 650 por usuário/mês. Contrato a partir de 10 usuários.',
    itens: [{ negrito: 'Projetos ilimitados' }, 'Usuário padrão: acessa 1 projeto. Usuário premium: acessa todos os projetos que o administrador liberar', 'Cada usuário é uma pessoa', 'Mensal ou anual: no anual você paga 10 meses pelo preço de 12 (cerca de 17% de desconto)', 'Pagamento por cartão, Pix ou boleto; o plano anual pode ser parcelado no cartão em até 12 vezes', 'Cancelamento quando quiser, com acesso até o fim do período pago', 'Nenhum dado é apagado sem aviso e sem chance de baixar'] },
];
