export const TIMER_STORAGE_KEY = 'timerState';
export const TIMER_ALARM_NAME = 'focusblock:timer-end';
export const DEFAULT_DURATION_SECONDS = 7200;

export function normalizeTimerState(rawState) {
  if (!rawState || typeof rawState !== 'object') {
    return {
      durationSeconds: DEFAULT_DURATION_SECONDS,
      remainingSeconds: DEFAULT_DURATION_SECONDS,
      running: false,
      endTime: null,
      finished: false,
      ringing: false,
      overtimeStartTime: null,
    };
  }

  const durationSeconds =
    Number.isFinite(rawState.durationSeconds) && rawState.durationSeconds >= 60
      ? Math.round(rawState.durationSeconds)
      : DEFAULT_DURATION_SECONDS;

  const running = Boolean(rawState.running) && Number.isFinite(rawState.endTime);
  const endTime = running ? rawState.endTime : null;
  const remainingSeconds =
    Number.isFinite(rawState.remainingSeconds) && rawState.remainingSeconds >= 0
      ? Math.round(rawState.remainingSeconds)
      : durationSeconds;
  const finished = !running && Boolean(rawState.finished);
  const ringing = !running && Boolean(rawState.ringing);
  const overtimeStartTime =
    finished && Number.isFinite(rawState.overtimeStartTime) ? rawState.overtimeStartTime : null;

  return {
    durationSeconds,
    remainingSeconds,
    running,
    endTime,
    finished,
    ringing,
    overtimeStartTime,
  };
}

export function getOvertimeSeconds(timerState, now = Date.now()) {
  if (!timerState.finished || !timerState.overtimeStartTime) {
    return 0;
  }
  return Math.max(0, Math.floor((now - timerState.overtimeStartTime) / 1000));
}

export function getRemainingSeconds(timerState, now = Date.now()) {
  if (!timerState.running || !timerState.endTime) {
    return Math.max(0, Math.round(timerState.remainingSeconds));
  }
  return Math.max(0, Math.ceil((timerState.endTime - now) / 1000));
}

export function formatDuration(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
}

export async function loadTimerState() {
  const stored = await chrome.storage.local.get(TIMER_STORAGE_KEY);
  return normalizeTimerState(stored[TIMER_STORAGE_KEY]);
}

export async function saveTimerState(timerState) {
  const normalized = normalizeTimerState(timerState);
  await chrome.storage.local.set({
    [TIMER_STORAGE_KEY]: normalized,
  });
  return normalized;
}
