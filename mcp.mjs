import { getStore } from '@netlify/blobs';
import { randomUUID } from 'node:crypto';
import { preparar, quadro, png, folha, motor, medidas } from '../render.mjs';
import { mercado, personagem, cenario, inspecionar } from '../modelos.mjs';
import { OBJETOS, objeto, TEMAS_NOVOS } from '../objetos.mjs';
import { FORMAS } from '../formas.mjs';
import { ACOES, PLANOS, EFEITOS, CEUS } from '../motor.js';
import { SONS, NOMES_MUSICAS } from '../sons.js';
import { gerarFala, envelope, palavras } from '../voz.mjs';
const LIMITE = 300, MAX_CENAS = 150, MAX_PECAS = 3000;
const cor={type:'string',description:'#rrggbb'};
const txt={type:'string'}, numero={type:'number'}, bool={type:'boolean'};
const visual={cor_pele:cor,cor_cabelo:cor,cor_camisa:cor,cor_calca:cor,cor_sapato:cor,cabelo:{enum:['curto','longo','moicano','careca']},expressao:{enum:['feliz','triste','surpreso','bravo']},acessorios:{type:'array',items:{enum:['oculos','chapeu','mochila']}},bicicleta:{type:'string',description:'#rrggbb: dá uma bicicleta ao personagem; use a ação pedalar com destino'}};
const pers={type:'object',properties:visual};
const TEMAS=['praca','floresta','cidade','quarto','praia',...Object.keys(TEMAS_NOVOS),'briga_mercado'];
const tema={enum:TEMAS};
const vec={type:'array',items:{type:'number'},minItems:3,maxItems:3};
const formato={enum:['vertical','horizontal','quadrado']};
const obj=(properties, required)=>({type:'object',properties,...(required&&{required})});
const peca=obj({
  forma:{enum:FORMAS},cor,posicao:vec,tamanho:vec,rotacao:vec,
  grupo:{type:'string',description:'nome do grupo animado por trilhas; posição em coordenadas do mundo'},
  parte:{enum:['corpo','cabeca','braco_e','braco_d','perna_e','perna_d','corda','fam1','fam2','fam3','fam4','fam1_braco','fam2_braco','fam3_braco','fam4_braco'],description:'obrigatório nas peças de personagem para animar; omita no cenário'},
  cenario:{type:'string',description:'nome do cenário a que a peça pertence (só aparece nas cenas com esse cenario)'},
  boca:{type:'boolean',description:'peça da boca: abre quando há fala'},
  material:{enum:['fosco','brilhante','metal','luz'],description:'luz = brilha no escuro e não projeta sombra'},
  opacidade:{type:'number',description:'0.05 a 1 (vidro, água, fantasma)'},
  girar:{...vec,description:'gira sozinha, graus por segundo'},flutuar:{type:'number',description:'sobe e desce sozinha'},
  lados:{type:'integer',description:'3 a 48: cilindro, cone, esfera, prisma, piramide etc.'},
  topo:{type:'number',description:'tronco: largura do topo, 0 a 1'},espessura:{type:'number',description:'tubo, rosca, arco, mola, caixa_arredondada'},
  angulo:{type:'number',description:'arco: graus'},voltas:{type:'number',description:'mola'},pontas:{type:'integer',description:'estrela, engrenagem'},
  texto:{type:'string',description:'forma texto (letras 3D, até 24); tamanho=[largura total, altura, espessura]'},
  perfil:{type:'array',items:{type:'array',items:numero},description:'forma torno: pontos [raio, y] de baixo para cima, -0.5 a 0.5'},
  contorno:{type:'array',items:{type:'array',items:numero},description:'forma extrusao: pontos [x,y] em ordem, -0.5 a 0.5, até 60'},
  vertices:{type:'array',items:{type:'array',items:numero},description:'forma malha'},faces:{type:'array',items:{type:'array',items:{type:'integer'}},description:'forma malha'},
  repetir:{...obj({quantidade:{type:'integer'},passo:vec,girar_passo:vec,raio:numero}),description:'cria cópias: deslocando por passo, ou em círculo de raio ao redor de posicao'},
  espelhar_x:{type:'boolean',description:'cria a cópia do outro lado (x negativo); troca braco_e/braco_d e perna_e/perna_d'},
},['forma','posicao','tamanho']);
const somProps={nome:{enum:[...SONS,...NOMES_MUSICAS]},volume:{type:'number',description:'0 a 2'},duracao:{type:'number'},repetir:bool};
const acaoAtor={acao:{enum:ACOES},destino:{type:'array',items:numero},altura:numero,virar:numero,pose:{type:'object'},oculto:bool};
const cenaProps={...acaoAtor,segundos:{type:'number',minimum:1,maximum:30},
  inicio:{type:'object',description:'só na primeira cena: {posicao:[x,z], altura, virar}'},
  atores:{type:'object',description:'por nome de ator: {acao, destino, virar, altura, pose, oculto}'},
  trilhas:{type:'object',description:'só na primeira cena. Por grupo: {pivo:[x,y,z], pai, passo, quadros:[[t,x,y,z,rx,ry,rz,agito],...]}'},
  cenario:{type:'string',description:'troca para um cenário nomeado; vale até mudar ("" volta ao principal)'},
  plano:{enum:Object.keys(PLANOS)},transicao:{enum:['suave','corte','fade','flash']},
  camera_angulo:{type:'number',description:'graus, 0 é de frente'},camera_distancia:{type:'number',description:'4 a 45'},camera_altura:numero,camera_foco:{type:'number',description:'altura para onde a câmera olha (4 = corpo, 6 = rosto)'},
  camera_alvo:{type:'array',items:numero,description:'[x,z] fixo; sem isso segue o personagem'},camera_angulo_fim:numero,camera_distancia_fim:numero,camera_altura_fim:numero,
  lente:{type:'number',description:'campo de visão 15 (teleobjetiva) a 90 (grande angular), padrão 45'},tremor:{type:'number',description:'0 a 1'},
  ceu:{enum:Object.keys(CEUS)},chao:cor,neblina:{type:'number',description:'0 a 1'},efeitos:{type:'array',items:{enum:EFEITOS}},fogo_em:vec,
  filtro:{enum:['nenhum','preto_e_branco','sepia']},barras_cinema:bool,vinheta:{type:'number'},sombras:bool,contorno:{type:'boolean',description:'traço preto de desenho animado; na primeira cena vale para o vídeo todo'},
  titulo:{type:'string',description:'letreiro grande'},legenda:txt,
  sons:{type:'array',items:obj({...somProps,em:{type:'number',description:'segundos após o início da cena'}},['nome'])},
  sons_automaticos:{type:'boolean',description:'só na primeira cena; false desliga passos, pulos e socos'}};
