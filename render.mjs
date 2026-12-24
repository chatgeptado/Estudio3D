import { deflateSync } from 'node:zlib';
export const W = 360, H = 640, FPS = 12;
const { sin, cos, max, min, abs, PI } = Math;
function malha(forma) {
  const T = [];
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
const CEUS = { dia: [143,208,255], tarde: [255,154,107], noite: [27,31,85] };
const liso = (a,b,v) => { const t = max(0, min(1, (v-a)/(b-a))); return t*t*(3-2*t); };
function estado(rot, t) {
  const E = { andar:0, olhar:0, acenar:0, comemorar:0, pular:0, pulo:0, ang:0, d:18, cor:CEUS.dia };
  const passos = rot.reduce((n,c) => n + (c.acao === 'andar' ? +c.segundos : 0), 0);
  let ini = 0, andou = 0, ang = 0, d = 18, cor = CEUS.dia;
  for (const c of rot) {
    const fim = ini + +c.segundos;
    const a2 = Number.isFinite(c.camera_angulo) ? c.camera_angulo*PI/180 : ang, d2 = max(8, min(30, c.camera_distancia || d)), c2 = CEUS[c.ceu] || cor;
    if (c.acao === 'andar') andou += max(0, min(t,fim) - ini);
    if (t >= ini) { const k = liso(ini, ini+1.5, t); E.ang = ang+(a2-ang)*k; E.d = d+(d2-d)*k; E.cor = cor.map((v,i) => v+(c2[i]-v)*k); }
    if (t >= ini && t < fim) { E[c.acao] = liso(ini,ini+.5,t)*(1-liso(fim-.5,fim,t)); if (c.acao === 'pular') E.pulo = abs(sin((t-ini)*PI))*1.4*E.pular; }
    ini = fim; ang = a2; d = d2; cor = c2;
  }
  E.z = passos ? -6 + 8*andou/passos : 0;
  return E;
}
export function preparar(pecas) {
  const lista = pecas.slice(0, 400).map((p) => {
    const s = vec(p.tamanho,1), r = vec(p.rotacao,0).map((v) => v*PI/180), o = vec(p.posicao,0);
    return { parte: p.parte, cor: rgb(p.cor), T: malha(p.forma).map((t) => t.map((v) => gira([v[0]*s[0],v[1]*s[1],v[2]*s[2]], r).map((x,i) => x+o[i]))) };
  });
  const juntas = {}; let chao = Infinity;
  for (const p of lista) if (p.parte) for (const v of p.T.flat()) {
    const j = juntas[p.parte] ||= { a:[...v], b:[...v] };
    for (let i = 0; i < 3; i++) { j.a[i] = min(j.a[i], v[i]); j.b[i] = max(j.b[i], v[i]); }
    chao = min(chao, v[1]);
  }
  for (const [n,j] of Object.entries(juntas)) j.p = [(j.a[0]+j.b[0])/2, n === 'cabeca' ? j.a[1] : j.b[1], (j.a[2]+j.b[2])/2];
  return { lista, juntas, chao: chao === Infinity ? 0 : chao };
}
export function quadro(cena, rot, t) {
  const E = estado(rot, t), img = Buffer.alloc(W*H*4), prof = new Float32Array(W*H);
  const f = H/2/Math.tan(22.5*PI/180), olho = [sin(E.ang)*E.d, 5, E.z+cos(E.ang)*E.d];
  const inc = Math.atan2(1, E.d), noite = E.cor[0] < 120 ? .75 : 1, horizonte = H/2 - f*Math.tan(inc);
  for (let y = 0, i = 0; y < H; y++) { const c = y < horizonte ? E.cor : [79,157,105].map((v) => v*noite); for (let x = 0; x < W; x++, i += 4) { img[i]=c[0]; img[i+1]=c[1]; img[i+2]=c[2]; img[i+3]=255; } }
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
  for (let i = 0; i < 16; i++) tri([[0,0,E.z],[1.6*cos(i*PI/8),0,E.z+1.6*sin(i*PI/8)],[1.6*cos((i+1)*PI/8),0,E.z+1.6*sin((i+1)*PI/8)]], [55,105,75].map((v) => v*noite), true);
  const passo = sin(t*6)*E.andar, sobe = E.pulo + abs(cos(t*6))*.12*E.andar - cena.chao;
  for (const p of cena.lista) {
    const j = p.parte && cena.juntas[p.parte]; let r = [0,0,0];
    if (j) {
      const lado = j.p[0] < 0 ? -1 : 1;
      if (p.parte.startsWith('perna')) r = [passo*lado*.5,0,0];
      if (p.parte.startsWith('braco')) r = [-passo*lado*.6, 0, lado*((lado > 0 ? E.acenar : 0)+E.comemorar)*(2.3+sin(t*9)*.3)];
      if (p.parte === 'cabeca') r = [0, sin(t*1.6)*.6*E.olhar, sin(t*2)*.04];
    }
    for (const T of p.T) {
      const P = T.map((v) => { if (!p.parte) return [v[0],v[1],v[2]-11]; const q = gira(v.map((x,i) => x-j.p[i]), r); return [q[0]+j.p[0], q[1]+j.p[1]+sobe, q[2]+j.p[2]+E.z]; });
      const [a,b,c] = P, u = b.map((x,i) => x-a[i]), v = c.map((x,i) => x-a[i]);
      let n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
      const m = Math.hypot(...n) || 1, s = n.reduce((q,x,i) => q+x*(olho[i]-a[i]), 0) < 0 ? -1 : 1;
      const luz = (.5 + .5*max(0, s*(n[0]*.4+n[1]*.8+n[2]*.45)/m))*noite;
      tri(P, p.cor.map((x) => min(255, x*luz)));
    }
  }
  if (E.comemorar > 0) for (let i = 0; i < 120; i++) {
    const x = (i*5.3)%12-6, y = (((i*3.7-t*2.5)%9)+9)%9, z = E.z+(i*2.9)%6-3, c = [[255,107,87],[255,201,51],[255,255,255]][i%3];
    tri([[x,y,z],[x+.2,y,z],[x,y+.3,z]], c);
  }
  const total = rot.reduce((n,c) => n + +c.segundos, 0), veu = min(liso(0,.6,t+.15), 1-liso(total-.8,total,t));
  if (veu < 1) for (let i = 0; i < img.length; i++) if (i%4 !== 3) img[i] *= veu;
  return img;
}
const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c>>>1) ^ (0xedb88320 & -(c&1)); } return (~c)>>>0; };
export function png(rgba) {
  const bloco = (tipo, d) => { const t = Buffer.concat([Buffer.from(tipo), d]), o = Buffer.alloc(t.length+8); o.writeUInt32BE(d.length,0); t.copy(o,4); o.writeUInt32BE(crc(t), t.length+4); return o; };
  const h = Buffer.alloc(13); h.writeUInt32BE(W,0); h.writeUInt32BE(H,4); h[8]=8; h[9]=6;
  const cru = Buffer.alloc((W*4+1)*H); for (let y = 0; y < H; y++) rgba.copy(cru, y*(W*4+1)+1, y*W*4, (y+1)*W*4);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), bloco('IHDR',h), bloco('IDAT',deflateSync(cru)), bloco('IEND',Buffer.alloc(0))]);
}
