const { sin, cos, max, min, abs, round, PI } = Math;
const suave = (x) => { x = max(0, min(1, x)); return x*x*x*(x*(x*6-15)+10); };
export const CEUS = { dia:[143,208,255], tarde:[255,154,107], noite:[27,31,85], amanhecer:[255,190,170], por_do_sol:[240,110,120], nublado:[165,175,190], tempestade:[75,82,105], espaco:[8,8,24], fundo_do_mar:[20,110,150], magico:[120,80,190] };
export const ACOES = ['parado','andar','correr','olhar','acenar','pular','comemorar','dancar','sentar','deitar','apontar','palmas','lutar','chutar','voar','chorar','rir','sim','nao','susto','pensar','pedalar'];
export const PLANOS = { geral:[26,7,4], medio:[16,5.5,4], americano:[13,5,4.2], close:[8,6,5.6], superclose:[5,6,5.9], plongee:[20,15,3], contra_plongee:[14,1.2,4.5], aereo:[30,25,1] };
export const EFEITOS = ['chuva','neve','folhas','confete','faiscas','fogo','fumaca','vaga_lumes','bolhas','poeira','coracoes','estrelas'];
export function boca(falas, t) {
  for (const f of falas || []) {
    const x = (t - f.inicio)*30, i = Math.floor(x);
    if (i >= 0 && i < f.env.length) return f.env[i] + ((f.env[i+1] ?? 0) - f.env[i])*(x-i);
  }
  return 0;
}
const num = (v, d, a, b) => Number.isFinite(v) ? max(a, min(b, v)) : d;
// opcoes: { legendas: true } mostra as falas como legenda.
export function motor(rot, falas, opcoes = {}) {
  let ini = 0, ang = 0, d = 18, camh = 5, foco = 4, cor = CEUS.dia, set = '', solo = null, take = 0;
  const S = rot.map((c, i) => {
    const s = { acao: c.acao, ini, dur: +c.segundos, fim: ini + +c.segundos };
    const plano = PLANOS[c.plano];
    if (plano) [d, camh, foco] = plano;
    if (Number.isFinite(c.camera_angulo)) ang = c.camera_angulo*PI/180;
    d = num(c.camera_distancia, d, 4, 45);
    camh = num(c.camera_altura, camh, .5, 30);
    const cam_foco = num(c.camera_foco, foco, 0, 16);
    cor = CEUS[c.ceu] || cor;
    const novoSet = typeof c.cenario === 'string' ? c.cenario : set;
    // Corte, fade ou troca de cenário começam uma nova tomada: a câmera não desliza entre elas.
    if (i && (c.transicao === 'corte' || c.transicao === 'fade' || c.transicao === 'flash' || novoSet !== set)) take++;
    set = novoSet; if (c.chao) solo = c.chao;
    ini = s.fim; s.v = [ang, d, ...cor, camh, cam_foco]; s.meio = s.ini + s.dur/2; s.take = take; s.set = set; s.solo = solo;
    return s;
  });
  const total = ini, n = S.length;
  const peso = (i, t) => (i ? suave((t-S[i].ini+.45)/.9) : 1) - (i < n-1 ? suave((t-S[i].fim+.45)/.9) : 0);
  const cena = (t) => { let lo = 0, hi = n-1; while (lo < hi) { const m = (lo+hi)>>1; if (t >= S[m].fim) lo = m+1; else hi = m; } return lo; };
  const soma = (acao, t) => { const i = cena(t); let q = 0; for (let k = max(0, i-2); k <= min(n-1, i+2); k++) if (S[k].acao === acao) q += peso(k, t); return q; };
  const acc = [0]; for (let k = 1; k <= total*120+1; k++) acc[k] = acc[k-1] + (soma('andar', (k-.5)/120) + 2*soma('correr', (k-.5)/120))/120;
  const andado = (t) => { const x = max(0, min(total, t))*120, k = Math.floor(x); return acc[k] + ((acc[k+1] ?? acc[k]) - acc[k])*(x-k); };
  // Catmull-Rom (Hermite) entre o meio de cada cena da mesma tomada
  const curva = (j, t, i) => {
    const tk = S[i].take;
    let a = t < S[i].meio ? i-1 : i;
    if (a < 0 || S[a].take !== tk) return S[i].v[j];
    const b = a+1;
    if (b >= n || S[b].take !== tk) return S[i].v[j];
    const incl = (k) => (k <= 0 || k >= n-1 || S[k-1].take !== tk || S[k+1].take !== tk) ? 0 : (S[k+1].v[j]-S[k-1].v[j])/(S[k+1].meio-S[k-1].meio);
    const h = S[b].meio - S[a].meio, u = max(0, min(1, (t - S[a].meio)/h)), u2 = u*u, u3 = u2*u;
    return (2*u3-3*u2+1)*S[a].v[j] + (u3-2*u2+u)*h*incl(a) + (-2*u3+3*u2)*S[b].v[j] + (u3-u2)*h*incl(b);
  };
  // Movimento livre: destino, altura, virar (graus) e pose por cena; câmera com altura, alvo e fim.
  const livre = rot.some((c) => c.destino || c.inicio || Number.isFinite(c.altura) || Number.isFinite(c.virar));
  const ini0 = rot[0]?.inicio || {};
  let P = [num(ini0.posicao?.[0],0,-9,9), num(ini0.altura,0,0,15), num(ini0.posicao?.[1],0,-9,9)], yaw = num(ini0.virar,0,-720,720)*PI/180, andada = 0;
  const M = rot.map((c) => {
    const de = P, deYaw = yaw, antes = andada;
    const para = [num(c.destino?.[0],de[0],-9,9), num(c.altura,de[1],0,15), num(c.destino?.[1],de[2],-9,9)];
    const dist = Math.hypot(para[0]-de[0], para[2]-de[2]);
    let alvo = Number.isFinite(c.virar) ? c.virar*PI/180 : dist > .3 ? Math.atan2(para[0]-de[0], para[2]-de[2]) : deYaw;
    alvo = deYaw + Math.atan2(sin(alvo-deYaw), cos(alvo-deYaw));
    P = para; yaw = alvo; andada += dist;
    return { de, para, deYaw, yaw: alvo, dist, antes };
  });
  const atores = {};
  const E_ = (t) => {
    const E = { total };
    for (const a of ['andar','olhar','pular','correr','dancar','sentar','deitar','apontar','palmas','lutar','chutar','voar','chorar','rir','sim','nao','susto','pensar','pedalar']) E[a] = soma(a, t);
    for (const a of ['acenar','comemorar']) E[a] = soma(a, t-.12);
    E.pulo = 0;
    const i = cena(t), s = S[i], c = rot[i];
    if (s.acao === 'pular' && t >= s.ini && t <= s.fim) {
      const u = ((t-s.ini)/s.dur*max(1, round(s.dur/1.3))) % 1;
      E.giro = 2*PI*(u-.5); E.dobra = peso(i, t) * (u > .2 && u < .8 ? 1.1*sin(PI*(u-.2)/.6) : .25*sin(PI*(u < .2 ? u : u-.8)/.2)**2);
      E.pulo = peso(i, t) * (u > .2 && u < .8 ? 1.5*sin(PI*(u-.2)/.6)**2 : -.22*sin(PI*(u < .2 ? u : u-.8)/.2)**2);
    }
    E.andar += E.correr; E.pulo += .18*abs(sin(t*6))*E.dancar + .15*abs(sin(t*12))*E.rir + .7*E.susto*abs(sin(min(PI, max(0, t-s.ini)*5))) + E.voar*(1.8 + .35*sin(t*2.5));
    const tot = acc[acc.length-1];
    E.fase = andado(t)*7; E.z = tot > .01 ? -6 + 8*andado(t)/andado(total) : 0;
    E.px = 0; E.py = 0; E.pz = E.z; E.yaw = 0; E.pose = {}; E.alvo = null;
    const u = max(0, min(1, (t-s.ini)/s.dur));
    if (livre) {
      const k = M[i], q = suave(u);
      [E.px, E.py, E.pz] = k.de.map((v, j) => v + (k.para[j]-v)*q);
      E.yaw = k.deYaw + (k.yaw-k.deYaw)*suave((t-s.ini)/.6);
      const passando = k.dist > .3 ? max(0, sin(PI*u))**.3 : 0;
      E.andar = passando * (k.para[1] < .5 ? 1 : 0); E.fase = (k.antes + k.dist*q)*3.2; E.z = E.pz;
    }
    E.andar *= 1 - E.pedalar;
    E.contorno = c.contorno ?? rot[0].contorno;
    E.ang = curva(0, t, i); E.d = curva(1, t, i); E.cor = [2,3,4].map((j) => max(0, min(255, curva(j, t, i))));
    E.camh = curva(5, t, i); E.foco = curva(6, t, i);
    E.set = s.set; E.solo = s.solo;
    let ax = E.px, az = E.pz;
    for (let j = max(0, i-2); j <= min(n-1, i+2); j++) {
      const w = peso(j, t), cj = rot[j]; if (w <= 0) continue;
      for (const [parte, r] of Object.entries(cj.pose || {})) if (Array.isArray(r)) {
        const a = E.pose[parte] ||= [0,0,0];
        for (let e = 0; e < 3; e++) a[e] += w*num(r[e],0,-180,180)*PI/180;
      }
    }
    // Alvo e movimentos de câmera respeitam a tomada atual.
    for (let j = max(0, i-2); j <= min(n-1, i+2); j++) {
      if (S[j].take !== s.take) continue;
      let w = peso(j, t);
      if (j === i) { if (i === 0 || S[i-1].take !== s.take) w = max(w, t < s.meio ? 1 : w); if (i === n-1 || S[i+1].take !== s.take) w = max(w, t >= s.meio ? 1 : w); }
      if (w <= 0) continue;
      const cj = rot[j];
      if (cj.camera_alvo) { ax += w*(num(cj.camera_alvo[0],0,-9,9)-E.px); az += w*(num(cj.camera_alvo[1],0,-12,9)-E.pz); }
      const g = suave((t-S[j].ini)/S[j].dur);
      if (Number.isFinite(cj.camera_angulo_fim)) E.ang += w*g*(cj.camera_angulo_fim*PI/180 - S[j].v[0]);
      if (Number.isFinite(cj.camera_distancia_fim)) E.d += w*g*(num(cj.camera_distancia_fim,18,4,45) - S[j].v[1]);
      if (Number.isFinite(cj.camera_altura_fim)) E.camh += w*g*(num(cj.camera_altura_fim,5,.5,30) - S[j].v[5]);
    }
    E.boca = boca(falas, t); E.alvo = [ax, az]; E.trilhas = rot[0]?.trilhas || {}; E.t = t;
    // Direção e acabamento
    E.fov = num(c.lente, 45, 15, 90); E.tremor = num(c.tremor, 0, 0, 1);
    E.efeitos = {}; for (const e of c.efeitos || []) E.efeitos[e] = 1;
    E.fogoEm = Array.isArray(c.fogo_em) ? [0,1,2].map((k) => num(c.fogo_em[k], 0, -15, 15)) : [E.px+3, 0, E.pz];
    E.sombras = c.sombras !== false; E.neblina = num(c.neblina, 0, 0, 1); E.filtro = c.filtro; E.barras = !!c.barras_cinema; E.vinheta = num(c.vinheta, .5, 0, 1);
    const desde = t - s.ini, falta = s.fim - t, prox = rot[i+1];
    let veu = min(suave((t+.1)/.6), suave((total-t)/.8));
    if (i && c.transicao === 'fade') veu = min(veu, suave(desde/.5));
    if (prox?.transicao === 'fade') veu = min(veu, suave(falta/.5));
    E.veu = veu; E.flash = c.transicao === 'flash' ? max(0, 1-desde/.4) : 0;
    E.titulo = c.titulo || ''; E.tituloAlfa = min(1, desde/.4, falta/.4);
    E.quem = ''; E.legenda = c.legenda || '';
    const f = (falas || []).find((x) => t >= x.inicio && t < x.inicio + x.dur);
    if (f) {
      E.quem = f.quem || '';
      const nome = f.nome || f.quem;
      if (opcoes.legendas && !c.legenda) {
        // Blocos de até 7 palavras, no ritmo da fala.
        const palavras = String(f.texto || '').split(/\s+/), blocos = Math.ceil(palavras.length/7);
        const b = min(blocos-1, Math.floor((t-f.inicio)/f.dur*blocos));
        E.legenda = (nome ? nome + ': ' : '') + palavras.slice(b*7, b*7+7).join(' ');
      }
    }
    return E;
  };
  // Atores extras: mesmo relógio de cenas, com ação e destino próprios.
  E_.ator = (nome, t) => {
    const a = atores[nome] ||= (() => {
      const info = opcoes.atores?.[nome] || {};
      const r = rot.map((c, i) => ({ acao: 'parado', ...(c.atores?.[nome] || {}), segundos: c.segundos }));
      r[0] = { ...r[0], inicio: r[0].inicio || { posicao: info.posicao || [3,0], virar: info.virar || 0 } };
      return { m: motor(r, []), r };
    })();
    const E = a.m(t), proprio = rot[cena(t)].atores?.[nome];
    E.oculto = !!proprio?.oculto; E.boca = 0;
    return E;
  };
  return E_;
}
export const torso = (E, t) => [
  .08*E.andar - .1*max(0, -E.pulo) + .55*(E.voar||0) + .25*(E.chorar||0) - .18*(E.rir||0) + .1*(E.lutar||0) - .2*(E.susto||0) + .1*(E.pensar||0) + .28*(E.pedalar||0),
  .12*sin(E.fase)*E.andar + .25*sin(t*9)*(E.lutar||0),
  .035*sin(E.fase)*E.andar + .015*sin(t*1.7) + .14*sin(t*3)*E.dancar];
