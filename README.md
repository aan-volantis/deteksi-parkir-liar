# Prototype · Deteksi Parkir Liar Berbasis Computer Vision

Usulan solusi Volantis untuk Pemerintah Kota Yogyakarta: CCTV yang sudah ada diubah menjadi **deteksi otomatis**, **peringatan dini ke petugas**, dan **insight untuk pimpinan**, dalam satu alur.

| Bagian | Isi | Teknologi |
|---|---|---|
| `apps/web` | Command Center, Pimpinan Security, Eksekutif, Admin Sistem (11 layar) | SvelteKit 2 · Svelte 5 · Tailwind CSS 4 · TypeScript · Lucide |
| `apps/petugas` | Aplikasi Android Petugas Lapangan (3 layar deck + cek plat + akun) | SvelteKit + **Capacitor 8** (Android) |
| `server` | Mock API: simulasi Volantis OS (Data Hub → Models → Ontology → App Studio → Governance) | Node.js, tanpa dependensi, Server-Sent Events |
| `shared` | Ontologi (tipe data), mesin aturan, simulator deteksi, komponen feed kamera & denah | TypeScript, Svelte |

Waktu, plat nomor, durasi, dan angka KPI adalah **data simulasi** (60 hari riwayat + deteksi baru setiap beberapa detik).

---

## Menjalankan (Windows PowerShell)

Prasyarat: Node.js 22 LTS atau lebih baru.

```powershell
cd D:\Volantis\Clients\Pemkot-Yogyakarta\parkir-liar   # sesuaikan lokasi ekstrak
npm install
npm run dev
```

Tiga layanan berjalan bersamaan:

| Layanan | Alamat |
|---|---|
| Web Command Center | http://localhost:5173 |
| Aplikasi petugas (versi browser) | http://localhost:5174 |
| Mock API | http://localhost:8787 |

Ganti peran di **panel kiri bawah** web app untuk mensimulasikan Access Control (Operator, Supervisor, Pimpinan Security, Kepala Stasiun, Dishub, Admin Sistem). Ikon ⚙ di sebelah status koneksi membuka **Kontrol demo**: jeda simulasi, percepatan durasi, suntik deteksi baru, petugas virtual, dan reset data.

Ingin web di port lain, misalnya 3001? Jalankan `npm run dev:api` di satu jendela dan `npm run dev -w apps/web -- --port 3001 --strictPort` di jendela lain, atau ubah `port` di `apps\web\vite.config.ts`.

### Skenario demo (±6 menit)

0. **Admin Sistem** → *Pendaftaran kamera*: daftarkan CCTV baru (URL RTSP, merek, resolusi) → **Uji koneksi** → klik posisinya di denah → *Daftarkan kamera*. Lalu **Supervisor** → *Zona & ambang*: gambar zona larangan untuk kamera itu.
1. **Operator** → *Video wall*: kamera dengan pelanggaran diberi bingkai amber, kendaraan yang berhenti sesaat ditampilkan “belum dihitung”.
2. **Operator** → *Antrean*: pilih kasus confidence menengah → **Validasi & kirim** (atau tekan `V`). Tolak dengan alasan (`T`).
3. **HP petugas** menerima notifikasi → buka detail (bukti, riwayat plat, arah pengendara) → **Teguran / Sanksi / Eskalasi** → foto bukti → *Simpan & tutup kasus*.
4. **Pimpinan Security** → *Dashboard*: tangani eskalasi, alihkan petugas, lihat titik & jam rawan → *Audit trail* → **Ekspor laporan bukti** (cetak/PDF).
5. **Dishub** → *Skema tarif & PAD*: ubah tarif, estimasi PAD langsung berubah → *Dashboard eksekutif*: pola per jam, tren, rekomendasi.

Tanpa HP? Aktifkan **Petugas virtual** di Kontrol demo, atau buka http://localhost:5174 di tab lain.

---

## Aplikasi Android (Petugas Lapangan)

### Usulan teknologi: SvelteKit + Capacitor

| Pertimbangan | Capacitor (dipilih untuk prototype & pilot) | Kotlin + Jetpack Compose (opsi produksi skala besar) |
|---|---|---|
| Kesamaan stack dengan web | Sama: Svelte, TypeScript, Tailwind; ontologi & komponen dipakai bersama | Tim & kode terpisah |
| Waktu ke pilot | Cepat: satu basis kode, rilis APK dari repo yang sama | Lebih lama |
| Kebutuhan native petugas | Kamera, getar, notifikasi, tombol back: tersedia via plugin resmi | Penuh |
| Push saat aplikasi tertutup | Via `@capacitor/push-notifications` + FCM (tahap pilot) | FCM native |
| Kapan pindah | Bila perlu kerja latar belakang berat, offline-first kompleks, atau integrasi perangkat khusus (printer tilang, NFC) | — |

Pilot di satu stasiun hanya butuh 3–10 petugas; Capacitor memberi aplikasi Android sungguhan dengan biaya minimum, dan logika bisnis tidak perlu ditulis dua kali.

### Build APK

Prasyarat: **Android Studio** (terbaru) dengan Android SDK 36 dan JDK 21 (sudah termasuk di Android Studio).

```powershell
cd apps\petugas
copy .env.example .env          # isi VITE_API_URL=http://<IP-laptop>:8787 (opsional)
npm run android:sync            # build web + salin ke proyek Android
npm run android:open            # buka di Android Studio → Run ▶ atau Build > Build APK(s)
```

