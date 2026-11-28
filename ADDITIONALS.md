Berikut versi gabungan **PRD Extension VERITY MIND**. Bagian Agent Configuration Management dan Skill Scripts sudah disatukan dalam satu dokumen, penomoran dirapikan, dan bagian yang saling berkaitan diselaraskan. PRD utama sebelumnya tetap menjadi acuan, jadi ini hanya dokumen extension.

# VERITY MIND – PRD EXTENSION

**Document Type:** Product Requirements Document Extension\
**Date:** 28 November 2026\
**Product:** VERITY MIND\
**Category:** Engineering Intelligence System

---

## 1. Agent Configuration Management

VERITY MIND tidak hanya mengelola engineering knowledge, tetapi juga konfigurasi dan instruksi agent pada masing-masing environment.

### 1.1 File yang Dikelola

| Agent    | File                  | Fungsi                                                  |
| -------- | --------------------- | ------------------------------------------------------- |
| Cursor   | `.cursor/rules/*.mdc` | Agent rules dengan metadata dan penerapan berbasis glob |
| Cursor   | `AGENTS.md`           | Instruksi agent umum jika digunakan                     |
| Cursor   | `.cursorignore`       | Mengatur file yang diabaikan Cursor                     |
| OpenCode | `AGENTS.md`           | Instruksi agent                                         |
| OpenCode | `.ignore`             | Mengatur file yang diabaikan OpenCode                   |
| Generic  | `AGENTS.md`           | Instruksi agent umum                                    |

**Catatan:** Format dan lokasi konfigurasi harus mengikuti dukungan aktual masing-masing adapter. Jangan mengasumsikan semua agent membaca file yang sama.

### 1.2 Tujuan

- Mengelola instruksi agent secara konsisten.
- Menghasilkan konfigurasi sesuai format native masing-masing agent.
- Mempertahankan konfigurasi yang sudah dibuat user.
- Menghindari konflik dan duplikasi aturan.
- Menjaga agar agent menerima instruksi yang relevan dengan proyek.

---

## 2. Configuration Management Mode

User dapat menentukan bagaimana VERITY MIND mengelola file konfigurasi agent.

### 2.1 Management Modes

| Mode     | Perilaku                                       |
| -------- | ---------------------------------------------- |
| `auto`   | Perubahan yang diperlukan diterapkan otomatis  |
| `manual` | Meminta persetujuan user sebelum mengubah file |
| `off`    | VERITY MIND tidak mengelola atau mengubah file |

**Default: `manual`.**

Mode ini berlaku untuk:

- Agent instructions.
- Agent rules.
- Ignore files.
- Konfigurasi adapter terkait.

### 2.2 Configuration

```
configuration_management:
  mode: manual

  targets:
    instructions:
      enabled: true
    rules:
      enabled: true
    ignore:
      enabled: true

  safety:
    show_diff: true
    preserve_user_content: true
    backup_before_update: true
    require_approval_for_deletion: true
```

### 2.3 Perilaku Mode Manual

Ketika VERITY MIND mendeteksi konfigurasi yang perlu diperbarui:

1. Identifikasi alasan perubahan.
2. Buat proposed changes.
3. Tampilkan diff.
4. Jelaskan dampak perubahan.
5. Minta persetujuan user.
6. Terapkan hanya perubahan yang disetujui.

Contoh:

```
VERITY MIND detected configuration changes.

Target: .cursorignore
Reason: New sensitive build artifacts detected.

Proposed changes:
+ dist/
+ .engineering/state/

Apply changes? [Approve] [Reject]
```

Tidak boleh mengubah file sebelum persetujuan diberikan.

### 2.4 Ketentuan Mode Auto dan Off

**Auto:**

- Hanya menerapkan perubahan yang relevan.
- Tetap melakukan backup dan validasi.
- Tidak boleh menghapus konten user secara diam-diam.
- Perubahan destruktif atau berisiko tinggi tetap membutuhkan persetujuan.

**Off:**

- Tidak membuat, memperbarui, atau menghapus konfigurasi agent.
- Tetap boleh membaca konfigurasi untuk memahami environment jika diperlukan.
- Tidak boleh mengubah file konfigurasi.

---

## 3. Adapter-Native Configuration Renderer

VERITY MIND tidak boleh menghasilkan satu format konfigurasi generik untuk semua agent.

Sistem harus memiliki renderer khusus berdasarkan adapter.

