import { getStore } from '@netlify/blobs';
import { randomUUID } from 'node:crypto';
import { preparar, quadro, png, motor } from '../render.mjs';
import { mercado, personagem, cenario, inspecionar } from '../modelos.mjs';
import { gerarFala, envelope, palavras } from '../voz.mjs';
const cor={type:'string',description:'#rrggbb'};
const pers={type:'object',properties:{cor_pele:cor,cor_cabelo:cor,cor_camisa:cor,cor_calca:cor,cor_sapato:cor,cabelo:{enum:['curto','longo','moicano','careca']},expressao:{enum:['feliz','triste','surpreso','bravo']},acessorios:{type:'array',items:{enum:['oculos','chapeu','mochila']}}}};
const tema={enum:['praca','floresta','cidade','quarto','praia','briga_mercado']};
const vec={type:'array',items:{type:'number'},minItems:3,maxItems:3};
const tools=[
{name:'criar_video',description:'Forma mais rápida: cria personagem detalhado, cenário e roteiro em uma chamada. SUBSTITUI a cena atual (guarda uma cópia para restaurar_cena). Depois use exportar_animacao.',inputSchema:{type:'object',properties:{personagem:pers,tema,cenas:{type:'array',items:{type:'object'},description:'mesmo formato de criar_animacao; opcional'}}}},
{name:'criar_personagem',description:'Troca só o personagem por um humano detalhado (rosto, cabelo, mãos, calçados), já articulado. Mantém o cenário.',inputSchema:pers},
{name:'criar_cenario',description:'Troca só o cenário por um tema pronto. Mantém o personagem.',inputSchema:{type:'object',properties:{tema},required:['tema']}},
{name:'inspecionar_cena',description:'Detecta partes faltando, personagem flutuando, excesso de peças e roteiro longo. corrigir=true ajusta a altura do personagem.',inputSchema:{type:'object',properties:{corrigir:{type:'boolean'}}}},
{name:'restaurar_cena',description:'Desfaz a última alteração de peças.',inputSchema:{type:'object',properties:{}}},
{name:'criar_modelo',description:'Cria personagem, cenário ou objeto 3D com peças. Y é para cima, o chão é y=0, área de cerca de 14x14, rotação em graus. Substitui a cena, a menos que somar=true. Personagem de frente para +z, perto de x=0 z=0, cerca de 7 de altura, cada peça com o campo parte.',inputSchema:{type:'object',properties:{somar:{type:'boolean'},pecas:{type:'array',items:{type:'object',properties:{grupo:{type:'string',description:'nome do grupo animado por trilhas; posição em coordenadas do mundo'},forma:{enum:['caixa','esfera','cilindro','cone','capsula','rosca','meia_esfera','piramide','prisma','torno','extrusao','malha']},
perfil:{type:'array',items:{type:'array',items:{type:'number'}},description:'forma torno (vasos, taças, sinos): pontos [raio, y] de baixo para cima, entre -0.5 e 0.5, até 24; comece e termine com raio 0 para fechar'},
contorno:{type:'array',items:{type:'array',items:{type:'number'}},description:'forma extrusao (estrela, coração, asa, letra): pontos [x,y] do desenho em ordem, entre -0.5 e 0.5, até 40, sem cruzar linhas; a espessura é tamanho z'},
vertices:{type:'array',items:{type:'array',items:{type:'number'}},description:'forma malha: pontos [x,y,z] entre -0.5 e 0.5, até 300'},
faces:{type:'array',items:{type:'array',items:{type:'integer'}},description:'forma malha: índices dos vértices de cada face, até 500'},cor:{type:'string',description:'#rrggbb'},posicao:vec,tamanho:vec,rotacao:vec,boca:{type:'boolean',description:'peça da boca: abre quando há fala'},parte:{enum:['corpo','cabeca','braco_e','braco_d','perna_e','perna_d','corda','fam1','fam2','fam3','fam4','fam1_braco','fam2_braco','fam3_braco','fam4_braco'],description:'fam1 a fam4 = figurantes que pulam sozinhos (todas as peças da pessoa); famN_braco = braço erguido dele, que balança. corda = corda de pular, que gira na ação pular (modele pendurada das mãos até o chão). Obrigatório em toda peça do personagem, para ele poder ser animado. Omita no cenário.'}},required:['forma','posicao','tamanho']}}},required:['pecas']}},
{name:'criar_animacao',description:'Define o roteiro da animação. Anima as peças que têm o campo parte (se faltar, reenvie a cena com criar_modelo, mantendo as mesmas peças e adicionando parte). A página /animacao.html grava o vídeo sozinha. As cenas tocam em sequência; o ideal é de 20 a 25 segundos no total (acima de 25 não exporta). O usuário toca em Ver ou Gravar na página.',inputSchema:{type:'object',properties:{cenas:{type:'array',maxItems:20,items:{type:'object',properties:{acao:{enum:['andar','correr','olhar','acenar','pular','comemorar','dancar','parado']},
destino:{type:'array',items:{type:'number'},description:'[x,z] onde o personagem chega ao fim da cena; anda e vira para lá sozinho (x -7 a 7, z -8 a 8)'},
altura:{type:'number',description:'altura do personagem ao fim da cena (voar, descer do céu)'},
virar:{type:'number',description:'para onde olha, em graus: 0 = +z, 90 = +x, 180 = costas'},
inicio:{type:'object',description:'só na primeira cena: {posicao:[x,z], altura, virar}'},
pose:{type:'object',description:'graus [x,y,z] por parte (braco_e, braco_d, perna_e, perna_d, cabeca, corpo), somados à ação. Braço/perna: x negativo vai para a frente; braço z positivo abre para o lado (até 170 = para cima); cabeca e corpo: x positivo inclina para a frente'},
trilhas:{type:'object',description:'só na primeira cena. Por grupo: {pivo:[x,y,z], pai:outro grupo, passo:graus de balanço das pernas ao andar, quadros:[[t,x,y,z,rx,ry,rz,agito],...]}; t em segundos do vídeo, x y z são deslocamentos, rx ry rz em graus, agito faz sacudir'},
camera_altura:{type:'number'},camera_alvo:{type:'array',items:{type:'number'},description:'[x,z] fixo para a câmera olhar; sem isso ela segue o personagem'},camera_angulo_fim:{type:'number'},camera_distancia_fim:{type:'number'},
segundos:{type:'number',minimum:1,maximum:15},camera_angulo:{type:'number',description:'graus ao redor do personagem, 0 é de frente'},camera_distancia:{type:'number',description:'8 (perto) a 30 (longe)'},ceu:{enum:['dia','tarde','noite']}},required:['acao','segundos']}}},required:['cenas']}},
{name:'renderizar_cena',description:'Mostra uma imagem de prévia da animação no instante pedido.',inputSchema:{type:'object',properties:{segundo:{type:'number'}}}},
{name:'exportar_animacao',description:'Inicia a renderização do MP4 em segundo plano e devolve o id. Depois chame listar_arquivos até o status ser pronto (pode levar alguns minutos) e entregue o link. Exige peças com o campo parte e roteiro de até 25 segundos.',inputSchema:{type:'object',properties:{fps:{enum:[30,60,120],description:'padrão 60; cai para 30 se uma exportação a 60 falhou nas últimas 24h'},resolucao:{enum:[360,720,1080],description:'largura em pé; padrão 720'}}}},
{name:'listar_arquivos',description:'Mostra o status, o progresso e o link de cada vídeo.',inputSchema:{type:'object',properties:{}}},
{name:'baixar_arquivo',description:'Devolve os bytes de um vídeo gerado.',inputSchema:{type:'object',properties:{id:{type:'string'}},required:['id']}},
{name:'criar_fala',description:'Gera uma fala com voz (ElevenLabs) e coloca no vídeo; a boca do personagem mexe sozinha. Devolve o tempo de cada palavra: ajuste o roteiro com criar_animacao para combinar. Faça depois de criar o personagem (criar_video apaga as falas).',inputSchema:{type:'object',properties:{texto:{type:'string',maxLength:300},inicio:{type:'number',description:'segundo do vídeo em que a fala começa'},voz_id:{type:'string'}},required:['texto']}},
{name:'limpar_falas',description:'Remove todas as falas da cena.',inputSchema:{type:'object',properties:{}}},
{name:'ver_cena',description:'Retorna as peças da cena atual.',inputSchema:{type:'object',properties:{}}}];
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
  if (body.length > 500000) return new Response(null, { status: 413 });
  let m; try { m = JSON.parse(body); } catch { return new Response(null, { status: 400 }); }
  if (!m || m.id === undefined) return new Response(null, { status: 202 });
  const ok = (result) => Response.json({ jsonrpc: '2.0', id: m.id, result });
  const text = (t, isError = false) => ok({ content: [{ type: 'text', text: t }], isError });
  if (m.method === 'initialize') return ok({ protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'estudio3d', version: '1.1.0' }, instructions: 'Varie cada vídeo: use destino, virar, pose, altura e câmera em vez de repetir andar, acenar e comemorar. Para vídeo novo com personagem humano, prefira criar_video. Não substitua uma cena existente sem o usuário pedir. Para montar peça por peça: 1) envie todas as peças em uma única chamada de criar_modelo (40 a 100 costumam bastar), com o campo parte em todas as do personagem; 2) confira com uma só renderizar_cena e corrija com somar=true apenas para acrescentar peças; 3) crie o roteiro com 20 a 25 segundos no total; 4) exporte sem informar fps nem resolucao, salvo se o usuário pedir; 5) consulte listar_arquivos com intervalos, sem repetir em sequência. Só diga que o vídeo está pronto quando o status for pronto.' });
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
    if (name === 'criar_personagem' || name === 'criar_cenario') {
      const eh = name === 'criar_personagem';
      const pecas = cena.pecas.filter((p) => (!!p.parte && !p.parte.startsWith('fam')) !== eh).concat(eh ? personagem(a) : cenario(a.tema));
      await salvarCena({ pecas });
      return text(`Cena com ${pecas.length} peças.`);
    }
    if (name === 'criar_video') {
      if (a.tema === 'briga_mercado') {
        await salvarCena({ ...mercado(), falas: [] });
        return text('História pronta: briga pelo último salgadinho (23 s). Exporte com exportar_animacao.');
      }
      const cenas = a.cenas?.length ? a.cenas : [['andar',5,-35,19,'dia'],['olhar',3,30,14,'dia'],['acenar',4,-20,13,'tarde'],['dancar',5,25,16,'tarde'],['comemorar',5,0,19,'noite']].map(([acao,segundos,camera_angulo,camera_distancia,ceu]) => ({acao,segundos,camera_angulo,camera_distancia,ceu}));
      if (cenas.length > 20 || !cenas.every((c) => c && c.segundos >= 1 && c.segundos <= 15) || cenas.reduce((n, c) => n + +c.segundos, 0) > 25) return text('Roteiro inválido: cenas de 1 a 15 s, total até 25 s.', true);
      const pecas = personagem(a.personagem).concat(cenario(a.tema));
      await salvarCena({ pecas, roteiro: cenas, falas: [] });
      return text(`Vídeo montado com ${pecas.length} peças. Confira com renderizar_cena ou exporte.`);
    }
    if (name === 'inspecionar_cena') {
      const r = inspecionar(cena, a.corrigir);
      if (a.corrigir && r.pecas !== cena.pecas) await salvarCena({ pecas: r.pecas });
      return text(r.problemas.length ? r.problemas.join('\n') + (r.pecas !== cena.pecas ? '\nAltura corrigida.' : '') : 'Nenhum problema detectado.');
    }
    if (name === 'limpar_falas') { await salvarCena({ falas: [] }); return text('Falas removidas.'); }
    if (name === 'criar_fala') {
      const t = typeof a.texto === 'string' ? a.texto.trim() : '', falas = cena.falas || [], inicio = Math.max(0, +a.inicio || 0);
      if (!t || t.length > 300) return text('O texto precisa ter de 1 a 300 caracteres.', true);
      if (falas.length >= 6 || inicio >= 25) return text('Limite: 6 falas por cena, começando antes dos 25 s. Use limpar_falas.', true);
      // Limite diário global para proteger os créditos.
      const uso = getStore({ name: 'uso', consistency: 'strong' }), dia = new Date().toISOString().slice(0, 10);
      const n = (await uso.get(dia, { type: 'json' })) || 0;
      if (n >= 40) return text('Limite diário de 40 falas atingido.', true);
      try {
        const g = await gerarFala(t, a.voz_id), { dur, env } = envelope(g.alinhamento);
        await uso.setJSON(dia, n + 1);
        if (inicio + dur > 25) return text(`A fala dura ${dur.toFixed(1)} s e passaria de 25 s. Encurte ou comece antes.`, true);
        if (falas.some((x) => inicio < x.inicio + x.dur && x.inicio < inicio + dur)) return text('Essa fala se sobrepõe a outra. Mude o inicio.', true);
        const id = randomUUID();
        await audios.set(`${sala}/${id}`, new Uint8Array(g.mp3).buffer);
        await salvarCena({ falas: [...falas, { id, inicio, dur, env, texto: t }] });
        const tempos = palavras(g.alinhamento).map((w) => `${w.p} ${(inicio+w.de).toFixed(2)}-${(inicio+w.ate).toFixed(2)}`).join('; ');
        return text(`Fala de ${dur.toFixed(2)} s, de ${inicio} a ${(inicio+dur).toFixed(2)} s. Palavras: ${tempos}. O roteiro precisa durar pelo menos até o fim da fala.`);
      } catch (e) { return text(String(e.message || e), true); }
    }
    if (name === 'ver_cena') return text(JSON.stringify(cena.pecas));
    if (name === 'criar_modelo' && Array.isArray(a.pecas) && a.pecas.every((p) => p && typeof p === 'object')) {
      const pecas = (a.somar ? cena.pecas : []).concat(a.pecas).slice(0, 3000);
      await salvarCena({ pecas });
      return text(`Cena com ${pecas.length} peças.`);
    }
    if (name === 'criar_animacao' && Array.isArray(a.cenas) && a.cenas.length && a.cenas.length <= 20 && a.cenas.every((c) => c && c.segundos >= 1 && c.segundos <= 15)) {
      await store.setJSON(sala, { ...cena, roteiro: a.cenas });
      return text('Roteiro salvo. Peça ao usuário para abrir /animacao.html e tocar em Ver animação.');
    }
    const roteiro = cena.roteiro || [['andar',7],['olhar',4],['acenar',4],['pular',4],['comemorar',4]].map(([acao, segundos]) => ({ acao, segundos }));
    const total = roteiro.reduce((n, c) => n + +c.segundos, 0);
    const jobs = getStore({ name: 'jobs', consistency: 'strong' });
    const lerJobs = async () => (await Promise.all((await jobs.list({ prefix: sala + '/' })).blobs.map(async (b) => {
      const j = await jobs.get(b.key, { type: 'json' });
      if (j && ['na fila','renderizando'].includes(j.status) && Date.now() - (j.atualizado || j.criado) > 18e4) {
        Object.assign(j, { status: 'erro', erro: `Renderizador parou sem responder em ${j.progresso || 0}%. Exporte novamente com fps 30 e resolucao 720.` });
        await jobs.setJSON(b.key, j);
      }
      return j;
    }))).filter(Boolean);
    const link = (id) => ({ type: 'resource_link', uri: `${url.origin}/arquivo?id=${id}`, name: 'animacao.mp4', mimeType: 'video/mp4' });
    if (name === 'renderizar_cena') {
      const t = Math.max(0, Math.min(total - 1, +a.segundo || 3));
      return ok({ content: [{ type: 'image', mimeType: 'image/png', data: png(quadro(preparar(cena.pecas), motor(roteiro, cena.falas), t)).toString('base64') }] });
    }
    if (name === 'exportar_animacao') {
      if (!cena.pecas.some((p) => p.parte || p.grupo)) return text('Nenhuma peça tem o campo parte. Use ver_cena e reenvie as peças com criar_modelo, marcando as do personagem.', true);
      if (total > 25) return text('O roteiro passa de 25 segundos. Encurte com criar_animacao.', true);
      if ((cena.falas || []).some((x) => x.inicio + x.dur > total + .05)) return text('Há fala que termina depois do roteiro. Alongue com criar_animacao.', true);
      const todos = await lerJobs();
      if (todos.some((j) => ['na fila','renderizando'].includes(j.status) && Date.now() - j.criado < 9e5)) return text('Já há um vídeo sendo renderizado. Use listar_arquivos.', true);
      for (const j of todos.filter((j) => Date.now() - j.criado > 864e5)) { await videos.delete(j.id); await jobs.delete(`${sala}/${j.id}`); }
      const id = randomUUID(), chave = `${sala}/${id}`, fps = [30,60,120].includes(a.fps) ? a.fps : todos.some((j) => j.status === 'erro' && j.fps === 60) ? 30 : 60, resolucao = [360,720,1080].includes(a.resolucao) ? a.resolucao : 720;
      await jobs.setJSON(chave, { id, criado: Date.now(), status: 'na fila', fps, resolucao, pecas: cena.pecas, roteiro, falas: cena.falas || [], sala });
      const r = await fetch(`${url.origin}/exportar`, { method: 'POST', body: JSON.stringify({ chave }) });
      if (!r.ok) return text(`Não consegui iniciar a renderização (HTTP ${r.status}).`, true);
      return text(`Renderização iniciada: ${id}, ${fps} FPS, ${resolucao}p. Consulte listar_arquivos.`);
    }
    if (name === 'listar_arquivos') {
      const lista = await lerJobs();
      // Se um vídeo a 60 FPS falhou ou travou, refaz uma única vez a 30 FPS (no máximo 720p).
      const f = lista.find((j) => j.status === 'erro' && j.fps === 60 && !j.refeito);
      if (f && !lista.some((j) => ['na fila','renderizando'].includes(j.status))) {
        const id = randomUUID(), chave = `${sala}/${id}`;
        const novo = { id, criado: Date.now(), status: 'na fila', fps: 30, resolucao: Math.min(f.resolucao, 720), pecas: f.pecas, roteiro: f.roteiro, falas: f.falas, sala: f.sala };
        await jobs.setJSON(chave, novo);
        const r = await fetch(`${url.origin}/exportar`, { method: 'POST', body: JSON.stringify({ chave }) });
        if (r.ok) { f.refeito = id; await jobs.setJSON(`${sala}/${f.id}`, f); lista.push(novo); }
        else await jobs.delete(chave);
      }
      return text(JSON.stringify(lista.map(({ pecas, roteiro, falas, sala: _, ...j }) => ({ ...j, url: j.status === 'pronto' ? link(j.id).uri : undefined }))));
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
