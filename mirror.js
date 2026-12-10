import { $, say, media, download } from './shared.js';
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODELS = 'https://storage.googleapis.com/mediapipe-models/';
const video = $('mcam'), cv = $('draw'), ctx = cv.getContext('2d'), stick = $('stick');
let mode, frame, run = 0, face, hands, analyser, audio, writing = false, last = null, history = [], color = '#c4122f';

['#c4122f', '#d9607e', '#b9776a', '#7b1f52', '#ff6f61'].forEach((c, i) => {
  const b = document.createElement('button');
  b.className = 'shade'; b.style.background = c;
  b.ariaLabel = ['Classic red', 'Rose pink', 'Nude', 'Berry', 'Coral'][i];
  b.ariaPressed = i === 0;
  b.onclick = () => { color = c; $('tip').setAttribute('fill', c); [...$('shades').children].forEach(x => x.ariaPressed = x === b); };
  $('shades').append(b);
});
$('tip').setAttribute('fill', color);

const addFog = alpha => { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(232,232,238,${alpha})`; ctx.fillRect(0, 0, cv.width, cv.height); };
const remember = () => { history.push(ctx.getImageData(0, 0, cv.width, cv.height)); if (history.length > 10) history.shift(); };
function line(p) {
  if (!last) { remember(); last = p; }
  ctx.globalCompositeOperation = mode === 'fog' ? 'destination-out' : 'source-over';
  ctx.strokeStyle = color; ctx.lineCap = 'round';
  ctx.lineWidth = cv.width * (mode === 'fog' ? .04 : .016);
  ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
  last = p;
  if (mode === 'lip') place(p);
}
function place(p) { stick.removeAttribute('hidden'); stick.style.left = p.x / cv.width * 100 + '%'; stick.style.top = p.y / cv.height * 100 + '%'; }
const point = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; };
let touching = false;
cv.onpointerdown = e => { touching = true; last = null; cv.setPointerCapture(e.pointerId); line(point(e)); };
cv.onpointermove = e => { if (touching) line(point(e)); };
cv.onpointerup = cv.onpointercancel = () => { touching = false; last = null; };

export function closeMirror() { run++; cancelAnimationFrame(frame); audio?.close(); audio = analyser = null; }

export async function openMirror(view) {
  const mine = run;
  mode = view; writing = touching = false; last = null; history = [];
  ctx.clearRect(0, 0, cv.width, cv.height); stick.setAttribute('hidden', '');
  $('shades').hidden = view === 'fog'; $('fogBtn').hidden = view === 'lip';
  $('hint').textContent = view === 'fog' ? 'Blow into the mic, then write with your finger on the screen or point one finger up at the camera.' : 'Open palm starts. Point with your index finger to write. Closed fist stops.';
  video.srcObject = await media({ video: { facingMode: 'user' } });
  await video.play();
  cv.width = video.videoWidth; cv.height = video.videoHeight; history = [];
  if (view === 'fog') {
    try {
      const mic = await media({ audio: { noiseSuppression: false, echoCancellation: false, autoGainControl: false } });
      audio = new AudioContext(); analyser = audio.createAnalyser();
      audio.createMediaStreamSource(mic).connect(analyser);
    } catch (e) { if (mine !== run) return; say('No microphone. Use the Add fog button.'); }
  }
  say('Loading tracking…');
  const lib = await import(CDN + '/vision_bundle.mjs');
  const files = await lib.FilesetResolver.forVisionTasks(CDN + '/wasm');
  const options = path => ({ baseOptions: { modelAssetPath: MODELS + path }, runningMode: 'VIDEO' });
  if (view === 'fog') face ??= await lib.FaceLandmarker.createFromOptions(files, { ...options('face_landmarker/face_landmarker/float16/1/face_landmarker.task'), outputFaceBlendshapes: true });
  hands ??= await lib.GestureRecognizer.createFromOptions(files, options('gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task'));
  if (mine !== run) return;
  say('');
  const samples = new Float32Array(2048);
  let drawingByHand = false;
  const loop = () => {
    const now = performance.now();
    if (analyser) {
      analyser.getFloatTimeDomainData(samples);
      const loud = Math.sqrt(samples.reduce((s, v) => s + v * v, 0) / samples.length) > .1;
      const shapes = loud && face.detectForVideo(video, now).faceBlendshapes[0]?.categories;
      const score = n => shapes.find(c => c.categoryName === n).score;
      if (shapes && (score('jawOpen') > .08 || score('mouthPucker') > .4 || score('mouthFunnel') > .2)) addFog(.08);
    }
    const result = hands.recognizeForVideo(video, now);
    const lm = result.landmarks[0], gesture = result.gestures[0]?.[0].categoryName;
    if (gesture === 'Open_Palm') writing = true;
    if (gesture === 'Closed_Fist') writing = false;
    if (lm && !touching) {
      const p = { x: (1 - lm[8].x) * cv.width, y: lm[8].y * cv.height };
      const on = mode === 'fog' ? gesture === 'Pointing_Up' : writing && gesture !== 'Open_Palm';
      if (mode === 'lip') place(p);
      if (on) { line(p); drawingByHand = true; }
      else if (drawingByHand) { last = null; drawingByHand = false; }
    } else if (drawingByHand) { last = null; drawingByHand = false; }
    frame = requestAnimationFrame(loop);
  };
  loop();
}
$('fogBtn').onclick = () => addFog(.9);
$('undo').onclick = () => { const h = history.pop(); if (h) ctx.putImageData(h, 0, 0); };
$('clearM').onclick = () => { remember(); ctx.clearRect(0, 0, cv.width, cv.height); };
$('saveM').onclick = () => {
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
  const x = c.getContext('2d');
  x.save(); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(video, 0, 0); x.restore();
  x.drawImage(cv, 0, 0); download(c, 'vanity-mirror.png');
};
