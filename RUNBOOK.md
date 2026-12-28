# OPERATIONAL RUNBOOK — ORDER PROCESSING ENGINE

## 1. Peta Arsitektur & Inventaris Port

| Layanan | Image / Sumber | Port Internal | Port Eksternal |
|---------|----------------|---------------|----------------|
| frontend | `order-frontend:<tag>` (`nginx:alpine`) | 80 | 80 / 8080 |
| api | `order-api:<tag>` | 3000 | 3000 |
| worker | `order-api:<tag>` | — | — |
| postgres | `postgres:16-alpine` | 5432 | — (internal) |
| redis | `redis:7-alpine` | 6379 | — (internal) |
| prometheus | `prom/prometheus:v2.55.1` | 9090 | 9090 |
| grafana | `grafana/grafana:11.4.0` | 3000 | 3001 |
| alertmanager | `prom/alertmanager:v0.27.0` | 9093 | 9093 |

*Exporter pendukung (jaringan internal `ope-net`): `node-exporter` (`prom/node-exporter:v1.8.2`, port `9100`) dan `cadvisor` (`gcr.io/cadvisor/cadvisor:v0.49.1`, port `8080`).*

## 2. Prosedur Deployment Standar (Rilis SemVer)

1. Buka Pull Request ke `main`, pastikan seluruh job **CI Gate** (`ESLint & Vitest >= 70%`, `Docker Build Validation`) dan **DevSecOps Gate** (`Gitleaks`, `npm audit --omit=dev --audit-level=high`, `Trivy HIGH/CRITICAL`) berstatus hijau.
2. Lakukan **Squash & Merge** ke `main`, lalu buat dan push tag rilis SemVer:
   ```bash
   git checkout main && git pull origin main
   git tag -a vX.Y.Z -m "chore(release): <ringkasan rilis>"
   git push origin vX.Y.Z
   ```
3. Pantau workflow `CD Release Pipeline` (build & push ke GHCR), jalankan migrasi SQL (`docker compose -f deployments/docker-compose.yml exec -T api node src/migrate.js`), lalu pastikan `GET /healthz/ready` mengembalikan HTTP 200 dengan `"status":"ready"`. Setelah sehat, perbarui berkas `.last_good_release`.

## 3. Prosedur Disaster Recovery & Rollback (< 3 Menit)

1. Cek versi stabil terakhir pada `.last_good_release` (saat ini: `1.0.0`).
2. Jalankan perintah rollback dari root repositori tanpa menghapus volume basis data PostgreSQL:
   ```bash
   IMAGE_TAG=1.0.0 docker compose -f deployments/docker-compose.yml up -d --no-deps api worker frontend
   ```
3. Verifikasi pemulihan layanan dan integritas basis data:
   ```bash
   curl -i http://localhost:3000/healthz/ready
   curl -i http://localhost:3000/healthz/live
   docker compose -f deployments/docker-compose.yml exec -T postgres psql -U postgres -d orders_db -c "SELECT count(*) FROM orders;"
   ```
   **DILARANG** menjalankan `docker compose down -v` saat insiden karena flag `-v` akan menghapus volume persisten `postgres_data`.

## 4. Panduan Triage Alert (Incident Response)

- **`HighCpuUtilization` (>80% selama 10s, severity: warning)**:
  1. Buka Grafana (`http://localhost:3001`) panel *API CPU Utilization (%)* dan *HTTP Requests Per Second (RPS)* untuk membedakan lonjakan trafik Flash Sale vs loop CPU.
  2. Periksa endpoint `GET /api/v1/diagnostics/status` serta log container: `docker compose -f deployments/docker-compose.yml logs --tail=100 api`.
  3. Jika dipicu beban nyata yang berkepanjangan, lakukan scaling replika API; jika dipicu regresi rilis baru, jalankan rollback Bagian 3.
- **`HighMemoryHeap` (>850MB selama 30s, severity: warning)**:
  1. Cek tren panel *Node.js Memory Heap Used (MB)* vs *RSS (MB)* di Grafana untuk indikasi memory leak.
  2. Ambil metrik `/metrics`, lakukan restart terkontrol layanan `api`/`worker` (`docker compose -f deployments/docker-compose.yml restart api worker`), dan jadwalkan analisis heap snapshot.
- **`ApiServiceDown` (`up{job="order-api"} == 0` selama 15s, severity: critical)**:
  1. Cek status dan log kontainer: `docker compose -f deployments/docker-compose.yml ps` dan `docker compose -f deployments/docker-compose.yml logs --tail=100 api`.
  2. Pastikan `postgres` dan `redis` berstatus `healthy` (`pg_isready` & `redis-cli ping`).
  3. Jika kontainer API crash-loop setelah rilis baru, segera jalankan rollback Bagian 3 ke versi pada `.last_good_release`.

## 5. Pencatatan Insiden & Post-Mortem (Blameless)

- **Tanggal Pengujian** : 2026-12-27 (UTC `13:15:03` – `13:16:06`, WITA `21:15:03` – `21:16:06`)
- **MTTD (Deteksi)**    : **38,1 detik** sejak simulasi beban dimulai (`2026-12-27T13:15:03.671Z`) hingga alert `HighCpuUtilization` masuk status **`FIRING`** di Prometheus dan **`active`** di Alertmanager (`2026-12-27T13:15:41.151Z`; status `pending` tercatat pada detik ke-28,0 di CPU 83,5%).
- **MTTR (Pemulihan)**  : **0,93 detik** sejak perintah rollback `IMAGE_TAG=1.0.0 docker compose up -d --no-deps api worker frontend` dijalankan (`2026-12-27T13:16:05.328Z`) hingga `GET /healthz/ready` kembali mengembalikan HTTP 200 dengan `"version":"1.0.0"` (`2026-12-27T13:16:06.259Z`). Seluruh **907 baris** pada tabel `orders` PostgreSQL tetap utuh.
- **Akar Penyebab**     : Lonjakan beban terencana dari simulasi kesiapan Flash Sale melalui endpoint diagnostik `POST /api/v1/diagnostics/cpu-stress` (durasi 65 detik) bersamaan dengan burst **906 request `POST /api/v1/orders`** (906/906 sukses HTTP 201), mendorong CPU `order-api` mencapai **91,7%**, Memory Heap **27,99 MB**, dan RPS **24,3 req/s**.
- **Tindak Lanjut**     : Verifikasi pengiriman notifikasi real-time ke Discord pribadi (`Order Alert Bot`) telah dikonfirmasi (`[FIRING:1] HighCpuUtilization` pada CPU **89,3%** dan `[RESOLVED]`, lihat `docs/evidence/04-alert-firing.png`). Konfigurasi webhook di Alertmanager dikelola secara lokal/di luar Git agar tidak terjadi kebocoran kredensial.
