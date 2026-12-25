import { getStore } from '@netlify/blobs';
import { randomUUID } from 'node:crypto';
import { preparar, quadro, png, motor } from '../render.mjs';
const vec={type:'array',items:{type:'number'},minItems:3,maxItems:3};
const tools=[
{name:'criar_modelo',description:'Cria personagem, cenário ou objeto 3D com peças. Y é para cima, o chão é y=0, área de cerca de 14x14, rotação em graus. Substitui a cena, a menos que somar=true. Personagem de frente para +z, perto de x=0 z=0, cerca de 7 de altura, cada peça com o campo parte.',inputSchema:{type:'object',properties:{somar:{type:'boolean'},pecas:{type:'array',items:{type:'object',properties:{forma:{enum:['caixa','esfera','cilindro','cone']},cor:{type:'string',description:'#rrggbb'},posicao:vec,tamanho:vec,rotacao:vec,parte:{enum:['corpo','cabeca','braco_e','braco_d','perna_e','perna_d'],description:'Obrigatório em toda peça do personagem, para ele poder ser animado. Omita no cenário.'}},required:['forma','posicao','tamanho']}}},required:['pecas']}},
{name:'criar_animacao',description:'Define o roteiro da animação. Anima as peças que têm o campo parte (se faltar, reenvie a cena com criar_modelo, mantendo as mesmas peças e adicionando parte). A página /animacao.html grava o vídeo sozinha. As cenas tocam em sequência; o ideal é de 20 a 25 segundos no total (acima de 25 não exporta). O usuário toca em Ver ou Gravar na página.',inputSchema:{type:'object',properties:{cenas:{type:'array',maxItems:20,items:{type:'object',properties:{acao:{enum:['andar','olhar','acenar','pular','comemorar','parado']},segundos:{type:'number',minimum:1,maximum:15},camera_angulo:{type:'number',description:'graus ao redor do personagem, 0 é de frente'},camera_distancia:{type:'number',description:'8 (perto) a 30 (longe)'},ceu:{enum:['dia','tarde','noite']}},required:['acao','segundos']}}},required:['cenas']}},
{name:'renderizar_cena',description:'Mostra uma imagem de prévia da animação no instante pedido.',inputSchema:{type:'object',properties:{segundo:{type:'number'}}}},
{name:'exportar_animacao',description:'Inicia a renderização do MP4 em segundo plano e devolve o id. Depois chame listar_arquivos até o status ser pronto (pode levar alguns minutos) e entregue o link. Exige peças com o campo parte e roteiro de até 25 segundos.',inputSchema:{type:'object',properties:{fps:{enum:[30,60,120],description:'padrão 60; cai para 30 se uma exportação a 60 falhou nas últimas 24h'},resolucao:{enum:[360,720,1080],description:'largura em pé; padrão 720'}}}},
{name:'listar_arquivos',description:'Mostra o status, o progresso e o link de cada vídeo.',inputSchema:{type:'object',properties:{}}},
{name:'baixar_arquivo',description:'Devolve os bytes de um vídeo gerado.',inputSchema:{type:'object',properties:{id:{type:'string'}},required:['id']}},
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
  if (m.method === 'initialize') return ok({ protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'estudio3d', version: '1.1.0' }, instructions: 'Para ser rápido: 1) envie todas as peças em uma única chamada de criar_modelo (40 a 100 costumam bastar), com o campo parte em todas as do personagem; 2) confira com uma só renderizar_cena e corrija com somar=true apenas para acrescentar peças; 3) crie o roteiro com 20 a 25 segundos no total; 4) exporte sem informar fps nem resolucao, salvo se o usuário pedir; 5) consulte listar_arquivos com intervalos, sem repetir em sequência. Só diga que o vídeo está pronto quando o status for pronto.' });
  if (m.method === 'ping') return ok({});
  if (m.method === 'tools/list') return ok({ tools });
  if (m.method === 'tools/call') {
    const { name, arguments: a = {} } = m.params || {};
    const cena = await ler();
    if (name === 'ver_cena') return text(JSON.stringify(cena.pecas));
    if (name === 'criar_modelo' && Array.isArray(a.pecas) && a.pecas.every((p) => p && typeof p === 'object')) {
      const pecas = (a.somar ? cena.pecas : []).concat(a.pecas).slice(0, 3000);
      await store.setJSON(sala, { ...cena, versao: Date.now(), pecas });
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
      return ok({ content: [{ type: 'image', mimeType: 'image/png', data: png(quadro(preparar(cena.pecas), motor(roteiro), t)).toString('base64') }] });
    }
    if (name === 'exportar_animacao') {
      if (!cena.pecas.some((p) => p.parte)) return text('Nenhuma peça tem o campo parte. Use ver_cena e reenvie as peças com criar_modelo, marcando as do personagem.', true);
      if (total > 25) return text('O roteiro passa de 25 segundos. Encurte com criar_animacao.', true);
      const todos = await lerJobs();
      if (todos.some((j) => ['na fila','renderizando'].includes(j.status) && Date.now() - j.criado < 9e5)) return text('Já há um vídeo sendo renderizado. Use listar_arquivos.', true);
      for (const j of todos.filter((j) => Date.now() - j.criado > 864e5)) { await videos.delete(j.id); await jobs.delete(`${sala}/${j.id}`); }
      const id = randomUUID(), chave = `${sala}/${id}`, fps = [30,60,120].includes(a.fps) ? a.fps : todos.some((j) => j.status === 'erro' && j.fps === 60) ? 30 : 60, resolucao = [360,720,1080].includes(a.resolucao) ? a.resolucao : 720;
      await jobs.setJSON(chave, { id, criado: Date.now(), status: 'na fila', fps, resolucao, pecas: cena.pecas, roteiro });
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
        const novo = { id, criado: Date.now(), status: 'na fila', fps: 30, resolucao: Math.min(f.resolucao, 720), pecas: f.pecas, roteiro: f.roteiro };
        await jobs.setJSON(chave, novo);
        const r = await fetch(`${url.origin}/exportar`, { method: 'POST', body: JSON.stringify({ chave }) });
        if (r.ok) { f.refeito = id; await jobs.setJSON(`${sala}/${f.id}`, f); lista.push(novo); }
        else await jobs.delete(chave);
      }
      return text(JSON.stringify(lista.map(({ pecas, roteiro, ...j }) => ({ ...j, url: j.status === 'pronto' ? link(j.id).uri : undefined }))));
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
export const config = { path: ['/mcp', '/cena', '/arquivo'] };
