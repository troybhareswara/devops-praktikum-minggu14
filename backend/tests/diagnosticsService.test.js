'use strict';

const { createDiagnosticsService } = require('../src/services/diagnosticsService');

describe('diagnosticsService', () => {
  it('clamps stress duration safely within bounds', () => {
    const svc = createDiagnosticsService({ maxSeconds: 60, runner: vi.fn() });
    expect(svc.clampDuration(undefined)).toBe(30);
    expect(svc.clampDuration(-10)).toBe(30);
    expect(svc.clampDuration(120)).toBe(60);
    expect(svc.clampDuration(15)).toBe(15);
  });

  it('starts and stops cpu stress test and updates metric gauge', async () => {
    const metrics = { cpuStressActive: { set: vi.fn() } };
    const runner = vi.fn();
    const svc = createDiagnosticsService({ maxSeconds: 60, metrics, runner });

    const started = svc.startCpuStress(2);
    expect(started.active).toBe(true);
    expect(started.alreadyRunning).toBe(false);
    expect(metrics.cpuStressActive.set).toHaveBeenCalledWith(1);

    const duplicate = svc.startCpuStress(2);
    expect(duplicate.alreadyRunning).toBe(true);

    const stopped = svc.stopCpuStress();
    expect(stopped.active).toBe(false);
    expect(metrics.cpuStressActive.set).toHaveBeenCalledWith(0);
    expect(svc.getStatus().active).toBe(false);
  });
});
