async function fetchJson(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

async function refreshHealth() {
  const badge = document.getElementById('health-badge');
  const liveStatus = document.getElementById('live-status');
  const liveMeta = document.getElementById('live-meta');
  const readyStatus = document.getElementById('ready-status');
  const readyMeta = document.getElementById('ready-meta');

  try {
    const live = await fetchJson('/healthz/live');
    liveStatus.textContent = live.status.toUpperCase();
    const releaseLabel = live.release ? ` | ${live.release}` : '';
    const uptimeLabel = typeof live.uptimeSeconds === 'number' ? ` | uptime ${live.uptimeSeconds}s` : '';
    liveMeta.textContent = `service: ${live.service}${releaseLabel}${uptimeLabel}`;
  } catch (err) {
    liveStatus.textContent = 'DOWN';
    liveMeta.textContent = err.message;
  }

  try {
    const ready = await fetchJson('/healthz/ready');
    readyStatus.textContent = ready.status.toUpperCase();
    readyMeta.textContent = `v${ready.version} | db: ${ready.checks.postgres} | redis: ${ready.checks.redis}`;
    badge.textContent = `Healthy v${ready.version}`;
    badge.className = 'badge badge-ok';
  } catch (err) {
    readyStatus.textContent = 'NOT READY';
    readyMeta.textContent = err.message;
    badge.textContent = 'Degraded';
    badge.className = 'badge badge-err';
  }
}

async function refreshOrders() {
  const body = document.getElementById('orders-body');
  const countEl = document.getElementById('orders-count');
  try {
    const data = await fetchJson('/api/v1/orders?limit=25');
    countEl.textContent = String(data.count);
    if (!data.orders.length) {
      body.innerHTML = '<tr><td colspan="6" class="empty">Belum ada order.</td></tr>';
      return;
    }
    body.innerHTML = data.orders
      .map(
        (o) => `<tr>
          <td>#${o.id}</td>
          <td>${o.customer_id}</td>
          <td>${o.item_sku}</td>
          <td>${o.quantity}</td>
          <td>Rp ${Number(o.total_amount).toLocaleString('id-ID')}</td>
          <td>${o.status}</td>
        </tr>`
      )
      .join('');
  } catch (err) {
    body.innerHTML = `<tr><td colspan="6" class="empty">Gagal memuat: ${err.message}</td></tr>`;
  }
}

async function refreshDiagnostics() {
  const stressMeta = document.getElementById('stress-meta');
  try {
    const status = await fetchJson('/api/v1/diagnostics/status');
    stressMeta.textContent = status.active
      ? `CPU Stress: ACTIVE (sampai ${status.endsAt})`
      : 'CPU Stress: idle';
  } catch {
    stressMeta.textContent = 'CPU Stress: unknown';
  }
}

async function refreshAll() {
  await Promise.all([refreshHealth(), refreshOrders(), refreshDiagnostics()]);
}

document.getElementById('order-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const feedback = document.getElementById('order-feedback');
  const fd = new FormData(e.target);
  const payload = {
    customerId: fd.get('customerId'),
    itemSku: fd.get('itemSku'),
    quantity: Number(fd.get('quantity')),
    unitPrice: Number(fd.get('unitPrice'))
  };

  feedback.textContent = 'Mengirim order...';
  try {
    const res = await fetchJson('/api/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    feedback.textContent = `Order #${res.order.id} diterima (${res.order.status}).`;
    await refreshOrders();
  } catch (err) {
    feedback.textContent = `Gagal: ${err.message}`;
  }
});

document.getElementById('stress-btn').addEventListener('click', async () => {
  const feedback = document.getElementById('stress-feedback');
  feedback.textContent = 'Memulai simulasi CPU stress...';
  try {
    const res = await fetchJson('/api/v1/diagnostics/cpu-stress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ durationSeconds: 30 })
    });
    feedback.textContent = `${res.message} (${res.durationSeconds}s)`;
    await refreshDiagnostics();
  } catch (err) {
    feedback.textContent = `Gagal: ${err.message}`;
  }
});

document.getElementById('refresh-btn').addEventListener('click', refreshAll);

refreshAll();
setInterval(refreshAll, 5000);
