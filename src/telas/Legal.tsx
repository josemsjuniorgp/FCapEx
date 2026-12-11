import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { camposPendentes, dataPorExtenso, PENDENTE, RESPONSAVEL, VERSAO_TERMOS } from '../dominio/legal';

/** Valor do responsável; se ainda não foi preenchido, aparece destacado. */
const V = ({ v }: { v: string }) => (v === PENDENTE ? <span className="legal-pendente">{PENDENTE}</span> : <>{v}</>);

function Pagina({ titulo, outra, children }: { titulo: string; outra: { to: string; nome: string }; children: ReactNode }) {
  return (
    <main className="legal">
      <div className="legal-topo">
        <div className="brand"><i>FC</i><span>FCapEx</span></div>
        <span style={{ flex: 1 }} />
        <Link to="/" className="linkbtn">‹ Voltar ao sistema</Link>
      </div>
      <h1>{titulo}</h1>
      <p className="meta">Versão de {dataPorExtenso(VERSAO_TERMOS)}</p>
      {camposPendentes().length > 0 && (
        <div className="legal-aviso" role="note">
          <b>Versão preliminar, em revisão jurídica.</b> Os dados da empresa responsável marcados como <span className="legal-pendente">{PENDENTE}</span> serão preenchidos antes da vigência oficial.
        </div>
      )}
      {children}
      <nav className="legal-nav" aria-label="Documentos legais">
        <Link to={outra.to}>{outra.nome}</Link><Link to="/">Voltar ao sistema</Link>
      </nav>
    </main>
  );
}

