// Todas as formas geométricas, em coordenadas de -0.5 a 0.5 (depois multiplicadas por tamanho).
const { sin, cos, max, min, sqrt, round, PI } = Math;
export const FORMAS = ['caixa','caixa_arredondada','esfera','icosaedro','octaedro','tetraedro','dodecaedro','cilindro','cone','tronco','tubo','capsula','rosca','arco','mola','meia_esfera','piramide','prisma','cunha','cristal','gota','disco','plano','estrela','coracao','engrenagem','lua','seta','raio','torno','extrusao','malha','texto'];

// Corta um contorno 2D (pode ser côncavo) em triângulos, devolvendo índices.
function fatiar(c) {
  const cruz = (a,b,d) => (b[0]-a[0])*(d[1]-a[1]) - (b[1]-a[1])*(d[0]-a[0]);
  const area = c.reduce((q,a,i) => { const b = c[(i+1)%c.length]; return q + a[0]*b[1] - b[0]*a[1]; }, 0);
  const id = c.map((_,i) => i), F = [];
  if (area < 0) id.reverse();
  for (let volta = 0; id.length > 3 && volta < 2000; volta++) {
    const k = volta % id.length, i = id[(k+id.length-1)%id.length], j = id[k], l = id[(k+1)%id.length];
    if (cruz(c[i],c[j],c[l]) <= 0) continue;
    if (id.some((m) => m !== i && m !== j && m !== l && cruz(c[i],c[j],c[m]) >= 0 && cruz(c[j],c[l],c[m]) >= 0 && cruz(c[l],c[i],c[m]) >= 0)) continue;
    F.push([i,j,l]); id.splice(k,1);
  }
  if (id.length === 3) F.push([...id]);
  return F;
}
const pontos = (l, n, max_) => Array.isArray(l) ? l.slice(0, max_).filter((q) => Array.isArray(q) && q.length >= n && q.slice(0,n).every(Number.isFinite)) : [];
const num = (v, d, a, b) => Number.isFinite(v) ? max(a, min(b, v)) : d;
const quad = (T, a, b, c, d) => T.push([a,b,c], [a,c,d]);

