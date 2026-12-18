/**
 * Contrato de uma empresa (feito pelo operador no painel): datas, cotas por tipo de usuário e a validação que o banco também faz.
 * O banco é quem manda; isto só evita ida e volta ao servidor e escreve a mensagem antes.
 */
import type { Ciclo } from './planos';

export type PlanoContrato = 'gratis' | 'individual' | 'empresa' | 'ilimitado';

export interface FormContrato {
  plano: PlanoContrato;
  ciclo: Ciclo;
  /** AAAA-MM-DD (campo de data); vazio = sem data */
  inicio: string; fim: string;
  admin: number; padrao: number; premium: number;
}

/** Mínimo do plano Empresa: usuários padrão + premium (o administrador não conta). */
export const MINIMO_USUARIOS_EMPRESA = 10;

/** Dia de hoje (AAAA-MM-DD) no horário de Brasília. */
export const hojeSP = (agora: Date = new Date()) => agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

/** Soma meses a uma data AAAA-MM-DD (fim do mês curto: 31/01 + 1 mês = 28/02). */
export function somarMeses(data: string, meses: number): string {
  const [a, m, d] = data.split('-').map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
}

/** Fim sugerido do plano a partir do início: 1 mês (mensal) ou 12 meses (anual). */
export const fimSugerido = (inicio: string, ciclo: Ciclo) => (inicio ? somarMeses(inicio, ciclo === 'mensal' ? 1 : 12) : '');

/** Data do campo → instante (Brasília): o início vale desde 00:00 e o fim até 23:59:59 do último dia. */
export const dataParaIso = (data: string, fimDoDia = false) => (data ? new Date(`${data}T${fimDoDia ? '23:59:59' : '00:00:00'}-03:00`).toISOString() : null);
/** Instante → data do campo (Brasília). */
export const isoParaData = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }) : '');

/** Motivo pelo qual o contrato não pode ser salvo, ou nulo. */
export function erroDoContrato(f: FormContrato): string | null {
  if (f.plano === 'individual' || f.plano === 'empresa') {
    if (f.inicio && f.fim && f.fim < f.inicio) return 'O fim do plano deve ser depois do início.';
  }
  if (f.plano !== 'empresa') return null;
  if (!Number.isInteger(f.admin) || f.admin < 1) return 'O contrato precisa de ao menos 1 administrador.';
  if (!Number.isInteger(f.padrao) || f.padrao < 0 || !Number.isInteger(f.premium) || f.premium < 0) return 'Informe as vagas de usuário padrão e premium.';
  if (f.padrao + f.premium < MINIMO_USUARIOS_EMPRESA) return `O plano Empresa precisa de no mínimo ${MINIMO_USUARIOS_EMPRESA} usuários (padrão + premium). Informado: ${f.padrao + f.premium}.`;
  return null;
}