const tools=[
{name:'guia_do_estudio',description:'LEIA PRIMEIRO: catálogo de formas, objetos prontos, sons, músicas, ações, planos de câmera, efeitos e o passo a passo para um vídeo profissional.',inputSchema:obj({})},
{name:'criar_video',description:'Começa um vídeo novo: personagem, cenário e roteiro em uma chamada. SUBSTITUI a cena atual, inclusive falas, sons e atores (restaurar_cena desfaz).',inputSchema:obj({personagem:pers,tema,cenas:{type:'array',items:{type:'object'},description:'mesmo formato de criar_animacao; opcional'},musica:{enum:NOMES_MUSICAS},formato})},
{name:'criar_personagem',description:'Troca só o personagem principal por um humano detalhado e articulado.',inputSchema:pers},
{name:'adicionar_ator',description:'Coloca outro personagem articulado. Anime-o no campo atores de cada cena. Mesmo nome substitui.',inputSchema:obj({nome:txt,posicao:{type:'array',items:numero,description:'[x,z]'},virar:numero,...visual},['nome'])},
{name:'criar_cenario',description:'Troca o cenário por um tema pronto. Com nome, cria um cenário extra para usar em cenas (vídeos longos com vários lugares).',inputSchema:obj({tema,nome:txt},['tema'])},
{name:'adicionar_objeto',description:'Coloca objetos prontos (árvore, casa, carro, cachorro, robô...). y=0 é o chão; z negativo é o fundo, personagem em z=0.',inputSchema:obj({objetos:{type:'array',items:obj({tipo:{enum:Object.keys(OBJETOS)},posicao:vec,escala:numero,virar:numero,cor,cenario:txt},['tipo','posicao'])}},['objetos'])},
{name:'criar_modelo',description:'Cria personagem, cenário ou objeto 3D com peças. Y é para cima, chão em y=0, rotação em graus. Substitui a cena, a menos que somar=true. Personagem de frente para +z, perto de x=0 z=0, cerca de 7 de altura, cada peça com o campo parte.',inputSchema:obj({somar:bool,pecas:{type:'array',items:peca}},['pecas'])},
{name:'remover',description:'Remove um ator, um cenário nomeado ou um grupo.',inputSchema:obj({ator:txt,cenario:txt,grupo:txt})},
{name:'criar_animacao',description:`Define o roteiro. Cenas de 1 a 30 s, até ${MAX_CENAS} cenas e ${LIMITE} s no total. Para vídeos longos, envie em blocos usando somar=true.`,inputSchema:obj({somar:bool,cenas:{type:'array',items:obj(cenaProps,['acao','segundos'])},musica:{enum:['nenhuma',...NOMES_MUSICAS]},formato,legendas:{type:'boolean',description:'legendar as falas automaticamente'}},['cenas'])},
{name:'adicionar_som',description:'Coloca efeitos sonoros ou música em instantes do vídeo (gratuito). Também dá para usar sons dentro de cada cena.',inputSchema:obj({sons:{type:'array',items:obj({...somProps,inicio:numero},['nome','inicio'])}},['sons'])},
{name:'limpar_sons',description:'Remove os sons e a música.',inputSchema:obj({})},
{name:'criar_fala',description:'Gera uma fala com voz (ElevenLabs, usa créditos). A boca mexe sozinha. Devolve o tempo de cada palavra.',inputSchema:obj({texto:{type:'string',maxLength:600},inicio:{type:'number'},voz_id:txt,nome:{type:'string',description:'nome mostrado na legenda (Nome: fala)'},quem:{type:'string',description:'nome do ator ou grupo que fala; vazio = personagem principal'}},['texto'])},
{name:'limpar_falas',description:'Remove todas as falas.',inputSchema:obj({})},
{name:'renderizar_cena',description:'Prévia em imagem. Use segundos (até 9 instantes) para ver um storyboard do vídeo numa só imagem.',inputSchema:obj({segundo:numero,segundos:{type:'array',items:numero,maxItems:9},formato})},
{name:'inspecionar_cena',description:'Procura problemas no projeto (partes faltando, atores ou cenários inexistentes, falas fora do tempo). corrigir=true ajusta a altura do personagem.',inputSchema:obj({corrigir:bool})},
{name:'ver_cena',description:'Resumo do projeto. completo=true devolve todas as peças.',inputSchema:obj({completo:bool})},
{name:'restaurar_cena',description:'Desfaz a última alteração.',inputSchema:obj({})},
{name:'exportar_animacao',description:'Inicia a renderização do MP4 em segundo plano. Vídeos longos levam vários minutos; acompanhe com listar_arquivos. Acima de 120 s sai em 30 FPS, no máximo 720p.',inputSchema:obj({fps:{enum:[30,60]},resolucao:{enum:[360,720,1080],description:'lado menor; padrão 720'},formato,qualidade:{enum:['normal','alta'],description:'alta suaviza as bordas e demora cerca do dobro'}})},
{name:'listar_arquivos',description:'Status, progresso e link de cada vídeo.',inputSchema:obj({})},
{name:'baixar_arquivo',description:'Devolve os bytes de um vídeo gerado.',inputSchema:obj({id:txt},['id'])}];
const guia = () => `ESTÚDIO 3D — GUIA
Fluxo: 1) criar_video (ou criar_cenario + criar_personagem) 2) adicionar_ator / adicionar_objeto / criar_modelo 3) criar_animacao 4) criar_fala e adicionar_som 5) renderizar_cena com segundos (storyboard) 6) inspecionar_cena 7) exportar_animacao 8) listar_arquivos.

Coordenadas: y para cima, chão y=0, x -9 a 9 (direita é +x), z -9 a 9 (+z é na direção da câmera). Personagem mede cerca de 7.
Temas: ${TEMAS.join(', ')}.
Formas: ${FORMAS.join(', ')}.
Objetos prontos: ${Object.keys(OBJETOS).join(', ')}.
Ações: ${ACOES.join(', ')}.
Planos: ${Object.keys(PLANOS).join(', ')}. Transições: suave, corte, fade, flash.
Céus: ${Object.keys(CEUS).join(', ')}. Efeitos: ${EFEITOS.join(', ')}.
Sons: ${SONS.join(', ')}.
Músicas: ${NOMES_MUSICAS.join(', ')}.

Como deixar profissional:
- Cenas de 3 a 8 s; alterne planos (geral para situar, medio para ação, close para emoção) com transicao corte.
- Uma ideia por cena, com começo, conflito e final. Varie ações, destinos e ângulos.
- titulo na primeira cena; legendas=true quando houver fala; música baixa de fundo e efeitos nos momentos-chave.
- Vídeo longo: crie cenários nomeados, troque-os com o campo cenario e envie o roteiro em blocos com somar=true.
- Passos, pulos, pousos, socos e o som do clima entram sozinhos.
- Para sentar com apoio, coloque uma cadeira ou um banco atrás do personagem.
Vídeo estilo desenho de rede social: formato vertical, contorno=true na primeira cena, legendas=true, criar_fala com nome, temas rua ou corredor_escolar, atores com bicicleta e ação pedalar. No corredor e na rua, mantenha camera_angulo entre -30 e 30 para as paredes não taparem.
Limites: ${LIMITE} s por vídeo, ${MAX_CENAS} cenas, 80 falas.`;
// Expande repetir e espelhar_x para todas as visualizações enxergarem as mesmas peças.
function expandir(pecas) {
  const out = [];
  for (const { repetir: r, espelhar_x, cenario: c, ...p } of pecas) {
    if (c) p.set = String(c);
    const base = [p];
    if (espelhar_x && Array.isArray(p.posicao)) {
      const [x,y,z] = p.posicao, [a=0,b=0,g=0] = p.rotacao || [];
      base.push({ ...p, posicao: [-x,y,z], rotacao: [a,-b,-g], ...(p.parte && { parte: p.parte.replace(/_(e|d)$/, (_, l) => l === 'e' ? '_d' : '_e') }) });
    }
    for (const q of base) {
      const n = Math.max(1, Math.min(200, Math.round(+r?.quantidade || 1)));
      for (let i = 0; i < n && out.length < MAX_PECAS; i++) {
        if (!r || !Array.isArray(q.posicao)) { out.push(q); break; }
        const circ = Number.isFinite(r.raio), a = i/n*Math.PI*2, gp = r.girar_passo || [0, circ ? 360/n : 0, 0];
        out.push({ ...q, posicao: q.posicao.map((v, k) => v + (circ ? [Math.sin(a)*r.raio, 0, Math.cos(a)*r.raio][k] : (+r.passo?.[k] || 0)*i)), rotacao: [0,1,2].map((k) => (+q.rotacao?.[k] || 0) + (+gp[k] || 0)*i) });
      }
    }
  }
  return out;
}
const roteiroValido = (c) => Array.isArray(c) && c.length > 0 && c.length <= MAX_CENAS && c.every((x) => x && x.segundos >= 1 && x.segundos <= 30) && c.reduce((n, x) => n + +x.segundos, 0) <= LIMITE + .001;
const erroRoteiro = `Roteiro inválido: cada cena de 1 a 30 s, até ${MAX_CENAS} cenas e ${LIMITE} s no total.`;
function avisos(cena) {
  const r = cena.roteiro || [], out = [], sets = new Set(cena.pecas.map((p) => p.set).filter(Boolean)), atores = new Set(cena.pecas.map((p) => p.ator).filter(Boolean));
  const checar = (v, lista, nome, i) => { if (v !== undefined && v !== '' && !lista.includes(v)) out.push(`Cena ${i+1}: ${nome} "${v}" não existe.`); };
  r.forEach((c, i) => {
    checar(c.acao, ACOES, 'ação', i); checar(c.plano, Object.keys(PLANOS), 'plano', i); checar(c.ceu, Object.keys(CEUS), 'céu', i);
    checar(c.cenario, [...sets], 'cenário', i);
    for (const e of c.efeitos || []) checar(e, EFEITOS, 'efeito', i);
    for (const s of c.sons || []) checar(s?.nome, [...SONS, ...NOMES_MUSICAS], 'som', i);
    for (const [n, a] of Object.entries(c.atores || {})) { checar(n, [...atores], 'ator', i); checar(a?.acao, ACOES, 'ação', i); }
  });
  const total = r.reduce((n, c) => n + +c.segundos, 0);
  if (r.length) for (const f of cena.falas || []) if (f.inicio + f.dur > total + .05) out.push(`A fala "${f.texto.slice(0, 30)}" termina depois do roteiro.`);
  return [...new Set(out)].slice(0, 20);
}
export default async (req) => {
  const url = new URL(req.url), sala = url.searchParams.get('sala') || '';
  const videos = getStore({ name: 'videos', consistency: 'strong' });
  if (url.pathname === '/arquivo') {
    const id = url.searchParams.get('id') || '';
    const dados = /^[a-f0-9-]{36}$/.test(id) && await videos.get(id, { type: 'stream' });
    return dados ? new Response(dados, { headers: { 'Content-Type': 'video/mp4', 'Content-Disposition': 'attachment; filename="animacao.mp4"' } }) : new Response('Arquivo não encontrado', { status: 404 });
  }
  if (!/^[a-f0-9-]{36}$/.test(sala)) return new Response('Sala inválida', { status: 400 });
  const audios = getStore({ name: 'audios', consistency: 'strong' });
  if (url.pathname === '/audio') {
    const id = url.searchParams.get('id') || '';
    const d = /^[a-f0-9-]{36}$/.test(id) && await audios.get(`${sala}/${id}`, { type: 'stream' });
    return d ? new Response(d, { headers: { 'Content-Type': 'audio/mpeg' } }) : new Response(null, { status: 404 });
  }
  const store = getStore({ name: 'cenas', consistency: 'strong' });
  const ler = async () => (await store.get(sala, { type: 'json' })) || { versao: 0, pecas: [] };
  if (url.pathname === '/cena') return Response.json(await ler());
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  const body = await req.text();
  if (body.length > 1500000) return new Response(null, { status: 413 });
  let m; try { m = JSON.parse(body); } catch { return new Response(null, { status: 400 }); }
  if (!m || m.id === undefined) return new Response(null, { status: 202 });
  const ok = (result) => Response.json({ jsonrpc: '2.0', id: m.id, result });
  const text = (t, isError = false) => ok({ content: [{ type: 'text', text: t }], isError });
  if (m.method === 'initialize') return ok({ protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'estudio3d', version: '2.0.0' }, instructions: 'Estúdio 3D operado por IA. Chame guia_do_estudio antes de começar. Não substitua uma cena existente sem o usuário pedir. Planeje o vídeo (começo, meio e fim), varie planos, ações e cenários, confira com um storyboard (renderizar_cena com segundos) e só então exporte. Consulte listar_arquivos com intervalos. Só diga que o vídeo está pronto quando o status for pronto.' });
  if (m.method === 'ping') return ok({});
  if (m.method === 'tools/list') return ok({ tools });
  if (m.method === 'tools/call') {
    const { name, arguments: a = {} } = m.params || {};
    const cena = await ler();
    const guardar = () => store.setJSON(sala + '-backup', cena);
    const salvarCena = async (dados) => { await guardar(); await store.setJSON(sala, { ...cena, ...dados, versao: Date.now() }); };
    if (name === 'restaurar_cena') {
      const b = await store.get(sala + '-backup', { type: 'json' });
      if (!b) return text('Não há cópia anterior.', true);
      await guardar(); await store.setJSON(sala, { ...b, versao: Date.now() });
      return text(`Cena restaurada com ${b.pecas.length} peças.`);
    }
    if (name === 'guia_do_estudio') return text(guia());
    const temaPecas = (t) => Object.hasOwn(TEMAS_NOVOS, t) ? TEMAS_NOVOS[t]() : cenario(t);
    const principal = (p) => !!p.parte && !p.parte.startsWith('fam') && !p.ator;
    const trocar = async (manter, novas, extra = {}) => {
      const pecas = cena.pecas.filter(manter).concat(novas);
      if (pecas.length > MAX_PECAS) return text(`Passaria de ${MAX_PECAS} peças. Remova algum cenário, ator ou objeto.`, true);
      await salvarCena({ pecas, ...extra });
      return text(`Cena com ${pecas.length} peças.`);
    };
    if (name === 'criar_personagem') return trocar((p) => !principal(p), personagem(a));
    if (name === 'criar_cenario') {
      if (a.tema === 'briga_mercado') return text('briga_mercado é uma história completa: use criar_video.', true);
      const nome = String(a.nome || '');
      return trocar((p) => p.parte || p.grupo || (p.set || '') !== nome, temaPecas(a.tema).map((p) => nome ? { ...p, set: nome } : p));
    }
    if (name === 'adicionar_ator') {
      const nome = String(a.nome || '').slice(0, 30);
      if (!nome) return text('Informe o nome do ator.', true);
      const atores = { ...cena.atores, [nome]: { posicao: Array.isArray(a.posicao) ? a.posicao : [3,0], virar: +a.virar || 0 } };
      return trocar((p) => p.ator !== nome, personagem(a).map((p) => ({ ...p, ator: nome })), { atores });
    }
    if (name === 'adicionar_objeto') {
      const novas = [];
      for (const o of Array.isArray(a.objetos) ? a.objetos.slice(0, 200) : []) {
        const q = o && objeto({ ...o, set: o.cenario });
        if (!q) return text(`Objeto desconhecido: ${o?.tipo}. Disponíveis: ${Object.keys(OBJETOS).join(', ')}.`, true);
        novas.push(...q);
      }
      return trocar(() => true, novas);
    }
    if (name === 'remover') {
      if (!a.ator && !a.cenario && !a.grupo) return text('Informe ator, cenario ou grupo.', true);
      const atores = { ...cena.atores }; delete atores[a.ator];
      return trocar((p) => !((a.ator && p.ator === a.ator) || (a.cenario && p.set === a.cenario) || (a.grupo && p.grupo === a.grupo)), [], { atores });
    }
    if (name === 'criar_video') {
      const extra = { falas: [], sons: [], atores: {}, formato: a.formato || 'vertical', musica: a.musica || null, legendas: false };
      if (a.tema === 'briga_mercado') {
        const h = mercado();
        const sons = [{ nome:'musica_tensa', inicio:0, volume:.3 }, { nome:'sino', inicio:4.8 }, { nome:'suspense', inicio:5 }, ...[11,11.6,12.2,12.8,13.6].map((inicio) => ({ nome:'soco', inicio })), { nome:'whoosh', inicio:11 }, { nome:'passo', inicio:15 }, { nome:'magia', inicio:20.4 }, { nome:'vitoria', inicio:21.2 }];
        await salvarCena({ ...h, ...extra, sons, musica: a.musica || null });
        return text('História pronta: briga pelo último salgadinho (23 s). Exporte com exportar_animacao.');
      }
      const ceu = { espaco:'espaco', fundo_do_mar:'fundo_do_mar', neve:'nublado' }[a.tema];
      const cenas = a.cenas?.length ? a.cenas : [['andar',5,-35,19,'dia'],['olhar',3,30,14,'dia'],['acenar',4,-20,13,'tarde'],['dancar',5,25,16,'tarde'],['comemorar',5,0,19,'noite']].map(([acao,segundos,camera_angulo,camera_distancia,c]) => ({acao,segundos,camera_angulo,camera_distancia,ceu: ceu || c}));
      if (!roteiroValido(cenas)) return text(erroRoteiro, true);
      const pecas = personagem(a.personagem).concat(temaPecas(a.tema));
      await salvarCena({ pecas, roteiro: cenas, ...extra });
      return text(`Vídeo montado com ${pecas.length} peças. Confira com renderizar_cena ou exporte.\n${avisos({ pecas, roteiro: cenas }).join('\n')}`);
    }
    if (name === 'adicionar_som') {
      const novos = Array.isArray(a.sons) ? a.sons.filter((s) => s && [...SONS, ...NOMES_MUSICAS].includes(s.nome) && s.inicio >= 0 && s.inicio < LIMITE) : [];
      if (!novos.length || novos.length !== a.sons.length) return text(`Som inválido. Disponíveis: ${[...SONS, ...NOMES_MUSICAS].join(', ')}.`, true);
      const sons = [...(cena.sons || []), ...novos].slice(0, 400);
      await salvarCena({ sons });
      return text(`${sons.length} sons no projeto.`);
    }
    if (name === 'limpar_sons') { await salvarCena({ sons: [], musica: null }); return text('Sons e música removidos.'); }
    if (name === 'inspecionar_cena') {
      const r = inspecionar(cena, a.corrigir);
      if (a.corrigir && r.pecas !== cena.pecas) await salvarCena({ pecas: r.pecas });
      const problemas = r.problemas.concat(avisos(cena));
      return text(problemas.length ? problemas.join('\n') + (r.pecas !== cena.pecas ? '\nAltura corrigida.' : '') : 'Nenhum problema detectado.');
    }
    if (name === 'limpar_falas') { await salvarCena({ falas: [] }); return text('Falas removidas.'); }
    if (name === 'criar_fala') {
      const t = typeof a.texto === 'string' ? a.texto.trim() : '', falas = cena.falas || [], inicio = Math.max(0, +a.inicio || 0);
      if (!t || t.length > 600) return text('O texto precisa ter de 1 a 600 caracteres.', true);
      if (falas.length >= 80 || inicio >= LIMITE) return text(`Limite: 80 falas, começando antes dos ${LIMITE} s.`, true);
      // Limite diário global para proteger os créditos.
      const uso = getStore({ name: 'uso', consistency: 'strong' }), dia = new Date().toISOString().slice(0, 10);
      const n = (await uso.get(dia, { type: 'json' })) || 0;
      const maximo = +process.env.LIMITE_FALAS_DIA || 40;
      if (n >= maximo) return text(`Limite diário de ${maximo} falas atingido.`, true);
      try {
        const g = await gerarFala(t, a.voz_id), { dur, env } = envelope(g.alinhamento);
        await uso.setJSON(dia, n + 1);
        if (inicio + dur > LIMITE) return text(`A fala dura ${dur.toFixed(1)} s e passaria de ${LIMITE} s. Encurte ou comece antes.`, true);
        if (falas.some((x) => inicio < x.inicio + x.dur && x.inicio < inicio + dur)) return text('Essa fala se sobrepõe a outra. Mude o inicio.', true);
        const id = randomUUID();
        await audios.set(`${sala}/${id}`, new Uint8Array(g.mp3).buffer);
        await salvarCena({ falas: [...falas, { id, inicio, dur, env, texto: t, quem: String(a.quem || ''), nome: String(a.nome || '').slice(0, 20) }] });
        const tempos = palavras(g.alinhamento).map((w) => `${w.p} ${(inicio+w.de).toFixed(2)}-${(inicio+w.ate).toFixed(2)}`).join('; ');
        return text(`Fala de ${dur.toFixed(2)} s, de ${inicio} a ${(inicio+dur).toFixed(2)} s. Palavras: ${tempos}. O roteiro precisa durar pelo menos até o fim da fala.`);
      } catch (e) { return text(String(e.message || e), true); }
    }
    if (name === 'ver_cena') {
      if (a.completo) return text(JSON.stringify(cena.pecas));
      const contar = (f) => cena.pecas.filter(f).length;
      const nomes = (k) => [...new Set(cena.pecas.map((p) => p[k]).filter(Boolean))];
      return text(JSON.stringify({ pecas: cena.pecas.length, personagem: contar((p) => p.parte && !p.ator), atores: nomes('ator'), cenarios: nomes('set'), grupos: nomes('grupo'), formato: cena.formato || 'vertical', musica: cena.musica || null, legendas: !!cena.legendas, sons: cena.sons || [], falas: (cena.falas || []).map(({ inicio, dur, texto, quem }) => ({ inicio, dur, texto, quem })), roteiro: (cena.roteiro || []).map(({ trilhas, ...c }) => c) }));
    }
    if (name === 'criar_modelo' && Array.isArray(a.pecas) && a.pecas.every((p) => p && typeof p === 'object')) {
      const novas = expandir(a.pecas);
      const pecas = (a.somar ? cena.pecas : []).concat(novas);
      if (pecas.length > MAX_PECAS) return text(`Passaria de ${MAX_PECAS} peças.`, true);
      await salvarCena({ pecas });
      return text(`Cena com ${pecas.length} peças.`);
    }
    if (name === 'criar_animacao' && Array.isArray(a.cenas)) {
      const cenas = (a.somar ? cena.roteiro || [] : []).concat(a.cenas);
      if (!roteiroValido(cenas)) return text(erroRoteiro, true);
      const extra = { roteiro: cenas, ...(a.formato && { formato: a.formato }), ...(a.musica && { musica: a.musica === 'nenhuma' ? null : a.musica }), ...(typeof a.legendas === 'boolean' && { legendas: a.legendas }) };
      await salvarCena(extra);
      const av = avisos({ ...cena, ...extra });
      return text(`Roteiro salvo: ${cenas.length} cenas, ${cenas.reduce((n, c) => n + +c.segundos, 0)} s. Confira com renderizar_cena e exporte.${av.length ? '\nAvisos:\n' + av.join('\n') : ''}`);
    }
    const roteiro = cena.roteiro || [['andar',7],['olhar',4],['acenar',4],['pular',4],['comemorar',4]].map(([acao, segundos]) => ({ acao, segundos }));
    const total = roteiro.reduce((n, c) => n + +c.segundos, 0);
    const jobs = getStore({ name: 'jobs', consistency: 'strong' });
    const lerJobs = async () => (await Promise.all((await jobs.list({ prefix: sala + '/' })).blobs.map(async (b) => {
      const j = await jobs.get(b.key, { type: 'json' });
      if (j && ['na fila','renderizando','continuando'].includes(j.status) && Date.now() - (j.atualizado || j.criado) > 18e4) {
        Object.assign(j, { status: 'erro', erro: `Renderizador parou sem responder em ${j.progresso || 0}%. Exporte novamente com fps 30 e resolucao 720.` });
        await jobs.setJSON(b.key, j);
      }
      return j;
    }))).filter(Boolean);
    const link = (id) => ({ type: 'resource_link', uri: `${url.origin}/arquivo?id=${id}`, name: 'animacao.mp4', mimeType: 'video/mp4' });
    const animar = () => motor(roteiro, cena.falas, { legendas: cena.legendas, atores: cena.atores });
    const ativo = (j) => ['na fila','renderizando','continuando'].includes(j.status);
    if (name === 'renderizar_cena') {
      const fmt = a.formato || cena.formato || 'vertical', limite = (t) => Math.max(0, Math.min(total - .05, +t || 0));
      const prep = preparar(cena.pecas), anim = animar();
      let imagem;
      if (Array.isArray(a.segundos) && a.segundos.length) imagem = folha(prep, anim, a.segundos.slice(0, 9).map(limite), fmt);
      else { const [w, h] = medidas(fmt, 360); imagem = png(quadro(prep, anim, limite(a.segundo ?? 3), w, h), w, h); }
      return ok({ content: [{ type: 'image', mimeType: 'image/png', data: imagem.toString('base64') }] });
    }
    const disparar = async (chave) => (await fetch(`${url.origin}/exportar`, { method: 'POST', body: JSON.stringify({ chave }) }));
    if (name === 'exportar_animacao') {
      if (!cena.pecas.some((p) => p.parte || p.grupo)) return text('Nenhuma peça tem o campo parte. Use criar_personagem ou reenvie as peças com criar_modelo, marcando as do personagem.', true);
      if (total > LIMITE) return text(`O roteiro passa de ${LIMITE} segundos.`, true);
      if ((cena.falas || []).some((x) => x.inicio + x.dur > total + .05)) return text('Há fala que termina depois do roteiro. Alongue com criar_animacao.', true);
      const todos = await lerJobs();
      if (todos.some(ativo)) return text('Já há um vídeo sendo renderizado. Use listar_arquivos.', true);
      for (const j of todos.filter((j) => Date.now() - j.criado > 864e5)) { await videos.delete(j.id); await jobs.delete(`${sala}/${j.id}`); }
      const id = randomUUID(), chave = `${sala}/${id}`, longo = total > 30;
      // Acima de 2 minutos: 30 FPS e até 720p, para o Netlify não bloquear as continuações.
      const enorme = total > 120;
      const fps = enorme ? 30 : [30,60].includes(a.fps) ? a.fps : longo || todos.some((j) => j.status === 'erro' && j.fps === 60) ? 30 : 60;
      const pedida = [360,720,1080].includes(a.resolucao) ? a.resolucao : 720, resolucao = enorme ? Math.min(pedida, 720) : pedida;
      await jobs.setJSON(chave, { id, criado: Date.now(), status: 'na fila', fps, resolucao, formato: a.formato || cena.formato || 'vertical', qualidade: enorme ? 'normal' : a.qualidade || 'normal', duracao: total,
        pecas: cena.pecas, roteiro, falas: cena.falas || [], sons: cena.sons || [], musica: cena.musica, legendas: !!cena.legendas, atores: cena.atores || {}, sala, origem: url.origin });
      const r = await disparar(chave);
      if (!r.ok) return text(`Não consegui iniciar a renderização (HTTP ${r.status}).`, true);
      return text(`Renderização iniciada: ${id}, ${total.toFixed(0)} s, ${fps} FPS, ${resolucao}p. Consulte listar_arquivos.`);
    }
    const PESADOS = ['pecas','roteiro','falas','sons','atores','sala','origem','musica'];
    if (name === 'listar_arquivos') {
      const lista = await lerJobs();
      // Se um vídeo a 60 FPS falhou ou travou, refaz uma única vez a 30 FPS (no máximo 720p).
      const f = lista.find((j) => j.status === 'erro' && j.fps === 60 && !j.refeito);
      if (f && !lista.some(ativo)) {
        const id = randomUUID(), chave = `${sala}/${id}`;
        const { erro, progresso, quadro: _q, atualizado, memoriaMB, feitas, partes, bytes, ...dados } = f;
        const novo = { ...dados, id, criado: Date.now(), status: 'na fila', fps: 30, resolucao: Math.min(f.resolucao, 720), qualidade: 'normal' };
        await jobs.setJSON(chave, novo);
        const r = await disparar(chave);
        if (r.ok) { f.refeito = id; await jobs.setJSON(`${sala}/${f.id}`, f); lista.push(novo); }
        else await jobs.delete(chave);
      }
      return text(JSON.stringify(lista.map((j) => ({ ...Object.fromEntries(Object.entries(j).filter(([k]) => !PESADOS.includes(k))), url: j.status === 'pronto' ? link(j.id).uri : undefined }))));
    }
    if (name === 'baixar_arquivo') {
      const job = (await lerJobs()).find((j) => j.id === a.id && j.status === 'pronto');
      if (!job) return text('Arquivo não encontrado ou ainda não está pronto.', true);
      if (job.bytes > 3e6) return ok({ content: [{ type: 'text', text: link(a.id).uri }, link(a.id)] });
      const dados = await videos.get(a.id, { type: 'arrayBuffer' });
      return ok({ content: [{ type: 'resource', resource: { uri: link(a.id).uri, mimeType: 'video/mp4', blob: Buffer.from(dados).toString('base64') } }, link(a.id)] });
    }
    return text('Ferramenta ou argumentos inválidos.', true);
  }
  return Response.json({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Método não encontrado' } });
};
export const config = { path: ['/mcp', '/cena', '/arquivo', '/audio'] };
