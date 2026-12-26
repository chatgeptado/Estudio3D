// Efeitos sonoros e músicas gerados por código: não gastam créditos nem usam arquivos.
const { sin, exp, abs, floor, round, min, max, PI } = Math;
export const TAXA = 32000;
const ruido = (semente) => { let s = semente >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s/2147483648 - 1; }; };
const nota = (n) => 440 * 2 ** ((n-69)/12);
const onda = (tipo, f, t) => tipo === 'quadrada' ? (sin(2*PI*f*t) > 0 ? .5 : -.5) : tipo === 'triangulo' ? 2/PI*Math.asin(sin(2*PI*f*t)) : tipo === 'serra' ? (f*t % 1) - .5 : sin(2*PI*f*t);
// Cria um som de dur segundos a partir de uma função (tempo, ruído) -> amostra.
function gerar(dur, fn, semente = 7) {
  const out = new Float32Array(round(dur*TAXA)), r = ruido(semente);
  for (let i = 0; i < out.length; i++) out[i] = fn(i/TAXA, r, dur);
  return out;
}
const passaBaixa = (x, k) => { let y = 0; return x.map((v) => (y += k*(v-y))); };
const janela = (t, d, a = .02, s = .05) => min(1, t/a, (d-t)/s);
const bipes = (lista, tipo = 'seno', vol = .6) => (t) => { let v = 0; for (const [ini, f, dur] of lista) if (t >= ini && t < ini+dur) v += vol*onda(tipo, f, t-ini)*janela(t-ini, dur, .005, dur*.6); return v; };
// nome: [duração padrão, gerador(dur)]
const BIB = {
  passo: [.14, (d) => passaBaixa(gerar(d, (t, r) => r()*exp(-t*38)*1.4 + sin(2*PI*90*t)*exp(-t*30)*.7), .22)],
  pulo: [.3, (d) => gerar(d, (t) => sin(2*PI*(220*t + 700*t*t))*.5*janela(t, d, .01, .12))],
  pouso: [.3, (d) => passaBaixa(gerar(d, (t, r) => sin(2*PI*(110*t - 120*t*t))*exp(-t*14) + r()*exp(-t*25)), .3)],
  explosao: [2.2, (d) => { let y = 0; return gerar(d, (t, r) => { y += (.02+.5*exp(-t*6))*(r()-y); return max(-1, min(1, y*3.2*exp(-t*1.9) + sin(2*PI*48*t)*exp(-t*3)*.6)); }); }],
  whoosh: [.7, (d) => { let y = 0; return gerar(d, (t, r) => { y += (.02+.3*sin(PI*t/d))*(r()-y); return y*2.2*sin(PI*t/d)**2; }); }],
  sino: [2, (d) => gerar(d, (t) => [1,2.76,5.4,8.9].reduce((q, m, i) => q + sin(2*PI*660*m*t)*exp(-t*(2+i*2))/(i+1.5), 0)*.6)],
  moeda: [.5, (d) => gerar(d, bipes([[0,nota(83),.09],[.08,nota(88),.4]], 'quadrada', .5))],
  magia: [1.4, (d) => gerar(d, bipes([...Array(12)].map((_, i) => [i*.08, nota(72 + [0,4,7,12][i%4] + 12*floor(i/8)), .4]), 'triangulo', .3))],
  vitoria: [1.6, (d) => gerar(d, bipes([[0,nota(72),.16],[.16,nota(76),.16],[.32,nota(79),.16],[.48,nota(84),1],[.48,nota(76),1],[.48,nota(79),1]], 'quadrada', .28))],
  derrota: [1.6, (d) => gerar(d, bipes([[0,nota(67),.3],[.32,nota(66),.3],[.64,nota(65),.3],[.96,nota(64),.64]], 'serra', .6))],
  erro: [.5, (d) => gerar(d, bipes([[0,150,.18],[.24,120,.26]], 'quadrada', .7))],
  pop: [.12, (d) => gerar(d, (t) => sin(2*PI*(400*t + 2600*t*t))*exp(-t*30)*.8)],
  beep: [.25, (d) => gerar(d, bipes([[0,1000,.25]], 'seno', .5))],
  alarme: [2, (d) => gerar(d, (t) => onda('quadrada', floor(t*4)%2 ? 880 : 660, t)*.5*janela(t, d))],
  sirene: [3, (d) => gerar(d, (t) => sin(2*PI*(800*t - 250/(2*PI*.8)*Math.cos(2*PI*.8*t)))*.45*janela(t, d, .1, .2))],
  buzina: [.8, (d) => gerar(d, (t) => (onda('serra', 370, t) + onda('serra', 466, t))*.45*janela(t, d))],
  porta: [.6, (d) => passaBaixa(gerar(d, (t, r) => (r()*exp(-t*30) + sin(2*PI*130*t)*exp(-t*12)) + (t > .3 ? r()*exp(-(t-.3)*60)*.6 : 0)), .35)],
  batida: [.35, (d) => passaBaixa(gerar(d, (t, r) => r()*exp(-t*45)*1.6 + sin(2*PI*75*t)*exp(-t*16)), .4)],
  soco: [.25, (d) => passaBaixa(gerar(d, (t, r) => r()*exp(-t*35)*2 + sin(2*PI*(130*t-200*t*t))*exp(-t*18)), .25)],
  splash: [1, (d) => { let y = 0; return gerar(d, (t, r) => { y += (.08+.6*exp(-t*5))*(r()-y); return y*1.6*exp(-t*4)*min(1, t*60); }); }],
  trovao: [3.5, (d) => { let y = 0; return gerar(d, (t, r) => { y += .025*(r()-y); return max(-1, min(1, y*7*exp(-t*.9)*(.6+.4*abs(sin(t*11)*sin(t*4.3))) + r()*exp(-t*18)*.5)); }); }],
  chuva: [5, (d) => { let y = 0; return gerar(d, (t, r) => { const n = r(); y += .25*(n-y); return (y*.6 + (abs(n) > .995 ? n*.5 : 0))*janela(t, d, .5, .5); }); }],
  vento: [5, (d) => { let y = 0; return gerar(d, (t, r) => { y += (.02+.015*sin(t*1.3))*(r()-y); return y*2.4*(.7+.3*sin(t*.9))*janela(t, d, 1, 1); }); }],
  mar: [6, (d) => { let y = 0; return gerar(d, (t, r) => { y += .09*(r()-y); return y*1.6*(.25+.75*sin(PI*t/3)**4)*janela(t, d, .5, .5); }); }],
  fogo: [5, (d) => { let y = 0; return gerar(d, (t, r) => { const n = r(); y += .04*(n-y); return (y*1.5 + (abs(r()) > .998 ? n : 0))*janela(t, d, .3, .3); }); }],
  passaros: [4, (d) => gerar(d, bipes([...Array(14)].flatMap((_, i) => [0,1,2].map((k) => [i*.29 + (i*7%5)*.04 + k*.07, 2600 + (i*531 % 1700) + k*180, .06])), 'seno', .22))],
  grilos: [4, (d) => gerar(d, (t) => (t % .7 < .28 ? sin(2*PI*4300*t)*(sin(2*PI*28*t) > 0 ? .16 : 0) : 0)*janela(t, d, .2, .2))],
  aplausos: [3, (d) => passaBaixa(gerar(d, (t, r) => { const n = r(); return (abs(r()) > .93 ? n*1.6 : n*.12)*janela(t, d, .4, .9); }), .55)],
  risada: [1.4, (d) => gerar(d, (t) => { const k = floor(t/.2), u = t % .2; return k < 6 && u < .13 ? (onda('serra', 330-k*18, t) + .4*sin(2*PI*(660-k*36)*t))*.6*sin(PI*u/.13) : 0; })],
  coracao: [2, (d) => gerar(d, (t) => { const u = t % 1; return (sin(2*PI*60*u)*exp(-u*22) + (u > .25 ? sin(2*PI*52*(u-.25))*exp(-(u-.25)*24) : 0))*1.2; })],
  relogio: [3, (d) => gerar(d, (t, r) => { const u = t % .5; return r()*exp(-u*220) + sin(2*PI*(floor(t*2)%2 ? 2000 : 2600)*u)*exp(-u*120)*.6; })],
  laser: [.4, (d) => gerar(d, (t) => onda('quadrada', 1, (1500*t - 1600*t*t))*.45*janela(t, d, .005, .1))],
  motor: [3, (d) => passaBaixa(gerar(d, (t, r) => (onda('serra', 55, t) + onda('quadrada', 82.5, t)*.5 + r()*.25)*.7*janela(t, d, .2, .3)), .25)],
  suspense: [4, (d) => gerar(d, (t) => (sin(2*PI*55*t) + sin(2*PI*58.3*t) + sin(2*PI*110.7*t)*.4)*.3*min(1, t/d*1.6)*min(1, (d-t)/.1))],
  impacto: [1.5, (d) => passaBaixa(gerar(d, (t, r) => sin(2*PI*(70*t-14*t*t))*exp(-t*2.4) + r()*exp(-t*14)), .2)],
  rugido: [1.8, (d) => passaBaixa(gerar(d, (t, r) => (onda('serra', 85 - 18*t + 4*sin(t*31), t)*1.3 + r()*.6)*janela(t, d, .15, .6)), .18)],
  latido: [.6, (d) => gerar(d, (t, r) => { const u = t % .3; return u < .14 ? (onda('serra', 520-1800*u, u) + r()*.25)*sin(PI*u/.14)*.8 : 0; })],
  miado: [.9, (d) => gerar(d, (t) => (onda('triangulo', 1, 620*t + 190/PI*sin(PI*t/d)*d) + sin(2*PI*1350*t)*.15)*sin(PI*t/d)*.55)],
};
// Músicas: acordes por compasso (notas MIDI), andamento e timbre.
const MUSICAS = {
  musica_alegre: { bpm: 120, tipo: 'quadrada', acordes: [[60,64,67],[65,69,72],[67,71,74],[60,64,67]], melodia: [2,1,0,1,2,2,1,-1], bateria: true },
  musica_calma: { bpm: 72, tipo: 'seno', acordes: [[60,64,67,71],[57,60,64,67],[53,57,60,64],[55,59,62,65]], melodia: [0,-1,2,-1,3,-1,1,-1], bateria: false },
  musica_triste: { bpm: 66, tipo: 'triangulo', acordes: [[57,60,64],[53,57,60],[60,64,67],[52,56,59]], melodia: [2,-1,1,-1,0,-1,1,-1], bateria: false },
  musica_tensa: { bpm: 100, tipo: 'serra', acordes: [[52,55,58],[53,56,59],[52,55,58],[51,54,57]], melodia: [0,0,-1,0,1,0,-1,2], bateria: true },
  musica_epica: { bpm: 96, tipo: 'serra', acordes: [[50,57,62,65],[46,53,58,62],[53,60,65,69],[48,55,60,64]], melodia: [3,2,3,1,3,2,0,1], bateria: true },
  musica_misterio: { bpm: 80, tipo: 'triangulo', acordes: [[57,60,63],[56,59,63],[55,58,61],[56,59,63]], melodia: [0,2,-1,1,-1,2,-1,-1], bateria: false },
};
function musica({ bpm, tipo, acordes, melodia, bateria }) {
  const b = 60/bpm, comp = b*4, d = comp*acordes.length, out = new Float32Array(round(d*TAXA));
  const por = (ini, som) => { const i0 = round(ini*TAXA); for (let i = 0; i < som.length && i0+i < out.length; i++) out[i0+i] += som[i]; };
  const tom = (f, dur, vol, w) => gerar(dur, (t) => onda(w, f, t)*vol*janela(t, dur, .02, dur*.5));
  acordes.forEach((ac, c) => {
    for (const n of ac) por(c*comp, tom(nota(n), comp, .07, tipo === 'serra' ? 'serra' : 'seno'));
    for (let k = 0; k < 4; k++) por(c*comp+k*b, tom(nota(ac[0]-24), b*.9, .24, 'triangulo'));
    melodia.forEach((m, k) => { if (m >= 0) por(c*comp+k*b/2, tom(nota(ac[m % ac.length]+12), b*.6, tipo === 'quadrada' || tipo === 'serra' ? .09 : .16, tipo)); });
    if (bateria) for (let k = 0; k < 4; k++) { por(c*comp+k*b, gerar(.16, (t) => sin(2*PI*(95*t-200*t*t))*exp(-t*22)*.45)); por(c*comp+k*b+b/2, gerar(.05, (t, r) => r()*exp(-t*90)*.14, k+3)); }
  });
  return out;
}
export const SONS = Object.keys(BIB);
export const NOMES_MUSICAS = Object.keys(MUSICAS);
// Sons automáticos tirados do movimento: passos, pulos, pousos, socos e palmas.
export function automaticos(anim, total) {
  const out = []; let fase = null, alto = false, golpe = null;
  for (let t = 0; t < total; t += 1/60) {
    const E = anim(t), p = floor(E.fase/PI + .5);
    if (E.andar > .5 && fase !== null && p !== fase && E.py < .5) out.push({ nome: 'passo', inicio: t, volume: E.correr > .5 ? .5 : .35 });
    fase = p;
    const ar = E.pulo > .35 && E.voar < .1 && E.dancar < .1 && E.rir < .1;
    if (ar !== alto) { out.push({ nome: ar ? 'pulo' : 'pouso', inicio: t, volume: .5 }); alto = ar; }
    const g = E.lutar > .5 ? floor(t*9/PI + .5) : E.chutar > .5 ? floor(t*6/(2*PI) + .75) : null;
    if (g !== null && golpe !== null && g !== golpe) out.push({ nome: E.lutar > .5 ? 'soco' : 'whoosh', inicio: t, volume: .45 });
    golpe = g;
  }
  return out;
}
// Mistura tudo numa trilha só. sons: [{nome, inicio, volume, duracao, repetir}]
export function mixar(sons, total, falas = []) {
  const out = new Float32Array(round(total*TAXA)), cache = {};
  for (const s of sons) {
    const eMusica = !!MUSICAS[s.nome];
    if (!eMusica && !BIB[s.nome]) continue;
    const pedido = Number.isFinite(s.duracao) ? max(.05, min(300, s.duracao)) : null;
    const chave = eMusica ? s.nome : s.nome + ':' + (pedido && pedido <= 8 ? pedido : '');
    const base = cache[chave] ||= eMusica ? musica(MUSICAS[s.nome]) : BIB[s.nome][1](pedido && pedido <= 8 ? pedido : BIB[s.nome][0]);
    const ini = max(0, +s.inicio || 0), dur = pedido ?? (eMusica || s.repetir ? total - ini : base.length/TAXA);
    const i0 = round(ini*TAXA), n = min(out.length - i0, round(dur*TAXA));
    const vol = max(0, min(2, Number.isFinite(s.volume) ? s.volume : eMusica ? .5 : .8));
    for (let i = 0; i < n; i++) {
      let v = base[i % base.length]*vol;
      if (eMusica) {
        const t = ini + i/TAXA;
        v *= min(1, i/TAXA/1.2, (n-i)/TAXA/1.5);
        // A música abaixa enquanto alguém fala.
        if (falas.length) { let k = 1; for (const f of falas) { const dist = max(f.inicio - t, t - (f.inicio+f.dur), 0); if (dist < .4) k = min(k, .3 + .7*dist/.4); } v *= k; }
      }
      out[i0+i] += v;
    }
  }
  return out;
}
export function wav(amostras) {
  const b = new ArrayBuffer(44 + amostras.length*2), v = new DataView(b);
  const txt = (o, s) => [...s].forEach((c, i) => v.setUint8(o+i, c.charCodeAt(0)));
  txt(0,'RIFF'); v.setUint32(4, 36+amostras.length*2, true); txt(8,'WAVEfmt '); v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true);
  v.setUint32(24,TAXA,true); v.setUint32(28,TAXA*2,true); v.setUint16(32,2,true); v.setUint16(34,16,true); txt(36,'data'); v.setUint32(40, amostras.length*2, true);
  for (let i = 0; i < amostras.length; i++) { const x = amostras[i]; v.setInt16(44+i*2, (abs(x) < .8 ? x : Math.sign(x)*(.8 + .2*Math.tanh((abs(x)-.8)/.2)))*32000, true); }
  return new Uint8Array(b);
}
