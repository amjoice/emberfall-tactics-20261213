// Emberfall Tactics — tiny synthesized sound: no audio files, all WebAudio.
// A soft plucked-string loop under the battle, and one-shot cues for moves,
// strikes, heals and the end of a chapter. M toggles it.

let ctx = null;
let muted = false;
let musicTimer = null;
let step = 0;

// A minor pentatonic figure, plucked slowly — campfire, not fanfare.
const NOTES = [220, 261.63, 329.63, 392, 329.63, 261.63, 196, 261.63];

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, seconds, type = 'sine', gain = 0.08, slideTo = null) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const now = ac.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(amp).connect(ac.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

export function startMusic() {
  if (musicTimer || muted) return;
  ensureContext();
  musicTimer = setInterval(() => {
    tone(NOTES[step % NOTES.length], 1.4, 'triangle', 0.028);
    if (step % 4 === 0) tone(NOTES[step % NOTES.length] / 2, 2.2, 'sine', 0.03);
    step++;
  }, 620);
}

export function toggleMute() {
  muted = !muted;
  if (muted && musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  if (!muted) startMusic();
  return muted;
}

export const sfx = {
  select: () => tone(660, 0.09, 'triangle', 0.05),
  move: () => tone(330, 0.12, 'sine', 0.04, 440),
  swing: () => tone(880, 0.16, 'sawtooth', 0.035, 220),
  hit: () => { tone(140, 0.22, 'square', 0.07, 70); tone(520, 0.1, 'triangle', 0.04); },
  miss: () => tone(500, 0.18, 'sine', 0.04, 900),
  heal: () => { tone(523, 0.3, 'sine', 0.05); setTimeout(() => tone(784, 0.4, 'sine', 0.05), 110); },
  fall: () => tone(392, 0.7, 'triangle', 0.07, 98),
  turn: () => tone(440, 0.14, 'triangle', 0.045),
  victory: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.6, 'triangle', 0.06), i * 160)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.7, 'triangle', 0.06), i * 200)),
};
