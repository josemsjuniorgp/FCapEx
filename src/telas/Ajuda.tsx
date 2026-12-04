import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Marked } from 'marked';
import { buscar, DOCS, docDe, primeiroDisponivel, urlImagem, type Doc, type Tipo } from '../ajuda/documentos';

const marked = new Marked({ gfm: true });
const TEXTO: Record<Tipo, { rota: string; nome: string; sub: string }> = {
  manual: { rota: '/ajuda', nome: 'Manual do usuário', sub: 'Como usar o FCapEx, passo a passo' },
  curso: { rota: '/curso', nome: 'Curso teórico', sub: 'O porquê por trás do que o FCapEx faz · interno e gratuito' },
};
const rotaDoc = (tipo: Tipo, slug: string) => `${TEXTO[tipo].rota}/${slug}`;
const idDe = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '-');

/** Converte o Markdown em HTML e ajusta: links entre capítulos, imagens, ids dos títulos e rolagem das tabelas. */
function paraHtml(md: string): string {
  const raiz = document.createElement('div');
  raiz.innerHTML = marked.parse(md, { async: false });
  const usados = new Set<string>();
  raiz.querySelectorAll('h2,h3,h4').forEach(h => {
    let id = idDe(h.textContent ?? ''), n = 2; const base = id;
    while (usados.has(id)) id = `${base}-${n++}`;
    usados.add(id); h.id = id;
  });
  raiz.querySelectorAll('a[href]').forEach(a => {
    const href = a.getAttribute('href') ?? '';
    const m = href.match(/^(?:\.\.\/(manual|curso)\/)?([\w-]+)\.md(#.*)?$/);
    if (m) {
      // capítulo do manual, ou módulo do curso (o prefixo ../curso/ indica o curso; sem prefixo vale o do próprio documento)
      a.setAttribute('data-doc', `${m[1] ?? ''}|${m[2]}${m[3] ?? ''}`);
      a.setAttribute('href', '#');
    } else if (href.startsWith('#')) a.setAttribute('data-ancora', href.slice(1));
    else if (/^https?:/.test(href)) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); }
  });
  raiz.querySelectorAll('img').forEach(img => {
    const nome = (img.getAttribute('src') ?? '').split('/').pop() ?? '';
    const url = urlImagem(nome); if (url) img.setAttribute('src', url);
    img.setAttribute('loading', 'lazy');
  });
  raiz.querySelectorAll('table').forEach(t => {
    const caixa = document.createElement('div'); caixa.className = 'md-tabela';
    t.replaceWith(caixa); caixa.appendChild(t);
  });
  return raiz.innerHTML;
}

