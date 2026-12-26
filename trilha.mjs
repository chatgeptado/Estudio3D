// Junta todos os sons de um vídeo (pedidos pela IA, do movimento e do clima) numa trilha.
import { mixar, automaticos } from './sons.js';
const AMBIENTE = { chuva: ['chuva', .5], neve: ['vento', .35], folhas: ['vento', .25], poeira: ['vento', .45], fogo: ['fogo', .5] };
export function trilha(cena, anim, job) {
  const total = anim(0).total, lista = [...(job.sons || [])];
  if (job.musica) lista.push({ nome: job.musica, inicio: 0, volume: .4 });
  let ini = 0, anterior = {};
  job.roteiro.forEach((c, i) => {
    for (const s of c.sons || []) lista.push({ ...s, inicio: ini + (+s.em || 0) });
    // Som do clima: um trecho contínuo enquanto o efeito durar.
    const agora = {};
    for (const e of c.efeitos || []) if (AMBIENTE[e]) {
      const [nome, volume] = AMBIENTE[e];
      agora[e] = anterior[e] || lista[lista.push({ nome, volume, inicio: ini, duracao: 0, repetir: true }) - 1];
      agora[e].duracao += +c.segundos;
    }
    anterior = agora; ini += +c.segundos;
  });
  if (job.roteiro[0]?.sons_automaticos !== false) {
    for (const nome of Object.keys(cena.atores)) lista.push(...automaticos(nome ? (t) => anim.ator(nome, t) : anim, total));
  }
  return lista.length ? mixar(lista, total, job.falas || []) : null;
}
