import { deflateSync } from 'node:zlib';
import { motor, pose, torso } from './motor.js';
export const W = 360, H = 640;
const { sin, cos, max, min, abs, PI } = Math;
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
function malha(forma, p = {}) {
  const T = [];
  // Sólidos de revolução: perfil de [raio, altura], girado em N lados.
  const torno = (perfil, N = 14, giro = 0) => {
    const v = ([r, y], i) => [r*cos(i/N*2*PI+giro), y, r*sin(i/N*2*PI+giro)];
    for (let i = 0; i < N; i++) for (let j = 0; j+1 < perfil.length; j++)
      T.push([v(perfil[j],i), v(perfil[j],i+1), v(perfil[j+1],i+1)], [v(perfil[j],i), v(perfil[j+1],i+1), v(perfil[j+1],i)]);
    return T;
  };
  const arco = (de, ate, f) => [...Array(7)].map((_, i) => f(de + (ate-de)*i/6));
  // Formas desenhadas pela IA, em coordenadas de -0.5 a 0.5 (depois multiplicadas por tamanho).
  if (forma === 'torno') { const q = pontos(p.perfil, 2, 24); if (q.length > 1) return torno(q); }
  if (forma === 'extrusao') {
    const c = pontos(p.contorno, 2, 40);
    if (c.length > 2) {
      const v = (i, z) => [c[i][0], c[i][1], z];
      for (const [i,j,l] of fatiar(c)) T.push([v(i,.5),v(j,.5),v(l,.5)], [v(i,-.5),v(l,-.5),v(j,-.5)]);
      c.forEach((_, i) => { const j = (i+1)%c.length; T.push([v(i,-.5),v(j,-.5),v(j,.5)], [v(i,-.5),v(j,.5),v(i,.5)]); });
      return T;
    }
  }
  if (forma === 'malha') {
    const V = Array.isArray(p.vertices) ? p.vertices.slice(0, 300) : [];
    for (const f of Array.isArray(p.faces) ? p.faces.slice(0, 500) : []) {
      const q = Array.isArray(f) ? f.slice(0, 8).map((i) => V[i]) : [];
      if (q.length > 2 && pontos(q, 3, 8).length === q.length) for (let i = 1; i+1 < q.length; i++) T.push([q[0],q[i],q[i+1]].map((x) => x.slice(0,3)));
    }
    if (T.length) return T;
  }
  if (forma === 'capsula') return torno([...arco(-PI/2, 0, (a) => [.5*cos(a), -.25+.25*sin(a)]), ...arco(0, PI/2, (a) => [.5*cos(a), .25+.25*sin(a)])]);
  if (forma === 'rosca') return torno([...Array(9)].map((_, i) => [.375+.125*cos(i*PI/4), .125*sin(i*PI/4)]), 18);
  if (forma === 'meia_esfera') return torno([[0,-.5], ...arco(0, PI/2, (a) => [.5*cos(a), -.5+sin(a)])]);
  if (forma === 'piramide') return torno([[0,-.5], [.707,-.5], [0,.5]], 4, PI/4);
  if (forma === 'prisma') return torno([[0,-.5], [.577,-.5], [.577,.5], [0,.5]], 3, PI/2);
  if (forma === 'caixa' || !['esfera','cilindro','cone'].includes(forma)) {
    const v = (i) => [i & 1 ? .5 : -.5, i & 2 ? .5 : -.5, i & 4 ? .5 : -.5];
    for (const [a,b,c,d] of [[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]]) T.push([v(a),v(b),v(c)],[v(a),v(c),v(d)]);
    return T;
  }
  const N = 14, L = forma === 'esfera' ? 9 : 1;
  const v = (i, j) => { const a = i / N * 2 * PI, k = j / L;
    const r = forma === 'esfera' ? sin(k * PI) / 2 : forma === 'cone' ? .5 * (1 - k) : .5;
    return [r * cos(a), forma === 'esfera' ? -cos(k * PI) / 2 : k - .5, r * sin(a)]; };
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < L; j++) T.push([v(i,j),v(i+1,j),v(i+1,j+1)],[v(i,j),v(i+1,j+1),v(i,j+1)]);
    if (L === 1) { T.push([[0,-.5,0],v(i,0),v(i+1,0)]); if (forma === 'cilindro') T.push([[0,.5,0],v(i,1),v(i+1,1)]); }
  }
  return T;
}
const gira = ([x,y,z], [a,b,c]) => {
  [x,y] = [x*cos(c)-y*sin(c), x*sin(c)+y*cos(c)];
  [x,z] = [x*cos(b)+z*sin(b), z*cos(b)-x*sin(b)];
  [y,z] = [y*cos(a)-z*sin(a), y*sin(a)+z*cos(a)];
  return [x,y,z];
};
const vec = (a, d) => [0,1,2].map((i) => Number.isFinite(+a?.[i]) ? +a[i] : d);
const rgb = (s, d = [204,204,204]) => /^#[0-9a-f]{6}$/i.test(s) ? [1,3,5].map((i) => parseInt(s.slice(i, i+2), 16)) : d;
export function preparar(pecas) {
  const lista = pecas.slice(0, 400).map((p) => {
    const s = vec(p.tamanho,1), r = vec(p.rotacao,0).map((v) => v*PI/180), o = vec(p.posicao,0);
    return { boca: p.boca, grupo: p.grupo, parte: p.parte, meio: o[1], cor: rgb(p.cor), T: malha(p.forma, p).map((t) => t.map((v) => gira([v[0]*s[0],v[1]*s[1],v[2]*s[2]], r).map((x,i) => x+o[i]))) };
  });
  const juntas = {}; let chao = Infinity;
  for (const p of lista) if (p.parte) for (const v of p.T.flat()) {
    const j = juntas[p.parte] ||= { a:[...v], b:[...v] };
    for (let i = 0; i < 3; i++) { j.a[i] = min(j.a[i], v[i]); j.b[i] = max(j.b[i], v[i]); }
    chao = min(chao, v[1]);
  }
  for (const [n,j] of Object.entries(juntas)) j.p = [(j.a[0]+j.b[0])/2, n === 'cabeca' ? j.a[1] : j.b[1], (j.a[2]+j.b[2])/2];
  const pernas = Object.entries(juntas).filter(([n]) => n.startsWith('perna')).map(([,j]) => j.p[1]);
  return { lista, juntas, quadril: pernas.length ? max(...pernas) : (juntas.corpo?.a[1] ?? 0), chao: chao === Infinity ? 0 : chao };
}
const telas = {};
// Valor de um grupo no instante t: [x,y,z,rx,ry,rz,agito], suavizado entre os quadros-chave.
function chave(q, t) {
  let i = 0; while (i < q.length-1 && t >= q[i+1][0]) i++;
  const a = q[i], b = q[i+1] || a, u = b[0] > a[0] ? max(0, min(1, (t-a[0])/(b[0]-a[0]))) : 0, k = u*u*(3-2*u);
  return [1,2,3,4,5,6,7].map((j) => (+a[j] || 0) + ((+b[j] || 0) - (+a[j] || 0))*k);
}
// Quanto o grupo já andou no chão até t (serve para mexer as pernas).
function andou(q, t) {
  let d = 0;
  for (let i = 1; i < q.length && q[i-1][0] < t; i++) {
    const a = chave(q, q[i-1][0]), b = chave(q, min(t, q[i][0]));
    d += Math.hypot(b[0]-a[0], b[2]-a[2]);
  }
  return d;
}
function posicionar(trilhas, t) {
  const pronto = {};
  return function mover(v, nome, fundo = 0) {
    const tr = trilhas[nome];
    if (!tr || !tr.quadros?.length || fundo > 4) return v;
    const c = pronto[nome] ||= (() => {
      const k = chave(tr.quadros, t), r = [k[3],k[4],k[5]].map((g) => g*PI/180), pai = trilhas[tr.pai];
      if (tr.passo && pai?.quadros?.length) {
        const andando = Math.hypot(...[0,2].map((j) => chave(pai.quadros, t+.08)[j] - chave(pai.quadros, t-.08)[j]));
        r[0] += tr.passo*PI/180*sin(andou(pai.quadros, t)*2.4)*min(1, andando*5);
      }
      r[0] += k[6]*PI/180*sin(t*15 + (tr.pivo?.[0] || 0)*3);
      return { r, d: [k[0],k[1],k[2]], o: tr.pivo || [0,0,0] };
    })();
    const q = gira(v.map((x,i) => x-c.o[i]), c.r).map((x,i) => x+c.o[i]+c.d[i]);
    return tr.pai ? mover(q, tr.pai, fundo+1) : q;
  };
}
export function quadro(cena, anim, t, W = 360, H = 640) {
  const E = anim(t), tela = telas[W] ||= { img: Buffer.alloc(W*H*4), prof: new Float32Array(W*H) }, { img, prof } = tela;
  prof.fill(0);
  const f = H/2/Math.tan(22.5*PI/180), olho = [E.alvo[0]+sin(E.ang)*E.d, E.camh, E.alvo[1]+cos(E.ang)*E.d];
  const inc = Math.atan2(E.camh-4, E.d), noite = max(.75, min(1, .75 + (E.cor[0]-27)/400)), horizonte = max(0, min(H, Math.ceil(H/2 - f*Math.tan(inc))));
  const linha = (c) => Buffer.alloc(W*4, Buffer.from([...c, 255]));
  const ceu = linha(E.cor), solo = linha([79,157,105].map((v) => v*noite));
  for (let y = 0; y < H; y++) (y < horizonte ? linha(E.cor.map((v) => v + (255-v)*.45*(y/horizonte)**2)) : solo).copy(img, y*W*4);
  const proj = (p) => {
    const [x,y,z] = gira([p[0]-olho[0],p[1]-olho[1],p[2]-olho[2]], [0,-E.ang,0]);
    const yv = y*cos(inc)-z*sin(inc), zv = -(y*sin(inc)+z*cos(inc));
    return zv < .5 ? null : [W/2+f*x/zv, H/2-f*yv/zv, 1/zv];
  };
  function tri(P, cor, fundo) {
    const [a,b,c] = P.map(proj); if (!a || !b || !c) return;
    const area = (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); if (!area) return;
    const x1 = min(W-1, Math.ceil(max(a[0],b[0],c[0]))), y1 = min(H-1, Math.ceil(max(a[1],b[1],c[1])));
    for (let y = max(0, Math.floor(min(a[1],b[1],c[1]))); y <= y1; y++) for (let x = max(0, Math.floor(min(a[0],b[0],c[0]))); x <= x1; x++) {
      const u = ((b[0]-x)*(c[1]-y)-(b[1]-y)*(c[0]-x))/area, v = ((c[0]-x)*(a[1]-y)-(c[1]-y)*(a[0]-x))/area, w = 1-u-v;
      if (u < 0 || v < 0 || w < 0) continue;
      const k = y*W+x, z = fundo ? 1e-6 : u*a[2]+v*b[2]+w*c[2]; if (z <= prof[k]) continue;
      prof[k] = z; img[k*4]=cor[0]; img[k*4+1]=cor[1]; img[k*4+2]=cor[2];
    }
  }
  for (let i = 0; i < (cena.juntas.corpo ? 16 : 0); i++) tri([[E.px,0,E.pz],[E.px+1.6*cos(i*PI/8),0,E.pz+1.6*sin(i*PI/8)],[E.px+1.6*cos((i+1)*PI/8),0,E.pz+1.6*sin((i+1)*PI/8)]], [55,105,75].map((v) => v*noite), true);
  const mover = posicionar(E.trilhas, t);
  // Vira o personagem no próprio eixo e o leva até a posição da cena.
  const mundo = (q) => { const r = gira(q, [0,E.yaw,0]); return [r[0]+E.px, r[1]+E.py, r[2]+E.pz]; };
  const sobe = max(0, E.pulo) + (1 - cos(2*E.fase))*.12*E.andar - cena.chao, agacha = min(0, E.pulo) + .02*sin(t*1.7), tr = torso(E, t).map((v, i) => v + (E.pose.corpo?.[i] || 0)), eixo = [0, cena.quadril, 0];
  for (const p of cena.lista) {
    const j = p.parte && cena.juntas[p.parte], alto = j && !p.parte.startsWith('perna');
    const lado = j && j.p[0] < 0 ? -1 : 1, extra = E.pose[p.parte === 'corpo' ? '' : p.parte] || [0,0,0];
    const rj = j ? pose(p.parte, lado, E, t).map((v, i) => v + extra[i]*(i && p.parte.startsWith('braco') ? lado : 1)) : [0,0,0];
    for (const T of p.T) {
      const P = T.map((v) => {
        if (p.grupo) return mover(v, p.grupo);
        if (p.parte === 'corda') {
          const h = j.p[1], a = E.giro || 0, k = (1+cos(a))/2, estica = k*(h+sobe)/h + (1-k)*2.05;
          const q = gira([v[0]-j.p[0], (v[1]-h)*estica, v[2]-j.p[2]], [a,0,0]);
          return mundo([q[0]+j.p[0], q[1]+h+sobe+agacha, q[2]+j.p[2]]);
        }
        if (!p.parte) return [v[0],v[1],v[2]-11];
        if (p.parte.startsWith('fam')) {
          // Figurante: pula no próprio ritmo; o braço (famN_braco) balança a partir do ombro.
          const n = +p.parte[3] || 1, festa = 1 + (E.comemorar || 0);
          let q = v;
          if (p.parte.endsWith('_braco')) {
            const ombro = [abs(j.a[0]) > abs(j.b[0]) ? j.a[0] : j.b[0], j.a[1], j.p[2]];
            q = gira(v.map((x,i) => x-ombro[i]), [0,0,.45*sin(t*7+n)*festa*.75]).map((x,i) => x+ombro[i]);
          }
          return [q[0], q[1] + abs(sin(t*4.5+n*1.7))*.3*festa, q[2]-11];
        }
        let q = v;
        if (p.boca && E.boca) q = [q[0], p.meio + (q[1]-p.meio)*(1+5*E.boca) - .08*E.boca, q[2]];
        const d = p.parte.startsWith('perna') ? E.dobra || 0 : 0;
        if (d && p.meio < j.p[1]*.53) { const joelho = [j.p[0], j.p[1]*.52, j.p[2]]; q = gira(q.map((x,i) => x-joelho[i]), [d,0,0]).map((x,i) => x+joelho[i]); }
        q = gira(q.map((x,i) => x-j.p[i]), [rj[0]-.35*d, rj[1], rj[2]]).map((x,i) => x+j.p[i]);
        if (alto) q = gira(q.map((x,i) => x-eixo[i]), tr).map((x,i) => x+eixo[i]);
        return mundo([q[0], q[1]+sobe+(alto ? agacha : 0), q[2]]);
      });
      const [a,b,c] = P, u = b.map((x,i) => x-a[i]), v = c.map((x,i) => x-a[i]);
      let n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
      const m = Math.hypot(...n) || 1, s = n.reduce((q,x,i) => q+x*(olho[i]-a[i]), 0) < 0 ? -1 : 1;
      const luz = (.5 + .5*max(0, s*(n[0]*.4+n[1]*.8+n[2]*.45)/m))*noite;
      tri(P, p.cor.map((x) => min(255, x*luz)));
    }
  }
  if (E.comemorar > .001) for (let i = 0; i < 120; i++) {
    const x = E.px+(i*5.3)%12-6, y = (((i*3.7-t*2.5)%9)+9)%9, z = E.z+(i*2.9)%6-3, c = [[255,107,87],[255,201,51],[255,255,255]][i%3];
    const q = E.comemorar, a = t*3+i;
    tri([[x,y,z],[x+.2*q*cos(a),y,z],[x,y+.3*q,z+.2*q*sin(a)]], c);
  }
  const suave = (x) => max(0, min(1, x)), veu = min(suave((t+.1)/.6), suave((E.total-t)/.8));
  if (veu < 1) for (let i = 0; i < img.length; i += 4) { img[i] *= veu; img[i+1] *= veu; img[i+2] *= veu; }
  return img;
}
const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c>>>1) ^ (0xedb88320 & -(c&1)); } return (~c)>>>0; };
export function png(rgba) {
  const W = 360, H = 640;
  const bloco = (tipo, d) => { const t = Buffer.concat([Buffer.from(tipo), d]), o = Buffer.alloc(t.length+8); o.writeUInt32BE(d.length,0); t.copy(o,4); o.writeUInt32BE(crc(t), t.length+4); return o; };
  const h = Buffer.alloc(13); h.writeUInt32BE(W,0); h.writeUInt32BE(H,4); h[8]=8; h[9]=6;
  const cru = Buffer.alloc((W*4+1)*H); for (let y = 0; y < H; y++) rgba.copy(cru, y*(W*4+1)+1, y*W*4, (y+1)*W*4);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), bloco('IHDR',h), bloco('IDAT',deflateSync(cru)), bloco('IEND',Buffer.alloc(0))]);
}
export { motor };