/** Texto de um documento, com navegação interna sem recarregar a página. */
function Texto({ doc }: { doc: Doc }) {
  const ir = useNavigate();
  const html = useMemo(() => (doc.md ? paraHtml(doc.md) : ''), [doc]);
  const ref = useRef<HTMLDivElement>(null);
  function clique(e: React.MouseEvent) {
    const a = (e.target as HTMLElement).closest('a');
    if (!a) return;
    const d = a.getAttribute('data-doc'), anc = a.getAttribute('data-ancora');
    if (d) {
      e.preventDefault();
      const [pref, resto] = d.split('|'), [slug, ...h] = resto.split('#');
      const tipo: Tipo = pref === 'curso' ? 'curso' : pref === 'manual' ? 'manual' : doc.tipo;
      ir(rotaDoc(tipo, slug) + (h.length ? '#' + h.join('#') : ''));
    } else if (anc) {
      e.preventDefault();
      ref.current?.querySelector(`[id="${CSS.escape(anc)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  // vai para o início (ou para a âncora da URL) ao trocar de capítulo
  useEffect(() => {
    const h = decodeURIComponent(window.location.hash.slice(1));
    const alvo = h ? ref.current?.querySelector(`[id="${CSS.escape(h)}"]`) : null;
    if (alvo) alvo.scrollIntoView(); else ref.current?.closest('.ajuda-texto')?.scrollTo({ top: 0 });
  }, [doc]);
  if (!doc.md) return <div className="vazio"><b>Este {doc.tipo === 'manual' ? 'capítulo' : 'módulo'} ainda está sendo escrito.</b><span className="note">Volte em breve.</span></div>;
  return <div ref={ref} className="md" onClick={clique} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Índice lateral: partes e capítulos; os ainda não escritos aparecem esmaecidos. */
function Indice({ tipo, atual, busca }: { tipo: Tipo; atual: string; busca: string }) {
  const achados = useMemo(() => buscar(tipo, busca), [tipo, busca]);
  if (busca.trim().length >= 2) {
    return (
      <div className="ajuda-achados" aria-live="polite">
        {achados.length === 0 && <span className="note">Nada encontrado para "{busca}".</span>}
        {achados.map(({ doc, trecho }) => (
          <Link key={doc.slug} to={rotaDoc(tipo, doc.slug)} className="ajuda-achado"><b>{doc.titulo}</b>{trecho && <small>{trecho}</small>}</Link>
        ))}
      </div>
    );
  }
  const partes = [...new Set(DOCS[tipo].map(d => d.parte))];
  return (
    <>
      {partes.map(p => (
        <div key={p} className="ajuda-parte">
          <h3>{p}</h3>
          {DOCS[tipo].filter(d => d.parte === p).map(d => d.md
            ? <Link key={d.slug} to={rotaDoc(tipo, d.slug)} className={d.slug === atual ? 'on' : ''}>{d.titulo}</Link>
            : <span key={d.slug} className="breve" title="Em breve">{d.titulo}<i>em breve</i></span>)}
        </div>
      ))}
    </>
  );
}

/** Manual (/ajuda) e curso (/curso): índice, busca, texto e navegação entre capítulos. */
export function Ajuda({ tipo }: { tipo: Tipo }) {
  const { slug } = useParams();
  const ir = useNavigate();
  const [busca, setBusca] = useState('');
  if (slug === 'imprimir') return <Imprimir tipo={tipo} />;
  const doc = docDe(tipo, slug);
  if (!doc) { const p = primeiroDisponivel(tipo); return p ? <Navigate to={rotaDoc(tipo, p.slug)} replace /> : null; }
  const disponiveis = DOCS[tipo].filter(d => d.md), i = disponiveis.findIndex(d => d.slug === doc.slug);
  const ant = i > 0 ? disponiveis[i - 1] : null, prox = i >= 0 && i < disponiveis.length - 1 ? disponiveis[i + 1] : null;
  const outro: Tipo = tipo === 'manual' ? 'curso' : 'manual';
  return (
    <div className="ajuda">
      <header className="ajuda-cab">
        <div><h1>{TEXTO[tipo].nome}</h1><span className="note">{TEXTO[tipo].sub}</span></div>
        <span className="spacer" />
        <nav className="ajuda-abas" aria-label="Manual ou curso">
          <Link to={TEXTO.manual.rota} className={tipo === 'manual' ? 'on' : ''} aria-current={tipo === 'manual' ? 'page' : undefined}>Manual</Link>
          <Link to={TEXTO.curso.rota} className={tipo === 'curso' ? 'on' : ''} aria-current={tipo === 'curso' ? 'page' : undefined}>Curso</Link>
        </nav>
        <button className="btn" onClick={() => ir(rotaDoc(tipo, 'imprimir'))} title="Abre o texto completo, pronto para imprimir ou salvar em PDF">Baixar PDF</button>
      </header>
      <div className="ajuda-corpo">
        <aside className="ajuda-lateral" aria-label="Índice">
          <input className="in" type="search" placeholder={`Buscar no ${tipo === 'manual' ? 'manual' : 'curso'}…`} aria-label="Buscar" value={busca} onChange={e => setBusca(e.target.value)} />
          <Indice tipo={tipo} atual={doc.slug} busca={busca} />
          <Link className="ajuda-outro" to={TEXTO[outro].rota}>{outro === 'curso' ? 'Ir para o Curso teórico →' : 'Ir para o Manual →'}</Link>
        </aside>
        <article className="ajuda-texto">
          <Texto doc={doc} />
          {(ant || prox) && (
            <nav className="ajuda-prox" aria-label="Anterior e próximo">
              {ant ? <Link to={rotaDoc(tipo, ant.slug)}><small>← Anterior</small><b>{ant.titulo}</b></Link> : <span />}
              {prox ? <Link to={rotaDoc(tipo, prox.slug)} style={{ textAlign: 'right' }}><small>Próximo →</small><b>{prox.titulo}</b></Link> : <span />}
            </nav>
          )}
        </article>
      </div>
    </div>
  );
}

/** Texto completo em uma página só, com estilo de impressão: o botão abre a janela de impressão (escolha "Salvar como PDF"). */
function Imprimir({ tipo }: { tipo: Tipo }) {
  const ir = useNavigate();
  const docs = DOCS[tipo].filter(d => d.md);
  const html = useMemo(() => docs.map(d => ({ d, h: paraHtml(d.md!) })), [tipo]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="ajuda ajuda-impressao">
      <header className="ajuda-cab nao-imprime">
        <div><h1>{TEXTO[tipo].nome} · versão para PDF</h1>
          <span className="note">Clique em "Imprimir / salvar em PDF" e, na janela que abrir, escolha <b>Salvar como PDF</b> como destino.</span></div>
        <span className="spacer" />
        <button className="btn" onClick={() => ir(TEXTO[tipo].rota)}>Voltar</button>
        <button className="btn primary" onClick={() => window.print()}>Imprimir / salvar em PDF</button>
      </header>
      <div className="md ajuda-papel">
        <section className="capa">
          <small>FCapEx</small><h1>{TEXTO[tipo].nome}</h1><p>{TEXTO[tipo].sub}</p>
          <ol className="capa-indice">{docs.map(d => <li key={d.slug}>{d.titulo}</li>)}</ol>
        </section>
        {html.map(({ d, h }) => <section key={d.slug} className="doc-impresso" dangerouslySetInnerHTML={{ __html: h }} />)}
      </div>
    </div>
  );
}