export function Termos() {
  return (
    <Pagina titulo="Termos de Uso" outra={{ to: '/privacidade', nome: 'Política de Privacidade' }}>
      <p>Estes Termos regulam o uso do <b>FCapEx — Mapas de Preços CapEx</b>, um sistema na internet para montar Mapas de Preços, orçamentos de investimento (CapEx e OpEx),
        cronogramas e estudos de viabilidade. Ao criar uma conta ou usar o sistema, você declara que leu e concorda com estes Termos e com a <Link to="/privacidade">Política de Privacidade</Link>.</p>

      <h2>1. Quem somos</h2>
      <p>O FCapEx é operado por <V v={RESPONSAVEL.razaoSocial} />, CNPJ <V v={RESPONSAVEL.cnpj} />, com sede em <V v={RESPONSAVEL.endereco} />.
        Contato e suporte: <V v={RESPONSAVEL.emailContato} />.</p>

      <h2>2. Cadastro e conta</h2>
      <ul>
        <li>Você precisa informar um e-mail válido e confirmá-lo pelo link que enviamos. Cada pessoa usa a sua própria conta; não compartilhe sua senha.</li>
        <li>Quem cria uma empresa no sistema torna-se o <b>Administrador</b> dela e responde pelas pessoas que convida e pelo papel que dá a cada uma
          (Administrador, Orçamentista, Gerência ou Somente leitura).</li>
        <li>Você é responsável por manter as informações do cadastro corretas e por tudo que for feito com a sua conta.</li>
      </ul>

      <h2>3. Planos</h2>
      <p>O FCapEx tem planos <b>Grátis</b>, <b>Individual</b> e <b>Empresa</b>. Os limites, valores e condições de cada plano estão na página de Planos vigente na data da contratação.</p>
      <ul>
        <li><b>Grátis:</b> para conhecer o sistema, com limites de uso (por exemplo, número de projetos, de linhas por Mapa e de usuários).</li>
        <li><b>Individual:</b> compra por projeto, com validade de 12 meses, sem renovação automática, para um usuário de cada papel (até 4 pessoas).</li>
        <li><b>Empresa:</b> assinatura mensal ou anual, de acordo com o número de usuários contratado; cada usuário é uma pessoa.</li>
      </ul>
      <p>Podemos ajustar planos e preços. A mudança não afeta o período já pago e só vale para você a partir da próxima renovação, com aviso prévio por e-mail.</p>

      <h2>4. Pagamento, renovação e cancelamento</h2>
      <ul>
        <li>As assinaturas do plano Empresa renovam automaticamente a cada período (mensal ou anual) até serem canceladas. Você pode cancelar quando quiser, e o acesso continua até o fim do período já pago.</li>
        <li>Se um pagamento atrasar, avisamos por e-mail e, passado o prazo informado no aviso, o acesso passa a <b>somente leitura</b>. Seus dados não são apagados por atraso de pagamento.</li>
        <li>Os pagamentos são processados por um provedor de pagamento; o FCapEx não guarda os dados completos do seu cartão.</li>
      </ul>

      <h2>5. Fim do acesso e exclusão dos dados</h2>
      <ul>
        <li>No plano Individual, ao fim dos 12 meses o projeto fica por <b>3 meses em somente leitura</b>; depois disso os dados são excluídos.</li>
        <li>Antes de excluir qualquer dado por fim de plano, avisamos por e-mail <b>30, 7 e 1 dia antes</b>, e você pode <b>baixar tudo em Excel</b> a qualquer momento.</li>
        <li>No plano Empresa, se a assinatura for cancelada, o acesso passa a somente leitura ao fim do período pago. Nenhum dado é apagado sem aviso prévio por e-mail e sem a chance de baixá-lo.</li>
        <li>Você pode pedir a exclusão da sua conta e dos seus dados a qualquer momento, pelo contato indicado acima.</li>
      </ul>

      <h2>6. Os seus dados continuam seus</h2>
      <p>Tudo o que você e sua equipe cadastram (clientes, projetos, Mapas de Preços, parâmetros, cronogramas, estudos e arquivos) pertence à sua empresa. Você nos dá apenas a permissão
        necessária para guardar, processar e exibir esses dados, de forma a prestar o serviço. Nenhuma empresa enxerga os dados de outra. Você pode exportar seus Mapas e estudos em Excel.</p>

      <h2>7. Uso adequado</h2>
      <p>Você concorda em não: tentar acessar dados de outras empresas ou áreas do sistema que não sejam suas; usar o sistema para fins ilegais; sobrecarregar, copiar em massa ou
        fazer engenharia reversa do sistema; enviar arquivos com vírus ou conteúdo ilícito. Podemos suspender contas que violem estes Termos, com aviso quando possível.</p>

      <h2>8. Disponibilidade e backup</h2>
      <p>Trabalhamos para manter o sistema disponível e fazemos cópias de segurança periódicas, mas não prometemos funcionamento sem interrupções: podem ocorrer manutenções e falhas
        fora do nosso controle. Recomendamos que você exporte periodicamente os documentos importantes em Excel.</p>

      <h2>9. Responsabilidade pelos resultados</h2>
      <p>O FCapEx é uma ferramenta de apoio. Preços, quantidades, impostos, taxas, prazos e premissas são informados por você e por sua equipe; os cálculos (como totais de Mapas, BDI,
        VPL, TIR e caminho crítico) dependem desses dados. Confira os resultados antes de usá-los em propostas, contratos ou decisões de investimento, que seguem sob a responsabilidade
        de quem as toma. O sistema não substitui parecer técnico, contábil, tributário ou jurídico.</p>
      <p>Dentro dos limites da lei, nossa responsabilidade se restringe a danos diretos comprovados e, no caso de planos pagos, ao valor pago nos 12 meses anteriores ao fato.
        Isso não afasta direitos que a lei assegura ao consumidor, quando aplicável.</p>

      <h2>10. Propriedade intelectual</h2>
      <p>O software, a marca <b>FCapEx</b>, os textos e o visual do sistema são nossos ou de quem nos licenciou. Estes Termos não transferem nenhum direito sobre eles além do direito de usar o sistema conforme o seu plano.</p>

      <h2>11. Mudanças nestes Termos</h2>
      <p>Podemos atualizar estes Termos. Mudanças relevantes são avisadas por e-mail com antecedência razoável; continuar usando o sistema depois da vigência significa concordar com a nova versão.
        A versão aceita por cada conta fica registrada.</p>

      <h2>12. Lei aplicável e foro</h2>
      <p>Estes Termos seguem a lei brasileira. Eventuais disputas serão resolvidas no foro de <V v={RESPONSAVEL.foro} />, sem prejuízo do foro do consumidor, quando a lei o garantir.</p>
    </Pagina>
  );
}