Folder `android/` sudah disertakan dan sudah dipatch (izin kamera, notifikasi, HTTP ke mock API). Bila folder `android/` dihapus, buat ulang dengan `npm run android:add`.

**Menghubungkan HP ke mock API:** laptop dan HP di Wi-Fi yang sama. Lihat IP laptop di keluaran `npm run dev` (baris “Untuk aplikasi petugas”), lalu isi di aplikasi: *Pengaturan server* (layar masuk) atau tab *Akun*. Bila Windows Firewall bertanya, izinkan Node.js di jaringan privat. Tanpa server, aplikasi berjalan dalam **mode demo lokal**.

Cara cepat tanpa build: buka `http://<IP-laptop>:5174` di Chrome HP.

---

## Peta layar → deck

| Deck | Rute web | Peran |
|---|---|---|
| Video wall seluruh CCTV | `/operator/video-wall` | Operator |
| Antrean & detail pelanggaran | `/operator/antrean/[id]` | Operator |
| Riwayat plat | `/riwayat-plat/[plat]` | Operator, Pimpinan |
| Konfigurasi zona & ambang | `/operator/konfigurasi/[kamera]` | Supervisor CC |
| Dashboard pimpinan | `/pimpinan` | Pimpinan Security |
| Pergerakan pengendara | `/pergerakan/[id]` | Per kasus: Operator, Supervisor, Pimpinan, Eksekutif · Agregat: Pimpinan, Eksekutif, Dishub |
| Audit trail penindakan | `/audit/[id]` | Pimpinan, Supervisor, Dishub |
| Dashboard eksekutif | `/eksekutif` | Kepala Stasiun, Dishub |
| Skema tarif & estimasi PAD | `/tarif` | Eksekutif (ubah: Dishub) |
| Pendaftaran kamera CCTV | `/admin/kamera/[kamera]` | Admin Sistem |
| Alur sistem (5 tahap) | `/alur` | Semua |
| Notifikasi · Detail & bukti · Hasil & eskalasi | Aplikasi petugas | Petugas Lapangan |

## Aturan bisnis yang diimplementasikan

- Kendaraan di zona larangan dihitung durasinya; **di bawah ambang durasi tidak dihitung** (berhenti sesaat). Plat dikecualikan (kendaraan dinas) tidak diproses. Ambang & jam berlaku per zona.
- Lewat ambang → kandidat pelanggaran → plat dicocokkan dengan riwayat → **skor confidence**:
  - **Tinggi** (≥ 85%): langsung ke petugas · **Menengah** (≥ 60%): antrean validasi operator · **Rendah**: dicatat, tidak diteruskan. Plat tidak terbaca tidak pernah dikirim otomatis.
- Penugasan otomatis ke petugas bertugas yang meng-cover kamera, dengan beban kasus paling sedikit; Pimpinan dapat mengalihkan.
- **Estimasi PAD** = Σ pelanggaran terverifikasi × tarif (per masuk, atau per jam dibulatkan ke atas). Kasus ditolak & confidence rendah tidak dihitung.
- **Audit trail**: setiap langkah sistem & manusia tercatat (siapa, kapan, apa), termasuk kasus ditolak; perubahan zona, ambang, dan tarif juga tercatat.
- **Pendaftaran kamera**: Admin mendaftarkan CCTV yang ada (RTSP/HLS/HTTP, bebas merek), wajib lolos uji koneksi dan ditandai posisinya di denah. Kamera baru hanya memantau sampai Supervisor menggambar zona larangannya. Status *Pemeliharaan* menghentikan deteksi. Kredensial stream tidak disimpan di data yang dikirim ke peramban (produksi: vault Data Hub). Semua perubahan tercatat di log konfigurasi.
- **UU PDP**: retensi data plat & pergerakan 90 hari (riwayat di luar retensi tidak ditampilkan); layar pergerakan & audit berlabel akses terbatas.

## Dari prototype ke pilot

| Prototype | Pilot (Volantis OS di infrastruktur Pemkot) |
|---|---|
| Feed kamera sintetis (SVG) | Stream RTSP/HLS CCTV yang ada via Data Hub |
| Simulator deteksi (`shared/src/engine.ts`) | Model deteksi & pelacakan kendaraan/pengendara, ANPR, re-identifikasi antar-kamera |
| Mock API in-memory | Ontology + App Studio + penyimpanan bukti, on-premise / hybrid |
| Pilih peran / pilih petugas | SSO + Access Control per peran & per instansi |
| Uji koneksi kamera disimulasikan | Data Hub memeriksa stream (RTSP DESCRIBE / ONVIF) dan menyimpan kredensial di vault |
| Notifikasi lokal | FCM push |

Mengganti mock API cukup dengan mengimplementasikan endpoint yang sama: `GET /api/state`, `GET /api/stream` (SSE `snapshot`/`tick`), `POST /api/action`, `GET /api/plate`, `GET /api/photo/:id`.

## Struktur

```
parkir-liar/
├─ shared/src/      types.ts (ontologi) · engine.ts (aturan + simulator) · selectors.ts (KPI, PAD, tren) · client.ts (sinkronisasi live/lokal)
├─ shared/ui/       CameraFeed.svelte · SiteMap.svelte
├─ server/src/      index.ts (mock API + SSE)
├─ apps/web/        SvelteKit Command Center & dashboard
└─ apps/petugas/    SvelteKit + Capacitor (android/ siap dibuka di Android Studio)
```

Perintah lain: `npm run check` (type-check kedua aplikasi), `npm run build` (build statis ke `apps/*/build`).
