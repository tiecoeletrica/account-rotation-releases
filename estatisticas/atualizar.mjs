// Atualiza o gráfico de uso do README: instalações e atualizações do ClaudEco por mês.
// Roda todo dia pela Action (.github/workflows/estatisticas.yml). Também roda à mão: GITHUB_TOKEN=... node estatisticas/atualizar.mjs
//
// O GitHub só guarda o total de downloads de cada arquivo das Releases, sem data. Por isso a Action lê os totais uma vez
// por dia e guarda em historico.json, e o mês de cada download é o mês da leitura em que ele apareceu.
// - instalacao.txt: só o instalador baixa (desde a 1.9.8). Os downloads dele são as instalações.
// - account-rotation.zip: o instalador e as atualizações baixam. Zip menos instalações dá as atualizações.
// Nas versões sem instalacao.txt (até a 1.9.7) não dá para separar: os downloads do zip entram como "antes da 1.9.8".
// Os downloads que já existiam na primeira leitura ficam no mês em que a versão saiu.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = process.env.GITHUB_REPOSITORY || 'tiecoeletrica/account-rotation-releases';
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
const PASTA = path.dirname(fileURLToPath(import.meta.url));
const HISTORICO = path.join(PASTA, 'historico.json');
const README = path.join(PASTA, '..', 'README.md');
const INICIO = '<!-- estatisticas:inicio -->', FIM = '<!-- estatisticas:fim -->';

// 1. os totais de agora, por versão
const versoes = {};
const lancamento = {};
for (let pagina = 1; ; pagina++) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=100&page=${pagina}`, {
    headers: { Accept: 'application/vnd.github+json', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) },
  });
  if (!r.ok) throw new Error(`GitHub respondeu ${r.status}: ${await r.text()}`);
  const lista = await r.json();
  for (const rel of lista) {
    const baixados = (nome) => rel.assets.find((a) => a.name === nome)?.download_count;
    const zip = baixados('account-rotation.zip');
    if (zip === undefined) continue;
    const instalacao = baixados('instalacao.txt');
    versoes[rel.tag_name] = instalacao === undefined ? { zip } : { zip, instalacao };
    lancamento[rel.tag_name] = rel.published_at;
  }
  if (lista.length < 100) break;
}

// 2. guarda a leitura (só quando algum total mudou, para não gerar commit à toa)
const historico = fs.existsSync(HISTORICO) ? JSON.parse(fs.readFileSync(HISTORICO, 'utf8')) : { leituras: [] };
const ultima = historico.leituras.at(-1);
if (!ultima || JSON.stringify(ultima.versoes) !== JSON.stringify(versoes)) {
  historico.leituras.push({ em: new Date().toISOString(), versoes });
  fs.writeFileSync(HISTORICO, JSON.stringify(historico, null, 1) + '\n');
}

// 3. soma por mês. A Action roda logo depois da meia-noite de Brasília: a leitura conta o dia anterior (por isso o -12 h).
const mesDe = (iso) => new Date(new Date(iso).getTime() - 3 * 3600e3).toISOString().slice(0, 7); // horário de Brasília
const mesDaLeitura = (iso) => mesDe(new Date(new Date(iso).getTime() - 12 * 3600e3).toISOString());
const meses = {};
const somar = (mes, campo, n) => {
  if (n <= 0) return;
  meses[mes] ??= { instalacoes: 0, atualizacoes: 0, antigas: 0 };
  meses[mes][campo] += n;
};
const anterior = {};
historico.leituras.forEach((l, i) => {
  for (const [tag, agora] of Object.entries(l.versoes)) {
    const antes = anterior[tag] || { zip: 0, instalacao: 0 };
    // primeira leitura: o que já existia vai para o mês em que a versão saiu
    const mes = i === 0 && lancamento[tag] ? mesDe(lancamento[tag]) : mesDaLeitura(l.em);
    const dZip = agora.zip - antes.zip;
    if (agora.instalacao === undefined) somar(mes, 'antigas', dZip);
    else {
      const dInst = agora.instalacao - (antes.instalacao || 0);
      somar(mes, 'instalacoes', dInst);
      somar(mes, 'atualizacoes', dZip - dInst);
    }
    anterior[tag] = agora;
  }
});

// todos os meses, do primeiro ao atual, mesmo os vazios
const lista = [];
const primeiro = Object.keys(meses).sort()[0] || mesDe(new Date().toISOString());
for (let [a, m] = primeiro.split('-').map(Number); ; m++) {
  if (m > 12) { a++; m = 1; }
  const chave = `${a}-${String(m).padStart(2, '0')}`;
  if (chave > mesDe(new Date().toISOString())) break;
  lista.push({ mes: chave, ...(meses[chave] || { instalacoes: 0, atualizacoes: 0, antigas: 0 }) });
}

// 4. os gráficos: SVG com tema claro e escuro (o GitHub mostra conforme o tema de quem lê), nas cores do ícone do ClaudEco
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const nomeMes = (chave) => `${MESES[Number(chave.slice(5)) - 1]} ${chave.slice(0, 4)}`;
const nomeMesCurto = (chave) => `${MESES[Number(chave.slice(5)) - 1]}/${chave.slice(2, 4)}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const fmt = (n) => n.toLocaleString('pt-BR');
const largura = (texto, px) => texto.length * px * 0.47; // estimativa para posicionar a legenda (SVG em <img> não mede texto)

