import { getStore } from '@netlify/blobs';
import HME from 'h264-mp4-encoder';
import { preparar, quadro, motor } from '../render.mjs';
export default async (req) => {
  const { chave } = await req.json();
  const jobs = getStore({ name: 'jobs', consistency: 'strong' }), videos = getStore({ name: 'videos', consistency: 'strong' });
  const job = await jobs.get(chave, { type: 'json' });
  if (!job || job.status !== 'na fila') return;
  const salvar = (dados) => jobs.setJSON(chave, Object.assign(job, dados, { atualizado: Date.now(), memoriaMB: Math.round(process.memoryUsage().rss/1e6) }));
  try {
    await salvar({ status: 'renderizando', progresso: 0 });
    const cena = preparar(job.pecas), anim = motor(job.roteiro), n = Math.round(anim(0).total * job.fps);
    const W = job.resolucao, H = W*16/9, enc = await HME.createH264MP4Encoder();
    Object.assign(enc, { width: W, height: H, frameRate: job.fps, quantizationParameter: 34, speed: 8, groupOfPictures: job.fps*2 });
    enc.initialize();
    for (let i = 0; i < n; i++) {
      enc.addFrameRgba(quadro(cena, anim, i/job.fps, W, H));
      if (i % job.fps === 0) { await salvar({ progresso: Math.round(100*i/n), quadro: i }); console.log(job.id, i, n, job.memoriaMB); }
    }
    enc.finalize();
    const mp4 = new Uint8Array(enc.FS.readFile(enc.outputFilename)); enc.delete();
    if (mp4.length > 19e6) throw new Error('vídeo maior que 19 MB; use fps ou resolução menores');
    await videos.set(job.id, mp4.buffer);
    await salvar({ status: 'pronto', progresso: 100, bytes: mp4.length, quadros: n });
  } catch (e) { console.error(job.id, e); await salvar({ status: 'erro', erro: String(e.message || e) }); }
};
export const config = { background: true, path: '/exportar' };