```
Internal Configuration Model
          |
          v
    Adapter Renderer
       /       \
      v         v
   Cursor    OpenCode
      |         |
     MDC    Native Rules
    Ignore     Ignore
```

### 3.1 Cursor Adapter

- Menghasilkan `.mdc`, bukan sekadar `.md`.
- Mendukung frontmatter seperti `description`, `globs`, dan `alwaysApply`.
- Menghasilkan rules berdasarkan scope dan kebutuhan penerapannya.
- Mengelola `.cursorignore`.
- Mempertahankan aturan Cursor yang sudah ada.

### 3.2 OpenCode Adapter

- Menghasilkan instruksi melalui mekanisme native yang didukung.
- Mengelola `AGENTS.md` dan `.ignore`.
- Tidak menyalin format Cursor secara mentah.
- Mempertahankan konfigurasi OpenCode yang sudah ada.

### 3.3 Generic Adapter

- Menggunakan `AGENTS.md` sebagai format instruksi umum.
- Fitur spesifik adapter tidak boleh dipaksakan ke format generik.

### 3.4 Prinsip Arsitektur

Satu sumber konfigurasi internal dapat menghasilkan beberapa format adapter.

Dengan demikian, knowledge dan workflow tetap konsisten, sementara implementasi instruksi mengikuti format masing-masing agent.

---

## 4. Ignore Files Management

Ignore files menjadi bagian resmi dari lifecycle VERITY MIND.

### 4.1 Tanggung Jawab

- Mendeteksi file sensitif dan artefak yang tidak perlu dibaca agent.
- Mengelola aturan ignore berdasarkan adapter.
- Menghindari duplikasi pattern.
- Mempertahankan aturan buatan user.
- Memeriksa perubahan agar tidak mengabaikan source code atau konfigurasi penting secara tidak sengaja.

### 4.2 Prinsip Keamanan

Ignore files mengatur aksesibilitas file bagi agent, bukan:

- Menghapus file dari repository.
- Mengubah `.gitignore`.
- Menghapus atau memindahkan data.
- Menjamin kerahasiaan file dari seluruh proses sistem.

Perubahan ignore harus mengikuti management mode yang dipilih user.

---

## 5. Init dan Update Lifecycle

Agent Configuration Management menjadi bagian dari `/eng init` dan `/eng update`.

### 5.1 `/eng init`

Tambahkan tahapan:

```
Detect Agent
    ↓
Detect Existing Configuration
    ↓
Inspect Rules & Ignore Files
    ↓
Build Internal Configuration Model
    ↓
Render Adapter-Native Configuration
    ↓
Apply Management Mode
    ↓
Validate Result
```

Tujuannya adalah memahami environment agent, mendeteksi konfigurasi yang tersedia, dan menyiapkan konfigurasi VERITY MIND tanpa merusak konfigurasi existing.

### 5.2 `/eng update`

Tambahkan tahapan:

```
Read Existing Configuration
    ↓
Detect Relevant Changes
    ↓
Compare Internal Model
    ↓
Generate Proposed Changes
    ↓
Apply Management Mode
    ↓
Validate Configuration
```

`/eng update` tidak boleh selalu menulis ulang seluruh konfigurasi. Hanya perubahan yang relevan yang perlu diproses.

---

## 6. Installer dan File Ownership

Installer npm harus memiliki mekanisme kepemilikan file yang jelas.

### 6.1 Ketentuan

- Catat file yang dibuat dan dikelola VERITY MIND.
- Bedakan file milik VERITY MIND dengan file milik user.
- Jangan overwrite konfigurasi existing tanpa mekanisme merge aman.
- Jangan menghapus konten user saat update.
- Backup sebelum perubahan.
- Uninstall hanya menghapus file yang memang dikelola VERITY MIND dan tidak mengandung perubahan user yang belum disetujui.

### 6.2 File Ownership Manifest

Contoh:

```
managed_files:
  - path: .cursor/rules/verity-mind.mdc
    adapter: cursor
    type: rule
    ownership: verity-mind

  - path: .cursorignore
    adapter: cursor
    type: ignore
    ownership: shared
```

Ownership:

| Ownership     | Makna                                                 |
| ------------- | ----------------------------------------------------- |
| `verity-mind` | File dikelola sepenuhnya oleh VERITY MIND             |
| `shared`      | File dapat berisi aturan user dan VERITY MIND         |
| `user`        | File milik user, tidak boleh diubah tanpa persetujuan |

