// The maker of heads (make.js) in a worker of its own, so that the page goes on turning and typing meanwhile. Speaks with ask.js: {no, do, ...} -> {no, at, words}* and then {no, got} or {no, wrong}.
const bring = () => import('./make.js');
// How the same thing is asked and answered with or without a worker
export async function serve(m, q, tell) {
  if (q.do === 'able') return { hairs: m.HAIRS || [], more: !!m.MORE };
  const r = q.do === 'make' ? await m.makeHead(q.file, { onProgress: tell, more: q.more, choices: q.choices }) : await m.remake(q.choices); let photo = r.photo; if (photo && !(photo instanceof ImageBitmap)) photo = await createImageBitmap(photo); return { ...r, photo };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = async ({ data: q }) => {
  try { const got = await serve(await bring(), q, (at, words) => self.postMessage({ no: q.no, at, words })); self.postMessage({ no: q.no, got }, got.photo ? [got.photo] : []); }
  catch (e) { self.postMessage({ no: q.no, wrong: { code: e?.code || null, words: e?.name === 'PhotoError' || e?.code ? e.message : '', why: String(e?.stack || e) } }); }
};
