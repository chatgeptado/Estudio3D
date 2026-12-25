import { getStore } from '@netlify/blobs';
import HME from 'h264-mp4-encoder';
import ffmpeg from 'ffmpeg-static';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { writeFile, readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preparar, quadro, motor } from '../render.mjs';
// Junta as falas (cada uma no seu segundo) ao vídeo mudo.
async function sonorizar(video, falas, sala, segundos) {
  const audios = getStore({ name: 'audios', consistency: 'strong' }), dir = await mkdtemp(join(tmpdir(), 'som-'));
  try {
    const args = ['-y', '-i', join(dir, 'v.mp4')];
    await writeFile(join(dir, 'v.mp4'), video);
    for (const [i, f] of falas.entries()) {
      const d = await audios.get(`${sala}/${f.id}`, { type: 'arrayBuffer' });
      if (!d) throw new Error('áudio de uma fala não encontrado');
      await writeFile(join(dir, `${i}.mp3`), Buffer.from(d));
      args.push('-i', join(dir, `${i}.mp3`));
    }
    const atrasos = falas.map((f, i) => `[${i+1}:a]aresample=44100,adelay=${Math.round(f.inicio*1000)}:all=1[a${i}]`);
    const mistura = falas.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${falas.length}:duration=longest:normalize=0,apad[som]`;
    args.push('-filter_complex', [...atrasos, mistura].join(';'), '-map', '0:v', '-map', '[som]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-t', String(segundos), '-movflags', '+faststart', join(dir, 's.mp4'));
    await promisify(execFile)(ffmpeg, args, { maxBuffer: 1e7 });
    return new Uint8Array(await readFile(join(dir, 's.mp4')));
  } finally { await rm(dir, { recursive: true, force: true }); }
}
export default async (req) => {
  const { chave } = await req.json();
  const jobs = getStore({ name: 'jobs', consistency: 'strong' }), videos = getStore({ name: 'videos', consistency: 'strong' });
  const job = await jobs.get(chave, { type: 'json' });
  if (!job || job.status !== 'na fila') return;
  const salvar = (dados) => jobs.setJSON(chave, Object.assign(job, dados, { atualizado: Date.now(), memoriaMB: Math.round(process.memoryUsage().rss/1e6) }));
  try {
    await salvar({ status: 'renderizando', progresso: 0 });
    const cena = preparar(job.pecas), anim = motor(job.roteiro, job.falas), n = Math.round(anim(0).total * job.fps);
    const W = job.resolucao, H = W*16/9, enc = await HME.createH264MP4Encoder();
    Object.assign(enc, { width: W, height: H, frameRate: job.fps, quantizationParameter: 34, speed: 8, groupOfPictures: job.fps*2 });
    enc.initialize();
    for (let i = 0; i < n; i++) {
      enc.addFrameRgba(quadro(cena, anim, i/job.fps, W, H));
      if (i % job.fps === 0) { await salvar({ progresso: Math.round(100*i/n), quadro: i }); console.log(job.id, i, n, job.memoriaMB); }
    }
    enc.finalize();
    let mp4 = new Uint8Array(enc.FS.readFile(enc.outputFilename)); enc.delete();
    if (job.falas?.length) mp4 = await sonorizar(mp4, job.falas, job.sala, n/job.fps);
    if (mp4.length > 19e6) throw new Error('vídeo maior que 19 MB; use fps ou resolução menores');
    await videos.set(job.id, mp4.buffer);
    await salvar({ status: 'pronto', progresso: 100, bytes: mp4.length, quadros: n });
  } catch (e) { console.error(job.id, e); await salvar({ status: 'erro', erro: String(e.message || e) }); }
};
export const config = { background: true, path: '/exportar' };
