// Renderiza o MP4 em partes: quando o tempo da função está acabando, ela chama a si mesma
// para continuar. Assim vídeos longos cabem no limite de 15 minutos do Netlify.
import { getStore } from '@netlify/blobs';
import ffmpeg from 'ffmpeg-static';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';
import { writeFile, readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preparar, quadro, motor, medidas } from '../render.mjs';
import { trilha } from '../trilha.mjs';
import { wav } from '../sons.js';
const rodar = promisify(execFile);
const SEGUNDOS_PARTE = 5, ORCAMENTO = Number(process.env.RENDER_MINUTOS || 12)*6e4;

async function renderizarParte(arquivo, cena, anim, job, de, ate, avisar) {
  const [w, h] = medidas(job.formato, job.resolucao), k = job.qualidade === 'alta' ? 1.5 : 1;
  const W = Math.round(w*k/2)*2, H = Math.round(h*k/2)*2;
  // Taxa máxima calculada para o vídeo inteiro caber em ~17 MB.
  const teto = Math.max(150, Math.min(job.fps === 60 ? 5000 : 3500, Math.floor(17e6*8/job.duracao/1000) - 100));
  const p = spawn(ffmpeg, ['-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',`${W}x${H}`,'-r',String(job.fps),'-i','-',
    '-vf',`scale=${w}:${h}:flags=lanczos`,'-c:v','libx264','-preset','veryfast','-crf','23','-maxrate',`${teto}k`,'-bufsize',`${teto*2}k`,'-pix_fmt','yuv420p','-g',String(job.fps*2), arquivo]);
  let erro = ''; p.stderr.on('data', (d) => { erro = (erro + d).slice(-500); });
  p.stdin.on('error', () => {});
  const fim = new Promise((ok, falha) => { p.on('error', falha); p.on('close', (c) => c ? falha(new Error('ffmpeg: ' + erro)) : ok()); });
  fim.catch(() => {});
  for (let i = de; i < ate; i++) {
    if (p.exitCode !== null) break;
    if (!p.stdin.write(Buffer.from(quadro(cena, anim, i/job.fps, W, H)))) await Promise.race([once(p.stdin, 'drain'), fim]);
    await avisar(i);
  }
  p.stdin.end();
  await fim;
}

export default async (req) => {
  const inicio = Date.now();
  const { chave } = await req.json();
  const jobs = getStore({ name: 'jobs', consistency: 'strong' }), videos = getStore({ name: 'videos', consistency: 'strong' }), audios = getStore({ name: 'audios', consistency: 'strong' });
  const job = await jobs.get(chave, { type: 'json' });
  if (!job || !['na fila','continuando'].includes(job.status)) return;
  const salvar = (dados) => jobs.setJSON(chave, Object.assign(job, dados, { atualizado: Date.now(), memoriaMB: Math.round(process.memoryUsage().rss/1e6) }));
  let dir;
  const limpar = async () => { for (let i = 0; i < (job.partes || 0); i++) await videos.delete(`partes/${job.id}/${i}`); };
  try {
    await salvar({ status: 'renderizando' });
    dir = await mkdtemp(join(tmpdir(), 'video-'));
    const cena = preparar(job.pecas), anim = motor(job.roteiro, job.falas, { legendas: job.legendas, atores: job.atores });
    const total = anim(0).total, n = Math.round(total*job.fps), porParte = SEGUNDOS_PARTE*job.fps, partes = Math.ceil(n/porParte);
    job.duracao = total; job.partes = partes;
    let feitas = job.feitas || 0, aviso = Date.now(), maisLenta = 0;
    while (feitas < partes) {
      if (maisLenta && Date.now() - inicio + maisLenta*1.3 > ORCAMENTO) {
        await salvar({ status: 'continuando', feitas });
        const r = await fetch(`${job.origem}/exportar`, { method: 'POST', body: JSON.stringify({ chave }) });
        if (!r.ok) throw new Error(`não consegui continuar a renderização (HTTP ${r.status})`);
        return;
      }
      const t0 = Date.now(), arquivo = join(dir, `p${feitas}.mp4`);
      await renderizarParte(arquivo, cena, anim, job, feitas*porParte, Math.min(n, (feitas+1)*porParte), async (i) => {
        if (Date.now() - aviso < 4000) return;
        aviso = Date.now(); await salvar({ progresso: Math.round(95*i/n), quadro: i });
      });
      await videos.set(`partes/${job.id}/${feitas}`, new Uint8Array(await readFile(arquivo)).buffer);
      feitas++; maisLenta = Math.max(maisLenta, Date.now() - t0);
      await salvar({ feitas, progresso: Math.round(95*Math.min(n, feitas*porParte)/n) });
    }
    // Junta as partes sem recodificar e adiciona o som.
    let lista = '';
    for (let i = 0; i < partes; i++) {
      const d = await videos.get(`partes/${job.id}/${i}`, { type: 'arrayBuffer' });
      if (!d) throw new Error(`parte ${i} do vídeo não encontrada`);
      await writeFile(join(dir, `p${i}.mp4`), Buffer.from(d));
      lista += `file 'p${i}.mp4'\n`;
    }
    await writeFile(join(dir, 'lista.txt'), lista);
    const entradas = ['-y','-loglevel','error','-f','concat','-safe','0','-i',join(dir, 'lista.txt')], filtros = [], rotulos = [];
    const efeitos = trilha(cena, anim, job);
    if (efeitos) { await writeFile(join(dir, 'efeitos.wav'), wav(efeitos)); entradas.push('-i', join(dir, 'efeitos.wav')); rotulos.push('[1:a]'); }
    for (const [i, f] of (job.falas || []).entries()) {
      const d = await audios.get(`${job.sala}/${f.id}`, { type: 'arrayBuffer' });
      if (!d) throw new Error('áudio de uma fala não encontrado');
      await writeFile(join(dir, `${i}.mp3`), Buffer.from(d));
      const entrada = rotulos.length + 1;
      entradas.push('-i', join(dir, `${i}.mp3`));
      filtros.push(`[${entrada}:a]aresample=44100,adelay=${Math.round(f.inicio*1000)}:all=1[f${i}]`);
      rotulos.push(`[f${i}]`);
    }
    const saida = join(dir, 'final.mp4');
    if (rotulos.length) {
      filtros.push(`${rotulos.join('')}amix=inputs=${rotulos.length}:duration=longest:normalize=0,alimiter=limit=0.85:level=false,apad[som]`);
      entradas.push('-filter_complex', filtros.join(';'), '-map','0:v','-map','[som]','-c:a','aac','-b:a','96k','-ar','44100');
    }
    entradas.push('-c:v','copy','-t',String(n/job.fps),'-movflags','+faststart', saida);
    await rodar(ffmpeg, entradas, { maxBuffer: 1e7 });
    const mp4 = new Uint8Array(await readFile(saida));
    if (mp4.length > 19.5e6) throw new Error('vídeo maior que 19 MB; use fps ou resolução menores');
    await videos.set(job.id, mp4.buffer);
    await limpar();
    await salvar({ status: 'pronto', progresso: 100, bytes: mp4.length, quadros: n });
  } catch (e) { console.error(job.id, e); await limpar().catch(() => {}); await salvar({ status: 'erro', erro: String(e.message || e).slice(0, 400) }); }
  finally { if (dir) await rm(dir, { recursive: true, force: true }); }
};
export const config = { background: true, path: '/exportar' };
