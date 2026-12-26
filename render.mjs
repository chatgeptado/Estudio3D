import { deflateSync } from 'node:zlib';
import { motor, pose, torso } from './motor.js';
import { malha, pixels } from './formas.mjs';
export const W = 360, H = 640;
const { sin, cos, max, min, abs, floor, ceil, hypot, PI } = Math;
export const gira = ([x,y,z], [a,b,c]) => {
  [x,y] = [x*cos(c)-y*sin(c), x*sin(c)+y*cos(c)];
  [x,z] = [x*cos(b)+z*sin(b), z*cos(b)-x*sin(b)];
  [y,z] = [y*cos(a)-z*sin(a), y*sin(a)+z*cos(a)];
  return [x,y,z];
};
const vec = (a, d) => [0,1,2].map((i) => Number.isFinite(+a?.[i]) ? +a[i] : d);
const rgb = (s, d = [204,204,204]) => /^#[0-9a-f]{6}$/i.test(s) ? [1,3,5].map((i) => parseInt(s.slice(i, i+2), 16)) : d;
const normal = ([a,b,c]) => {
  const u0 = b[0]-a[0], u1 = b[1]-a[1], u2 = b[2]-a[2], v0 = c[0]-a[0], v1 = c[1]-a[1], v2 = c[2]-a[2];
  const x = u1*v2-u2*v1, y = u2*v0-u0*v2, z = u0*v1-u1*v0, m = hypot(x,y,z) || 1;
  return [x/m, y/m, z/m];
};
// Para cada canto, quais faces vizinhas entram na média (sombreamento liso, preservando quinas).
function suavizar(T) {
  const n = T.map(normal), por = new Map();
  const chaves = T.map((t) => t.map((v) => `${Math.round(v[0]*500)},${Math.round(v[1]*500)},${Math.round(v[2]*500)}`));
  chaves.forEach((c, i) => c.forEach((k) => { if (!por.has(k)) por.set(k, []); por.get(k).push(i); }));
  return chaves.map((c, i) => c.map((k) => { const l = por.get(k).filter((j) => abs(n[i][0]*n[j][0]+n[i][1]*n[j][1]+n[i][2]*n[j][2]) > .76); return l.length > 1 ? l : null; }));
}
const MAX_PECAS = 2500, MAX_TRIANGULOS = 220000;
export function preparar(pecas) {
  let resto = MAX_TRIANGULOS;
  const lista = [];
  for (const p of pecas.slice(0, MAX_PECAS)) {
    const s = vec(p.tamanho,1), r = vec(p.rotacao,0).map((v) => v*PI/180), o = vec(p.posicao,0);
    const T = malha(p.forma, p).map((t) => t.map((v) => gira([v[0]*s[0],v[1]*s[1],v[2]*s[2]], r).map((x,i) => x+o[i])));
    // Objetos prontos virados giram inteiros em volta do próprio centro.
    if (Array.isArray(p.giro_objeto)) { const [g, cx, cz] = vec(p.giro_objeto, 0); for (const t of T) for (let k = 0; k < 3; k++) { const [x,y,z] = gira([t[k][0]-cx, t[k][1], t[k][2]-cz], [0, g*PI/180, 0]); t[k] = [x+cx, y, z+cz]; } }
    if ((resto -= T.length) < 0) break;
    const liso = p.liso ?? !['caixa','plano','texto','icosaedro','dodecaedro','octaedro','tetraedro','cristal','piramide','prisma'].includes(p.forma);
    lista.push({ roda: p.roda, solo: !!p.solo, boca: p.boca, grupo: p.grupo, parte: p.parte, ator: p.ator || '', set: p.set || '', meio: o[1], centro: o, cor: rgb(p.cor), material: p.material, alfa: Number.isFinite(p.opacidade) ? max(.05, min(1, p.opacidade)) : 1, girar: Array.isArray(p.girar) ? vec(p.girar,0).map((v) => v*PI/180) : null, flutuar: +p.flutuar || 0, T, S: liso ? suavizar(T) : null });
  }
  // Juntas separadas por ator ('' = personagem principal).
  const atores = {};
  for (const p of lista) if (p.parte) {
    const a = atores[p.ator] ||= { juntas: {}, chao: Infinity };
    for (const t of p.T) for (const v of t) {
      const j = a.juntas[p.parte] ||= { a:[...v], b:[...v] };
      for (let i = 0; i < 3; i++) { j.a[i] = min(j.a[i], v[i]); j.b[i] = max(j.b[i], v[i]); }
      a.chao = min(a.chao, v[1]);
    }
  }
  for (const a of Object.values(atores)) {
    for (const [n,j] of Object.entries(a.juntas)) j.p = [(j.a[0]+j.b[0])/2, n === 'cabeca' ? j.a[1] : j.b[1], (j.a[2]+j.b[2])/2];
    const pernas = Object.entries(a.juntas).filter(([n]) => n.startsWith('perna')).map(([,j]) => j.p[1]);
    a.quadril = pernas.length ? max(...pernas) : (a.juntas.corpo?.a[1] ?? 0);
    if (a.chao === Infinity) a.chao = 0;
  }
  return { lista, atores };
}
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
    d += hypot(b[0]-a[0], b[2]-a[2]);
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
        const andando = hypot(...[0,2].map((j) => chave(pai.quadros, t+.08)[j] - chave(pai.quadros, t-.08)[j]));
        r[0] += tr.passo*PI/180*sin(andou(pai.quadros, t)*2.4)*min(1, andando*5);
      }
      r[0] += k[6]*PI/180*sin(t*15 + (tr.pivo?.[0] || 0)*3);
      return { r, d: [k[0],k[1],k[2]], o: tr.pivo || [0,0,0] };
    })();
    const q = gira(v.map((x,i) => x-c.o[i]), c.r).map((x,i) => x+c.o[i]+c.d[i]);
    return tr.pai ? mover(q, tr.pai, fundo+1) : q;
  };
}
const telas = {};
const sorteio = (i) => { const x = sin(i*127.1+11.7)*43758.5453; return x - floor(x); };
export function quadro(cena, anim, t, W = 360, H = 640) {
  const E = anim(t), tela = telas[W+'x'+H] ||= { img: Buffer.alloc(W*H*4), prof: new Float32Array(W*H), marca: new Uint8Array(W*H) }, { img, prof, marca } = tela;
  prof.fill(0);
  const foco = E.foco ?? 4, f = H/2/Math.tan(E.fov/2*PI/180);
  const trem = E.tremor*.25, olho = [E.alvo[0]+sin(E.ang)*E.d + trem*sin(t*47), E.camh + trem*sin(t*59+1), E.alvo[1]+cos(E.ang)*E.d + trem*sin(t*53+2)];
  const inc = Math.atan2(E.camh-foco, E.d), ci = cos(inc), si = sin(inc), ca = cos(-E.ang), sa = sin(-E.ang);
  const escuro = max(0, min(1, (110-(E.cor[0]+E.cor[1]+E.cor[2])/3)/90)), noite = 1 - .28*escuro;
  const horizonte = max(0, min(H, ceil(H/2 - f*Math.tan(inc))));
  const linha = (c) => Buffer.alloc(W*4, Buffer.from([...c.map((v) => max(0, min(255, v|0))), 255]));
  const doTema = cena.lista.find((p) => p.solo && p.set === E.set);
  const solo = rgb(E.solo, doTema?.cor || [79,157,105]).map((v) => v*noite);
  // Céu em degradê e chão que se mistura com o horizonte.
  for (let y = 0; y < H; y++) {
    if (y < horizonte) { const k = .45*(y/horizonte)**2; linha(E.cor.map((v) => v + (255-v)*k*noite*(1-escuro*.7))).copy(img, y*W*4); }
    else { const k = max(0, 1 - (y-horizonte)/(H*.16))*.55; linha(solo.map((v, i) => v + (E.cor[i]-v)*k)).copy(img, y*W*4); }
  }
  const camera = (p) => {
    const x = p[0]-olho[0], y = p[1]-olho[1], z = p[2]-olho[2];
    const xr = x*ca+z*sa, zr = z*ca-x*sa;
    return [xr, y*ci-zr*si, -(y*si+zr*ci)];
  };
  const PERTO = .4, tela2 = (c, l) => [W/2+f*c[0]/c[2], H/2-f*c[1]/c[2], 1/c[2], l];
  const ponto = (p) => { const c = camera(p); return c[2] < PERTO ? null : tela2(c); };
  // Triângulo na tela com luz por vértice. modo: 0 normal, 1 fundo, 2 transparente, 3 sombra
  function raster(a, b, c, cor, alfa, modo) {
    const area = (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); if (!area) return;
    const x0 = max(0, floor(min(a[0],b[0],c[0]))), x1 = min(W-1, ceil(max(a[0],b[0],c[0])));
    const y0 = max(0, floor(min(a[1],b[1],c[1]))), y1 = min(H-1, ceil(max(a[1],b[1],c[1])));
    if (x0 > x1 || y0 > y1) return;
    const du = (b[1]-c[1])/area, dv = (c[1]-a[1])/area;
    for (let y = y0; y <= y1; y++) {
      let u = ((b[0]-x0)*(c[1]-y)-(b[1]-y)*(c[0]-x0))/area, v = ((c[0]-x0)*(a[1]-y)-(c[1]-y)*(a[0]-x0))/area;
      for (let x = x0, k = y*W+x0; x <= x1; x++, k++, u += du, v += dv) {
        const w = 1-u-v;
        if (u < -1e-7 || v < -1e-7 || w < -1e-7) continue;
        const i = k*4;
        if (modo === 3) { if (!marca[k] && y >= horizonte && u*a[2]+v*b[2]+w*c[2] > prof[k]) { marca[k] = 1; img[i] *= alfa; img[i+1] *= alfa; img[i+2] *= alfa; } continue; }
        const z = u*a[2]+v*b[2]+w*c[2];
        if (modo !== 1 && z <= prof[k]) continue;
        const l = u*a[3]+v*b[3]+w*c[3];
        const r = cor[0]*l, g = cor[1]*l, bb = cor[2]*l;
        if (modo === 2) { img[i] += ((r > 255 ? 255 : r)-img[i])*alfa; img[i+1] += ((g > 255 ? 255 : g)-img[i+1])*alfa; img[i+2] += ((bb > 255 ? 255 : bb)-img[i+2])*alfa; continue; }
        if (modo !== 1) prof[k] = z;
        img[i] = r > 255 ? 255 : r; img[i+1] = g > 255 ? 255 : g; img[i+2] = bb > 255 ? 255 : bb;
      }
    }
  }
  // Recorta no plano próximo para nada sumir quando a câmera chega perto.
  function tri(P, cor, L, alfa = 1, modo = 0) {
    const C = P.map(camera);
    if (C[0][2] >= PERTO && C[1][2] >= PERTO && C[2][2] >= PERTO) return raster(tela2(C[0], L[0]), tela2(C[1], L[1]), tela2(C[2], L[2]), cor, alfa, modo);
    const out = [];
    for (let i = 0; i < 3; i++) {
      const a = C[i], b = C[(i+1)%3], da = a[2]-PERTO, db = b[2]-PERTO;
      if (da >= 0) out.push(tela2(a, L[i]));
      if (da*db < 0) { const k = da/(da-db); out.push(tela2(a.map((x,j) => x+(b[j]-x)*k), L[i]+(L[(i+1)%3]-L[i])*k)); }
    }
    for (let i = 1; i+1 < out.length; i++) raster(out[0], out[i], out[i+1], cor, alfa, modo);
  }
  const chapado = (P, cor, alfa = 1, modo = 0) => tri(P, cor, [1,1,1], alfa, modo);
  // Estrelas
  if (escuro > .5 || E.efeitos.estrelas) for (let i = 0; i < 90; i++) {
    const x = floor(sorteio(i)*W), y = floor(sorteio(i+300)*horizonte*.92);
    const v = 150 + 105*abs(sin(t*1.3+i)), s = i%9 ? 1 : 2;
    for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) { const k = ((y+dy)*W+x+dx)*4; if (y+dy < horizonte && x+dx < W) img[k] = img[k+1] = img[k+2] = v; }
  }
  const mover = posicionar(E.trilhas, t);
  // Quem está no palco: personagem principal e atores extras, cada um com seu movimento.
  const palco = {};
  for (const [nome, a] of Object.entries(cena.atores)) {
    const A = nome ? anim.ator(nome, t) : E;
    if (A.oculto) { palco[nome] = null; continue; }
    const sobe = max(0, A.pulo) + (1 - cos(2*A.fase))*.12*A.andar - a.chao - (A.sentar || 0)*(a.quadril-a.chao)*.45, agacha = min(0, A.pulo) + .02*sin(t*1.7);
    const tr = torso(A, t).map((v, i) => v + (A.pose.corpo?.[i] || 0));
    const deitar = A.deitar || 0;
    palco[nome] = { ...a, a0: a.chao, A, sobe: sobe - .25*(A.pedalar || 0), agacha, tr, eixo: [0, a.quadril, 0], fala: (E.quem || '') === nome ? E.boca : 0,
      mundo: (q) => {
        if (deitar) { const h = a.chao; q = gira([q[0], q[1]-h, q[2]], [-PI/2*deitar, 0, 0]); q = [q[0], q[1]+h+.6*deitar, q[2]+3.5*deitar]; }
        const r = gira(q, [0,A.yaw,0]); return [r[0]+A.px, r[1]+A.py, r[2]+A.pz];
      } };
  }
  const lado = (j) => j.p[0] < 0 ? -1 : 1;
  function transformar(p, v) {
    if (p.girar || p.flutuar) {
      if (p.girar) v = gira(v.map((x,i) => x-p.centro[i]), p.girar.map((g) => g*t)).map((x,i) => x+p.centro[i]);
      if (p.flutuar) v = [v[0], v[1]+sin(t*1.8+p.centro[0])*p.flutuar, v[2]];
    }
    if (p.grupo) {
      if (p.boca && E.quem === p.grupo && E.boca) v = [v[0], p.meio + (v[1]-p.meio)*(1+5*E.boca) - .08*E.boca, v[2]];
      return mover(v, p.grupo);
    }
    if (!p.parte) return [v[0],v[1],v[2]-11];
    const ator = palco[p.ator], A = ator.A, j = ator.juntas[p.parte];
    if (p.parte === 'veiculo') {
      if (p.roda) { const [y, z] = p.roda; const [dy, dz] = [v[1]-y, v[2]-z], g = (A.fase || 0)*1.3; v = [v[0], y+dy*cos(g)-dz*sin(g), z+dy*sin(g)+dz*cos(g)]; }
      return ator.mundo([v[0], v[1]-ator.a0, v[2]]);
    }
    if (p.parte === 'corda') {
      const h = j.p[1], a = A.giro || 0, k = (1+cos(a))/2, estica = k*(h+ator.sobe)/h + (1-k)*2.05;
      const q = gira([v[0]-j.p[0], (v[1]-h)*estica, v[2]-j.p[2]], [a,0,0]);
      return ator.mundo([q[0]+j.p[0], q[1]+h+ator.sobe+ator.agacha, q[2]+j.p[2]]);
    }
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
    if (p.boca && ator.fala) q = [q[0], p.meio + (q[1]-p.meio)*(1+5*ator.fala) - .08*ator.fala, q[2]];
    const d = p.parte.startsWith('perna') ? A.dobra || 0 : 0;
    const dobrar = d + (p.parte.startsWith('perna') ? 1.5*(A.sentar || 0) + (A.pedalar || 0)*(1.15 + .35*sin((A.fase || t*4) + (lado(j) > 0 ? PI : 0))) : 0);
    if (dobrar && p.meio < j.p[1]*.53) { const joelho = [j.p[0], j.p[1]*.52, j.p[2]]; q = gira(q.map((x,i) => x-joelho[i]), [dobrar,0,0]).map((x,i) => x+joelho[i]); }
    const alto = !p.parte.startsWith('perna'), rj = p.rj;
    q = gira(q.map((x,i) => x-j.p[i]), [rj[0]-.35*d, rj[1], rj[2]]).map((x,i) => x+j.p[i]);
    if (alto) q = gira(q.map((x,i) => x-ator.eixo[i]), ator.tr).map((x,i) => x+ator.eixo[i]);
    return ator.mundo([q[0], q[1]+ator.sobe+(alto ? ator.agacha : 0), q[2]]);
  }
  // Transforma cada vértice uma única vez por quadro.
  const prontas = [];
  for (const p of cena.lista) {
    // Cenário nomeado substitui o padrão; personagens e grupos continuam.
    if (p.parte || p.grupo ? p.set && p.set !== E.set : p.set !== E.set) continue;
    if (p.solo) continue;
    if (p.parte) {
      const ator = palco[p.ator]; if (!ator) continue;
      if (p.parte === 'veiculo' && (ator.A.pedalar || 0) < .5) continue;
      const j = ator.juntas[p.parte], A = ator.A, lado = j.p[0] < 0 ? -1 : 1, extra = A.pose[p.parte === 'corpo' ? '' : p.parte] || [0,0,0];
      p.rj = pose(p.parte, lado, A, t).map((v, i) => v + extra[i]*(i && p.parte.startsWith('braco') ? lado : 1));
    }
    const cache = new Map();
    const P = p.T.map((T) => T.map((v) => { let q = cache.get(v); if (!q) cache.set(v, q = transformar(p, v)); return q; }));
    prontas.push([p, P]);
  }
  const lz = [.4,.8,.45], sol = 1-escuro*.6;
  const nevoa = E.neblina;
  const desenhar = ([p, P], modo) => {
    const luz = p.material === 'luz', brilho = p.material === 'metal' ? .75 : p.material === 'brilhante' ? .45 : 0;
    const N = P.map(normal);
    for (let k = 0; k < P.length; k++) {
      const T = P[k], n = N[k];
      const s = n[0]*(olho[0]-T[0][0])+n[1]*(olho[1]-T[0][1])+n[2]*(olho[2]-T[0][2]) < 0 ? -1 : 1;
      let cor = p.cor, L;
      if (luz) L = [1.12,1.12,1.12];
      else L = [0,1,2].map((c) => {
        let x = n[0]*s, y = n[1]*s, z = n[2]*s;
        const viz = p.S?.[k][c];
        if (viz) { x = y = z = 0; for (const j of viz) { const m = N[j], d = m[0]*n[0]+m[1]*n[1]+m[2]*n[2] < 0 ? -s : s; x += m[0]*d; y += m[1]*d; z += m[2]*d; } const q = hypot(x,y,z) || 1; x /= q; y /= q; z /= q; }
        const dif = max(0, x*lz[0]+y*lz[1]+z*lz[2]);
        let l = (.48 + .12*max(0,y) + .48*dif*sol)*noite;
        if (brilho) l = l*(p.material === 'metal' ? .82 : 1) + brilho*max(0, dif)**14;
        return l;
      });
      if (nevoa > 0) {
        const d = hypot(T[0][0]-olho[0], T[0][2]-olho[2]), m = max(0, min(.9, (d-E.d)/30*nevoa*2));
        if (m > 0) { const media = (L[0]+L[1]+L[2])/3; cor = p.cor.map((x,i) => min(255, x*media)*(1-m) + E.cor[i]*m); L = [1,1,1]; }
      }
      tri(T, cor, L, p.alfa, modo);
    }
  };
  for (const x of prontas) if (x[0].alfa >= 1) desenhar(x, 0);
  // Sombras projetadas no chão, na direção da luz.
  if (E.sombras) {
    marca.fill(0);
    for (const [p, P] of prontas) {
      if (p.alfa < .5 || p.material === 'luz' || p.centro[1] < -.1) continue;
      for (const T of P) if (max(T[0][1], T[1][1], T[2][1]) > .15) chapado(T.map((v) => [v[0]-v[1]*lz[0]/lz[1]*.6, .09, v[2]-v[1]*lz[2]/lz[1]*.6]), [0,0,0], 1-.3*sol, 3);
    }
  }
  // Peças transparentes por último, da mais longe para a mais perto.
  prontas.filter((x) => x[0].alfa < 1).sort((a, b) => camera(b[1][0]?.[0] || [0,0,0])[2] - camera(a[1][0]?.[0] || [0,0,0])[2]).forEach((x) => desenhar(x, 2));
  // Traço de desenho: numa face plana 1/z varia em linha reta; onde há salto ou quina, escurece.
  if (E.contorno) {
    const passo = max(1, Math.round(min(W, H)/480));
    for (let y = passo; y < H-passo; y++) for (let x = passo, k = y*W+x; x < W-passo; x++, k++) {
      const c = prof[k], l = prof[k-passo], r = prof[k+passo], u = prof[k-W*passo], d = prof[k+W*passo];
      const m = max(c, l, r, u, d);
      if (m && (abs(l+r-2*c) > .02*m || abs(u+d-2*c) > .02*m)) { const i = k*4; img[i] *= .18; img[i+1] *= .18; img[i+2] *= .18; }
    }
  }
  efeitos(E, t, chapado, olho);
  // Acabamento 2D: vinheta, textos, transição.
  if (E.filtro === 'preto_e_branco' || E.filtro === 'sepia') for (let i = 0; i < img.length; i += 4) {
    const c = img[i]*.3+img[i+1]*.59+img[i+2]*.11, sp = E.filtro === 'sepia';
    img[i] = min(255, sp ? c*1.12 : c); img[i+1] = sp ? c*.95 : c; img[i+2] = sp ? c*.72 : c;
  }
  if (E.vinheta) for (let y = 0; y < H; y++) { const dy = (y/H-.5)**2; for (let x = 0; x < W; x++) { const d = (x/W-.5)**2+dy; if (d > .16) { const k = 1-(d-.16)*.9*E.vinheta, i = (y*W+x)*4; img[i] *= k; img[i+1] *= k; img[i+2] *= k; } } }
  if (E.flash > 0) for (let i = 0; i < img.length; i += 4) { img[i] += (255-img[i])*E.flash; img[i+1] += (255-img[i+1])*E.flash; img[i+2] += (255-img[i+2])*E.flash; }
  if (E.barras) { const h = floor(H*.09); for (const y of [0, H-h]) img.fill(Buffer.from([0,0,0,255]), y*W*4, (y+h)*W*4); }
  const veu = E.veu;
  if (veu < 1) for (let i = 0; i < img.length; i += 4) { img[i] *= veu; img[i+1] *= veu; img[i+2] *= veu; }
  if (E.titulo) escrever(img, W, H, E.titulo, H*.17, min(W,H)/90, E.tituloAlfa, [255,214,70]);
  if (E.legenda) escrever(img, W, H, E.legenda, H*.7, min(W,H)/150, 1, [255,255,255]);
  return img;
}
function efeitos(E, t, chapado) {
  const F = E.efeitos, cx = E.alvo[0], cz = E.alvo[1];
  const volta = (v, m) => ((v % m) + m) % m;
  const risco = (x, y, z, w, h, cor, alfa = 1, dx = 0) => {
    chapado([[x-w,y,z],[x+w,y,z],[x+w+dx,y+h,z]], cor, alfa, alfa < 1 ? 2 : 0);
    chapado([[x-w,y,z],[x+w+dx,y+h,z],[x-w+dx,y+h,z]], cor, alfa, alfa < 1 ? 2 : 0);
  };
  const nuvem = (n, f) => { for (let i = 0; i < n; i++) f(i, cx + sorteio(i)*22-11, cz + sorteio(i+999)*18-9); };
  if (F.chuva) nuvem(260, (i, x, z) => risco(x, volta(sorteio(i+5)*14 - t*16, 14), z, .018, .55, [190,215,255], .6, .08));
  if (F.neve) nuvem(220, (i, x, z) => risco(x + sin(t+i)*.4, volta(sorteio(i+5)*12 - t*(1+sorteio(i+9)), 12), z, .06, .11, [255,255,255]));
  if (F.folhas) nuvem(60, (i, x, z) => risco(x + sin(t*1.5+i), volta(sorteio(i+5)*10 - t*(1.2+sorteio(i+9)), 10), z, .14, .16, [[214,120,40],[190,160,50],[120,150,60]][i%3], 1, sin(t*4+i)*.2));
  if (F.confete || E.comemorar > .001) nuvem(130, (i, x, z) => risco(x*.6+cx*.4, volta(i*3.7-t*2.5, 9), z*.5+cz*.5, .09*max(E.comemorar, F.confete ? 1 : 0), .22*abs(sin(t*3+i)), [[255,107,87],[255,201,51],[255,255,255],[94,190,255]][i%4]));
  if (F.faiscas) nuvem(90, (i) => { const a = sorteio(i)*6.28, u = volta(t*1.6+sorteio(i+4), 1), r = u*4*(.4+sorteio(i+8)); risco(cx+cos(a)*r, 3+sin(sorteio(i+2)*6.28)*r - u*u*3, cz+sin(a)*r, .05*(1-u), .14*(1-u), [255,220,90]); });
  if (F.fogo) for (let i = 0; i < 90; i++) { const u = volta(t*1.1+sorteio(i), 1), r = (1-u)*.9; risco(E.fogoEm[0]+(sorteio(i+1)-.5)*2*r, E.fogoEm[1]+u*3, E.fogoEm[2]+(sorteio(i+2)-.5)*r, .2*(1-u), .5*(1-u), u < .3 ? [255,230,80] : u < .65 ? [255,140,30] : [220,60,30], .9); }
  if (F.fumaca) for (let i = 0; i < 50; i++) { const u = volta(t*.35+sorteio(i), 1), r = .15+u*.55; risco(E.fogoEm[0]+(sorteio(i+1)-.5)*u*3, E.fogoEm[1]+1+u*6, E.fogoEm[2]+(sorteio(i+2)-.5), r, r*1.8, [170,170,180], .28*(1-u)); }
  if (F.vaga_lumes) nuvem(50, (i, x, z) => { if (sin(t*2.3+i*5) > -.3) risco(x+sin(t*.7+i), .5+sorteio(i+5)*5+sin(t+i)*.4, z, .05, .1, [235,255,120]); });
  if (F.bolhas) nuvem(80, (i, x, z) => risco(x+sin(t*2+i)*.2, volta(sorteio(i+5)*10 + t*(.8+sorteio(i+9)), 10), z, .09, .18, [215,245,255], .5));
  if (F.poeira) nuvem(70, (i, x, z) => risco(volta(x + t*2.5 - cx + 11, 22) - 11 + cx, sorteio(i+5)*3, z, .1, .07, [215,190,140], .55));
  if (F.coracoes) nuvem(24, (i, x, z) => { const y = volta(sorteio(i+5)*9+t*1.2, 9), s = .2; x = x*.5+cx*.5; chapado([[x-s,y,z],[x+s,y,z],[x,y-s*1.4,z]], [255,90,130]); risco(x-s*.5, y, z, s*.5, s*.6, [255,90,130]); risco(x+s*.5, y, z, s*.5, s*.6, [255,90,130]); });
}
// Texto 2D centralizado, com contorno, quebrando linhas.
function escrever(img, W, H, texto, cy, escala, alfa, cor) {
  const s = max(1, Math.round(escala)), maxC = max(6, floor(W*.92/(6*s))), linhas = [];
  for (const palavra of String(texto).split(/\s+/)) {
    const u = linhas.at(-1);
    if (u !== undefined && (u+' '+palavra).length <= maxC) linhas[linhas.length-1] = u+' '+palavra;
    else for (let i = 0; i < palavra.length; i += maxC) linhas.push(palavra.slice(i, i+maxC));
  }
  const ret = (x, y, w, h, c) => { for (let j = max(0,y); j < min(H,y+h); j++) for (let i = max(0,x); i < min(W,x+w); i++) { const k = (j*W+i)*4; for (let q = 0; q < 3; q++) img[k+q] += (c[q]-img[k+q])*alfa; } };
  linhas.slice(0, 5).forEach((l, n) => {
    const { px, largura } = pixels(l), x0 = floor((W-largura*s)/2), y0 = floor(cy + (n - (linhas.length-1)/2)*11*s - 3.5*s), b = max(1, Math.round(s*.6));
    for (const [x,y] of px) ret(x0+x*s-b, y0+y*s-b, s+2*b, s+2*b, [15,15,25]);
    for (const [x,y] of px) ret(x0+x*s, y0+y*s, s, s, cor);
  });
}
const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c>>>1) ^ (0xedb88320 & -(c&1)); } return (~c)>>>0; };
export function png(rgba, W = 360, H = 640) {
  const bloco = (tipo, d) => { const t = Buffer.concat([Buffer.from(tipo), d]), o = Buffer.alloc(t.length+8); o.writeUInt32BE(d.length,0); t.copy(o,4); o.writeUInt32BE(crc(t), t.length+4); return o; };
  const h = Buffer.alloc(13); h.writeUInt32BE(W,0); h.writeUInt32BE(H,4); h[8]=8; h[9]=6;
  const cru = Buffer.alloc((W*4+1)*H); for (let y = 0; y < H; y++) rgba.copy(cru, y*(W*4+1)+1, y*W*4, (y+1)*W*4);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), bloco('IHDR',h), bloco('IDAT',deflateSync(cru)), bloco('IEND',Buffer.alloc(0))]);
}
// Medidas do vídeo: resolucao é o lado menor.
export function medidas(formato, res = 720) {
  const longo = Math.round(res*16/9/2)*2;
  return formato === 'horizontal' ? [longo, res] : formato === 'quadrado' ? [res, res] : [res, longo];
}
// Várias cenas numa imagem só (storyboard).
export function folha(cena, anim, instantes, formato) {
  const [w, h] = medidas(formato, formato === 'horizontal' ? 216 : 240);
  const cols = min(instantes.length, 3), lin = ceil(instantes.length/cols), W = w*cols, H = h*lin, out = Buffer.alloc(W*H*4, 255);
  instantes.forEach((t, n) => {
    const q = quadro(cena, anim, t, w, h);
    escrever(q, w, h, t.toFixed(1)+'s', 14, 2, 1, [255,255,255]);
    for (let y = 0; y < h; y++) q.copy(out, ((Math.floor(n/cols)*h+y)*W + (n%cols)*w)*4, y*w*4, (y+1)*w*4);
    for (let y = 0; y < h; y++) out.fill(Buffer.from([255,255,255,255]), ((Math.floor(n/cols)*h+y)*W + (n%cols)*w)*4, ((Math.floor(n/cols)*h+y)*W + (n%cols)*w + 2)*4);
  });
  return png(out, W, H);
}
export { motor };
