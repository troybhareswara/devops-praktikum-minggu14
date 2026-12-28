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
|-- docs/evidence/          # 4 bukti tangkapan layar pengujian (Grafana: 2 panel terpisah)
|-- RUNBOOK.md              # Panduan operasional & disaster recovery
`-- README.md               # Dokumentasi arsitektur & tautan
```

## Tautan Layanan Lokal

- Dashboard Frontend (Nginx): `http://localhost:8080`
- Order API & Healthcheck: `http://localhost:3000/healthz/ready`
- Prometheus Targets: `http://localhost:9090/targets`
- Grafana Dashboard: `http://localhost:3001`
- Alertmanager: `http://localhost:9093`

## Dokumen Operasional & Tautan Verifikasi

- [RUNBOOK.md](./RUNBOOK.md) — peta port, prosedur rilis SemVer, langkah rollback `< 3 menit`, panduan triage alert, dan hasil pencatatan MTTD/MTTR.
- [Pull Request #1 (Merged — 5/5 Checks Hijau)](https://github.com/troybhareswara/devops-praktikum-minggu14/pull/1)
- [GitHub Actions (CI, DevSecOps, & CD)](https://github.com/troybhareswara/devops-praktikum-minggu14/actions)
- [Tag Rilis SemVer `v1.1.0`](https://github.com/troybhareswara/devops-praktikum-minggu14/releases/tag/v1.1.0)

> *Catatan keamanan: `infra/ansible/vault.yml.example`, `infra/terraform/vars.example`, dan `deployments/monitoring/alertmanager.yml` sengaja tidak menyimpan kredensial/webhook asli agar repositori bebas kebocoran rahasia.*

## Ringkasan Hasil Pengujian

| Pengujian | Hasil |
|-----------|-------|
| Unit Test & Coverage (`vitest`) | 17/17 lulus — 98,33% lines/statements, 100% functions, 86,31% branches |
| CI & DevSecOps Gate (PR #1) | 5/5 hijau (`ESLint & Vitest`, `Docker Build`, `Gitleaks`, `npm audit`, `Trivy 0 HIGH/CRITICAL CVE`) |
| Rilis SemVer & CD Pipeline | Tag `v1.1.0` — `CD Release Pipeline` sukses (GHCR) |
| Beban Flash Sale | 906/906 `POST /api/v1/orders` sukses (HTTP 201), CPU 91,7%, Heap 27,99 MB, RPS 24,3 req/s |
| MTTD (`HighCpuUtilization` FIRING) | 38,1 detik (terkirim ke Discord `Order Alert Bot`) |
| MTTR (Rollback ke `v1.0.0`, tanpa `-v`) | 0,93 detik — 907/907 baris PostgreSQL tetap utuh |

## Bukti Pengujian (`docs/evidence/`)

### 1. Pull Request — CI Gate & DevSecOps Gate Hijau (`01-pipeline-green.png`)

![PR #1 CI Gate dan DevSecOps Gate hijau](./docs/evidence/01-pipeline-green.png)

### 2. Prometheus Targets UP (`02-prometheus-up.png`)

![Prometheus targets order-api, cadvisor, node-exporter, dan prometheus UP](./docs/evidence/02-prometheus-up.png)

### 3. Grafana — Lonjakan CPU %, Memory Heap/RSS, & RPS (`03-grafana-spike.png` & `03-grafana-rps.png`)

![Grafana API CPU Utilization dan Node.js Memory Heap Used](./docs/evidence/03-grafana-spike.png)

![Grafana HTTP Requests Per Second (RPS)](./docs/evidence/03-grafana-rps.png)

### 4. Alertmanager → Discord `FIRING` & `RESOLVED` (`04-alert-firing.png`)

![Notifikasi alert HighCpuUtilization FIRING dan RESOLVED di Discord](./docs/evidence/04-alert-firing.png)
