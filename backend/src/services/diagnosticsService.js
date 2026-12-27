'use strict';

function burnCpuSlice(durationMs) {
  const end = Date.now() + durationMs;
  let value = 0;
  while (Date.now() < end) {
    value += Math.sqrt(Math.random() * 10000);
  }
  return value;
}

function createDiagnosticsService({ maxSeconds = 90, metrics = null, runner = burnCpuSlice } = {}) {
  let state = {
    active: false,
    startedAt: null,
    endsAt: null,
    durationSeconds: 0
  };
  let timer = null;

  function clampDuration(input) {
    const parsed = Number(input);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return Math.min(30, maxSeconds);
    }
    return Math.min(Math.round(parsed), maxSeconds);
  }

  function startCpuStress(durationSeconds) {
    const safeDuration = clampDuration(durationSeconds);
    if (state.active) {
      return { alreadyRunning: true, ...state };
    }

    const now = Date.now();
    state = {
      active: true,
      startedAt: new Date(now).toISOString(),
      endsAt: new Date(now + safeDuration * 1000).toISOString(),
      durationSeconds: safeDuration
    };

    if (metrics) {
      metrics.cpuStressActive.set(1);
    }

    const tick = () => {
      if (!state.active) return;
      const remaining = new Date(state.endsAt).getTime() - Date.now();
      if (remaining <= 0) {
        stopCpuStress();
        return;
      }
      runner(Math.min(180, remaining));
      timer = setTimeout(tick, 20);
      if (typeof timer.unref === 'function') timer.unref();
    };

    timer = setTimeout(tick, 0);
    if (typeof timer.unref === 'function') timer.unref();

    return { alreadyRunning: false, ...state };
  }

  function stopCpuStress() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    state = {
      active: false,
      startedAt: state.startedAt,
      endsAt: new Date().toISOString(),
      durationSeconds: state.durationSeconds
    };
    if (metrics) {
      metrics.cpuStressActive.set(0);
    }
    return { ...state };
  }

  function getStatus() {
    return { ...state };
  }

  return { clampDuration, startCpuStress, stopCpuStress, getStatus };
}

module.exports = { burnCpuSlice, createDiagnosticsService };
