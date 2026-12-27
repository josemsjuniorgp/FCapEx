/**
 * Nota fiscal de serviço (NFS-e) de cada cobrança paga: dados de quem recebe a nota e situação da nota no eNotas.
 * Regras puras (sem rede): o painel usa para validar antes de enviar e para escrever a situação em português.
 * O banco repete as mesmas conferências (documento_valido, definir_comprador_pedido): aqui é só para avisar cedo.
 */

export interface EnderecoNota { cep: string; logradouro: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string }
export interface CompradorForm { nome: string; documento: string; email: string; endereco: EnderecoNota }

export const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'] as const;

export const compradorVazio = (): CompradorForm => ({
  nome: '', documento: '', email: '',
  endereco: { cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' },
});

/** Só letras maiúsculas e números (o CNPJ pode ter letras desde julho de 2026). */
export const normalizarDocumento = (v: string) => v.replace(/[^0-9A-Za-z]/g, '').toUpperCase();

const repetido = (d: string) => /^(.)\1+$/.test(d);

/** CPF (11 números) ou CNPJ (14 caracteres; 12 de letras/números + 2 dígitos). Confere os dígitos verificadores. */
export function documentoValido(v: string): boolean {
  const d = normalizarDocumento(v);
  if (d.length === 11) {
    if (!/^[0-9]{11}$/.test(d) || repetido(d)) return false;
    const dv = (n: number) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
  }
  if (d.length === 14) {
    if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(d) || repetido(d)) return false;
    const valor = (c: string) => c.charCodeAt(0) - 48;
    const p12 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], p13 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const dv = (pesos: number[]) => { let s = 0; for (let i = 0; i < pesos.length; i++) s += valor(d[i]) * pesos[i]; const r = s % 11; return r < 2 ? 0 : 11 - r; };
    return dv(p12) === Number(d[12]) && dv(p13) === Number(d[13]);
  }
  return false;
}

/** 529.982.247-25 ou 11.222.333/0001-81 (o que não é CPF nem CNPJ volta como veio). */
export function formatarDocumento(v: string): string {
  const d = normalizarDocumento(v);
  if (d.length === 11) return d.replace(/^(.{3})(.{3})(.{3})(.{2})$/, '$1.$2.$3-$4');
  if (d.length === 14) return d.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5');
  return v;
}

export const normalizarCep = (v: string) => v.replace(/\D/g, '');
export const formatarCep = (v: string) => { const d = normalizarCep(v); return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : v; };

/** Nenhum campo preenchido (o operador pode deixar para depois). */
export function compradorEmBranco(c: CompradorForm): boolean {
  const e = c.endereco;
  return ![c.nome, c.documento, c.email, e.cep, e.logradouro, e.numero, e.complemento, e.bairro, e.cidade, e.uf].some(x => x.trim() !== '');
}

/** Primeiro problema nos dados (texto para o operador) ou null se estão prontos para a nota. */
export function erroDoComprador(c: CompradorForm): string | null {
  const e = c.endereco;
  const t = (s: string) => s.trim();
  if (t(c.nome).length < 3) return 'Informe o nome ou a razão social de quem recebe a nota.';
  if (t(c.nome).length > 150) return 'O nome pode ter no máximo 150 letras.';
  if (!documentoValido(c.documento)) return 'CPF ou CNPJ inválido. Confira os números.';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t(c.email))) return 'Informe um e-mail válido: a nota é enviada para ele.';
  if (normalizarCep(e.cep).length !== 8) return 'CEP inválido (8 números).';
  if (t(e.logradouro).length < 2) return 'Informe a rua do endereço.';
  if (t(e.numero).length < 1) return 'Informe o número do endereço (ou S/N).';
  if (t(e.bairro).length < 2) return 'Informe o bairro.';
  if (t(e.cidade).length < 2) return 'Informe a cidade.';
  if (!(UFS as readonly string[]).includes(t(e.uf).toUpperCase())) return 'Escolha o estado (UF).';
  return null;
}

