import { getStore } from '@netlify/blobs';
const vec={type:'array',items:{type:'number'},minItems:3,maxItems:3};
const tools=[
{name:'criar_modelo',description:'Cria personagem, cenário ou objeto 3D com peças. Y é para cima, o chão é y=0, área de cerca de 14x14, rotação em graus. Substitui a cena, a menos que somar=true. Personagem de frente para +z, perto de x=0 z=0, cerca de 7 de altura, cada peça com o campo parte.',inputSchema:{type:'object',properties:{somar:{type:'boolean'},pecas:{type:'array',items:{type:'object',properties:{forma:{enum:['caixa','esfera','cilindro','cone']},cor:{type:'string',description:'#rrggbb'},posicao:vec,tamanho:vec,rotacao:vec,parte:{enum:['corpo','cabeca','braco_e','braco_d','perna_e','perna_d'],description:'Obrigatório em toda peça do personagem, para ele poder ser animado. Omita no cenário.'}},required:['forma','posicao','tamanho']}}},required:['pecas']}},
{name:'criar_animacao',description:'Define o roteiro da animação. Anima as peças que têm o campo parte (se faltar, reenvie a cena com criar_modelo, mantendo as mesmas peças e adicionando parte). A página /animacao.html grava o vídeo sozinha. As cenas tocam em sequência; o ideal é de 20 a 30 segundos no total. O usuário toca em Ver ou Gravar na página.',inputSchema:{type:'object',properties:{cenas:{type:'array',maxItems:20,items:{type:'object',properties:{acao:{enum:['andar','olhar','acenar','pular','comemorar','parado']},segundos:{type:'number',minimum:1,maximum:15},camera_angulo:{type:'number',description:'graus ao redor do personagem, 0 é de frente'},camera_distancia:{type:'number',description:'8 (perto) a 30 (longe)'},ceu:{enum:['dia','tarde','noite']}},required:['acao','segundos']}}},required:['cenas']}},
{name:'ver_cena',description:'Retorna as peças da cena atual.',inputSchema:{type:'object',properties:{}}}];
export default async (req) => {
  const url = new URL(req.url), sala = url.searchParams.get('sala') || '';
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
    return text('Ferramenta ou argumentos inválidos.', true);
  }
  return Response.json({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Método não encontrado' } });
};
export const config = { path: ['/mcp', '/cena'] };
