# Order Processing Engine — DevOps Pertemuan 14

Repositori terintegrasi *end-to-end* untuk studi kasus **"Kesiapan Flash Sale pada Order Processing Engine"** (Pertemuan 14 — Sub-CPMK523).

## Arsitektur & Alur End-to-End

```text
Push / PR -> CI & Vitest (>=70%) -> Security Gate -> Docker Build -> Registry (GHCR) -> CD & Migration -> Live Metrics & Alert
```

## Struktur Direktori

```text
order-processing-engine/
|-- .github/workflows/
|   |-- ci.yml              # ESLint, Vitest >= 70%, Docker build validation
|   |-- devsecops.yml       # Gitleaks, npm audit, Trivy container scan
|   `-- cd.yml              # GHCR push, deploy SSH, db:migrate, healthcheck
|-- backend/                # API Express, Worker BullMQ, Dockerfile multi-stage, Vitest
|-- frontend/               # SPA Dashboard, Nginx reverse proxy
|-- deployments/
|   |-- docker-compose.yml  # Stack aplikasi + monitoring stack
|   `-- monitoring/         # prometheus.yml, alert_rules.yml, alertmanager.yml, Grafana
|-- infra/
|   |-- terraform/          # main.tf, security.tf, variables.tf, outputs.tf
|   `-- ansible/            # site.yml, roles/, vault.yml.example
|-- docs/evidence/          # 4 tangkapan layar bukti pengujian
|-- RUNBOOK.md              # Panduan operasional & disaster recovery
`-- README.md               # Dokumentasi arsitektur & tautan
```

## Tautan Layanan Lokal

- Dashboard Frontend (Nginx): `http://localhost:8080`
- Order API & Healthcheck: `http://localhost:3000/healthz/ready`
- Prometheus Targets: `http://localhost:9090/targets`
- Grafana Dashboard: `http://localhost:3001`
- Alertmanager: `http://localhost:9093`

## Dokumen Operasional

Lihat [RUNBOOK.md](./RUNBOOK.md) untuk peta port, prosedur rilis SemVer, langkah rollback `< 3 menit`, panduan triage alert, dan hasil pencatatan MTTD/MTTR.

## Bukti Pengujian (`docs/evidence/`)

- `01-pipeline-green.png` — Pull Request dengan CI Gate & DevSecOps Gate hijau
- `02-prometheus-up.png` — Target Prometheus (`order-api`, `cadvisor`, `node-exporter`) berstatus `UP`
- `03-grafana-spike.png` — Lonjakan grafik CPU %, Memory Heap, dan RPS di Grafana
- `04-alert-firing.png` — Notifikasi alert `FIRING` di Discord/Telegram pribadi