/** Os dados como o banco recebe (definir_comprador_pedido); ele ainda limpa e confere tudo de novo. */
export function compradorParaEnvio(c: CompradorForm) {
  const e = c.endereco;
  return {
    nome: c.nome.trim(), documento: normalizarDocumento(c.documento), email: c.email.trim().toLowerCase(),
    endereco: { cep: normalizarCep(e.cep), logradouro: e.logradouro.trim(), numero: e.numero.trim(), complemento: e.complemento.trim(), bairro: e.bairro.trim(), cidade: e.cidade.trim(), uf: e.uf.trim().toUpperCase() },
  };
}

/** Dados já gravados no pedido -> campos da tela (CPF/CNPJ e CEP voltam formatados). */
export function compradorDoPedido(c: { nome?: string; documento?: string; email?: string; endereco?: Partial<Record<keyof EnderecoNota, string | null>> } | null | undefined): CompradorForm {
  const base = compradorVazio();
  if (!c) return base;
  const e = c.endereco ?? {};
  return {
    nome: c.nome ?? '', documento: c.documento ? formatarDocumento(c.documento) : '', email: c.email ?? '',
    endereco: { ...base.endereco, cep: e.cep ? formatarCep(e.cep) : '', logradouro: e.logradouro ?? '', numero: e.numero ?? '', complemento: e.complemento ?? '', bairro: e.bairro ?? '', cidade: e.cidade ?? '', uf: e.uf ?? '' },
  };
}

// ---- situação da nota (vinda do eNotas)
export type SituacaoNotaFiscal = 'pendente' | 'emitindo' | 'autorizada' | 'negada' | 'erro' | 'cancelando' | 'cancelada' | 'cancelamento_negado';
export interface NotaDoPedido {
  status: SituacaoNotaFiscal; ambiente: 'homologacao' | 'producao'; numero: string | null; link_pdf: string | null; link_xml: string | null;
  motivo: string | null; tentativas: number; atualizado_em: string;
}

/** Texto e cor da situação da nota de uma cobrança paga. `temDados`: o comprador já foi informado. */
export function situacaoDaNota(nota: NotaDoPedido | null | undefined, temDados: boolean): { texto: string; cls: string } {
  if (!nota) return temDados ? { texto: 'Nota fiscal: ainda não emitida', cls: 'p-warn' } : { texto: 'Nota fiscal: faltam os dados do comprador', cls: 'p-warn' };
  const teste = nota.ambiente === 'homologacao' ? ' (teste, sem valor fiscal)' : '';
  const n = nota.numero ? ` nº ${nota.numero}` : '';
  switch (nota.status) {
    case 'pendente': return { texto: `Nota fiscal: enviando…${teste}`, cls: 'p-warn' };
    case 'emitindo': return { texto: `Nota fiscal: aguardando a prefeitura${teste}`, cls: 'p-warn' };
    case 'autorizada': return { texto: `Nota fiscal${n} emitida${teste}`, cls: 'p-ok' };
    case 'negada': return { texto: `Nota fiscal negada${teste}`, cls: 'p-err' };
    case 'erro': return { texto: `Nota fiscal não enviada${teste}`, cls: 'p-err' };
    case 'cancelando': return { texto: `Nota fiscal${n}: cancelando…${teste}`, cls: 'p-warn' };
    case 'cancelada': return { texto: `Nota fiscal${n} cancelada${teste}`, cls: 'p-mut' };
    case 'cancelamento_negado': return { texto: `Nota fiscal${n}: cancelamento negado${teste}`, cls: 'p-err' };
  }
}

/** Dá para pedir a emissão (ou tentar de novo)? Só quando não há nota viva em produção. */
export const podeEmitirNota = (nota: NotaDoPedido | null | undefined): boolean =>
  !nota || ['pendente', 'negada', 'erro'].includes(nota.status) || (nota.ambiente === 'homologacao' && nota.status !== 'cancelando');

/** Dá para cancelar a nota? Só a autorizada (ou com cancelamento negado antes). */
export const podeCancelarNota = (nota: NotaDoPedido | null | undefined): boolean =>
  !!nota && (nota.status === 'autorizada' || nota.status === 'cancelamento_negado');

/** Só abre links http(s) vindos do servidor (nunca javascript: ou data:). */
export const linkAbreviel = (v: string | null | undefined): v is string => !!v && /^https?:\/\//i.test(v);