function torno(perfil, N = 18, giro = 0) {
  const T = [], v = ([r, y], i) => [r*cos(i/N*2*PI+giro), y, r*sin(i/N*2*PI+giro)];
  for (let i = 0; i < N; i++) for (let j = 0; j+1 < perfil.length; j++) {
    const a = v(perfil[j],i), b = v(perfil[j],i+1), c = v(perfil[j+1],i+1), d = v(perfil[j+1],i);
    if (perfil[j][0] > 1e-6) T.push([a,b,c]);
    if (perfil[j+1][0] > 1e-6) T.push([a,c,d]);
  }
  return T;
}
function extrusao(c) {
  const T = [], v = (i, z) => [c[i][0], c[i][1], z];
  for (const [i,j,l] of fatiar(c)) T.push([v(i,.5),v(j,.5),v(l,.5)], [v(i,-.5),v(l,-.5),v(j,-.5)]);
  c.forEach((_, i) => { const j = (i+1)%c.length; quad(T, v(i,-.5), v(j,-.5), v(j,.5), v(i,.5)); });
  return T;
}
const arco = (de, ate, f, n = 7) => [...Array(n)].map((_, i) => f(de + (ate-de)*i/(n-1)));
// Varre um círculo de raio r ao longo de um caminho (arco, mola).
function varrer(caminho, r, L = 8) {
  const T = [], cruz = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = (a) => { const m = Math.hypot(...a) || 1; return a.map((x) => x/m); };
  const aneis = caminho.map((p, i) => {
    const t = unit((caminho[min(i+1, caminho.length-1)]).map((x, k) => x - caminho[max(i-1, 0)][k]));
    const n = unit(cruz(t, Math.abs(t[1]) > .9 ? [1,0,0] : [0,1,0])), b = cruz(t, n);
    return [...Array(L)].map((_, j) => p.map((x, k) => x + r*(cos(j/L*2*PI)*n[k] + sin(j/L*2*PI)*b[k])));
  });
  for (let i = 0; i+1 < aneis.length; i++) for (let j = 0; j < L; j++) quad(T, aneis[i][j], aneis[i][(j+1)%L], aneis[i+1][(j+1)%L], aneis[i+1][j]);
  for (const [a, p] of [[aneis[0], caminho[0]], [aneis.at(-1), caminho.at(-1)]]) for (let j = 0; j < L; j++) T.push([p, a[j], a[(j+1)%L]]);
  return T;
}
function poliedro(tipo) {
  const f = (1+sqrt(5))/2;
  if (tipo === 'octaedro') { const T = []; for (const x of [-.5,.5]) for (const y of [-.5,.5]) for (const z of [-.5,.5]) T.push([[x,0,0],[0,y,0],[0,0,z]]); return T; }
  if (tipo === 'tetraedro') { const v = [[.5,.5,.5],[-.5,-.5,.5],[-.5,.5,-.5],[.5,-.5,-.5]]; return [[0,1,2],[0,3,1],[0,2,3],[1,3,2]].map((t) => t.map((i) => v[i])); }
  const V = [[-1,f,0],[1,f,0],[-1,-f,0],[1,-f,0],[0,-1,f],[0,1,f],[0,-1,-f],[0,1,-f],[f,0,-1],[f,0,1],[-f,0,-1],[-f,0,1]].map((v) => v.map((x) => x*.5/sqrt(1+f*f)));
  const F = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  if (tipo === 'icosaedro') return F.map((t) => t.map((i) => V[i]));
  // Dodecaedro: dual do icosaedro.
  const C = F.map((t) => { const c = [0,1,2].map((k) => t.reduce((s, i) => s + V[i][k], 0)); const m = Math.hypot(...c); return c.map((x) => x*.5/m); });
  const T = [];
  V.forEach((v, i) => {
    const faces = F.map((t, k) => t.includes(i) ? k : -1).filter((k) => k >= 0), ordem = [faces.shift()];
    while (faces.length) { const a = F[ordem.at(-1)]; const j = faces.findIndex((k) => F[k].filter((x) => a.includes(x)).length === 2); ordem.push(...faces.splice(max(0, j), 1)); }
    for (let k = 1; k+1 < ordem.length; k++) T.push([C[ordem[0]], C[ordem[k]], C[ordem[k+1]]]);
  });
  return T;
}
// Fonte 5x7 (uma linha por número, 5 bits) para textos 3D e legendas.
const G = {A:'14,17,17,31,17,17,17',B:'30,17,17,30,17,17,30',C:'14,17,16,16,16,17,14',D:'30,17,17,17,17,17,30',E:'31,16,16,30,16,16,31',F:'31,16,16,30,16,16,16',G:'14,17,16,23,17,17,15',H:'17,17,17,31,17,17,17',I:'14,4,4,4,4,4,14',J:'7,2,2,2,2,18,12',K:'17,18,20,24,20,18,17',L:'16,16,16,16,16,16,31',M:'17,27,21,21,17,17,17',N:'17,25,21,19,17,17,17',O:'14,17,17,17,17,17,14',P:'30,17,17,30,16,16,16',Q:'14,17,17,17,21,18,13',R:'30,17,17,30,20,18,17',S:'15,16,16,14,1,1,30',T:'31,4,4,4,4,4,4',U:'17,17,17,17,17,17,14',V:'17,17,17,17,17,10,4',W:'17,17,17,21,21,27,17',X:'17,17,10,4,10,17,17',Y:'17,17,10,4,4,4,4',Z:'31,1,2,4,8,16,31',
0:'14,17,19,21,25,17,14',1:'4,12,4,4,4,4,14',2:'14,17,1,2,4,8,31',3:'30,1,1,14,1,1,30',4:'2,6,10,18,31,2,2',5:'31,16,30,1,1,17,14',6:'6,8,16,30,17,17,14',7:'31,1,2,4,8,8,8',8:'14,17,17,14,17,17,14',9:'14,17,17,15,1,2,12',
'.':'0,0,0,0,0,12,12',',':'0,0,0,0,12,4,8','!':'4,4,4,4,4,0,4','?':'14,17,1,2,4,0,4',':':'0,12,12,0,12,12,0',';':'0,12,12,0,12,4,8','-':'0,0,0,31,0,0,0','+':'0,4,4,31,4,4,0','=':'0,0,31,0,31,0,0',"'":'4,4,0,0,0,0,0','"':'10,10,0,0,0,0,0','(':'2,4,8,8,8,4,2',')':'8,4,2,2,2,4,8','/':'1,1,2,4,8,16,16','%':'25,26,2,4,8,11,19','$':'4,15,20,14,5,30,4'};
const ACENTOS = { '\u0301':[2,4], '\u0300':[8,4], '\u0302':[4,10], '\u0303':[13,22] };
// Pixels acesos de um texto: [coluna, linha] (linha 0 = topo das letras; acentos em -3 e -2).
export function pixels(texto) {
  const out = []; let x = 0;
  for (const ch of String(texto)) {
    const [base, ...marcas] = ch.normalize('NFD'), g = G[base.toUpperCase()];
    if (g) g.split(',').forEach((l, y) => { for (let b = 0; b < 5; b++) if (+l & (16 >> b)) out.push([x+b, y]); });
    for (const m of marcas) {
      if (ACENTOS[m]) ACENTOS[m].forEach((l, y) => { for (let b = 0; b < 5; b++) if (l & (16 >> b)) out.push([x+b, y-3]); });
      if (m === '\u0327') out.push([x+2,7], [x+1,8]);
    }
    x += 6;
  }
  return { px: out, largura: max(1, x-1) };
}
export function malha(forma, p = {}) {
  if (forma === 'torno') { const q = pontos(p.perfil, 2, 32); if (q.length > 1) return torno(q); }
  if (forma === 'extrusao') { const c = pontos(p.contorno, 2, 60); if (c.length > 2) return extrusao(c); }
  if (forma === 'malha') {
    const T = [], V = Array.isArray(p.vertices) ? p.vertices.slice(0, 600) : [];
    for (const f of Array.isArray(p.faces) ? p.faces.slice(0, 1000) : []) {
      const q = Array.isArray(f) ? f.slice(0, 8).map((i) => V[i]) : [];
      if (q.length > 2 && pontos(q, 3, 8).length === q.length) for (let i = 1; i+1 < q.length; i++) T.push([q[0],q[i],q[i+1]].map((x) => x.slice(0,3)));
    }
    if (T.length) return T;
  }
  // texto: tamanho = [largura total, altura da letra, espessura]
  if (forma === 'texto') {
    const { px, largura } = pixels(String(p.texto || 'TEXTO').slice(0, 24)), T = [];
    for (const [x, y] of px) T.push(...malha('caixa').map((t) => t.map((v) => [(x+.5+v[0])/largura-.5, (6.5-y+v[1])/7-.5, v[2]])));
    return T;
  }
  const lados = round(num(p.lados, 0, 3, 48));
  if (forma === 'esfera') return torno(arco(-PI/2, PI/2, (a) => [.5*cos(a), .5*sin(a)], 11), lados || 18);
  if (forma === 'cilindro') return torno([[0,-.5],[.5,-.5],[.5,.5],[0,.5]], lados || 18);
  if (forma === 'cone') return torno([[0,-.5],[.5,-.5],[0,.5]], lados || 18);
  if (forma === 'tronco') { const t = num(p.topo, .5, 0, 1)*.5; return torno([[0,-.5],[.5,-.5],[t,.5],[0,.5]], lados || 18); }
  if (forma === 'tubo') { const i = .5 - num(p.espessura, .12, .02, .45); return torno([[i,-.5],[.5,-.5],[.5,.5],[i,.5],[i,-.5]], lados || 18); }
  if (forma === 'capsula') return torno([...arco(-PI/2, 0, (a) => [.5*cos(a), -.25+.25*sin(a)]), ...arco(0, PI/2, (a) => [.5*cos(a), .25+.25*sin(a)])], lados || 16);
  if (forma === 'rosca') { const e = num(p.espessura, .125, .02, .24); return torno([...Array(11)].map((_, i) => [.5-e+e*cos(i*PI/5), e*sin(i*PI/5)]), lados || 22); }
  if (forma === 'meia_esfera') return torno([[0,-.5], ...arco(0, PI/2, (a) => [.5*cos(a), -.5+sin(a)])], lados || 18);
  if (forma === 'piramide') { const n = lados || 4; return torno([[0,-.5], [.707,-.5], [0,.5]], n, PI/n); }
  if (forma === 'prisma') { const n = lados || 3, r = n === 3 ? .577 : .5; return torno([[0,-.5], [r,-.5], [r,.5], [0,.5]], n, PI/2); }
  if (forma === 'cristal') return torno([[0,-.5],[.5,-.2],[.5,.2],[0,.5]], lados || 6);
  if (forma === 'gota') return torno([[0,-.5],[.3,-.45],[.48,-.28],[.5,-.1],[.4,.1],[.2,.3],[0,.5]], lados || 16);
  if (forma === 'disco') return torno([[0,-.5],[.5,-.5],[.5,.5],[0,.5]], lados || 28);
  if (forma === 'arco') {
    const a = num(p.angulo, 180, 10, 360)*PI/180, e = num(p.espessura, .08, .01, .2);
    return varrer(arco(0, a, (g) => [(.5-e)*cos(g), (.5-e)*sin(g), 0], 25), e);
  }
  if (forma === 'mola') {
    const v = num(p.voltas, 4, 1, 12), e = num(p.espessura, .06, .01, .15);
    return varrer(arco(0, 1, (u) => [(.5-e)*cos(u*v*2*PI), u*(1-2*e)-.5+e, (.5-e)*sin(u*v*2*PI)], round(v*14)+1), e, 6);
  }
  if (forma === 'icosaedro' || forma === 'octaedro' || forma === 'tetraedro' || forma === 'dodecaedro') return poliedro(forma);
  if (forma === 'cunha') return extrusao([[-.5,-.5],[.5,-.5],[-.5,.5]]);
  if (forma === 'estrela') { const n = round(num(p.pontas, 5, 3, 16)); return extrusao([...Array(n*2)].map((_, i) => { const r = i%2 ? .21 : .5, a = PI/2 + i*PI/n; return [r*cos(a), r*sin(a)]; })); }
  if (forma === 'coracao') return extrusao(arco(0, 2*PI*31/32, (t) => [sin(t)**3*.5, (13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t)+2.5)/29], 32));
  if (forma === 'engrenagem') { const n = round(num(p.pontas, 10, 5, 14)); return extrusao([...Array(n*4)].map((_, i) => { const r = i%4 < 2 ? .5 : .38, a = i*PI/(n*2); return [r*cos(a), r*sin(a)]; })); }
  if (forma === 'lua') return extrusao([...arco(PI*.35, PI*1.65, (a) => [.5*cos(a), .5*sin(a)], 16), ...arco(PI*1.55, PI*.45, (a) => [.22+.4*cos(a), .455*sin(a)], 14)]);
  if (forma === 'seta') return extrusao([[-.5,-.18],[0,-.18],[0,-.45],[.5,0],[0,.45],[0,.18],[-.5,.18]]);
  if (forma === 'raio') return extrusao([[.05,.5],[-.35,-.05],[-.05,-.05],[-.15,-.5],[.35,.1],[.05,.1],[.3,.5]]);
  // caixa, plano, caixa_arredondada
  const v = (i) => [i & 1 ? .5 : -.5, i & 2 ? .5 : -.5, i & 4 ? .5 : -.5];
  if (forma === 'caixa_arredondada') {
    const T = [], r = num(p.espessura, .15, .02, .45);
    // Grade em cada face, puxada para o núcleo arredondado.
    const coords = [-.5, -.5+r*.5, -.5+r, .5-r, .5-r*.5, .5];
    for (let eixo = 0; eixo < 3; eixo++) for (const s of [-.5,.5]) {
      const pt = (a, b) => { const q = [0,0,0]; q[eixo] = s; q[(eixo+1)%3] = a; q[(eixo+2)%3] = b; const n = q.map((x) => max(-.5+r, min(.5-r, x))), d = q.map((x,k) => x-n[k]), m = Math.hypot(...d) || 1; return n.map((x,k) => x + d[k]*r/m); };
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) quad(T, pt(coords[i],coords[j]), pt(coords[i+1],coords[j]), pt(coords[i+1],coords[j+1]), pt(coords[i],coords[j+1]));
    }
    return T;
  }
  const T = [];
  for (const [a,b,c,d] of [[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]]) quad(T, v(a), v(b), v(c), v(d));
  return T;
}
