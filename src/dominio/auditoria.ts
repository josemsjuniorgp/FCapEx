/**
 * Registro de auditoria de quem opera a plataforma: textos em português para cada ação e o que mudou.
 * Os dados vêm do banco (listar_auditoria); aqui só se interpreta o que o servidor guardou.
 */

export type AcaoAuditoria =
  | 'criar_empresa' | 'contrato' | 'pessoa_fisica' | 'congelar' | 'descongelar' | 'excluir_empresa'
  | 'restaurar_empresa' | 'apagar_empresa' | 'resolver_chamado' | 'reabrir_chamado' | 'abrir_empresa'
  | 'gerar_cobranca' | 'cancelar_cobranca' | 'devolver_cobranca' | 'dados_nota' | 'emitir_nota' | 'cancelar_nota'
  | 'gerar_assinatura' | 'cancelar_assinatura';

export interface RegistroAuditoria {
  id: number; criado_em: string; operador_email: string | null; acao: AcaoAuditoria;
  empresa_id: string | null; empresa_nome: string | null; detalhes: Record<string, unknown>;
  /** false = a empresa foi apagada de vez depois do registro */
  empresa_existe: boolean;
}

export const ACOES_AUDITORIA: [AcaoAuditoria, string][] = [
  ['abrir_empresa', 'Abriu a empresa do cliente'],
  ['criar_empresa', 'Criou a empresa'],
  ['contrato', 'Alterou o contrato'],
  ['pessoa_fisica', 'Pessoa física'],
  ['congelar', 'Congelou a empresa'],
  ['descongelar', 'Descongelou a empresa'],
  ['excluir_empresa', 'Excluiu a empresa'],
  ['restaurar_empresa', 'Restaurou a empresa'],
  ['apagar_empresa', 'Apagou a empresa de vez'],
  ['resolver_chamado', 'Resolveu um chamado'],
  ['reabrir_chamado', 'Reabriu um chamado'],
  ['gerar_cobranca', 'Gerou uma cobrança'],
  ['cancelar_cobranca', 'Cancelou uma cobrança'],
  ['devolver_cobranca', 'Devolveu um pagamento'],
  ['dados_nota', 'Informou os dados da nota fiscal'],
  ['emitir_nota', 'Pediu uma nota fiscal'],
  ['cancelar_nota', 'Cancelou uma nota fiscal'],
  ['gerar_assinatura', 'Criou uma renovação no cartão'],
  ['cancelar_assinatura', 'Cancelou uma renovação no cartão'],
];

const NOME_PLANO: Record<string, string> = { gratis: 'Grátis', individual: 'Individual', empresa: 'Empresa', ilimitado: 'Sem limites' };
const CAMPO_CONTRATO: Record<string, string> = {
  plano: 'Plano', ciclo: 'Ciclo', plano_inicio: 'Início do plano', plano_fim: 'Fim do plano',
  usuarios_admin: 'Administradores', usuarios_padrao: 'Usuários padrão', usuarios_premium: 'Usuários premium',
};
const ORDEM_CAMPOS = Object.keys(CAMPO_CONTRATO);

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

/** Valor de um campo do contrato como a pessoa lê: plano por extenso, datas dd/mm/aaaa, vazio = "sem". */
export function valorDoContrato(campo: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return 'sem';
  if (campo === 'plano') return NOME_PLANO[String(v)] ?? String(v);
  if (campo === 'ciclo') return v === 'mensal' ? 'mensal' : v === 'anual' ? 'anual' : String(v);
  if (campo === 'plano_inicio' || campo === 'plano_fim') return data(String(v));
  return String(v);
}

export function rotuloDaAcao(a: AcaoAuditoria, detalhes: Record<string, unknown> = {}): string {
  if (a === 'pessoa_fisica') return detalhes.pessoa_fisica ? 'Marcou como pessoa física' : 'Desmarcou pessoa física';
  return ACOES_AUDITORIA.find(([k]) => k === a)?.[1] ?? a;
}

/** O que mudou, em frases curtas (uma por item). Vazio quando a ação não tem mais o que dizer. */
export function detalhesDaAcao(r: Pick<RegistroAuditoria, 'acao' | 'detalhes'>): string[] {
  const d = r.detalhes ?? {};
  switch (r.acao) {
    case 'criar_empresa': return d.plano ? [`Plano ${valorDoContrato('plano', d.plano)}`] : [];
    case 'excluir_empresa': return d.plano ? [`Plano ${valorDoContrato('plano', d.plano)}`] : [];
    case 'apagar_empresa': return d.plano ? [`Plano ${valorDoContrato('plano', d.plano)}`] : [];
    case 'congelar': return d.motivo ? [`Motivo: ${String(d.motivo)}`] : ['Sem motivo informado'];
    case 'resolver_chamado':
    case 'reabrir_chamado': return d.numero ? [`Chamado nº ${String(d.numero)}${d.assunto ? ` · ${String(d.assunto)}` : ''}`] : [];
    case 'gerar_cobranca':
    case 'cancelar_cobranca':
    case 'devolver_cobranca': {
      const centavos = Number(d.valor_centavos);
      const partes: string[] = [];
      if (d.plano) partes.push(`Plano ${valorDoContrato('plano', d.plano)}${d.ciclo ? ` ${valorDoContrato('ciclo', d.ciclo)}` : ''}`);
      if (Number.isFinite(centavos) && centavos > 0) partes.push((centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' '));
      if (Number(d.parcelas) > 1) partes.push(`até ${String(d.parcelas)}x no cartão`);
      if (r.acao === 'devolver_cobranca') partes.push(d.plano_encerrado ? 'plano encerrado na hora' : 'plano mantido');
      return partes.length ? [partes.join(' · ')] : [];
    }
    case 'gerar_assinatura':
    case 'cancelar_assinatura': {
      const centavos = Number(d.valor_centavos);
      const partes: string[] = [];
      if (d.plano) partes.push(`Plano ${valorDoContrato('plano', d.plano)}`);
      if (Number.isFinite(centavos) && centavos > 0) partes.push(`${(centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ')} ${Number(d.meses) === 12 ? 'por ano' : 'por mês'}`);
      if (r.acao === 'gerar_assinatura' && (Number(d.usuarios_padrao) > 0 || Number(d.usuarios_premium) > 0)) partes.push(`${Number(d.usuarios_padrao) || 0} padrão + ${Number(d.usuarios_premium) || 0} premium`);
      return partes.length ? [partes.join(' · ')] : [];
    }
    case 'emitir_nota':
    case 'cancelar_nota': {
      const centavos = Number(d.valor_centavos);
      const partes: string[] = [];
      if (r.acao === 'cancelar_nota' && d.numero) partes.push(`Nota nº ${String(d.numero)}`);
      if (Number.isFinite(centavos) && centavos > 0) partes.push((centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' '));
      if (d.ambiente === 'homologacao') partes.push('teste, sem valor fiscal');
      return partes.length ? [partes.join(' · ')] : [];
    }
    case 'contrato': {
      const mudancas = d as Record<string, { de?: unknown; para?: unknown }>;
      return ORDEM_CAMPOS.filter(k => mudancas[k] && typeof mudancas[k] === 'object')
        .map(k => `${CAMPO_CONTRATO[k]}: ${valorDoContrato(k, mudancas[k].de)} → ${valorDoContrato(k, mudancas[k].para)}`);
    }
    default: return [];
  }
}
