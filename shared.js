export const $ = id => document.getElementById(id);
export const say = t => $('msg').textContent = t;
let streams = [], visit = 0;
export function stopAll() {
  visit++; streams.forEach(s => s.getTracks().forEach(t => t.stop())); streams = [];
}
export async function media(constraints) {
  const mine = visit;
  const s = await navigator.mediaDevices.getUserMedia(constraints);
  if (mine !== visit) { s.getTracks().forEach(t => t.stop()); throw new Error('Closed'); }
  streams.push(s);
  return s;
}
export function download(canvas, name) {
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png'); a.download = name; a.click();
}