const ESTILO = `<style>
  svg { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif; font-variant-numeric: tabular-nums }
  .cartao { fill: #ffffff; stroke: #d1d9e0 } .titulo { fill: #1f2328 } .texto { fill: #1f2328 } .fraco { fill: #59636e }
  .grade { stroke: #e6eaef } .base { stroke: #9aa4af } .vao { stroke: #ffffff }
  .inst { fill: #1f8a3b } .atual { fill: #1f5fa8 } .antiga { fill: #c3c9d0 } .versao { fill: #1f5fa8 } .versao-velha { fill: #a8c0de }
  .sobre-inst, .sobre-atual { fill: #ffffff } .sobre-antiga { fill: #1f2328 }
  .selo { fill: #dcefe1 } .selo-texto { fill: #1a6e31 }
  @media (prefers-color-scheme: dark) {
    .cartao { fill: #0d1117; stroke: #3d444d } .titulo { fill: #f0f6fc } .texto { fill: #f0f6fc } .fraco { fill: #9198a1 }
    .grade { stroke: #21262d } .base { stroke: #656c76 } .vao { stroke: #0d1117 }
    .inst { fill: #3fb55e } .atual { fill: #5b8fd6 } .antiga { fill: #4a5059 } .versao { fill: #5b8fd6 } .versao-velha { fill: #2c4a70 }
    .sobre-inst, .sobre-atual { fill: #0d1117 } .sobre-antiga { fill: #f0f6fc }
    .selo { fill: #12341c } .selo-texto { fill: #6fd08a }
  }
</style>`;
const abrir = (L, A, titulo, sub) => `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}">
${ESTILO}
<title>${esc(titulo)}</title>
<rect x="0.5" y="0.5" width="${L - 1}" height="${A - 1}" rx="12" class="cartao"/>
<text x="28" y="44" font-size="18" font-weight="600" class="titulo">${esc(titulo)}</text>
<text x="28" y="67" font-size="13" class="fraco">${esc(sub)}</text>
`;
// barra com a ponta arredondada (só a ponta livre: em cima na vertical, à direita na horizontal)
const barraV = (x, y0, y1, l, r) => `M${x},${y0} V${y1 + r} Q${x},${y1} ${x + r},${y1} H${x + l - r} Q${x + l},${y1} ${x + l},${y1 + r} V${y0} Z`;
const barraH = (x0, y, x1, a, r) => `M${x0},${y} H${x1 - r} Q${x1},${y} ${x1},${y + r} V${y + a - r} Q${x1},${y + a} ${x1 - r},${y + a} H${x0} Z`;
const escala = (maior) => {
  const passo = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((p) => maior / p <= 5) || Math.ceil(maior / 5);
  return { passo, topo: Math.max(passo, Math.ceil(maior / passo) * passo) };
};

