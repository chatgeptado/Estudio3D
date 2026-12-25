const { sin, cos, max, min, round, PI } = Math;
const suave = (x) => { x = max(0, min(1, x)); return x*x*x*(x*(x*6-15)+10); };
const CEUS = { dia:[143,208,255], tarde:[255,154,107], noite:[27,31,85] };
export function boca(falas, t) {
  for (const f of falas || []) {
    const x = (t - f.inicio)*30, i = Math.floor(x);
    if (i >= 0 && i < f.env.length) return f.env[i] + ((f.env[i+1] ?? 0) - f.env[i])*(x-i);
  }
  return 0;
}
export function motor(rot, falas) {
  let ini = 0, ang = 0, d = 18, cor = CEUS.dia;
  const S = rot.map((c) => {
    const s = { acao: c.acao, ini, dur: +c.segundos, fim: ini + +c.segundos };
    if (Number.isFinite(c.camera_angulo)) ang = c.camera_angulo*PI/180;
    d = max(8, min(30, c.camera_distancia || d)); cor = CEUS[c.ceu] || cor;
    ini = s.fim; s.v = [ang, d, ...cor]; s.meio = s.ini + s.dur/2; return s;
  });
  const total = ini, n = S.length;
  const peso = (i, t) => (i ? suave((t-S[i].ini+.45)/.9) : 1) - (i < n-1 ? suave((t-S[i].fim+.45)/.9) : 0);
  const soma = (acao, t) => S.reduce((q, s, i) => q + (s.acao === acao ? peso(i, t) : 0), 0);
  const acc = [0]; for (let k = 1; k <= total*240+1; k++) acc[k] = acc[k-1] + (soma('andar', (k-.5)/240) + 2*soma('correr', (k-.5)/240))/240;
  const andado = (t) => { const x = max(0, min(total, t))*240, k = Math.floor(x); return acc[k] + ((acc[k+1] ?? acc[k]) - acc[k])*(x-k); };
  // Catmull-Rom (Hermite) entre o meio de cada cena
  const incl = (i, j) => (i <= 0 || i >= n-1) ? 0 : (S[i+1].v[j]-S[i-1].v[j])/(S[i+1].meio-S[i-1].meio);
  const curva = (j, t) => {
    if (t <= S[0].meio) return S[0].v[j];
    if (t >= S[n-1].meio) return S[n-1].v[j];
    let i = 0; while (t > S[i+1].meio) i++;
    const h = S[i+1].meio - S[i].meio, u = (t - S[i].meio)/h, u2 = u*u, u3 = u2*u;
    return (2*u3-3*u2+1)*S[i].v[j] + (u3-2*u2+u)*h*incl(i,j) + (-2*u3+3*u2)*S[i+1].v[j] + (u3-u2)*h*incl(i+1,j);
  };
  // Movimento livre: destino, altura, virar (graus) e pose por cena; câmera com altura, alvo e fim.
  const num = (v, d, a, b) => Number.isFinite(v) ? max(a, min(b, v)) : d;
  const livre = rot.some((c) => c.destino || c.inicio || Number.isFinite(c.altura) || Number.isFinite(c.virar));
  const ini0 = rot[0]?.inicio || {};
  let P = [num(ini0.posicao?.[0],0,-7,7), num(ini0.altura,0,0,15), num(ini0.posicao?.[1],0,-8,8)], yaw = num(ini0.virar,0,-720,720)*PI/180;
  const M = rot.map((c) => {
    const de = P, deYaw = yaw;
    const para = [num(c.destino?.[0],de[0],-7,7), num(c.altura,de[1],0,15), num(c.destino?.[1],de[2],-8,8)];
    const dist = Math.hypot(para[0]-de[0], para[2]-de[2]);
    let alvo = Number.isFinite(c.virar) ? c.virar*PI/180 : dist > .3 ? Math.atan2(para[0]-de[0], para[2]-de[2]) : deYaw;
    alvo = deYaw + Math.atan2(sin(alvo-deYaw), cos(alvo-deYaw));
    P = para; yaw = alvo;
    return { de, para, deYaw, yaw: alvo, dist };
  });
  return (t) => {
    const E = { total };
    for (const a of ['andar','olhar','pular','correr','dancar']) E[a] = soma(a, t);
    for (const a of ['acenar','comemorar']) E[a] = soma(a, t-.12);
    E.pulo = 0;
    S.forEach((s, i) => {
      if (s.acao !== 'pular' || t < s.ini || t > s.fim) return;
      const u = ((t-s.ini)/s.dur*max(1, round(s.dur/1.3))) % 1;
      E.giro = 2*PI*(u-.5); E.dobra = peso(i, t) * (u > .2 && u < .8 ? 1.1*sin(PI*(u-.2)/.6) : .25*sin(PI*(u < .2 ? u : u-.8)/.2)**2);
      E.pulo = peso(i, t) * (u > .2 && u < .8 ? 1.5*sin(PI*(u-.2)/.6)**2 : -.22*sin(PI*(u < .2 ? u : u-.8)/.2)**2);
    });
    E.andar += E.correr; E.pulo += .18*Math.abs(sin(t*6))*E.dancar;
    const tot = acc[acc.length-1];
    E.fase = andado(t)*7; E.z = tot > .01 ? -6 + 8*andado(t)/andado(total) : 0;
    E.ang = curva(0, t); E.d = curva(1, t); E.cor = [2,3,4].map((j) => max(0, min(255, curva(j, t))));
    E.px = 0; E.py = 0; E.pz = E.z; E.yaw = 0; E.pose = {}; E.camh = 5; E.alvo = null;
    let i = 0; while (i < n-1 && t >= S[i].fim) i++;
    const u = max(0, min(1, (t-S[i].ini)/S[i].dur));
    if (livre) {
      const k = M[i], q = suave(u);
      [E.px, E.py, E.pz] = k.de.map((v, j) => v + (k.para[j]-v)*q);
      E.yaw = k.deYaw + (k.yaw-k.deYaw)*suave((t-S[i].ini)/.6);
      const passando = k.dist > .3 ? sin(PI*u)**.3 : 0;
      E.andar = passando * (k.para[1] < .5 ? 1 : 0); E.fase = M.slice(0, i).reduce((a, x) => a+x.dist, k.dist*q)*3.2; E.z = E.pz;
    }
    let ax = E.px, az = E.pz;
    rot.forEach((c, j) => {
      const w = peso(j, t); if (w <= 0) return;
      for (const [parte, r] of Object.entries(c.pose || {})) if (Array.isArray(r)) {
        const a = E.pose[parte] ||= [0,0,0];
        for (let e = 0; e < 3; e++) a[e] += w*num(r[e],0,-180,180)*PI/180;
      }
      E.camh += w*(num(c.camera_altura,5,1,25)-5);
      if (c.camera_alvo) { ax += w*(num(c.camera_alvo[0],0,-8,8)-E.px); az += w*(num(c.camera_alvo[1],0,-10,8)-E.pz); }
      const g = suave((t-S[j].ini)/S[j].dur);
      if (Number.isFinite(c.camera_angulo_fim)) E.ang += w*g*(c.camera_angulo_fim*PI/180 - S[j].v[0]);
      if (Number.isFinite(c.camera_distancia_fim)) E.d += w*g*(num(c.camera_distancia_fim,18,8,40) - S[j].v[1]);
    });
    E.boca = boca(falas, t); E.alvo = [ax, az]; E.trilhas = rot[0]?.trilhas || {}; E.t = t;
    return E;
  };
}
export const torso = (E, t) => [.08*E.andar - .1*max(0, -E.pulo), .12*sin(E.fase)*E.andar, .035*sin(E.fase)*E.andar + .015*sin(t*1.7) + .14*sin(t*3)*E.dancar];
export function pose(parte, lado, E, t) {
  const passo = sin(E.fase)*E.andar;
  if (parte.startsWith('perna')) return [passo*lado*(.55 + .35*E.correr), 0, 0];
  if (parte.startsWith('braco')) {
    const sobe = (lado > 0 ? E.acenar : 0) + E.comemorar + E.dancar*(.45 + .35*sin(t*6 + lado*PI/2));
    return [-passo*lado*(.85 + .5*E.correr) + .04*sin(t*1.7), 0, lado*(sobe*(2.3 + .3*sin(t*8)) + .04 + .25*E.andar + .03*sin(t*1.7))];
  }
  if (parte === 'cabeca') return [.04*sin(t*1.9) + .04*sin(E.fase*2)*E.andar, .6*sin(t*1.5)*E.olhar - torso(E,t)[1], .04*sin(t*2.1)];
  return [0,0,0];
}
