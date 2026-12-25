const p = (forma, cor, posicao, tamanho, parte, rotacao) => ({ forma, cor, posicao, tamanho, ...(parte && { parte }), ...(rotacao && { rotacao }) });
const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
export function personagem(o = {}) {
  const pele = hex(o.cor_pele,'#e8b08a'), cab = hex(o.cor_cabelo,'#3b2418'), cam = hex(o.cor_camisa,'#2f6fdb'), cal = hex(o.cor_calca,'#2b3350'), sap = hex(o.cor_sapato,'#d9483b');
  const L = [], add = (...a) => L.push(p(...a));
  for (const [s, n] of [[-1,'e'],[1,'d']]) {
    const perna = 'perna_'+n, braco = 'braco_'+n;
    add('cilindro',cal,[s*.45,2.2,0],[.7,1.4,.7],perna); add('esfera',cal,[s*.45,1.5,0],[.66,.66,.66],perna);
    add('cilindro',cal,[s*.45,.95,0],[.58,1.1,.58],perna); add('esfera',sap,[s*.45,.3,.22],[.75,.55,1.15],perna);
    add('caixa','#f2f2f2',[s*.45,.08,.22],[.72,.16,1.1],perna);
    add('esfera',cam,[s*1,4.6,0],[.65,.65,.65],braco); add('cilindro',cam,[s*1.12,4.05,0],[.48,1.1,.48],braco);
    add('cilindro',pele,[s*1.18,3.05,0],[.34,1,.34],braco); add('esfera',pele,[s*1.2,2.45,0],[.46,.5,.34],braco);
    for (let i = 0; i < 3; i++) add('cilindro',pele,[s*1.2+(i-1)*.13,2.17,0],[.11,.3,.12],braco);
    add('cilindro',pele,[s*.96,2.4,.08],[.12,.28,.12],braco,[0,0,-s*35]);
    add('esfera',pele,[s*.9,5.9,0],[.24,.42,.24],'cabeca');
    add('esfera','#ffffff',[s*.32,6.05,.8],[.34,.34,.16],'cabeca'); add('esfera','#1c1c28',[s*.32,6.04,.9],[.17,.19,.08],'cabeca');
    const inc = { bravo: s*18, triste: -s*18 }[o.expressao] || 0;
    add('caixa',cab,[s*.32,o.expressao === 'surpreso' ? 6.4 : 6.3,.86],[.38,.08,.08],'cabeca',[0,0,inc]);
  }
  add('cilindro',cam,[0,3.9,0],[1.75,1.7,1.05],'corpo'); add('esfera',cam,[0,4.65,0],[1.85,.75,1.08],'corpo');
  add('cilindro','#1c1c28',[0,3.05,0],[1.72,.22,1.04],'corpo'); add('esfera',cal,[0,2.9,0],[1.65,.65,1],'corpo');
  add('cilindro',pele,[0,5.05,0],[.5,.4,.5],'corpo');
  add('esfera',pele,[0,5.9,0],[1.8,1.85,1.7],'cabeca'); add('esfera',pele,[0,5.8,.86],[.2,.26,.2],'cabeca');
  if (o.expressao === 'surpreso') add('esfera','#7a2a2a',[0,5.4,.79],[.3,.34,.1],'cabeca');
  else for (let i = -2; i <= 2; i++) {
    const c = o.expressao === 'triste' ? -.03 : o.expressao === 'bravo' ? 0 : .035;
    add('esfera','#7a2a2a',[i*.11,5.4+c*i*i,.8-.012*i*i],[.14,.09,.08],'cabeca');
  }
  const estilo = o.cabelo || 'curto';
  if (estilo !== 'careca' && estilo !== 'moicano') { add('esfera',cab,[0,6.45,-.12],[1.95,1.15,1.85],'cabeca'); add('esfera',cab,[0,6,-.38],[1.85,1.5,1.2],'cabeca'); }
  if (estilo === 'longo') add('esfera',cab,[0,5.1,-.68],[1.7,2,.6],'corpo');
  if (estilo === 'moicano') for (let i = -3; i <= 3; i++) add('cone',cab,[0,6.9-.035*i*i,i*.2],[.3,.6,.3],'cabeca');
  const ac = o.acessorios || [];
  if (ac.includes('oculos')) { for (const s of [-1,1]) for (const y of [-.22,.22]) add('caixa','#111111',[s*.32,6.05+y,.98],[.5,.06,.05],'cabeca'); add('caixa','#111111',[0,6.1,.98],[.16,.06,.05],'cabeca'); }
  if (ac.includes('chapeu')) { add('cilindro','#c9413a',[0,6.72,0],[2.3,.12,2.3],'cabeca'); add('cilindro','#c9413a',[0,7.05,0],[1.4,.6,1.4],'cabeca'); }
  if (ac.includes('mochila')) add('esfera','#e0932f',[0,3.95,-.72],[1.4,1.7,.75],'corpo');
  return L;
}
export function cenario(tema = 'praca') {
  const L = [], add = (...a) => L.push(p(...a));
  const arvore = (x, z, h) => { add('cilindro','#7a5232',[x,h/2,z],[.45,h,.45]); ['#2f7d4a','#3c955a','#4caf6a'].forEach((c,i) => add(tema === 'floresta' ? 'cone' : 'esfera',c,[x,h+.3+i*.75,z],[2.4-i*.55,1.7,2.4-i*.55])); };
  const nuvens = () => [[-6,9,-5],[1,10,-6],[6.5,8.5,-4]].forEach(([x,y,z]) => [-.8,0,.8].forEach((d,i) => add('esfera','#ffffff',[x+d,y+(i===1?.3:0),z],[1.5,.9,.8])));
  if (tema === 'quarto') {
    add('caixa','#e9d8c0',[0,4,-6],[16,8,.3]); add('caixa','#8fd0ff',[2.5,5,-5.8],[3,2.5,.1]); add('caixa','#ffffff',[2.5,5,-5.7],[.15,2.5,.1]);
    add('caixa','#5b7bd5',[-4.5,.7,-3],[3,1,4.5]); add('caixa','#ffffff',[-4.5,1.4,-4.5],[2.4,.4,1]);
    add('caixa','#8a5a36',[5,1.6,-4],[3,.2,1.6]); for (const x of [3.7,6.3]) add('caixa','#8a5a36',[x,.8,-4],[.2,1.6,1.4]);
    add('cone','#ffc933',[5.6,2.9,-4],[1.2,.9,1.2]); add('cilindro','#444444',[5.6,2.1,-4],[.15,.9,.15]);
  } else if (tema === 'cidade') {
    ['#c96f5b','#7d8fb3','#d9b76e','#6fa39a','#a37bb0'].forEach((c, i) => { const x = (i-2)*3.3, h = 5+(i*3)%5;
      add('caixa',c,[x,h/2,-5],[2.9,h,2]); for (let y = 1.2; y < h-.5; y += 1.4) for (const d of [-.7,.7]) add('caixa','#ffe9a3',[x+d,y,-3.95],[.7,.8,.1]); });
    for (const x of [-5,5]) { add('cilindro','#333844',[x,2,1],[.18,4,.18]); add('esfera','#fff0b0',[x,4.1,1],[.6,.6,.6]); }
  } else if (tema === 'praia') {
    add('caixa','#e8d29a',[0,.02,0],[15,.04,14]); add('caixa','#2a93c9',[0,.08,-6],[16,.08,5]);
    for (const x of [-5,5]) { add('cilindro','#8a6239',[x,2.5,-1],[.4,5,.4]); for (let a = 0; a < 6; a++) add('esfera','#2f8f4e',[x+Math.cos(a)*1.1,5.1,-1+Math.sin(a)*1.1],[2.3,.25,.7],null,[0,-a*57.3,0]); }
    add('esfera','#e8584a',[3.5,.5,2],[1,1,1]); nuvens();
  } else if (tema === 'floresta') {
    for (let i = 0; i < 12; i++) arvore((i%6-2.5)*2.6+(i>5?1.2:0), i>5?-2.5:-5.5, 1.6+(i*7)%3*.5);
    for (const [x,z] of [[-4.5,1],[4,2],[5.5,-.5]]) add('esfera','#8b8f96',[x,.4,z],[1.4,.8,1.1]); nuvens();
  } else {
    arvore(-5.5,-3,2.2); arvore(5.5,-3,2.2); nuvens();
    add('cilindro','#c9ced8',[0,.4,-4],[4,.8,4]); add('cilindro','#5fc3e8',[0,.82,-4],[3.5,.1,3.5]); add('cilindro','#c9ced8',[0,1.6,-4],[.5,1.6,.5]); add('esfera','#5fc3e8',[0,2.6,-4],[1,.7,1]);
    for (const x of [-4.5,4.5]) { add('caixa','#9b6b3f',[x,.8,1],[2.4,.2,.8]); add('caixa','#9b6b3f',[x,1.4,.65],[2.4,.7,.15]); for (const d of [-1,1]) add('caixa','#333844',[x+d,.4,1],[.15,.8,.7]); }
    for (let i = 0; i < 10; i++) add('esfera',['#ff6b8a','#ffd23f','#ffffff'][i%3],[(i<5?-6:3)+(i%5)*.7,.25,3],[.35,.35,.35]);
  }
  return L;
}
export function inspecionar(cena, corrigir) {
  let pecas = cena.pecas; const problemas = [];
  const partes = new Set(pecas.map((x) => x.parte).filter(Boolean));
  const falta = ['corpo','cabeca','braco_e','braco_d','perna_e','perna_d'].filter((n) => !partes.has(n));
  if (falta.length) problemas.push(`Sem peças em: ${falta.join(', ')} (não corrigível automaticamente).`);
  const base = (x) => (x.posicao?.[1] || 0) - Math.abs(x.tamanho?.[1] ?? 1)/2;
  const chao = Math.min(...pecas.filter((x) => x.parte).map(base));
  if (Number.isFinite(chao) && Math.abs(chao) > .3) { problemas.push(`Personagem ${chao > 0 ? 'flutuando' : 'abaixo do chão'} (${chao.toFixed(2)}).`);
    if (corrigir) pecas = pecas.map((x) => x.parte ? { ...x, posicao: [x.posicao[0], x.posicao[1]-chao, x.posicao[2]] } : x); }
  if (pecas.length > 400) problemas.push('Mais de 400 peças: o MP4 ignora o excedente.');
  const total = (cena.roteiro || []).reduce((n, c) => n + +c.segundos, 0);
  if (total > 25) problemas.push(`Roteiro com ${total}s; o limite é 25s.`);
  return { pecas, problemas };
}
