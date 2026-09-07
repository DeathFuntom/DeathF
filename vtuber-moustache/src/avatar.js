const avatar = document.querySelector('#avatar');
const head = document.querySelector('#headRig');
const avatarWrap = document.querySelector('#avatarWrap');
const status = document.querySelector('.status');
const statusText = document.querySelector('#trackingStatus');
const webcam = document.querySelector('#webcam');
const trackingButton = document.querySelector('#trackingButton');
const speechButton = document.querySelector('#speechButton');
const buttons = [...document.querySelectorAll('[data-expression]')];
const parts = {
  browLeft: document.querySelector('#browLeft'), browRight: document.querySelector('#browRight'),
  lidLeft: document.querySelector('#lidLeft'), lidRight: document.querySelector('#lidRight'),
  mouth: document.querySelector('#mouth'), tongue: document.querySelector('#tongue'),
  pupilLeft: document.querySelector('#pupilLeft'), pupilRight: document.querySelector('#pupilRight'),
};
let expression = 'neutral'; let tracking = false; let stream; let cameraStream; let audioContext; let analyser; let data;

const poses = {
  neutral: { brow: 0, lid: 0, mouth: 1 },
  angry: { brow: 12, lid: 4, mouth: .65 },
  happy: { brow: -3, lid: 8, mouth: 1.75 },
  surprised: { brow: -12, lid: -7, mouth: 2.2 },
  sleepy: { brow: 4, lid: 19, mouth: .65 },
};
function setExpression(name) {
  expression = name; const p = poses[name];
  parts.browLeft.style.transform = `rotate(${-p.brow}deg) translateY(${p.brow / 2}px)`;
  parts.browRight.style.transform = `rotate(${p.brow}deg) translateY(${p.brow / 2}px)`;
  parts.lidLeft.style.transform = `translateY(${p.lid}px)`;
  parts.lidRight.style.transform = `translateY(${p.lid}px)`;
  if (!avatarWrap.classList.contains('talking')) parts.mouth.style.transform = `scaleY(${p.mouth})`;
  buttons.forEach((button) => button.classList.toggle('active', button.dataset.expression === name));
}
function setHead(x = 0, y = 0, z = 0) {
  head.style.transformOrigin = '400px 470px';
  head.style.transform = `translate(${x}px, ${y}px) rotate(${z}deg)`;
  avatarWrap.style.transform = `translate(${x * .35}px, ${y * .25}px)`;
  parts.pupilLeft?.style.setProperty('transform', `translate(${x * .22}px, ${y * .18}px)`);
  parts.pupilRight?.style.setProperty('transform', `translate(${x * .22}px, ${y * .18}px)`);
}
function speak() {
  avatarWrap.classList.toggle('talking');
  const p = poses[expression];
  parts.mouth.style.transform = avatarWrap.classList.contains('talking') ? `scaleY(${Math.max(2.4, p.mouth)})` : `scaleY(${p.mouth})`;
  parts.tongue.style.opacity = avatarWrap.classList.contains('talking') ? '1' : '0';
}
function manualMotion(event) {
  if (tracking) return;
  const rect = avatar.getBoundingClientRect();
  setHead(((event.clientX - rect.left) / rect.width - .5) * 32, ((event.clientY - rect.top) / rect.height - .5) * 20, ((event.clientX - rect.left) / rect.width - .5) * 5);
}
async function startAudio() {
  if (audioContext) return;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    audioContext = new AudioContext(); analyser = audioContext.createAnalyser(); analyser.fftSize = 256;
    audioContext.createMediaStreamSource(stream).connect(analyser); data = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => { if (!analyser) return; analyser.getByteFrequencyData(data); const volume = data.reduce((a, b) => a + b, 0) / data.length; if (tracking) { parts.mouth.style.transform = `scaleY(${poses[expression].mouth + Math.min(volume / 17, 2.2)})`; parts.tongue.style.opacity = volume > 12 ? '1' : '0'; } requestAnimationFrame(tick); }; tick();
  } catch { /* Visual controls remain available without microphone access. */ }
}
async function toggleTracking() {
  if (tracking) {
    tracking = false; cameraStream?.getTracks().forEach((track) => track.stop()); cameraStream = undefined; webcam.pause(); webcam.srcObject = null; status.classList.remove('live'); statusText.textContent = 'Ручной режим'; trackingButton.textContent = '◉ Включить камеру'; setHead(); return;
  }
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } });
    webcam.srcObject = cameraStream; await webcam.play(); tracking = true; status.classList.add('live'); statusText.textContent = 'Камера активна'; trackingButton.textContent = '◉ Отключить камеру';
    await startAudio(); trackLoop();
  } catch (error) { statusText.textContent = 'Нет доступа к камере'; console.warn(error); }
}
function trackLoop() {
  if (!tracking) return;
  // Lightweight, privacy-safe fallback: use the centered camera feed and live microphone for lip-sync.
  // For production face landmarks, follow README to connect VTube Studio/Live2D tracking.
  requestAnimationFrame(trackLoop);
}
buttons.forEach((button) => button.addEventListener('click', () => setExpression(button.dataset.expression)));
speechButton.addEventListener('click', speak); trackingButton.addEventListener('click', toggleTracking);
document.addEventListener('pointermove', manualMotion);
document.addEventListener('keydown', (event) => { if (/^[1-5]$/.test(event.key)) setExpression(['neutral', 'angry', 'happy', 'surprised', 'sleepy'][Number(event.key) - 1]); if (event.code === 'Space') { event.preventDefault(); speak(); } if (event.key.toLowerCase() === 't') toggleTracking(); if (event.key.toLowerCase() === 'r') setHead(); });
setExpression('neutral');
