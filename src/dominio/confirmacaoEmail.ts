/**
 * Confirmação de e-mail no cadastro: regras puras (sem tela, sem rede).
 * O Supabase, por segurança, responde "sucesso" ao cadastrar um e-mail que já tem conta e NÃO envia e-mail nenhum;
 * o único sinal disso é a lista de identidades vir vazia.
 */

/** Tempo até liberar o botão "Reenviar e-mail" (o Supabase já limita 1 envio por minuto por endereço). */
export const ESPERA_REENVIO_S = 180;

/** O cadastro foi feito com um e-mail que já tem conta? (resposta do signUp: usuário sem identidades) */
export function contaJaExiste(u: { identities?: unknown[] | null } | null | undefined): boolean {
  return !!u && Array.isArray(u.identities) && u.identities.length === 0;
}

/** Segundos restantes até `ate` (instante em ms), nunca negativo. */
export const segundosRestantes = (ate: number, agora: number) => Math.max(0, Math.ceil((ate - agora) / 1000));

/** 180 -> "3:00", 59 -> "0:59" */
export function formataContagem(segundos: number): string {
  const t = Math.max(0, Math.ceil(segundos));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

/** O login foi recusado porque o e-mail ainda não foi confirmado? */
export const emailNaoConfirmado = (msg: string) => /email not confirmed/i.test(msg);

/** Mensagens de erro do Supabase Auth em português; nulo se não for um erro conhecido. */
export function traduzErroAuth(msg: string): string | null {
  if (emailNaoConfirmado(msg)) return 'Este e-mail ainda não foi confirmado. Abra o link que enviamos ou peça um novo e-mail.';
  { const m = msg.match(/after (\d+) seconds?/i); if (m) return `Por segurança, aguarde ${m[1]} segundos antes de pedir outro e-mail.`; }
  if (/rate limit|too many requests/i.test(msg)) return 'Foram enviados e-mails demais em pouco tempo. Aguarde alguns minutos e tente de novo.';
  if (/error sending .*email|sending .*email/i.test(msg)) return 'Não conseguimos enviar o e-mail agora. Tente de novo em alguns minutos; se continuar, fale conosco pelo Contato, na página inicial.';
  if (/user already registered/i.test(msg)) return 'Este e-mail já tem conta. Entre ou recupere sua senha.';
  { const m = msg.match(/password should be at least (\d+)/i); if (m) return `A senha precisa ter pelo menos ${m[1]} caracteres.`; }
  // proteção contra senhas vazadas (Authentication > Email do Supabase): a senha existe em listas públicas de vazamentos
  if (/weak password|known to be weak|easy to guess|pwned|leaked password/i.test(msg)) return 'Esta senha é fácil de adivinhar ou já apareceu em vazamentos de dados. Escolha outra, de preferência misturando letras, números e símbolos.';
  if (/unable to validate email|invalid email|invalid format/i.test(msg)) return 'E-mail inválido. Confira o endereço.';
  if (/failed to fetch|networkerror|load failed/i.test(msg)) return 'Sem conexão com o servidor. Verifique sua internet e tente de novo.';
  return null;
}
