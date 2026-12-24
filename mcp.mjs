import { getStore } from '@netlify/blobs';
import { randomUUID } from 'node:crypto';
import HME from 'h264-mp4-encoder';
import { W, H, FPS, preparar, quadro, png } from '../render.mjs';
const vec={type:'array',items:{type:'number'},minItems:3,maxItems:3};
const tools=[
{name:'criar_modelo',description:'Cria personagem, cenário ou objeto 3D com peças. Y é para cima, o chão é y=0, área de cerca de 14x14, rotação em graus. Substitui a cena, a menos que somar=true. Personagem de frente para +z, perto de x=0 z=0, cerca de 7 de altura, cada peça com o campo parte.',inputSchema:{type:'object',properties:{somar:{type:'boolean'},pecas:{type:'array',items:{type:'object',properties:{forma:{enum:['caixa','esfera','cilindro','cone']},cor:{type:'string',description:'#rrggbb'},posicao:vec,tamanho:vec,rotacao:vec,parte:{enum:['corpo','cabeca','braco_e','braco_d','perna_e','perna_d'],description:'Obrigatório em toda peça do personagem, para ele poder ser animado. Omita no cenário.'}},required:['forma','posicao','tamanho']}}},required:['pecas']}},
{name:'criar_animacao',description:'Define o roteiro da animação. Anima as peças que têm o campo parte (se faltar, reenvie a cena com criar_modelo, mantendo as mesmas peças e adicionando parte). A página /animacao.html grava o vídeo sozinha. As cenas tocam em sequência; o ideal é de 20 a 30 segundos no total. O usuário toca em Ver ou Gravar na página.',inputSchema:{type:'object',properties:{cenas:{type:'array',maxItems:20,items:{type:'object',properties:{acao:{enum:['andar','olhar','acenar','pular','comemorar','parado']},segundos:{type:'number',minimum:1,maximum:15},camera_angulo:{type:'number',description:'graus ao redor do personagem, 0 é de frente'},camera_distancia:{type:'number',description:'8 (perto) a 30 (longe)'},ceu:{enum:['dia','tarde','noite']}},required:['acao','segundos']}}},required:['cenas']}},
{name:'renderizar_cena',description:'Mostra uma imagem de prévia da animação no instante pedido.',inputSchema:{type:'object',properties:{segundo:{type:'number'}}}},
{name:'exportar_animacao',description:'Renderiza a animação no servidor, gera o MP4 e devolve o link de download. Entregue o link ao usuário. Exige peças com o campo parte e um roteiro de até 25 segundos.',inputSchema:{type:'object',properties:{}}},
{name:'listar_arquivos',description:'Lista os vídeos gerados.',inputSchema:{type:'object',properties:{}}},
{name:'baixar_arquivo',description:'Devolve os bytes de um vídeo gerado.',inputSchema:{type:'object',properties:{id:{type:'string'}},required:['id']}},
{name:'ver_cena',description:'Retorna as peças da cena atual.',inputSchema:{type:'object',properties:{}}}];
export default async (req) => {
  const url = new URL(req.url), sala = url.searchParams.get('sala') || '';
  const videos = getStore({ name: 'videos', consistency: 'strong' });
  if (url.pathname === '/arquivo') {
    const id = url.searchParams.get('id') || '';
    const dados = /^[a-f0-9-]{36}$/.test(id) && await videos.get(id, { type: 'arrayBuffer' });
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
  if (m.method === 'initialize') return ok({ protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'estudio3d', version: '1.0.0' } });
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
    const arquivos = (cena.arquivos || []).filter((f) => Date.now() - f.criado < 864e5);
    const link = (id) => ({ type: 'resource_link', uri: `${url.origin}/arquivo?id=${id}`, name: 'animacao.mp4', mimeType: 'video/mp4' });
    if (name === 'renderizar_cena') {
      const t = Math.max(0, Math.min(total - 1, +a.segundo || 3));
      return ok({ content: [{ type: 'image', mimeType: 'image/png', data: png(quadro(preparar(cena.pecas), roteiro, t)).toString('base64') }] });
    }
    if (name === 'exportar_animacao') {
      if (!cena.pecas.some((p) => p.parte)) return text('Nenhuma peça tem o campo parte. Use ver_cena e reenvie as peças com criar_modelo, marcando as do personagem.', true);
      if (total > 25) return text('O roteiro passa de 25 segundos. Encurte com criar_animacao.', true);
      try {
        const pronta = preparar(cena.pecas), enc = await HME.createH264MP4Encoder();
        enc.width = W; enc.height = H; enc.frameRate = FPS; enc.quantizationParameter = 28; enc.speed = 10; enc.initialize();
        for (let i = 0; i < Math.round(total * FPS); i++) enc.addFrameRgba(quadro(pronta, roteiro, i / FPS));
        enc.finalize();
        const mp4 = enc.FS.readFile(enc.outputFilename); enc.delete();
        if (mp4.length > 5e6) return text('O vídeo passou de 5 MB. Use menos peças ou um roteiro mais curto.', true);
        for (const f of (cena.arquivos || []).filter((f) => !arquivos.includes(f))) await videos.delete(f.id);
        const id = randomUUID();
        await videos.set(id, new Uint8Array(mp4).buffer);
        await store.setJSON(sala, { ...cena, arquivos: [...arquivos, { id, criado: Date.now(), bytes: mp4.length }] });
        return ok({ content: [{ type: 'text', text: `MP4 pronto (${total} s): ${link(id).uri}` }, link(id)] });
      } catch (e) { return text('Falha ao exportar: ' + e.message, true); }
    }
    if (name === 'listar_arquivos') return text(JSON.stringify(arquivos.map((f) => ({ ...f, url: link(f.id).uri }))));
    if (name === 'baixar_arquivo') {
      if (!arquivos.some((f) => f.id === a.id)) return text('Arquivo não encontrado.', true);
      const dados = await videos.get(a.id, { type: 'arrayBuffer' });
      return ok({ content: [{ type: 'resource', resource: { uri: link(a.id).uri, mimeType: 'video/mp4', blob: Buffer.from(dados).toString('base64') } }, link(a.id)] });
    }
    return text('Ferramenta ou argumentos inválidos.', true);
  }
  return Response.json({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Método não encontrado' } });
};
export const config = { path: ['/mcp', '/cena', '/arquivo'] };
