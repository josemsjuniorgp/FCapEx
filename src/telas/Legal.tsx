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

      <h2>2. Quem pode usar, cadastro e conta</h2>
      <ul>
        <li>O sistema é para <b>pessoas maiores de 18 anos e com capacidade civil</b>, que o usam como pessoa física ou em nome de uma empresa. Se você se cadastra em nome de uma empresa, declara ter poderes para isso.</li>
        <li>Você precisa informar um e-mail válido e confirmá-lo pelo link que enviamos. Cada pessoa usa a sua própria conta; não compartilhe sua senha.</li>
        <li>Mantenha o e-mail de cadastro atualizado: é para ele que enviamos os avisos do plano e dos Termos. Aviso enviado ao e-mail cadastrado vale como comunicação.</li>
        <li>Quem cria uma empresa no sistema torna-se o <b>Administrador</b> dela e responde pelas pessoas que convida e pelo papel que dá a cada uma
          (Administrador, Orçamentista, Gerência ou Somente leitura).</li>
        <li><b>Tipos de usuário no plano Empresa.</b> O contrato define quantas vagas há de cada tipo: <b>Administrador</b> (quem cria a empresa; controla tudo), <b>usuário premium</b> (acessa quantos projetos o Administrador liberar)
          e <b>usuário padrão</b> (acessa um único projeto). O Administrador convida as pessoas, escolhe o tipo de cada uma e responde por quem convida; não é possível convidar além das vagas contratadas.</li>
        <li>Você é responsável por manter as informações do cadastro corretas e por tudo que for feito com a sua conta. Se desconfiar de acesso indevido, avise-nos de imediato e troque a senha.</li>
      </ul>

      <h2>3. Planos</h2>
      <p>O FCapEx tem planos <b>Grátis</b>, <b>Individual</b> e <b>Empresa</b>. Os limites, valores e condições de cada plano estão na página de Planos vigente na data da contratação.</p>
      <ul>
        <li><b>Grátis:</b> para conhecer o sistema, com limites de uso (por exemplo, número de projetos, de linhas por Mapa e de usuários). A conta Grátis sem nenhum acesso por 30 dias é excluída, como explica a seção 5.</li>
        <li><b>Individual:</b> compra por projeto, com validade de 12 meses, para <b>pessoa física</b>, com 4 usuários (um por papel). Empresas contratam o plano Empresa. Pode ter renovação automática no cartão a cada 12 meses, como explica a seção 4.</li>
        <li><b>Empresa:</b> assinatura mensal ou anual, com <b>no mínimo 10 usuários</b> (padrão e premium, fora o Administrador). O contrato define as vagas de Administrador, de usuário padrão e de usuário premium (seção 2); cada usuário é uma pessoa. Pode ter renovação automática no cartão, mensal ou a cada 12 meses, como explica a seção 4.</li>
      </ul>
      <p>Podemos ajustar planos e preços. A mudança não afeta o período já pago e só vale para você a partir da próxima contratação ou renovação, com aviso prévio por e-mail.</p>

      <h2>4. Pagamento, nota fiscal, cancelamento e desistência</h2>
      <ul>
        <li>O valor, a forma de pagamento e o prazo de cada plano são os informados na contratação. O plano Empresa é uma assinatura por período (mensal ou anual): antes de qualquer cobrança recorrente, informamos como ela funciona, e você pode cancelar quando quiser, mantendo o acesso até o fim do período já pago.</li>
        <li><b>Renovação automática no cartão.</b> Nos planos Individual e Empresa, você pode optar pela renovação automática. Antes de você cadastrar o cartão, informamos por escrito o plano, o <b>valor de cada cobrança</b>, a <b>periodicidade</b> (a cada 12 meses ou todo mês) e a <b>data da primeira cobrança</b>. O primeiro período é pago como combinado na contratação (por exemplo, cartão em até 12 parcelas, Pix ou boleto); a partir daí, a renovação é cobrada <b>à vista</b> no cartão de crédito que você cadastrar no provedor de pagamento, no fim do período contratado e depois a cada 12 meses (ou todo mês, na renovação mensal), <b>até você cancelar</b>. Se mudarmos o valor, vale a regra de aviso prévio por e-mail da seção 3.</li>
        <li><b>Cancelar a renovação.</b> Você pode cancelar a renovação automática a qualquer momento, pedindo para <V v={RESPONSAVEL.emailContato} />; cancelamos e confirmamos por e-mail. O cancelamento vale para as cobranças seguintes: o plano continua até o fim do período já pago, e nenhuma nova cobrança é feita. O Administrador também pode renovar o plano à parte, a qualquer momento, por link de pagamento, sem renovação automática.</li>
        <li><b>Cobrança indevida e cartão recusado.</b> Se uma renovação for cobrada depois de você ter pedido o cancelamento, ou por valor diferente do informado, devolvemos o valor cobrado. Se a cobrança da renovação for recusada, o plano não é estendido; você pode regularizar trocando o cartão ou pagando por link, e vale o que está previsto abaixo sobre atraso e na seção 5.</li>
        <li>Emitimos <b>nota fiscal</b> dos valores pagos, em nome do CPF ou CNPJ informado na contratação. Informe dados corretos: a correção posterior depende do que a legislação fiscal permitir.</li>
        <li>Se um pagamento atrasar, avisamos por e-mail e, passado o prazo informado no aviso, o acesso passa a <b>somente leitura</b>. Seus dados não são apagados por atraso de pagamento.</li>
        <li>Os pagamentos são processados por um provedor de pagamento; o FCapEx não guarda os dados completos do seu cartão.</li>
        <li><b>Reembolso depois dos 7 dias.</b> Passado o prazo de desistência, não há reembolso do período já contratado, salvo falha do serviço atribuível a nós ou obrigação legal.</li>
        <li><b>Direito de desistência.</b> Se você contratar como consumidor (por exemplo, como pessoa física), pela internet, pode desistir em até <b>7 dias corridos</b> da contratação, sem precisar justificar, e devolvemos integralmente o valor pago. Para isso, escreva para <V v={RESPONSAVEL.emailContato} />. A desistência cancela também a renovação automática.</li>
        <li><b>Excel de quem contrata como pessoa física.</b> Nesse caso, a exportação em Excel só é liberada <b>depois dos 7 dias</b> de desistência, para que a desistência não aconteça depois de o conteúdo ser baixado; a consulta no sistema funciona normalmente desde o início.</li>
      </ul>

      <h2>5. Fim do acesso e exclusão dos dados</h2>
      <ul>
        <li>No plano Individual, se a renovação não ocorrer (renovação automática cancelada ou cobrança recusada), ao fim dos 12 meses o projeto fica por <b>3 meses em somente leitura</b>; depois disso os dados são excluídos.</li>
        <li>Antes de excluir qualquer dado por fim de plano, avisamos por e-mail os administradores da empresa <b>30, 7 e 1 dia antes</b> (na assinatura mensal do plano Empresa, 7 e 1 dia antes; se o prazo for combinado com menos antecedência, avisamos nos marcos que ainda restarem), e só excluímos depois de enviado ao menos um aviso. Do início do período de aviso até a data da exclusão, o sistema também mostra <b>todos os dias</b> um lembrete para baixar as suas informações em Excel.</li>
        <li>Enquanto o acesso estiver disponível, mesmo em somente leitura, você pode <b>exportar em Excel</b> cada Mapa de Preços, revisão emitida, estudo de viabilidade e a Carteira de Investimentos (para quem contrata como pessoa física, depois dos 7 dias de desistência).</li>
        <li>A exclusão alcança os projetos, Mapas, estudos, arquivos da Biblioteca e as contas de acesso das pessoas da empresa que não pertençam a outra empresa. Não é possível recuperar o que foi excluído.</li>
        <li><b>No plano Grátis</b>, a conta que ficar <b>30 dias sem nenhum acesso</b> é excluída. Quando faltarem 7 dias, avisamos por e-mail o administrador, informando o último dia para entrar; <b>entrar no sistema antes dessa data cancela a exclusão e reinicia a contagem</b>. A exclusão alcança os mesmos dados descritos acima e não pode ser desfeita: exporte em Excel o que quiser guardar.</li>
        <li>No plano Empresa, se a assinatura for cancelada, o acesso passa a somente leitura ao fim do período pago. Nenhum dado é apagado sem aviso prévio por e-mail e sem a chance de exportá-lo.</li>
        <li>Você pode pedir a exclusão da sua conta e dos seus dados a qualquer momento, pelo contato indicado acima.</li>
      </ul>

      <h2>6. Seus dados e a sua responsabilidade pelo conteúdo</h2>
      <p>Tudo o que você e sua equipe cadastram (clientes, projetos, Mapas de Preços, parâmetros, cronogramas, estudos e arquivos) pertence à sua empresa. Você nos dá apenas a permissão
        necessária para guardar, processar e exibir esses dados, de forma a prestar o serviço. Nenhuma empresa enxerga os dados de outra.</p>
      <p>O FCapEx é <b>somente um sistema</b>: quem alimenta os dados é você e a sua equipe. Por isso, <b>o conteúdo que você cadastra é de sua inteira responsabilidade</b>: a exatidão, a origem, a
        atualização e a licitude dos dados e dos arquivos, e o direito de usá-los. Isso inclui dados pessoais de terceiros (por exemplo, nomes e contatos de clientes e fornecedores): você deve ter
        fundamento legal para inseri-los, e, quanto a eles, é você o responsável (controlador) e nós somos apenas o operador, como explica a <Link to="/privacidade">Política de Privacidade</Link>.
        Não somos responsáveis por dados informados de forma errada, incompleta ou desatualizada, nem por conteúdo que viole direitos de terceiros.</p>
      <p>A responsabilidade pelo <b>uso dos dados</b> é <b>inteiramente do usuário</b>: o que você e as pessoas da sua equipe fazem com eles (cadastrar, alterar, exportar, compartilhar com terceiros ou usar para decidir) é de responsabilidade da sua empresa.
        O Administrador responde pelo acesso que dá às pessoas que convida, e a empresa responde pelo uso que elas fazem. Não nos responsabilizamos por prejuízos que decorram do uso dos dados, dentro dos limites da lei.</p>

      <h2>7. Uso adequado</h2>
      <p>Você concorda em não: tentar acessar dados de outras empresas ou áreas do sistema que não sejam suas; usar o sistema para fins ilegais; sobrecarregar, copiar em massa ou
        fazer engenharia reversa do sistema; enviar arquivos com vírus ou conteúdo ilícito; compartilhar a sua conta com quem não esteja contratado.</p>

      <h2>8. Suspensão e encerramento</h2>
      <ul>
        <li><b>Por você:</b> pode parar de usar e pedir o encerramento da conta quando quiser; a exclusão segue o que está na seção 5.</li>
        <li><b>Por nós:</b> podemos suspender ou encerrar uma conta que descumpra estes Termos, por exemplo por uso ilícito, fraude, tentativa de acesso a dados de outros, violação de direitos de terceiros ou risco à segurança do sistema. Quando possível, avisamos por e-mail e damos prazo razoável para corrigir; havendo risco imediato ou ilegalidade, a suspensão pode ser imediata.</li>
        <li><b>Congelamento:</b> em vez de encerrar, podemos <b>congelar</b> a empresa, por exemplo por pendência de pagamento ou descumprimento destes Termos. Congelada, a empresa continua visível para consulta, mas ninguém altera dados, convida pessoas nem baixa arquivos ou Excel até a regularização. Quando possível, avisamos por e-mail antes ou logo depois, e nenhum dado é apagado por causa do congelamento.</li>
        <li>No encerramento, o acesso e a exclusão seguem a seção 5. Nada disso afasta direitos que a lei garante a você.</li>
      </ul>

      <h2>9. Suporte e disponibilidade</h2>
      <p>O suporte é prestado por e-mail, em <V v={RESPONSAVEL.emailContato} />, e por <b>chamados abertos dentro do sistema</b> (menu Chamados): cada chamado chega à nossa equipe por e-mail, a resposta vai para o e-mail de quem o abriu e, quando o assunto termina, marcamos o chamado como resolvido.
        O atendimento é em dias úteis, e buscamos responder em prazo razoável. Trabalhamos para manter o sistema disponível,
        mas não prometemos funcionamento sem interrupções nem recuperação de dados perdidos ou apagados: podem ocorrer manutenções e falhas fora do nosso controle, e, quando programadas, procuramos avisar antes.
        Por isso recomendamos que você exporte periodicamente os documentos importantes em Excel.</p>

      <h2>10. Responsabilidade pelos resultados</h2>
      <p>O FCapEx é uma ferramenta de apoio. Preços, quantidades, impostos, taxas, prazos e premissas são informados por você e por sua equipe, e os resultados (como totais de Mapas, BDI, escalation,
        VPL, TIR e caminho crítico) refletem apenas esses dados. <b>Os resultados são de responsabilidade do usuário</b>, que deve conferi-los antes de usá-los em propostas, contratos ou decisões de investimento,
        que seguem sob a responsabilidade de quem as toma. O sistema não substitui parecer técnico, contábil, tributário ou jurídico. Se você achar que há erro no cálculo do sistema (e não nos dados informados), avise-nos para que possamos analisar e corrigir.</p>
      <p>Dentro dos limites da lei, nossa responsabilidade se restringe a danos diretos comprovados e, no caso de planos pagos, ao valor pago nos 12 meses anteriores ao fato.
        Isso não afasta direitos que a lei assegura ao consumidor, quando aplicável.</p>

      <h2>11. Confidencialidade</h2>
      <p>Tratamos o conteúdo da sua conta como confidencial. Somente a nossa equipe e os prestadores listados na Política de Privacidade têm acesso, e apenas no que for necessário para prestar o serviço, dar suporte, manter a segurança e cumprir a lei.
        Não divulgamos o seu conteúdo a terceiros, não o usamos para publicidade e não o usamos para outra finalidade. Você também deve manter em sigilo o que não for público sobre o sistema (por exemplo, acessos e credenciais). O dever de sigilo continua depois do fim do contrato.</p>

      <h2>12. Licença de uso e propriedade intelectual</h2>
      <p>O software, a marca <b>FCapEx</b>, os textos e o visual do sistema são nossos ou de quem nos licenciou. Damos a você uma <b>licença de uso limitada, não exclusiva, pessoal, intransferível e revogável</b>,
        durante o seu plano, para usar o sistema conforme estes Termos. Não é permitido sublicenciar, revender, ceder, copiar o sistema ou usá-lo para oferecer serviço concorrente. Estes Termos não transferem nenhum outro direito sobre o sistema.
        Sugestões e comentários que você nos enviar podem ser usados para melhorar o sistema, sem custo e sem incluir o conteúdo da sua conta.</p>

      <h2>13. Segurança e incidentes</h2>
      <p>Adotamos medidas técnicas e administrativas razoáveis para proteger os dados (conexão criptografada, senhas criptografadas, isolamento entre empresas e acesso por papéis). Se houver um incidente de segurança que possa trazer risco relevante aos seus dados,
        avisamos os administradores da empresa por e-mail, sem demora e com as informações disponíveis, e comunicamos a Autoridade Nacional de Proteção de Dados quando a lei exigir. Você deve proteger as suas credenciais e nos avisar se souber de qualquer incidente.</p>

      <h2>14. Proteção de dados pessoais</h2>
      <p>O tratamento de dados pessoais segue a <Link to="/privacidade">Política de Privacidade</Link> e a LGPD. Sobre o conteúdo que você cadastra, tratamos os dados apenas para prestar o serviço, conforme estes Termos e as suas instruções, com sigilo e segurança,
        ajudamos você a atender pedidos dos titulares e, ao fim do contrato, excluímos os dados conforme a seção 5. Se a sua empresa precisar de um acordo específico de tratamento de dados, escreva para <V v={RESPONSAVEL.emailPrivacidade} />.</p>

      <h2>15. Mudanças nestes Termos</h2>
      <p>Podemos atualizar estes Termos. Sempre que a versão mudar, o sistema mostra uma mensagem com o que mudou e pede que você <b>aceite a nova versão</b> para continuar usando; também podemos avisar por e-mail.
        O aceite de cada conta (versão e data) fica registrado. Se você não concordar, pode pedir a exportação e a exclusão dos seus dados pelo contato indicado acima.</p>

      <h2>16. Lei aplicável e foro</h2>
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
      <p>Nosso papel depende do dado. Quanto aos dados da conta, de contato, de pagamento e de uso, somos o <b>controlador</b>. Quanto ao <b>conteúdo que você ou a sua empresa cadastram</b> (inclusive dados pessoais de terceiros que estejam nele),
        somos apenas o <b>operador</b>: tratamos somente para prestar o serviço, conforme os Termos e as instruções do cliente, e o <b>cliente é o controlador</b>, responsável por ter fundamento legal para inserir esses dados no sistema.</p>

      <h2>2. Quais dados tratamos</h2>
      <ul>
        <li><b>Dados da conta:</b> e-mail e senha (a senha é guardada de forma criptografada, nunca em texto aberto), nome da empresa e papel de cada pessoa na equipe.</li>
        <li><b>Conteúdo que você cadastra:</b> clientes, projetos, Mapas de Preços, parâmetros, cronogramas, estudos de viabilidade, planilhas e arquivos da Biblioteca. Esse conteúdo é, em regra, técnico e comercial,
          e não deve conter dados pessoais de terceiros além dos estritamente necessários.</li>
        <li><b>Registros de acesso:</b> a data, a hora (em UTC) e o endereço IP de cada acesso à sua conta, guardados sob sigilo, em ambiente controlado e de segurança, por <b>6 meses</b>, como exige o art. 15 do Marco Civil da Internet (Lei nº 12.965/2014).</li>
        <li><b>Dados técnicos:</b> tipo de navegador e registros de erros do sistema, usados para segurança e para corrigir falhas.</li>
        <li><b>Aceite dos Termos:</b> a versão dos Termos de Uso aceita e a data do aceite.</li>
        <li><b>Dados de contratação e fiscais:</b> nome, CPF ou CNPJ e endereço informados na compra, para emitir a nota fiscal.</li>
        <li><b>Contato e chamados:</b> informações que você enviar ao pedir suporte ou demonstração e os chamados abertos dentro do sistema (seu e-mail, a empresa, o assunto e a mensagem).</li>
      </ul>

      <h2>3. Para que usamos e em que base legal</h2>
      <ul>
        <li>Criar e manter a sua conta, prestar o serviço contratado e dar suporte — <b>execução de contrato</b>.</li>
        <li>Enviar e-mails do sistema (confirmação de cadastro, convites, recuperação de senha, avisos de plano e de exclusão de dados) — <b>execução de contrato</b>.</li>
        <li>Responder a pedidos de contato e de demonstração enviados pelo formulário do site (nome, e-mail, empresa, telefone, assunto e mensagem) — <b>procedimentos preliminares a contrato</b> e, quando você concordar ao enviar, <b>consentimento</b>. Esses pedidos ficam registrados em nosso banco de dados e geram um aviso por e-mail para a nossa equipe comercial.</li>
        <li>Proteger o sistema contra fraudes e acessos indevidos, medir desempenho e corrigir erros — <b>legítimo interesse</b>.</li>
        <li>Cumprir obrigações fiscais e legais (por exemplo, notas fiscais e a guarda dos registros de acesso do Marco Civil da Internet) — <b>obrigação legal</b>.</li>
        <li>Se passarmos a enviar novidades por e-mail ou a medir visitas ao site de apresentação, isso será feito somente com o seu <b>consentimento</b>, que você pode retirar a qualquer momento.</li>
      </ul>
      <p>Não vendemos dados pessoais e não usamos o conteúdo dos seus projetos para publicidade.</p>

      <h2>4. Com quem compartilhamos</h2>
      <p>Usamos prestadores de serviço (operadores) que tratam dados em nosso nome, apenas para o necessário:</p>
      <ul>
        <li><b>Supabase</b> — banco de dados, autenticação e armazenamento de arquivos, em servidores no Brasil (região de São Paulo).</li>
        <li><b>Vercel</b> — hospedagem do site e entrega das páginas.</li>
        <li><b>Resend</b> — envio dos e-mails do sistema.</li>
        <li><b>Sentry</b> — monitoramento de erros: recebe informações técnicas da falha (tipo de erro, página, navegador), sem o seu e-mail e sem o conteúdo dos seus projetos.</li>
        <li><b>Provedor de pagamento</b> — quando houver cobrança, processa os pagamentos; o FCapEx não guarda os dados completos do cartão.</li>
      </ul>
      <p>Os seus dados são guardados em servidores no Brasil (São Paulo), mas alguns prestadores, como a hospedagem do site, o envio de e-mails e o monitoramento de erros, operam no exterior. Essas transferências internacionais seguem a LGPD:
        exigimos garantias de proteção compatíveis, como cláusulas contratuais e medidas de segurança adequadas. Se mudarmos o local de armazenamento, atualizaremos esta Política.
        Também podemos compartilhar dados quando a lei ou uma ordem de autoridade exigir.</p>

      <h2>5. Como protegemos</h2>
      <ul>
        <li>Conexão criptografada (HTTPS) e senhas guardadas com criptografia.</li>
        <li>Isolamento entre empresas: cada empresa só acessa os próprios dados, garantido por regras no banco de dados, e acesso por papéis (Administrador, Orçamentista, Gerência, Somente leitura).</li>
        <li>Acesso restrito à infraestrutura e registro dos acessos à conta.</li>
      </ul>
      <p>Nenhum sistema é totalmente imune a falhas. Se houver um incidente que possa trazer risco relevante aos titulares, comunicaremos você e a Autoridade Nacional de Proteção de Dados nos termos da lei.</p>

      <h2>6. Por quanto tempo guardamos</h2>
      <p>Os pedidos de contato enviados pelo formulário do site são guardados por <b>30 dias</b>, contados do envio, e depois excluídos automaticamente. Se você quiser que sejam excluídos antes, é só pedir. Os <b>chamados</b> abertos dentro do sistema ficam guardados enquanto a empresa existir e são excluídos junto com ela.</p>
      <p>Guardamos os dados enquanto a conta existir; no plano Grátis, a conta sem nenhum acesso por <b>30 dias</b> é excluída, com aviso por e-mail 7 dias antes. Depois que o acesso terminar, seguimos o que está nos Termos de Uso: aviso por e-mail, prazo para exportar em Excel e só então exclusão, que alcança também os arquivos da Biblioteca e as contas de acesso.</p>
      <p>Os <b>registros de acesso</b> ficam por 6 meses e depois são apagados, salvo ordem judicial ou requisição de autoridade para guardar por mais tempo. Os dados fiscais ficam pelo prazo que a lei exigir.
        Se existirem cópias de segurança da infraestrutura, elas deixam de existir no fim do ciclo de rotação do provedor.</p>

      <h2>7. Seus direitos</h2>
      <p>Você pode pedir, a qualquer momento: confirmação de que tratamos seus dados; acesso; correção de dados incompletos ou errados; anonimização, bloqueio ou eliminação de dados desnecessários;
        portabilidade; informação sobre com quem compartilhamos; revogação do consentimento; e oposição a um tratamento. Para isso, escreva para <V v={RESPONSAVEL.emailPrivacidade} />.
        Respondemos em até 15 dias. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>

      <h2>8. Cookies e armazenamento no navegador</h2>
      <p>O sistema usa o armazenamento local do navegador somente para o que é necessário ao funcionamento: manter você conectado (sessão de login), lembrar a empresa que você selecionou e as suas
        preferências de tela, como filtros, colunas ocultas e larguras de coluna, além de um marcador de que o acesso desta sessão já foi registrado e, perto do fim de um plano, de que o lembrete diário para baixar as informações já foi mostrado hoje. Esses itens são essenciais e ficam no seu próprio navegador.</p>
      <p>Hoje <b>não usamos</b> cookies de publicidade, ferramentas de análise de visitas nem rastreadores de terceiros, no sistema e no site de apresentação. O monitoramento de erros (Sentry) não usa cookies
        e não recebe o seu e-mail nem o conteúdo dos seus projetos. Se um dia passarmos a medir visitas ou a usar cookies não essenciais, pediremos o seu consentimento antes e atualizaremos esta Política.</p>

      <h2>9. Crianças e adolescentes</h2>
      <p>O FCapEx é voltado a profissionais e empresas e não se destina a menores de 18 anos.</p>

      <h2>10. Mudanças nesta Política</h2>
      <p>Podemos atualizar esta Política. Mudanças relevantes serão comunicadas no próprio sistema, junto com o pedido de aceite da nova versão dos Termos, e por e-mail quando for o caso. A data da versão está no início desta página.</p>
    </Pagina>
  );
}
