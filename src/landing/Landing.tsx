import { useEffect, useState } from 'react';
import { Contato } from './Contato';
import { textoDoItem } from './planos';
import { DESTAQUES, DIFERENCIAIS, ETAPAS, IMG, NAV, PASSOS, PERFIS, PERGUNTAS, PLANOS } from './conteudo';
import './landing.css';

/** A conta só é criada depois de escolher o plano: os botões gerais levam à seção de planos; cada card leva ao cadastro com o plano escolhido. */
const ESCOLHER_PLANO = '#planos';
const CRIAR_COM = (plano: string) => `/entrar?criar=1&plano=${plano}`;
const ROTULO_ESCOLHER = 'Criar conta, escolha seu plano';

/** Página inicial para quem ainda não tem conta (a raiz do site para visitantes). */
export function Landing() {
  const [etapa, setEtapa] = useState(ETAPAS[0].id);
  const [interesse, setInteresse] = useState('demonstracao');
  const atual = ETAPAS.find(e => e.id === etapa) ?? ETAPAS[0];
  const ano = new Date().getFullYear();
  // vindo de outra página com #planos (ex.: do cadastro): a página carrega depois, então a rolagem automática do navegador não acontece
  useEffect(() => { const h = window.location.hash; if (h.length > 1) document.getElementById(h.slice(1))?.scrollIntoView(); }, []);

  return (
    <div className="lp">
      <header className="lp-topo">
        <div className="lp-wrap lp-topo-in">
          <a href="/" className="lp-marca" aria-label="FCapEx, página inicial"><i>FC</i><span>FCapEx</span></a>
          <nav className="lp-menu" aria-label="Seções da página">
            {NAV.map(([href, nome]) => <a key={href} href={href}>{nome}</a>)}
          </nav>
          <div className="lp-acoes">
            <a className="lp-link" href="/entrar">Entrar</a>
            <a className="lp-btn lp-btn-p" href={ESCOLHER_PLANO}>Criar conta<span className="lp-extra">, escolha seu plano</span></a>
          </div>
        </div>
      </header>

      <main>
        <section className="lp-hero" aria-labelledby="lp-h1">
          <div className="lp-wrap">
            <p className="lp-selo">Feito para o orçamento de investimento brasileiro</p>
            <h1 id="lp-h1">Do orçamento de CapEx à decisão de investimento, em um só lugar</h1>
            <p className="lp-sub">O FCapEx reúne Mapas de Preços, custos de operação, cronograma e análise de viabilidade (VPL, TIR, risco e Carteira de Investimentos) com as regras do orçamento no Brasil: reais, câmbio, BDI e tributos.</p>
            <div className="lp-cta">
              <a className="lp-btn lp-btn-p lp-btn-g" href={ESCOLHER_PLANO}>{ROTULO_ESCOLHER}</a>
              <a className="lp-btn lp-btn-s lp-btn-g" href="#como-funciona">Ver como funciona</a>
            </div>
            <p className="lp-nota">Plano Grátis: 1 projeto, até 30 linhas por Mapa de Preços e 1 usuário.</p>
            <figure className="lp-tela lp-tela-hero">
              <div className="lp-janela" aria-hidden="true"><span /><span /><span /></div>
              <img src={IMG.indicadores} alt="Indicadores de um estudo de viabilidade no FCapEx: VPL, TIR, payback, CapEx, OpEx, índice de lucratividade e custo do ciclo de vida" width={1600} height={417} />
            </figure>
          </div>
        </section>

        <section id="para-quem" className="lp-sec" aria-labelledby="lp-quem">
          <div className="lp-wrap">
            <h2 id="lp-quem">Para quem trabalha com custos e investimentos</h2>
            <p className="lp-lead">Cada perfil encontra no sistema o que precisa, com o papel certo de acesso.</p>
            <div className="lp-grade lp-g4">
              {PERFIS.map(p => <article key={p.nome} className="lp-cartao"><h3>{p.nome}</h3><p>{p.texto}</p></article>)}
            </div>
          </div>
        </section>

        <section id="solucao" className="lp-sec lp-sec-alt" aria-labelledby="lp-sol">
          <div className="lp-wrap">
            <h2 id="lp-sol">Um sistema para todas as etapas do projeto</h2>
            <p className="lp-lead">Do primeiro preço lançado à decisão do comitê, sem planilhas espalhadas.</p>
            <div className="lp-abas" role="tablist" aria-label="Etapas">
              {ETAPAS.map(e => (
                <button key={e.id} role="tab" id={`aba-${e.id}`} aria-selected={etapa === e.id} aria-controls="lp-painel"
                  className={etapa === e.id ? 'on' : ''} onClick={() => setEtapa(e.id)}>{e.rotulo}</button>
              ))}
            </div>
            <div id="lp-painel" role="tabpanel" aria-labelledby={`aba-${atual.id}`} className="lp-painel">
              <div className="lp-painel-txt">
                <h3>{atual.chamada}</h3>
                <ul className="lp-recursos">
                  {atual.recursos.map(r => <li key={r.titulo}><b>{r.titulo}</b><span>{r.texto}</span></li>)}
                </ul>
              </div>
              <figure className="lp-tela">
                <div className="lp-janela" aria-hidden="true"><span /><span /><span /></div>
                <img src={atual.imagem} alt={atual.legenda} loading="lazy" />
                <figcaption>{atual.legenda}</figcaption>
              </figure>
            </div>
          </div>
        </section>

        {DESTAQUES.map((d, i) => (
          <section key={d.id} className={'lp-sec lp-destaque' + (i % 2 ? ' lp-sec-alt' : '')} aria-labelledby={`lp-${d.id}`}>
            <div className={'lp-wrap lp-duas' + (i % 2 ? ' lp-inverte' : '')}>
              <div>
                <h2 id={`lp-${d.id}`}>{d.titulo}</h2>
                <p className="lp-lead">{d.texto}</p>
                <ul className="lp-checks">{d.itens.map(t => <li key={t}>{t}</li>)}</ul>
              </div>
              <figure className="lp-tela">
                <div className="lp-janela" aria-hidden="true"><span /><span /><span /></div>
                <img src={d.imagem} alt={d.legenda} loading="lazy" />
                <figcaption>{d.legenda}</figcaption>
              </figure>
            </div>
          </section>
        ))}

        <section className="lp-sec" aria-labelledby="lp-dif">
          <div className="lp-wrap">
            <h2 id="lp-dif">Por que o FCapEx</h2>
            <div className="lp-grade lp-g3">
              {DIFERENCIAIS.map(d => <article key={d.titulo} className="lp-cartao"><h3>{d.titulo}</h3><p>{d.texto}</p></article>)}
            </div>
          </div>
        </section>

        <section id="como-funciona" className="lp-sec lp-sec-alt" aria-labelledby="lp-como">
          <div className="lp-wrap">
            <h2 id="lp-como">Como funciona</h2>
            <ol className="lp-passos">
              {PASSOS.map((p, i) => <li key={p.titulo}><span className="lp-num" aria-hidden="true">{i + 1}</span><h3>{p.titulo}</h3><p>{p.texto}</p></li>)}
            </ol>
          </div>
        </section>

        <section id="planos" className="lp-sec" aria-labelledby="lp-planos">
          <div className="lp-wrap">
            <h2 id="lp-planos">Planos</h2>
            <p className="lp-lead">Comece pelo Grátis e contrate quando precisar. Valores em reais; os vigentes valem na data da contratação.</p>
            <div className="lp-grade lp-g3 lp-planos">
              {PLANOS.map(pl => (
                <article key={pl.id} className={'lp-cartao lp-plano' + (pl.destaque ? ' lp-plano-d' : '')}>
                  <h3>{pl.nome}</h3>
                  <p className="lp-plano-resumo">{pl.resumo}</p>
                  <p className="lp-preco">{pl.preco}{pl.periodo && <small>{pl.periodo}</small>}</p>
                  {pl.detalhe && <p className="lp-plano-det">{pl.detalhe}</p>}
                  {pl.destaque && <p className="lp-plano-sel">{pl.destaque}</p>}
                  <ul className="lp-checks">{pl.itens.map(t => <li key={textoDoItem(t)}>{typeof t === 'string' ? t : <strong>{t.negrito}</strong>}</li>)}</ul>
                  {pl.id === 'gratis'
                    ? <a className="lp-btn lp-btn-p" href={CRIAR_COM(pl.id)}>Criar conta</a>
                    : <div className="lp-plano-acoes">
                        <a className="lp-btn lp-btn-p" href={CRIAR_COM(pl.id)}>Criar conta</a>
                        <a className="lp-btn lp-btn-s" href="#contato" onClick={() => setInteresse(pl.id)}>Pedir demonstração</a>
                      </div>}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="perguntas" className="lp-sec lp-sec-alt" aria-labelledby="lp-faq">
          <div className="lp-wrap lp-estreito">
            <h2 id="lp-faq">Perguntas frequentes</h2>
            <div className="lp-faq">
              {PERGUNTAS.map(q => <details key={q.p}><summary>{q.p}</summary><p>{q.r}</p></details>)}
            </div>
          </div>
        </section>

        <section id="contato" className="lp-sec" aria-labelledby="lp-contato">
          <div className="lp-wrap lp-duas lp-contato">
            <div>
              <h2 id="lp-contato">Pedir demonstração ou falar com a gente</h2>
              <p className="lp-lead">Conte o que você precisa: demonstração do sistema, dúvidas sobre os planos Individual e Empresa ou condições para equipes maiores.</p>
              <ul className="lp-checks">
                <li>Resposta por e-mail, no endereço que você informar</li>
                <li>Planos Individual e Empresa: tire dúvidas antes de contratar</li>
                <li>Mais de 10 usuários: condições sob consulta</li>
              </ul>
            </div>
            <Contato interesse={interesse} onInteresse={setInteresse} />
          </div>
        </section>

        <section className="lp-final" aria-labelledby="lp-fim">
          <div className="lp-wrap">
            <h2 id="lp-fim">Comece o seu primeiro Mapa de Preços hoje</h2>
            <p>Crie a conta, monte a empresa e convide a equipe.</p>
            <a className="lp-btn lp-btn-b lp-btn-g" href={ESCOLHER_PLANO}>{ROTULO_ESCOLHER}</a>
          </div>
        </section>
      </main>

      <footer className="lp-rodape">
        <div className="lp-wrap lp-rodape-in">
          <a href="/" className="lp-marca lp-marca-claro" aria-label="FCapEx, página inicial"><i>FC</i><span>FCapEx</span></a>
          <nav aria-label="Links do rodapé">
            <a href="/entrar">Entrar</a>
            <a href="/termos">Termos de Uso</a>
            <a href="/privacidade">Privacidade</a>
            <a href="#contato">Contato</a>
          </nav>
          <small>© {ano} FCapEx. Todos os direitos reservados.</small>
        </div>
      </footer>
    </div>
  );
}