// 4a. downloads por mês, empilhados por tipo
const SERIES = [ // de baixo para cima na barra
  { campo: 'instalacoes', nome: 'Instalações', cor: 'inst', sobre: 'sobre-inst' },
  { campo: 'atualizacoes', nome: 'Atualizações', cor: 'atual', sobre: 'sobre-atual' },
  { campo: 'antigas', nome: 'Até a 1.9.7, sem separar', cor: 'antiga', sobre: 'sobre-antiga' },
];
const total = (x) => x.instalacoes + x.atualizacoes + x.antigas;
{
  const L = 880, A = 420, esq = 64, dir = 28, cima = 146, baixo = 52;
  const areaL = L - esq - dir, areaA = A - cima - baixo;
  const { passo, topo } = escala(Math.max(1, ...lista.map(total)));
  const y = (v) => cima + areaA - (v / topo) * areaA;
  let svg = abrir(L, A, 'Downloads por mês', 'Cada instalação e cada atualização baixa o app uma vez. As barras somam os dois.');
  // legenda com o total de cada tipo
  let lx = 28;
  for (const s of SERIES) {
    const soma = lista.reduce((t, m) => t + m[s.campo], 0);
    svg += `<rect x="${lx}" y="94" width="12" height="12" rx="3" class="${s.cor}"/>`;
    svg += `<text x="${lx + 19}" y="105" font-size="13" class="texto">${esc(s.nome)}</text>`;
    const xn = lx + 19 + largura(s.nome, 13) + 8;
    svg += `<text x="${xn}" y="105" font-size="13" font-weight="600" class="texto">${fmt(soma)}</text>\n`;
    lx = xn + largura(fmt(soma), 13) + 32;
  }
  for (let v = 0; v <= topo; v += passo) {
    svg += `<line x1="${esq}" x2="${L - dir}" y1="${y(v)}" y2="${y(v)}" class="${v === 0 ? 'base' : 'grade'}" stroke-width="1"/>`;
    svg += `<text x="${esq - 10}" y="${y(v) + 4}" text-anchor="end" font-size="12" class="fraco">${fmt(v)}</text>\n`;
  }
  const faixa = areaL / lista.length, larg = Math.min(72, faixa * 0.56);
  lista.forEach((m, i) => {
    const cx = esq + faixa * (i + 0.5), x = cx - larg / 2;
    const pedacos = SERIES.filter((s) => m[s.campo] > 0);
    let base = 0;
    pedacos.forEach((s, j) => {
      const v = m[s.campo], y0 = y(base), y1 = y(base + v), h = y0 - y1;
      const r = j === pedacos.length - 1 ? Math.min(4, h) : 0;
      svg += `<path d="${barraV(x, y0, y1, larg, r)}" class="${s.cor} vao" stroke-width="${j > 0 ? 2 : 0}"><title>${esc(nomeMes(m.mes))}: ${fmt(v)} (${esc(s.nome.toLowerCase())})</title></path>`;
      // o número de cada pedaço: dentro, quando cabe, ou ao lado da barra
      if (pedacos.length > 1) {
        if (h >= 20) svg += `<text x="${cx}" y="${(y0 + y1) / 2 + 4.5}" text-anchor="middle" font-size="12" font-weight="600" class="${s.sobre}">${fmt(v)}</text>`;
        else svg += `<text x="${x + larg + 8}" y="${(y0 + y1) / 2 + 4}" font-size="12" class="fraco">${fmt(v)}</text>`;
      }
      svg += '\n';
      base += v;
    });
    if (total(m)) svg += `<text x="${cx}" y="${y(total(m)) - 9}" text-anchor="middle" font-size="14" font-weight="600" class="texto">${fmt(total(m))}</text>`;
    svg += `<text x="${cx}" y="${A - baixo + 24}" text-anchor="middle" font-size="12" class="fraco">${nomeMes(m.mes)}</text>\n`;
  });
  fs.writeFileSync(path.join(PASTA, 'grafico.svg'), svg + '</svg>\n');
}