export function Privacidade() {
  return (
    <Pagina titulo="Política de Privacidade" outra={{ to: '/termos', nome: 'Termos de Uso' }}>
      <p>Esta Política explica quais dados pessoais o <b>FCapEx — Mapas de Preços CapEx</b> trata, para quê, com quem compartilha e quais são os seus direitos, conforme a
        Lei Geral de Proteção de Dados (Lei nº 13.709/2018, a LGPD).</p>

      <h2>1. Quem é o responsável</h2>
      <p><V v={RESPONSAVEL.razaoSocial} />, CNPJ <V v={RESPONSAVEL.cnpj} />, <V v={RESPONSAVEL.endereco} />. Encarregado pelo tratamento de dados pessoais:
        <> </><V v={RESPONSAVEL.encarregado} />, e-mail <V v={RESPONSAVEL.emailPrivacidade} />.</p>

      <h2>2. Quais dados tratamos</h2>
      <ul>
        <li><b>Dados da conta:</b> e-mail e senha (a senha é guardada de forma criptografada, nunca em texto aberto), nome da empresa e papel de cada pessoa na equipe.</li>
        <li><b>Conteúdo que você cadastra:</b> clientes, projetos, Mapas de Preços, parâmetros, cronogramas, estudos de viabilidade, planilhas e arquivos da Biblioteca. Esse conteúdo é, em regra, técnico e comercial,
          e não deve conter dados pessoais de terceiros além dos estritamente necessários.</li>
        <li><b>Dados de uso e técnicos:</b> data e hora de acesso, endereço IP, tipo de navegador e registros de erros do sistema, usados para segurança e para corrigir falhas.</li>
        <li><b>Aceite dos Termos:</b> a versão dos Termos de Uso aceita e a data do aceite.</li>
        <li><b>Contato:</b> informações que você enviar ao pedir suporte ou demonstração.</li>
      </ul>

      <h2>3. Para que usamos e em que base legal</h2>
      <ul>
        <li>Criar e manter a sua conta, prestar o serviço contratado e dar suporte — <b>execução de contrato</b>.</li>
        <li>Enviar e-mails do sistema (confirmação de cadastro, convites, recuperação de senha, avisos de plano e de exclusão de dados) — <b>execução de contrato</b>.</li>
        <li>Responder a pedidos de contato e de demonstração enviados pelo formulário do site (nome, e-mail, empresa, telefone, assunto e mensagem) — <b>procedimentos preliminares a contrato</b> e, quando você concordar ao enviar, <b>consentimento</b>. Esses pedidos ficam registrados em nosso banco de dados e geram um aviso por e-mail para a nossa equipe comercial.</li>
        <li>Proteger o sistema contra fraudes e acessos indevidos, medir desempenho e corrigir erros — <b>legítimo interesse</b>.</li>
        <li>Cumprir obrigações fiscais e legais (por exemplo, notas fiscais) — <b>obrigação legal</b>.</li>
        <li>Se passarmos a enviar novidades por e-mail ou a medir visitas ao site de apresentação, isso será feito somente com o seu <b>consentimento</b>, que você pode retirar a qualquer momento.</li>
      </ul>
      <p>Não vendemos dados pessoais e não usamos o conteúdo dos seus projetos para publicidade.</p>

      <h2>4. Com quem compartilhamos</h2>
      <p>Usamos prestadores de serviço (operadores) que tratam dados em nosso nome, apenas para o necessário:</p>
      <ul>
        <li><b>Supabase</b> — banco de dados, autenticação e armazenamento de arquivos, em servidores nos Estados Unidos (região Leste, Ohio).</li>
        <li><b>Vercel</b> — hospedagem do site e entrega das páginas.</li>
        <li><b>Resend</b> — envio dos e-mails do sistema.</li>
        <li><b>Sentry</b> — monitoramento de erros: recebe informações técnicas da falha (tipo de erro, página, navegador), sem o seu e-mail e sem o conteúdo dos seus projetos.</li>
        <li><b>Provedor de pagamento</b> — quando houver cobrança, processa os pagamentos; o FCapEx não guarda os dados completos do cartão.</li>
      </ul>
      <p>Os seus dados são guardados em servidores fora do Brasil (Estados Unidos), e alguns outros prestadores também operam no exterior. Essas transferências internacionais seguem a LGPD:
        exigimos garantias de proteção compatíveis, como cláusulas contratuais e medidas de segurança adequadas. Se mudarmos o local de armazenamento, atualizaremos esta Política.
        Também podemos compartilhar dados quando a lei ou uma ordem de autoridade exigir.</p>

      <h2>5. Como protegemos</h2>
      <ul>
        <li>Conexão criptografada (HTTPS) e senhas guardadas com criptografia.</li>
        <li>Isolamento entre empresas: cada empresa só acessa os próprios dados, garantido por regras no banco de dados, e acesso por papéis (Administrador, Orçamentista, Gerência, Somente leitura).</li>
        <li>Cópias de segurança periódicas e acesso restrito à infraestrutura.</li>
      </ul>
      <p>Nenhum sistema é totalmente imune a falhas. Se houver um incidente que possa trazer risco relevante aos titulares, comunicaremos você e a Autoridade Nacional de Proteção de Dados nos termos da lei.</p>

      <h2>6. Por quanto tempo guardamos</h2>
      <p>Os pedidos de contato enviados pelo formulário do site são guardados pelo tempo necessário para responder e negociar com você e podem ser excluídos a seu pedido.</p>
      <p>Guardamos os dados enquanto a conta existir. Depois que o acesso terminar, seguimos o que está nos Termos de Uso: aviso por e-mail, prazo para baixar tudo em Excel e só então exclusão.
        Podemos manter por mais tempo apenas o que a lei exigir (por exemplo, registros fiscais) e cópias de segurança até o fim do seu ciclo de rotação.</p>

      <h2>7. Seus direitos</h2>
      <p>Você pode pedir, a qualquer momento: confirmação de que tratamos seus dados; acesso; correção de dados incompletos ou errados; anonimização, bloqueio ou eliminação de dados desnecessários;
        portabilidade; informação sobre com quem compartilhamos; revogação do consentimento; e oposição a um tratamento. Para isso, escreva para <V v={RESPONSAVEL.emailPrivacidade} />.
        Respondemos em até 15 dias. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>

      <h2>8. Cookies e armazenamento no navegador</h2>
      <p>O sistema usa o armazenamento local do navegador somente para o que é necessário ao funcionamento: manter você conectado (sessão de login), lembrar a empresa que você selecionou e as suas
        preferências de tela, como filtros, colunas ocultas e larguras de coluna. Esses itens são essenciais e ficam no seu próprio navegador.</p>
      <p>Hoje <b>não usamos</b> cookies de publicidade, ferramentas de análise de visitas nem rastreadores de terceiros, no sistema e no site de apresentação. O monitoramento de erros (Sentry) não usa cookies
        e não recebe o seu e-mail nem o conteúdo dos seus projetos. Se um dia passarmos a medir visitas ou a usar cookies não essenciais, pediremos o seu consentimento antes e atualizaremos esta Política.</p>

      <h2>9. Crianças e adolescentes</h2>
      <p>O FCapEx é voltado a profissionais e empresas e não se destina a menores de 18 anos.</p>

      <h2>10. Mudanças nesta Política</h2>
      <p>Podemos atualizar esta Política. Mudanças relevantes serão comunicadas por e-mail ou no próprio sistema. A data da versão está no início desta página.</p>
    </Pagina>
  );
}
