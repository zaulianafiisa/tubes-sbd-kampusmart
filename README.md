# KampusMart SBD

**Perancangan dan Implementasi Sistem Basis Data Transaksional Skala Besar “KampusMart” Berbasis MySQL 8.0 InnoDB dengan Optimasi Performa, Point-in-Time Recovery, dan Keamanan RBAC**

Mata Kuliah: **Sistem Basis Data (CAK2CAB3)**  
Program Studi: **S1 Informatika, Fakultas Informatika — Telkom University Surabaya**  
Semester: **Ganjil 2026/2027**

---

## Deskripsi Proyek

**KampusMart SBD** adalah sistem manajemen transaksi dan pencatatan aktivitas ritel/layanan kampus berbasis **MySQL 8.x (InnoDB)** yang dirancang untuk menangani beban kerja transaksional bervolume tinggi (**1.000.000+ baris** pada tabel `transaction_logs`). Proyek ini dilengkapi antarmuka *web workbench* untuk pemantauan data, pencarian terpaginasi, agregasi laporan, transaksi lintas tabel (ACID), pengujian beban menggunakan **Apache JMeter**, strategi *Point-in-Time Recovery* (PITR), serta pengamanan basis data berbasis **RBAC**.

---

## Anggota Kelompok 10

| Nama Anggota | NIM | Akun GitHub | Kontribusi Utama |
| :--- | :--- | :--- | :--- |
| Zahra Aulia Nafiisa | 108072500189 | [@zaulianafiisa](https://github.com/zaulianafiisa) | Inisialisasi repositori Git, konfigurasi backend/frontend, pengujian performa awal Apache JMeter, dan penyusunan kerangka laporan |
| Najwa Hamidah Putri Sanjaya | 108072500145 | [@najwahamidah244-spec](https://github.com/najwahamidah244-spec) | Perancangan ERD, `schema.sql`, skrip generator data, dan pengujian integritas tabel |
| Ribka Emagina BR Sembiring | 108072500183 | [@ribkaemagina-ux](https://github.com/ribkaemagina-ux) | Pengembangan fitur aplikasi web/API, skenario JMeter non-GUI, dan analisis *bottleneck* |

---

## Arsitektur & Teknologi

* **DBMS & Storage Engine:** MySQL 8.0 (InnoDB)
* **Backend API:** Node.js / Express (`http://localhost:4000`) & komponen pengujian beban terintegrasi
* **Frontend Web:** Antarmuka Web Workbench (`http://localhost:8081`)
* **Data Generator:** Python (`seed_1m.py`) untuk pembangkitan data fiktif berskala besar dengan integritas referensial penuh
* **Load & Stress Testing:** Apache JMeter 5.6.3 (OpenJDK 21)

---

## Struktur Basis Data & Volume Data

Skema basis data didefinisikan pada `database/schema.sql` dan `backend/database/schema.sql` menggunakan engine **InnoDB** lengkap dengan *constraint* `PRIMARY KEY`, `FOREIGN KEY`, `NOT NULL`, `UNIQUE`, dan indeks komposit.

| Nama Tabel | Kategori | Jumlah Baris | `DATA_LENGTH` | `INDEX_LENGTH` | Waktu Seeding |
| :--- | :--- | ---: | ---: | ---: | ---: |
| `transaction_logs` | Transaksi Utama (≥ 1 Juta) | 1.000.000 | 70,61 MB | 75,16 MB | 102,55 detik |
| `customers` | Master (≥ 3.000) | 4.500 | 1,52 MB | 0,39 MB | 1,78 detik |
| `products` | Master (≥ 3.000) | 3.200 | 0,30 MB | 0,11 MB | 0,61 detik |
| `orders` | Transaksi (≥ 5.000) | 6.800 | 0,48 MB | 0,50 MB | 2,10 detik |

---

## Fitur Utama Aplikasi

* **Manajemen Sesi & Role:** Autentikasi pengguna dengan pembagian *role* sesuai konfigurasi RBAC.
* **Operasi CRUD Multi-Tabel:** Create, Read, Update, dan Delete pada tabel operasional basis data.
* **Pencarian & Paginasi Tabel Besar:** Filter dan paginasi (`limit`/`offset`) pada tabel `transaction_logs` (1 juta baris) agar tidak membebani memori.
* **Transaksi Lintas Tabel (ACID):** Alur *checkout* pesanan (`POST /api/orders`) yang dibungkus `START TRANSACTION`, `COMMIT`, dan `ROLLBACK` otomatis untuk menjaga konsistensi stok.
* **Laporan & Agregasi:** Ringkasan statistik transaksi, total nilai transaksi, dan data *top-N*.

---

## Ringkasan Hasil Pengujian Performa (Apache JMeter 5.6.3)

Pengujian bertahap dilakukan dalam mode Non-GUI (`2_uji_bertahap_4_skenario.jmx`) terhadap 4 skenario utama (**Read & Paginasi 1M Transaksi, Search Produk, Laporan & Agregasi, dan Checkout ACID Multi-Tabel**):

| Tahap Uji (Threads) | Durasi | Throughput (/s) | Avg (ms) | Median (ms) | p95 (ms) | p99 (ms) | Error % | Status |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| 10 Threads (Load) | ≥ 2 mnt | 9,5 | 256 | 22 | 167 | 3.739 | 0,00% | Lulus |
| 25 Threads (Load) | ≥ 2 mnt | 15,2 | 829 | 44 | 1.104 | 24.159 | 0,00% | Lulus |
| 50 Threads (Stress) | ≥ 2 mnt | 18,4 | 1.879 | 312 | 5.266 | 37.543 | 0,00% | Jenuh |
| 100 Threads (Stress) | ≥ 2 mnt | 30,0 | 2.425 | 1.709 | 3.969 | 28.092 | 0,00% | Jenuh |
| 200 Threads (Stress) | ≥ 2 mnt | 55,5 | 2.652 | 2 | 7.860 | 49.075 | 69,13% | Gagal / Saturation |

*Catatan pengujian:* Sistem memenuhi kriteria SLA (`p95 < 2.000 ms`, `Error < 1%`) hingga beban **25 Threads**. Konsistensi stok tetap terjaga tanpa stok negatif berkat transaksi InnoDB.

---

## Backup & Point-in-Time Recovery (PITR)

Strategi pencadangan menerapkan aturan **3-2-1** dengan kombinasi *Full Backup* (`mysqldump --single-transaction`) dan *Binary Log* format `ROW`:

* **Ukuran Full Backup:** 75,06 MB (1.003.956 baris)
* **Durasi Full Backup:** 14,53 detik (mode *hot*)
* **Target vs Aktual RTO:** Target ≤ 15 menit | Aktual **225 detik (3,75 menit)**
* **Verifikasi Konsistensi Pasca-PITR:** `COUNT(*) = 1.003.957` dan `CHECKSUM TABLE = 4.213.493.661` (identik 100%)

---

## Keamanan Basis Data

* **RBAC (*Least Privilege*):** 3 *role* utama (`role_admin`, `role_operator`, `role_pelanggan`), *VIEW* `v_laporan_transaksi` untuk menyembunyikan kolom sensitif, dan akun aplikasi non-root `app_kampusmart`.
* **Enkripsi & Hashing:** Kolom sensitif dienkripsi dengan `AES_ENCRYPT()` (kunci disimpan di `.env`), dan kata sandi di-*hash* dengan bcrypt/argon2.
* **Pencegahan SQL Injection:** Seluruh kueri menggunakan *prepared statement* / *parameterized query*.
* **Audit Log Otomatis:** *Trigger* `trg_audit_products_update` mencatat perubahan `UPDATE` pada tabel `products` ke dalam tabel `audit_logs`.

---

## Struktur Repositori

```text
tubes-sbd-kampusmart/
├── Frontend/          # Antarmuka Web Workbench (port 8081)
├── backend/           # Layanan API & konfigurasi backend (port 4000)
├── database/          # schema.sql dan skrip generator data seed_1m.py
├── .gitignore
└── README.md