File dengan `ownership: shared` wajib menggunakan mekanisme merge yang aman. Sistem tidak boleh menganggap seluruh isi file sebagai miliknya.

---

## 7. Skill Scripts

VERITY MIND mendukung executable scripts di dalam setiap skill untuk menjalankan pekerjaan deterministik yang tidak seharusnya hanya mengandalkan reasoning AI.

### 7.1 Struktur Skill

```
packages/
└── skills/
    └── eng/
        ├── SKILL.md
        ├── references/
        │   ├── engineering-workflow.md
        │   ├── testing-policy.md
        │   └── verification-policy.md
        └── scripts/
            ├── project-scanner.ts
            ├── knowledge-validator.ts
            ├── change-detector.ts
            ├── verification-runner.ts
            ├── completion-checker.ts
            ├── git-safety-checker.ts
            └── environment-detector.ts
```

### 7.2 Tanggung Jawab Scripts

| Script                 | Tanggung Jawab                                                                |
| ---------------------- | ----------------------------------------------------------------------------- |
| `project-scanner`      | Mengumpulkan metadata dan struktur codebase                                   |
| `knowledge-validator`  | Validasi YAML, schema, evidence, dan confidence                               |
| `change-detector`      | Mendeteksi perubahan codebase sejak init/update                               |
| `verification-runner`  | Menjalankan test, lint, typecheck, dan live test serta menangkap hasil aktual |
| `completion-checker`   | Memeriksa acceptance criteria dan evidence sebelum task COMPLETE              |
| `git-safety-checker`   | Mendeteksi perubahan user, staged files, dan konflik                          |
| `environment-detector` | Mendeteksi runtime, package manager, tools, MCP, dan integrasi                |

Daftar ini merupakan baseline, bukan batas maksimal. Script tambahan dapat ditambahkan jika memiliki tanggung jawab deterministik yang jelas.

### 7.3 Pembagian Tanggung Jawab

| Komponen      | Tanggung Jawab                               |
| ------------- | -------------------------------------------- |
| `SKILL.md`    | Instruksi dan alur reasoning AI              |
| `references/` | Dokumentasi, standar, dan prosedur pendukung |
| `scripts/`    | Eksekusi deterministik dan validasi otomatis |

AI tetap menentukan keputusan engineering. Scripts menjalankan pemeriksaan yang hasilnya harus konsisten dan dapat dibuktikan.

### 7.4 Ketentuan Eksekusi

1. AI harus membaca instruksi penggunaan script sebelum menjalankannya.
2. Script harus memberikan output terstruktur dan exit code yang jelas.
3. Script tidak boleh mengklaim keberhasilan jika operasi gagal.
4. Operasi yang mengubah file harus memiliki batasan scope dan perlindungan terhadap data user.
5. Live test harus benar-benar menjalankan aplikasi atau melakukan interaksi terhadap environment aktual, bukan sekadar membaca file test.
6. AI wajib menjelaskan alur pengujian live dan hasil aktualnya.
7. Jika environment tidak tersedia, status harus `BLOCKED` atau `UNVERIFIED`.
8. Script harus dapat dijalankan secara independen jika memungkinkan.
9. Script harus mendokumentasikan input, output, prasyarat, dan efek sampingnya.
10. Script tidak boleh mengasumsikan environment atau dependency yang belum terdeteksi.

### 7.5 Hubungan dengan npm CLI

Tanggung jawab harus dipisahkan agar tidak terjadi duplikasi implementasi.

| Komponen      | Tanggung Jawab                                 |
| ------------- | ---------------------------------------------- |
| npm CLI       | Install, update, uninstall, status, doctor     |
| Skill scripts | Pemeriksaan dan eksekusi workflow engineering  |
| AI agent      | Reasoning, keputusan, interpretasi, orkestrasi |
| Core library  | Fungsi bersama yang digunakan CLI dan scripts  |

Fungsi bersama sebaiknya ditempatkan dalam core library yang dapat dipakai oleh npm CLI maupun skill scripts.

---

## 8. Acceptance Criteria Tambahan

### 8.1 Configuration Management

