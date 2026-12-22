let audioCtx = null;
let repeatIntervalId = null;
let isAlarmRunning = false;

function ensureAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playChimeOnce() {
  if (!isAlarmRunning) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const notes = [
    { frequency: 523.25, start: 0, duration: 0.22 },
    { frequency: 659.25, start: 0.2, duration: 0.24 },
    { frequency: 783.99, start: 0.4, duration: 0.4 },
  ];

  notes.forEach(({ frequency, start, duration }) => {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime + start);

    gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);

    oscillator.connect(gain);
    gain.connect(ctx.destination);

    oscillator.start(ctx.currentTime + start);
    oscillator.stop(ctx.currentTime + start + duration + 0.02);
  });
}

function startAlarmLoop() {
  if (isAlarmRunning) return;
  isAlarmRunning = true;
  playChimeOnce();
  repeatIntervalId = setInterval(() => {
    playChimeOnce();
  }, 1500);
}

function stopAlarmLoop() {
  isAlarmRunning = false;
  if (repeatIntervalId !== null) {
    clearInterval(repeatIntervalId);
    repeatIntervalId = null;
  }
  if (audioCtx) {
    const currentCtx = audioCtx;
    audioCtx = null;
    currentCtx.close().catch(() => {});
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'focusblock:play-timer-sound') {
    startAlarmLoop();
    sendResponse({ ok: true });
    return false;
  }

  if (message?.type === 'focusblock:stop-timer-sound') {
    stopAlarmLoop();
    sendResponse({ ok: true });
    return false;
  }

  return false;
});