// 4b. usuários estimados por versão: quantos PCs baixaram o zip de cada versão (instalação ou atualização)
const VERSOES_NO_GRAFICO = 12;
const porVersao = Object.entries(versoes)
  .map(([tag, v]) => ({ tag, pcs: v.zip, em: lancamento[tag] }))
  .sort((a, b) => b.em.localeCompare(a.em));
{
  const mostradas = porVersao.slice(0, VERSOES_NO_GRAFICO);
  const linha = 30, cima = 100, L = 880, A = cima + mostradas.length * linha + 44;
  const x0 = 168, xFim = L - 150;
  const maior = Math.max(1, ...mostradas.map((v) => v.pcs));
  const dia = (iso) => { const d = new Date(new Date(iso).getTime() - 3 * 3600e3); return `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`; };
  let svg = abrir(L, A, 'Usuários estimados por versão',
    `Quantos PCs baixaram cada versão, por instalação ou atualização. As ${mostradas.length} mais recentes.`);
  mostradas.forEach((v, i) => {
    const yl = cima + i * linha, a = 14, yb = yl + (linha - a) / 2 - 4;
    const atual = i === 0;
    svg += `<text x="28" y="${yb + 11.5}" font-size="13" font-weight="600" class="texto">${esc(v.tag.replace(/^v/, ''))}</text>`;
    svg += `<text x="${x0 - 14}" y="${yb + 11.5}" text-anchor="end" font-size="12" class="fraco">${dia(v.em)}</text>`;
    const x1 = x0 + Math.max(3, (v.pcs / maior) * (xFim - x0));
    svg += `<path d="${barraH(x0, yb, x1, a, Math.min(4, (x1 - x0) / 2))}" class="${atual ? 'versao' : 'versao-velha'}"><title>${esc(v.tag)}: ${fmt(v.pcs)} PCs</title></path>`;
    svg += `<text x="${x1 + 10}" y="${yb + 11.5}" font-size="13" font-weight="600" class="texto">${fmt(v.pcs)}</text>`;
    if (atual) {
      const xs = x1 + 10 + largura(fmt(v.pcs), 13) + 10;
      svg += `<rect x="${xs}" y="${yb - 2}" width="88" height="18" rx="9" class="selo"/><text x="${xs + 44}" y="${yb + 11}" text-anchor="middle" font-size="11.5" font-weight="600" class="selo-texto">versão atual</text>`;
    }
    svg += '\n';
  });
  const resto = porVersao.length - mostradas.length;
  if (resto > 0) svg += `<text x="28" y="${A - 24}" font-size="12" class="fraco">Mais ${resto} versões anteriores, somando ${fmt(porVersao.slice(VERSOES_NO_GRAFICO).reduce((t, v) => t + v.pcs, 0))} downloads.</text>\n`;
  fs.writeFileSync(path.join(PASTA, 'versoes.svg'), svg + '</svg>\n');
}

// 5. a seção do README: os gráficos e, recolhida, a tabela com os números de cada mês
const hoje = new Date(new Date(historico.leituras.at(-1).em).getTime() - 3 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('/');
const linhas = [...lista].reverse().map((m) =>
  `| ${nomeMesCurto(m.mes)} | ${fmt(m.instalacoes)} | ${fmt(m.atualizacoes)} | ${fmt(m.antigas)} | **${fmt(total(m))}** |`);
const secao = `${INICIO}
## Uso

![Downloads por mês](estatisticas/grafico.svg)

![Usuários estimados por versão](estatisticas/versoes.svg)

<details>
<summary>Números por mês</summary>

| Mês | Instalações | Atualizações | Até a 1.9.7 | Total |
| --- | ---: | ---: | ---: | ---: |
${linhas.join('\n')}

</details>

Contado pelos downloads das Releases, então inclui testes e reinstalações. Cada instalação baixa o \`instalacao.txt\` e o zip, cada atualização baixa só o zip.
Até a 1.9.7 não havia o contador, por isso instalações e atualizações aparecem juntas. Atualizado em ${hoje}.
${FIM}`;
let readme = fs.readFileSync(README, 'utf8');
readme = readme.includes(INICIO)
  ? readme.slice(0, readme.indexOf(INICIO)) + secao + readme.slice(readme.indexOf(FIM) + FIM.length)
  : readme.trimEnd() + '\n\n' + secao + '\n';
fs.writeFileSync(README, readme);
console.log(lista.map((m) => `${m.mes}: ${m.instalacoes} instalações, ${m.atualizacoes} atualizações, ${m.antigas} até a 1.9.7`).join('\n'));