| ID     | Kriteria                                                 |
| ------ | -------------------------------------------------------- |
| CFG-01 | User dapat memilih `auto`, `manual`, atau `off`          |
| CFG-02 | Mode manual selalu meminta persetujuan sebelum perubahan |
| CFG-03 | Sistem menampilkan diff sebelum perubahan                |
| CFG-04 | Cursor menghasilkan `.mdc` dengan metadata yang valid    |
| CFG-05 | OpenCode menggunakan konfigurasi native                  |
| CFG-06 | `.cursorignore` dapat dikelola                           |
| CFG-07 | `.ignore` OpenCode dapat dikelola                        |
| CFG-08 | Existing user rules tidak boleh hilang                   |
| CFG-09 | Update hanya mengubah bagian yang relevan                |
| CFG-10 | Uninstall tidak menghapus perubahan user                 |
| CFG-11 | Hasil perubahan divalidasi setelah diterapkan            |

### 8.2 Skill Scripts

| ID     | Kriteria                                                            |
| ------ | ------------------------------------------------------------------- |
| SCR-01 | Skill dapat membawa executable scripts                              |
| SCR-02 | Script dapat dijalankan oleh agent melalui mekanisme adapter        |
| SCR-03 | Output dan exit code dapat diverifikasi                             |
| SCR-04 | Knowledge validator dapat memvalidasi schema dan evidence           |
| SCR-05 | Change detector mendukung incremental update                        |
| SCR-06 | Verification runner dapat menjalankan live test                     |
| SCR-07 | Completion checker menolak COMPLETE tanpa evidence yang diwajibkan  |
| SCR-08 | Scripts tidak boleh mengubah file di luar scope tanpa izin          |
| SCR-09 | Script mendokumentasikan input, output, prasyarat, dan efek samping |
| SCR-10 | Script menangani kegagalan dengan status dan exit code yang sesuai  |

---

## 9. Dampak terhadap Arsitektur npm Package

Tambahkan komponen berikut ke struktur arsitektur sebelumnya:

```
src/
├── adapters/
│   ├── cursor/
│   │   ├── renderer.ts
│   │   ├── rules.ts
│   │   └── ignore.ts
│   ├── opencode/
│   │   ├── renderer.ts
│   │   ├── rules.ts
│   │   └── ignore.ts
│   └── generic/
│       └── renderer.ts
│
├── configuration/
│   ├── manager.ts
│   ├── diff.ts
│   ├── merge.ts
│   ├── ownership.ts
│   └── validator.ts
│
├── core/
│   └── shared/
│       ├── filesystem.ts
│       ├── process-runner.ts
│       └── output.ts
│
packages/
└── skills/
    └── eng/
        ├── SKILL.md
        ├── references/
        └── scripts/
            ├── project-scanner.ts
            ├── knowledge-validator.ts
            ├── change-detector.ts
            ├── verification-runner.ts
            ├── completion-checker.ts
            ├── git-safety-checker.ts
            └── environment-detector.ts
```

### 9.1 Pemisahan Komponen

Jangan mencampur `Configuration Management` dengan `Project Intelligence`.

| Komponen                 | Peran                                               |
| ------------------------ | --------------------------------------------------- |
| Project Intelligence     | Sumber pengetahuan dan keputusan engineering        |
| Configuration Management | Menerjemahkan pengetahuan menjadi konfigurasi agent |
| Adapter                  | Menyesuaikan output dengan format native agent      |
| Skill Scripts            | Menjalankan pemeriksaan dan operasi deterministik   |
| Core Library             | Menyediakan fungsi bersama                          |
| npm CLI                  | Mengelola lifecycle instalasi package               |

---

## 10. Prinsip Desain Tambahan

Extension ini menambahkan prinsip berikut ke filosofi utama VERITY MIND:

1. **Agent-native, not agent-generic:** konfigurasi harus mengikuti format native agent.
2. **User ownership first:** AI tidak boleh mengambil alih konfigurasi user.
3. **Controlled automation:** otomatisasi harus mengikuti management mode.
4. **Deterministic execution:** pekerjaan yang dapat dieksekusi secara deterministik sebaiknya menggunakan scripts.
5. **Evidence-based verification:** setiap klaim hasil eksekusi harus memiliki bukti.
6. **Incremental updates:** perubahan hanya dilakukan pada bagian yang memang perlu diperbarui.
7. **Separation of concerns:** knowledge, configuration, execution, dan orchestration harus memiliki tanggung jawab berbeda.

**Hasil yang diharapkan:** VERITY MIND mampu mengelola engineering intelligence, menghasilkan konfigurasi native untuk berbagai coding agent, menjaga konfigurasi milik user, serta menyediakan executable scripts untuk memastikan workflow engineering berjalan secara konsisten dan dapat diverifikasi.