export function pose(parte, lado, E, t) {
  const passo = sin(E.fase)*E.andar;
  const s = (k) => E[k] || 0;
  if (s('pedalar') > .5) {
    if (parte.startsWith('perna')) return [-1 + .35*sin((E.fase || t*4) + (lado > 0 ? PI : 0)), 0, 0];
    if (parte.startsWith('braco')) return [-1.15, 0, lado*.06];
  }
  if (parte.startsWith('perna')) {
    return [passo*lado*(.55 + .35*s('correr')) - 1.5*s('sentar') - (lado > 0 ? 1.4*max(0, sin(t*6))*s('chutar') : 0) + .35*s('voar') - .2*lado*s('lutar'), 0, lado*.12*s('lutar')];
  }
  if (parte.startsWith('braco')) {
    const direito = lado > 0;
    const sobe = (direito ? s('acenar') : 0) + s('comemorar') + s('dancar')*(.45 + .35*sin(t*6 + lado*PI/2));
    const x = -passo*lado*(.85 + .5*s('correr')) + .04*sin(t*1.7)
      - (direito ? 1.55*s('apontar') : 0) - s('palmas')*1.25 - s('lutar')*(.9 + .7*max(0, sin(t*9 + (direito ? 0 : PI))))
      - 2.7*s('voar') - 2.2*s('chorar') - 1.1*s('susto') - (direito ? 2.1*s('pensar') : 0) - .5*s('sentar') - .4*s('rir');
    const z = lado*(sobe*(2.3 + .3*sin(t*8)) + .04 + .25*s('andar') + .03*sin(t*1.7)
      - s('palmas')*(.12 + .28*abs(sin(t*9))) - .3*s('chorar') + .9*s('susto') - (direito ? .35*s('pensar') : 0));
    return [x, 0, z];
  }
  if (parte === 'cabeca') return [
    .04*sin(t*1.9) + .04*sin(E.fase*2)*E.andar + .35*s('chorar') - .3*s('rir') + .28*sin(t*7)*s('sim') - .35*s('voar') + .12*s('pensar'),
    .6*sin(t*1.5)*E.olhar - torso(E,t)[1] + .55*sin(t*7)*s('nao'),
    .04*sin(t*2.1) + .18*s('pensar')];
  return [0,0,0];
}
