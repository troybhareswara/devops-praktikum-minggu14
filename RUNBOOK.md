# OPERATIONAL RUNBOOK — ORDER PROCESSING ENGINE

## 1. Peta Arsitektur & Inventaris Port

| Layanan | Image / Sumber | Port Internal | Port Eksternal |
|---------|----------------|---------------|----------------|
| frontend | order-frontend:<tag> (nginx:1.27-alpine) | 80 | 80 / 8080 |
| api | order-api:<tag> | 3000 | 3000 |
| worker | order-api:<tag> | — | — |
| postgres | postgres:16-alpine | 5432 | — (internal) |
| redis | redis:7-alpine | 6379 | — (internal) |
| prometheus | prom/prometheus:v2.55.1 | 9090 | 9090 |
| grafana | grafana/grafana:11.4.0 | 3000 | 3001 |
| alertmanager | prom/alertmanager:v0.27.0 | 9093 | 9093 |

## 2. Prosedur Deployment Standar (Rilis SemVer)

1. Buka Pull Request ke `main`, pastikan CI & DevSecOps Gate berstatus hijau.
2. Lakukan Squash & Merge, lalu tag: `git tag -a vX.Y.Z -m "chore(release): <ringkasan>"` dan `git push origin vX.Y.Z`.
3. Pantau migrasi SQL (`npm run db:migrate`) & pastikan `GET /healthz/ready` mengembalikan HTTP 200 dengan status `ready`.

## 3. Prosedur Disaster Recovery & Rollback (< 3 Menit)

1. Cek versi stabil terakhir pada `.last_good_release` (contoh: `1.0.0`).
2. Jalankan: `IMAGE_TAG=1.0.0 docker compose -f deployments/docker-compose.yml up -d --no-deps api worker frontend`.
3. Verifikasi `curl -i http://localhost:3000/healthz/ready` (DILARANG memakai flag `-v` pada `docker compose down` agar volume `postgres_data` tidak terhapus).

## 4. Panduan Triage Alert (Incident Response)

- **HighCpuUtilization (>80%)**: Cek panel RPS di Grafana; periksa log API (`docker compose -f deployments/docker-compose.yml logs --tail=100 api`) dan endpoint `/api/v1/diagnostics/status`; lakukan scaling atau rollback jika lonjakan disebabkan regresi rilis.
- **HighMemoryHeap (>850MB)**: Cek indikasi memory leak pada grafik Memory Heap & RSS Grafana; restart layanan `api` / `worker` bila perlu dan jadwalkan heap snapshot untuk investigasi.
- **ApiServiceDown**: Cek `docker compose -f deployments/docker-compose.yml ps` & `docker compose -f deployments/docker-compose.yml logs api`; pastikan `postgres` dan `redis` sehat, lalu lakukan rollback ke `.last_good_release` bila gagal pulih.

## 5. Pencatatan Insiden & Post-Mortem (Blameless)

- Tanggal Pengujian : [akan diisi setelah Tahap 3]
- MTTD (Deteksi)    : [akan diisi setelah Tahap 3]
- MTTR (Pemulihan)  : [akan diisi setelah Tahap 3]
- Akar Penyebab     : [akan diisi setelah Tahap 3]
