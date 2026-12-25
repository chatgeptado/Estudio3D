// Gera a fala no ElevenLabs e calcula a abertura da boca (30 amostras por segundo).
export function envelope({ characters: c, character_start_times_seconds: a, character_end_times_seconds: b }) {
  const dur = b.length ? b[b.length-1] : 0, env = Array(Math.ceil(dur*30)+1).fill(0);
  c.forEach((ch, i) => {
    const l = ch.normalize('NFD')[0].toLowerCase();
    const v = l === 'a' ? 1 : 'eo'.includes(l) ? .8 : 'iu'.includes(l) ? .5 : 'mbp'.includes(l) ? 0 : /\p{L}|\d/u.test(l) ? .25 : 0;
    for (let k = Math.round(a[i]*30); k < Math.round(b[i]*30); k++) env[k] = v;
  });
  return { dur, env: env.map((v, i) => Math.round(100*(v + (env[i-1] ?? 0) + (env[i+1] ?? 0))/3)/100) };
}
export function palavras({ characters: c, character_start_times_seconds: a, character_end_times_seconds: b }) {
  const out = []; let w = null;
  c.forEach((ch, i) => {
    if (/\s/.test(ch)) { w = null; return; }
    if (!w) out.push(w = { p: '', de: a[i], ate: b[i] });
    w.p += ch; w.ate = b[i];
  });
  return out;
}
export async function gerarFala(texto, voz) {
  const chave = process.env.ELEVENLABS_API_KEY;
  if (!chave) throw new Error('Falta a variável ELEVENLABS_API_KEY no Netlify.');
  const id = voz || process.env.ELEVENLABS_VOICE_ID;
  if (!/^[A-Za-z0-9]{10,40}$/.test(id || '')) throw new Error('Informe voz_id ou defina ELEVENLABS_VOICE_ID no Netlify.');
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${id}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST', headers: { 'xi-api-key': chave, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: texto, model_id: 'eleven_multilingual_v2' }) });
  if (!r.ok) throw new Error(`ElevenLabs respondeu HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return { mp3: Buffer.from(j.audio_base64, 'base64'), alinhamento: j.alignment };
}
