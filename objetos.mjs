// Objetos prontos. Cada um é desenhado em volta de (0,0,0), com a base no chão.
const p = (forma, cor, posicao, tamanho, extra) => ({ forma, cor, posicao, tamanho, ...extra });
const rot = (x, y, z) => ({ rotacao: [x,y,z] });
const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const rodas = (xs, z, r) => xs.flatMap((x) => [-z, z].flatMap((dz) => [p('cilindro','#20222a',[x,r,dz],[r*2,.4,r*2],rot(90,0,0)), p('cilindro','#c9ced8',[x,r,dz*1.13],[r,.1,r],rot(90,0,0))]));
export const OBJETOS = {
  arvore: (c) => [p('cilindro','#7a5232',[0,1.2,0],[.5,2.4,.5]), ...[0,1,2].map((i) => p('esfera',c||['#2f7d4a','#3c955a','#4caf6a'][i],[0,2.7+i*.75,0],[2.5-i*.55,1.7,2.5-i*.55]))],
  pinheiro: (c) => [p('cilindro','#6b472b',[0,.7,0],[.45,1.4,.45]), ...[0,1,2].map((i) => p('cone',c||'#256b45',[0,2+i*.9,0],[2.6-i*.6,1.7,2.6-i*.6]))],
  palmeira: (c) => [p('cilindro','#8a6239',[0,2.5,0],[.4,5,.4]), ...[0,1,2,3,4,5].map((a) => p('esfera',c||'#2f8f4e',[Math.cos(a)*1.1,5.1,Math.sin(a)*1.1],[2.3,.25,.7],rot(0,-a*57.3,0)))],
  arbusto: (c) => [[0,.6,0,1.4],[-.7,.45,.2,1],[.7,.45,.1,1]].map(([x,y,z,s]) => p('esfera',c||'#3c955a',[x,y,z],[s,s,s])),
  flor: (c) => [p('cilindro','#2f8f4e',[0,.35,0],[.08,.7,.08]), p('estrela',c||'#ff6b8a',[0,.8,0],[.55,.55,.1],{pontas:6}), p('esfera','#ffd23f',[0,.8,.06],[.18,.18,.12])],
  pedra: (c) => [p('icosaedro',c||'#8b8f96',[0,.45,0],[1.6,1,1.3],rot(0,25,8))],
  montanha: (c) => [p('cone',c||'#6f7d8c',[0,4,0],[11,8,6],{lados:9,liso:false}), p('cone','#ffffff',[0,6.75,0],[3.5,2.55,1.95],{lados:9,liso:false})],
  nuvem: (c) => [-.9,0,.9].map((d,i) => p('esfera',c||'#ffffff',[d,i===1?.3:0,0],[1.6,1,.9],{flutuar:.12})),
  sol: (c) => [p('esfera',c||'#ffd23f',[0,0,0],[2,2,2],{material:'luz'}), p('estrela',c||'#ffb020',[0,0,-.3],[3.6,3.6,.1],{pontas:12,material:'luz',girar:[0,0,12]})],
  lua: (c) => [p('lua',c||'#f4f0d0',[0,0,0],[2,2,.3],{material:'luz'})],
  casa: (c) => [p('caixa',c||'#ffe2b8',[0,1.5,0],[3.6,3,3]), p('piramide','#c9413a',[0,4,0],[4.4,2,3.8]), p('caixa','#7a4b32',[0,.9,1.52],[.8,1.8,.1]), ...[-1.15,1.15].map((x) => p('caixa','#8fd0ff',[x,1.8,1.52],[.8,.8,.08],{material:'brilhante'})), p('esfera','#ffd23f',[.25,.9,1.6],[.12,.12,.12])],
  predio: (c) => [p('caixa',c||'#7d8fb3',[0,4,0],[3,8,2.4]), ...[1.2,2.6,4,5.4,6.8].flatMap((y) => [-.75,0,.75].map((x) => p('caixa','#ffe9a3',[x,y,1.22],[.45,.75,.06],{material:'luz'})))],
  carro: (c) => [p('caixa_arredondada',c||'#e8413a',[0,1,0],[4,1,2],{material:'brilhante',espessura:.2}), p('caixa_arredondada',c||'#e8413a',[-.3,1.75,0],[2.2,1,1.8],{material:'brilhante',espessura:.3}), p('caixa','#a9dcff',[-.3,1.85,0],[1.7,.55,1.86],{material:'brilhante'}), ...rodas([-1.3,1.3],1,.5), ...[-.65,.65].map((z) => p('esfera','#fff3b0',[2,1.05,z],[.2,.3,.3],{material:'luz'}))],
  onibus: (c) => [p('caixa_arredondada',c||'#ffb020',[0,2,0],[6.5,2.8,2.4],{espessura:.1}), ...[-2.3,-1,.3,1.6].map((x) => p('caixa','#a9dcff',[x,2.5,0],[1,1,2.46],{material:'brilhante'})), ...rodas([-2.2,2.2],1.2,.6)],
  foguete: (c) => [p('cilindro','#e8ebf2',[0,3,0],[1.6,3.6,1.6],{material:'metal'}), p('cone',c||'#e8413a',[0,5.7,0],[1.6,1.8,1.6]), p('esfera','#7fd0ff',[0,3.8,.75],[.7,.7,.2],{material:'brilhante'}), ...[0,120,240].map((a) => p('cunha',c||'#e8413a',[Math.sin(a*Math.PI/180)*1,1.5,Math.cos(a*Math.PI/180)*1],[1,1.6,.2],rot(0,a-90,0))), p('cone','#ffb020',[0,.7,0],[1,1.2,1],{rotacao:[180,0,0],material:'luz'})],
  nave: (c) => [p('esfera',c||'#9aa3b5',[0,0,0],[4,1,4],{material:'metal'}), p('meia_esfera','#7fe0ff',[0,.75,0],[1.8,.9,1.8],{material:'brilhante',opacidade:.7}), ...[0,60,120,180,240,300].map((a) => p('esfera','#ffe34d',[Math.cos(a/57.3)*1.8,-.05,Math.sin(a/57.3)*1.8],[.3,.3,.3],{material:'luz'}))],
  mesa: (c) => [p('caixa',c||'#8a5a36',[0,2,0],[3,.2,1.8]), ...[-1.3,1.3].flatMap((x) => [-.7,.7].map((z) => p('caixa',c||'#8a5a36',[x,.95,z],[.2,1.9,.2])))],
  cadeira: (c) => [p('caixa',c||'#9b6b3f',[0,1.3,0],[1.3,.2,1.3]), p('caixa',c||'#9b6b3f',[0,2.2,-.55],[1.3,1.6,.2]), ...[-.5,.5].flatMap((x) => [-.5,.5].map((z) => p('caixa','#5b3d26',[x,.6,z],[.16,1.2,.16])))],
  cama: (c) => [p('caixa',c||'#5b7bd5',[0,.7,0],[3,1,4.5]), p('caixa_arredondada','#ffffff',[0,1.4,-1.5],[2.4,.45,1],{espessura:.4}), p('caixa','#8a5a36',[0,1.3,-2.35],[3.1,2.4,.2])],
  banco: (c) => [p('caixa',c||'#9b6b3f',[0,.8,0],[2.6,.2,.8]), p('caixa',c||'#9b6b3f',[0,1.5,-.4],[2.6,.7,.15]), ...[-1.1,1.1].map((x) => p('caixa','#333844',[x,.4,0],[.15,.8,.7]))],
  poste: (c) => [p('cilindro','#333844',[0,2.2,0],[.2,4.4,.2],{material:'metal'}), p('esfera',c||'#fff0b0',[0,4.6,0],[.7,.7,.7],{material:'luz'})],
  cerca: (c) => [p('caixa',c||'#f2f2f2',[0,.7,0],[4,.18,.1]), p('caixa',c||'#f2f2f2',[0,1.2,0],[4,.18,.1]), ...[-1.8,-1.08,-.36,.36,1.08,1.8].map((x) => p('caixa',c||'#f2f2f2',[x,.8,.05],[.25,1.6,.1]))],
  fonte: (c) => [p('cilindro',c||'#c9ced8',[0,.4,0],[4,.8,4],{lados:24}), p('disco','#5fc3e8',[0,.82,0],[3.5,.08,3.5],{material:'brilhante'}), p('cilindro',c||'#c9ced8',[0,1.6,0],[.5,1.6,.5]), p('gota','#5fc3e8',[0,2.8,0],[.8,1,.8],{material:'brilhante',opacidade:.75,flutuar:.15})],
  caixote: (c) => [p('caixa',c||'#b58050',[0,.75,0],[1.5,1.5,1.5]), p('caixa','#7a5232',[0,.75,.76],[1.9,.2,.05],rot(0,0,45))],
  bau: (c) => [p('caixa',c||'#8a5a36',[0,.6,0],[2,1.2,1.2]), p('cilindro',c||'#8a5a36',[0,1.2,0],[1.2,2,1.2],rot(0,0,90)), p('caixa','#ffc933',[0,1,.62],[.3,.4,.1],{material:'metal'}), ...[-.7,.7].map((x) => p('caixa','#ffc933',[x,.7,0],[.15,1.45,1.25],{material:'metal'}))],
  livro: (c) => [p('caixa',c||'#c9413a',[0,.2,0],[1.4,.4,1]), p('caixa','#fffaf0',[.05,.2,.02],[1.36,.28,1])],
  bola: (c) => [p('esfera',c||'#e8584a',[0,.6,0],[1.2,1.2,1.2],{material:'brilhante'})],
  moeda: (c) => [p('disco',c||'#ffc933',[0,1.5,0],[1.2,.18,1.2],{rotacao:[90,0,0],material:'metal',girar:[0,120,0],flutuar:.2})],
  cristal_magico: (c) => [p('cristal',c||'#8f6bff',[0,2,0],[1,2.4,1],{material:'brilhante',opacidade:.85,girar:[0,45,0],flutuar:.25})],
  portal: (c) => [p('rosca',c||'#8f6bff',[0,3.5,0],[6,6,6],{rotacao:[90,0,0],material:'luz',espessura:.05}), p('disco','#38d5ff',[0,3.5,0],[5.3,.05,5.3],{rotacao:[90,0,0],material:'luz',opacidade:.4})],
  fogueira: (c) => [0,60,120].map((a) => p('cilindro',c||'#7a4b32',[0,.25,0],[.3,2,.3],rot(0,a,90))).concat([p('cone','#ff8c1a',[0,.9,0],[1,1.4,1],{material:'luz'}), p('cone','#ffe34d',[0,.75,.15],[.55,.9,.55],{material:'luz'})]),
  robo: (c) => [p('caixa_arredondada',c||'#9aa3b5',[0,2.2,0],[2,2.2,1.4],{material:'metal'}), p('caixa_arredondada',c||'#9aa3b5',[0,4,0],[1.6,1.2,1.3],{material:'metal'}), ...[-.35,.35].map((x) => p('esfera','#38f0ff',[x,4.1,.68],[.35,.35,.15],{material:'luz'})), p('cilindro','#555c6e',[0,4.85,0],[.08,.6,.08]), p('esfera','#ff5050',[0,5.2,0],[.25,.25,.25],{material:'luz'}), ...[-1.3,1.3].map((x) => p('capsula','#555c6e',[x,2.3,0],[.45,1.8,.45],{material:'metal'})), ...[-.5,.5].map((x) => p('capsula','#555c6e',[x,.65,0],[.6,1.3,.6],{material:'metal'}))],
  cachorro: (c) => [p('capsula',c||'#c58a4a',[0,1.2,0],[1,2.2,1],rot(90,0,0)), p('esfera',c||'#c58a4a',[0,2,1.15],[1.2,1.1,1.1]), p('esfera','#f0d2a8',[0,1.8,1.65],[.6,.45,.6]), p('esfera','#20222a',[0,1.9,1.95],[.2,.16,.15]), ...[-.25,.25].map((x) => p('esfera','#20222a',[x,2.2,1.67],[.15,.17,.1])), ...[-.55,.55].map((x) => p('esfera','#8a5a2b',[x,2.1,1.05],[.3,.8,.4])), ...[-.35,.35].flatMap((x) => [-.7,.7].map((z) => p('cilindro',c||'#c58a4a',[x,.4,z],[.28,.8,.28]))), p('capsula',c||'#c58a4a',[0,1.75,-1.25],[.22,.9,.22],rot(-45,0,0))],
  gato: (c) => [p('capsula',c||'#e08a3c',[0,.95,0],[.8,1.7,.8],rot(90,0,0)), p('esfera',c||'#e08a3c',[0,1.7,.85],[1,.9,.85]), ...[-.3,.3].flatMap((x) => [p('cone',c||'#e08a3c',[x,2.25,.85],[.35,.45,.25]), p('esfera','#2f8f4e',[x*.7,1.8,1.26],[.16,.2,.08])]), p('esfera','#ff8fa0',[0,1.6,1.28],[.14,.1,.08]), ...[-.28,.28].flatMap((x) => [-.5,.5].map((z) => p('cilindro',c||'#e08a3c',[x,.3,z],[.22,.6,.22]))), p('capsula',c||'#e08a3c',[0,1.6,-.95],[.18,1.2,.18],rot(-25,0,0))],
};
export function objeto({ tipo, posicao, escala, virar, cor, set }) {
  const fazer = Object.hasOwn(OBJETOS, tipo) && OBJETOS[tipo];
  if (!fazer) return null;
  const s = Number.isFinite(escala) ? Math.max(.1, Math.min(8, escala)) : 1, a = (Number.isFinite(virar) ? virar : 0)*Math.PI/180;
  const [x0, y0, z0] = [0,1,2].map((i) => Number.isFinite(+posicao?.[i]) ? +posicao[i] : 0);
  return fazer(hex(cor)).map((q) => {
    const [x,y,z] = q.posicao.map((v) => v*s);
    const r = q.rotacao || [0,0,0];
    return { ...q, tamanho: q.tamanho.map((v) => v*s), ...(set && { set }),
      // Cenário é desenhado 11 unidades ao fundo; aqui a posição informada é a do mundo.
      posicao: [x+x0, y+y0, z+z0+11],
      rotacao: r, ...(a && { giro_objeto: [virar, x0, z0+11] }), ...(q.flutuar && { flutuar: q.flutuar*s }) };
  });
}
// Temas novos, montados com os objetos.
// Só define a cor do chão (infinito) do tema.
const chao = (cor) => p('caixa', cor, [0,0,0], [0,0,0], { solo: true });
const o = (tipo, x, z, extra = {}) => objeto({ tipo, posicao: [x, extra.y || 0, z-11], ...extra });
// Rua com comércios dos dois lados, seguindo para o fundo (z de +8 a -45).
function rua() {
  const L = [chao('#6b6560')], q = (forma, cor, x, y, z, tam, extra) => L.push(p(forma, cor, [x, y, z+11], tam, extra));
  for (const s of [-1,1]) {
    q('caixa', '#b9b2a6', s*9.5, .06, -18, [4,.12,58]);
    q('caixa', '#f2c230', s*.25, .03, -18, [.18,.04,58]);
    const nomes = ['MERCADINHO','PADARIA','FARMÁCIA','OFICINA','LANCHES','BAZAR'], cores = ['#e9b44c','#c8697a','#7fa8c9','#9b6fa8','#8fbf6a','#e08a5a'];
    for (let i = 0; i < 6; i++) {
      const z = 2 - i*8, k = (i*2 + (s > 0 ? 1 : 0))%6, h = 8 + (i*3 + (s > 0 ? 2 : 0))%5, face = s*11.4;
      q('caixa', cores[k], s*14, h/2, z, [5,h,7.6]);
      q('caixa', '#d9822b', face, 4.3, z, [.2,1.1,6.6]);
      q('texto', '#ffffff', face - s*.2, 4.3, z, [5.4,.7,.05], { texto: nomes[(k+i)%6], rotacao: [0,-s*90,0] });
      q('caixa', '#3b2a22', face, 1.8, z, [.15,3.6,5]);
      for (const dz of [-2,2]) q('caixa', '#3f6f96', face, h-1.8, z+dz, [.15,1.6,1.5]);
    }
    for (const z of [-2,-18,-34]) { q('cilindro', '#8d8a85', s*8, 6, z, [.4,12,.4]); q('cilindro', '#1c1c28', s*8, 11.4, -18, [.07,56,.07], { rotacao: [90,0,0] }); }
    for (const z of [-10,-27]) { q('cilindro', '#7a5232', s*9.5, 1.5, z, [.5,3,.5]); q('esfera', '#3f9b4a', s*9.5, 4, z, [3,3,3]); }
  }
  for (let i = 0; i < 14; i++) q('caixa', '#f4f4f4', 4, .03, 6-i*4, [.18,.04,2]);
  for (const [x,y,z] of [[-12,22,-45],[10,26,-50]]) for (const d of [-3,0,3]) q('esfera', '#ffffff', x+d, y, z, [5,2.4,2], { material: 'luz' });
  return L;
}
// Corredor de escola com armários, murais e enfeites.
function corredor() {
  const L = [chao('#c9c4ba')], q = (forma, cor, x, y, z, tam, extra) => L.push(p(forma, cor, [x, y, z+11], tam, extra));
  for (const s of [-1,1]) {
    q('caixa', '#e8dfc8', s*9, 5.5, -16, [.4,11,48]);
    for (let i = 0; i < 26; i++) { const z = 6 - i*1.45; if (i%9 < 6) { q('caixa', '#2f5aa8', s*8.6, 2.6, z, [.5,5.2,1.32]); q('caixa', '#1c2c55', s*8.3, 4, z, [.1,.12,.7]); } }
    ['PROVA 3B','CANTINA','FEIRA','GRÊMIO','SALA 7'].forEach((t, i) => { const z = 3 - i*8.5; q('caixa', ['#fff6d6','#ffd6e7','#d9f2d0'][i%3], s*8.75, 7, z, [.1,1.8,4]); q('texto', '#2b2b35', s*8.65, 7, z, [3.2,.65,.04], { texto: t, rotacao: [0,-s*90,0] }); });
  }
  q('caixa', '#e8dfc8', 0, 5.5, -40, [18,11,.4]); q('caixa', '#6b472b', 0, 3.5, -39.7, [4,7,.2]);
  for (let i = 0; i < 9; i++) { const z = 2 - i*4.5; q('caixa', '#2f7d4a', 0, 10.5, z, [18,.3,.3]); for (let j = 0; j < 11; j++) q('esfera', ['#e8413a','#ffc933','#4aa8ff','#ffffff'][(i+j)%4], -7.5+j*1.5, 10.1, z, [.45,.55,.45], { material: 'luz' }); }
  return L;
}
export const TEMAS_NOVOS = {
  rua, corredor_escolar: corredor,
  deserto: () => [chao('#e3bd73'), ...o('montanha',-9,-16,{cor:'#c98f55'}), ...o('montanha',9,-18,{cor:'#b87c4a',escala:1.2}), ...o('sol',6,-14,{y:11}), ...[[-6,-4],[6.5,-2]].flatMap(([x,z]) => [p('capsula','#3c8a4a',[x,1.8,z],[.9,3.6,.9]), p('capsula','#3c8a4a',[x+.8,2.2,z],[.45,1.6,.45]), p('capsula','#3c8a4a',[x+.45,1.7,z],[.45,1.1,.45],rot(0,0,90))]), ...o('pedra',-3,-5), ...o('pedra',4,-6,{escala:1.5})],
  neve: () => [chao('#eef4ff'), ...o('montanha',-8,-16,{cor:'#8fa3bd'}), ...o('montanha',8,-18,{cor:'#7d92ad',escala:1.3}), ...[[-6,-4],[-3.5,-7],[5.5,-5],[7.5,-1],[3,-8]].flatMap(([x,z]) => o('pinheiro',x,z)), ...[.8,2,3].flatMap((y,i) => [p('esfera','#ffffff',[4,y,-2],[1.8-i*.45,1.7-i*.45,1.8-i*.45])]), p('cone','#ff8c1a',[4,3,-1.45],[.2,.6,.2],rot(90,0,0))],
  espaco: () => [p('esfera','#3b6fd8',[-7,10,-12],[5,5,5]), p('rosca','#e8b76a',[7,8,-10],[5.5,5.5,5.5],{rotacao:[20,0,25],espessura:.06}), p('esfera','#d98a4e',[7,8,-10],[2.8,2.8,2.8]), chao('#6d6f80'), ...[[-5,-3,1],[5,-5,1.6],[-2,-7,.8],[6,1,.6]].flatMap(([x,z,s]) => [p('rosca','#55576a',[x,.08,z],[2*s,1.2*s,2*s])]), ...o('foguete',-6,-6)],
  escola: () => [p('caixa','#f2e3c4',[0,4,-6],[18,8,.3]), p('caixa','#2f6b4f',[0,4.6,-5.8],[8,3.4,.1]), p('caixa','#9b6b3f',[0,2.85,-5.7],[8.2,.2,.3]), p('texto','#ffffff',[0,5.2,-5.7],[5,.8,.05],{texto:'ABC 123'}), ...[-5,5].flatMap((x) => [...o('mesa',x,-2,{escala:.8}), ...o('cadeira',x,-3.2,{escala:.8})]), ...o('livro',-5,-2,{y:1.7,escala:.8})],
  castelo: () => [chao('#5a9a5f',-4), p('caixa','#b9bfca',[0,3,-9],[10,6,2]), ...[-6,6].flatMap((x) => [p('cilindro','#c9ced8',[x,4,-9],[3,8,3]), p('cone','#7a3b8f',[x,9.5,-9],[3.8,3,3.8]), p('caixa','#c9413a',[x+.5,11.6,-9],[1,.6,.08])]), ...[-4,-2,0,2,4].map((x) => p('caixa','#b9bfca',[x,6.4,-9],[1,.8,2])), p('caixa','#6b472b',[0,1.6,-7.95],[2.4,3.2,.1]), p('meia_esfera','#6b472b',[0,3.75,-7.95],[2.4,1.1,.1]), ...o('pinheiro',-9,-5), ...o('pinheiro',9,-5)],
  fundo_do_mar: () => [chao('#c8a96a'), ...[[-6,-4,'#2f9e6b'],[-4,-7,'#3cb878'],[5,-5,'#2f9e6b'],[7,-2,'#3cb878']].flatMap(([x,z,c]) => [0,1,2,3].map((i) => p('capsula',c,[x+Math.sin(i*1.7)*.35,.6+i*.9,z],[.45,1.2,.45],{flutuar:.08}))), ...[[-3,-5,'#ff6b8a'],[3.5,-6,'#ff8c42']].flatMap(([x,z,c]) => [p('tubo',c,[x,.8,z],[1,1.6,1]), p('esfera',c,[x+.9,.4,z],[1,.8,1])]), ...[[-4,4,'#ffc933'],[4,6,'#ff6b57'],[1,3,'#8f6bff']].flatMap(([x,y,c]) => [p('esfera',c,[x,y,-4],[1.3,.8,.5],{flutuar:.3}), p('cunha',c,[x-.8,y,-4],[.6,.8,.15],{rotacao:[0,0,-45],flutuar:.3})]), ...o('bau',5,-3)],
  estadio: () => [chao('#3f9b4a',-4), p('caixa','#ffffff',[0,.06,-3],[18,.02,.2]), p('rosca','#ffffff',[0,.07,-1],[6,.2,6],{espessura:.02}), ...[0,1,2,3].flatMap((i) => [p('caixa','#7a8494',[0,1+i*1.3,-9-i*1.2],[20,.5,1.2]), ...[...Array(17)].map((_, j) => p('esfera',['#e8413a','#ffb020','#4aa8ff','#ffffff'][(i*3+j)%4],[-9+j*1.12,1.7+i*1.3,-9-i*1.2],[.7,.9,.7],{flutuar:.12}))]), ...[-7,7].flatMap((x) => [p('cilindro','#ffffff',[x,2,-5],[.2,4,.2]), p('cilindro','#ffffff',[x-Math.sign(x)*2,4,-5],[.2,4,.2],rot(0,0,90))])],
};
