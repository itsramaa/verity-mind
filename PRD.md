Kita sudah punya fondasi yang cukup untuk menyusun PRD VERITY MIND. Handoff untuk membuat dokumen ditolak, jadi gua susun dulu isi PRD-nya di sini, tanpa menganggap keputusan yang belum disepakati sebagai fakta.

# **VERITY MIND**

PRODUCT REQUIREMENTS DOCUMENT (PRD)

# **VERITY MIND**

#### **Engineering Intelligence System**

## **_Think critically. Engineer deliberately. Prove everything._**

Version 0.1 · Product Definition · 28 November 2026

## **1. Executive Summary**

VERITY MIND adalah sistem engineering intelligence yang dirancang untuk meningkatkan kualitas kerja AI coding agents melalui pemahaman codebase, critical reasoning, engineering workflow orchestration, persistent knowledge, dan evidence-based verification.

VERITY MIND bukan coding agent baru dan bukan framework untuk membangun aplikasi.

Produk ini menjadi lapisan kecerdasan dan disiplin engineering yang bekerja bersama AI coding agents seperti Cursor dan OpenCode.

Masalah utama yang ingin diselesaikan adalah kesenjangan antara kemampuan AI menghasilkan kode dengan kemampuannya memahami, mempertanggungjawabkan, dan membuktikan kebenaran hasil pekerjaan.

**Core proposition:**

> VERITY MIND helps AI agents move beyond generating code toward understanding systems, making sound engineering decisions, and proving their work.

## **2. Background & Problem Statement**

### **2.1 Latar belakang**

AI coding agents mempercepat pengembangan software, tetapi kecepatan tersebut tidak otomatis menghasilkan kualitas engineering yang lebih baik.

Permasalahan yang sering muncul:

1. Agent mengimplementasikan fitur tanpa memahami business logic secara menyeluruh.
2. Agent membuat duplikasi karena tidak menemukan implementasi yang sudah ada.
3. Agent mengklaim selesai meskipun acceptance criteria belum terpenuhi.
4. Agent mengandalkan unit test dan mock tanpa menguji aplikasi yang benar-benar berjalan.
5. Agent gagal menjelaskan apakah test membuktikan perilaku bisnis yang dimaksud.
6. Agent terlalu mudah menyetujui asumsi pengguna.
7. Pengetahuan codebase terfragmentasi antar-session dan antar-agent.
8. Perubahan pada satu domain tidak selalu memperhitungkan dampak ke domain lain.
9. Skills, MCP, dan tools yang sudah tersedia tidak dimanfaatkan secara optimal.
10. Terlalu banyak rules justru membuat agent lambat, repetitif, dan tidak efektif.

### **2.2 Problem statement**

Developer membutuhkan sistem yang membuat AI coding agents bekerja berdasarkan konteks aktual, mempertanyakan asumsi, memanfaatkan kapabilitas yang sudah tersedia, dan membuktikan hasil pekerjaan sebelum menyatakan selesai.

### **2.3 Product opportunity**

VERITY MIND akan menyediakan:

- Persistent project intelligence.
- Unified engineering workflow.
- Critical reasoning capabilities.
- Evidence-driven testing.
- Tool and skill orchestration.
- Task lifecycle management.
- Cross-agent compatibility.

## **3. Product Vision & Mission**

**Vision**

Menjadi engineering intelligence layer yang membuat AI coding agents lebih memahami sistem, berpikir kritis, dan dapat dipercaya melalui bukti.

**Mission**

Mengurangi beban developer dalam mengawasi, mengoreksi, dan memverifikasi pekerjaan AI tanpa menghilangkan kontrol engineering dari developer.

### **Core philosophy**

| Principle                   | Meaning                                            |
| --------------------------- | -------------------------------------------------- |
| Understand before execution | Pahami sistem sebelum mengubahnya                  |
| Reuse before rebuilding     | Cari dan manfaatkan yang sudah tersedia            |
| Challenge before agreement  | Jangan menerima asumsi tanpa evaluasi              |
| Evidence before confidence  | Setiap klaim penting harus punya bukti             |
| Verify before completion    | Buktikan perilaku sebelum menyatakan selesai       |
| Knowledge must persist      | Pertahankan pemahaman lintas session               |
| Never fake completeness     | Jangan menyembunyikan pekerjaan yang belum selesai |

## **4. Product Goals**

### **4.1 Primary goals**

1. Membuat AI memahami codebase melalui discovery yang terstruktur.
2. Menjaga project knowledge tetap sinkron dengan implementasi aktual.
3. Mengurangi duplikasi logic dan penggunaan tools yang tidak diperlukan.
4. Menstandarkan workflow engineering tanpa memaksa proses berat untuk semua task.
5. Menjadikan testing dan verification sebagai bagian wajib dari penyelesaian task.
6. Mendorong AI melakukan critical thinking, bukan hanya mengikuti instruksi.
7. Mendukung beberapa AI coding environments.
8. Mengelola task, checkpoint, dan recovery.

### **4.2 Non-goals**

VERITY MIND tidak bertujuan:

- Menggantikan Cursor, OpenCode, Claude Code, atau coding agents lainnya.
- Membuat compiler, framework, atau test runner sendiri.
- Menggantikan Graphify.
- Menggantikan seluruh global skills pengguna.
- Membuat ulang MCP yang sudah tersedia.
- Mengotomatisasi seluruh keputusan arsitektur tanpa persetujuan.
- Menjamin software bebas bug.
- Memaksa full engineering workflow pada perubahan sederhana.

## **5. Target Users**

| Persona               | Kebutuhan                                                        |
| --------------------- | ---------------------------------------------------------------- |
| Solo developer        | AI yang memahami project dan tidak perlu diarahkan berulang kali |
| Backend engineer      | Konsistensi business logic, database, API, dan integrations      |
| Full-stack engineer   | Impact analysis lintas frontend dan backend                      |
| AI-assisted developer | Workflow yang disiplin dan hasil yang bisa diverifikasi          |
| Multi-agent developer | Knowledge dan task coordination antar-agent                      |
| Engineering team      | Standar proses, traceability, dan verification                   |

## **6. Product Architecture**

VERITY MIND dibagi menjadi enam area kapabilitas utama.

**AI Coding Agent**

Cursor · OpenCode · Future adapters

**VERITY MIND ORCHESTRATOR**

/eng · Intent routing · Workflow orchestration

**Project Intelligence**

Init · Update

**Engineering**

Discovery · Implementation

**Critical Intelligence**

Critic · Review

**Verification**

Test · Evidence

**Task Lifecycle**

Checkpoint · Recovery

**Decision Intelligence**

Think · Trade-offs

**External Capability Ecosystem**

Graphify · Global Skills · MCP · Git · Test runners · Project tools

### **6.1 Project Intelligence**

Membangun dan mempertahankan pemahaman codebase.

### **6.2 Engineering Orchestration**

Mengatur workflow discovery, impact analysis, debugging, planning, implementation, dan completion.

### **6.3 Critical Intelligence**

Melakukan evaluasi terhadap requirements, architecture, code, tests, security, dan consistency.

### **6.4 Verification**

Memastikan pekerjaan dibuktikan melalui testing yang relevan dan evidence yang transparan.

### **6.5 Task Lifecycle**

Mengelola status pekerjaan, ownership, checkpoints, interruptions, dan recovery.

### **6.6 Decision Intelligence**

Membantu developer memahami konsep, mengevaluasi alternatif, mensimulasikan konsekuensi, dan membuat keputusan teknis.

## **7. Command Specification**

Prinsip command: satu entry point utama `/eng`, dengan subcommand berdasarkan kapabilitas yang berbeda, bukan berdasarkan istilah aktivitas yang tumpang tindih.

### **7.1 Final command taxonomy**

```
/eng
├── init
├── update
├── task
│   ├── start
│   ├── status
│   └── resume
├── critic
├── test
└── think
```

Command utama `/eng` juga dapat menerima intent langsung seperti `implement`, `debug`, dan `impact`.

| Command       | Responsibility                                              |
| ------------- | ----------------------------------------------------------- |
| `/eng init`   | Discovery dan initial project intelligence                  |
| `/eng update` | Incremental synchronization project intelligence            |
| `/eng task`   | Task lifecycle management                                   |
| `/eng critic` | Critical analysis, review, audit, completeness              |
| `/eng test`   | Test planning, execution, regression, verification          |
| `/eng think`  | Explain, why, explore, compare, simulate, decide, challenge |
| `/eng`        | Main engineering execution                                  |

### **7.2&#x20;**`/eng init`

Initial setup setiap codebase.

Proses:

1. Detect environment dan agent.
2. Detect installed tools dan MCP.
3. Detect global skills.
4. Detect Graphify CLI/MCP.
5. Discover repository structure.
6. Analyze stack dan architecture.
7. Identify business domains.
8. Discover database, APIs, contracts, security.
9. Discover testing dan deployment.
10. Generate YAML dan Markdown intelligence.
11. Validate generated knowledge.
12. Report findings dan unknowns.

`init` tidak boleh mengarang informasi yang tidak ditemukan.

### **7.3&#x20;**`/eng update`

Memperbarui project intelligence berdasarkan perubahan aktual.

Proses:

1. Load existing intelligence.
2. Detect codebase changes.
3. Identify affected modules dan domains.
4. Query Graphify jika tersedia.
5. Reanalyze affected source files.
6. Update relevant YAML/Markdown.
7. Preserve confirmed decisions.
8. Mark outdated knowledge.
9. Validate consistency.
10. Report changes.

Update bersifat incremental. Jangan membangun ulang seluruh knowledge tanpa alasan.

### **7.4&#x20;**`/eng`**&#x20;engineering execution**

Contoh:

```
/eng implement refresh token rotation
/eng debug duplicate transaction
/eng impact authentication middleware
/eng refactor payment service
/eng find existing notification logic
```

Workflow default:

`Understand → Discover → Impact → Plan → Implement → Verify → Complete`

Workflow disesuaikan dengan tingkat risiko.

### **7.5&#x20;**`/eng critic`

Mengevaluasi:

- Requirements.
- Architecture.
- Business logic.
- Database schema.
- API contracts.
- Implementation.
- Security.
- Performance.
- Reliability.
- Consistency.
- Completeness.
- Test quality.

Finding wajib memiliki evidence atau label hypothesis, severity, impact, dan recommendation.

### **7.6&#x20;**`/eng test`

Mencakup:

- Test planning.
- Unit testing.
- Integration testing.
- Live functional testing.
- E2E testing.
- Regression testing.
- Runtime verification.

Live testing wajib dilakukan ketika behavior memiliki interface yang bisa diuji dan environment aman tersedia.

### **7.7&#x20;**`/eng think`

Mode reasoning:

```
/eng think explain JWT rotation
/eng think why use idempotency
/eng think explore database locking
/eng think compare REST vs GraphQL
/eng think simulate concurrent requests
/eng think decide caching strategy
/eng think challenge proposed architecture
```

Output keputusan harus menjelaskan konteks, opsi, trade-off, risiko, rekomendasi, asumsi, dan kondisi yang dapat mengubah rekomendasi.

## **8. Project Intelligence Specification**

### **8.1 Storage format**

Project intelligence menggunakan kombinasi YAML dan Markdown.

- YAML: structured facts, configuration, metadata, relationships, confidence, status.
- Markdown: explanations, architecture, business logic, conventions, ADR, lessons learned.

### **8.2 Proposed directory structure**

```
project/
├── .engineering/
│   ├── config/
│   │   ├── project.yml
│   │   ├── environment.yml
│   │   ├── integrations.yml
│   │   ├── skills.yml
│   │   └── confidence.yml
│   │
│   ├── architecture/
│   │   ├── overview.md
│   │   ├── layers.md
│   │   └── dependencies.md
│   │
│   ├── domains/
│   │   ├── index.yml
│   │   └── *.md
│   │
│   ├── contracts/
│   │   ├── api.yml
│   │   ├── database.yml
│   │   └── integrations.yml
│   │
│   ├── testing/
│   │   ├── strategy.md
│   │   ├── environments.yml
│   │   └── scenarios/
│   │
│   ├── decisions/
│   │   └── ADR-*.md
│   │
│   ├── knowledge/
│   │   └── *.md
│   │
│   └── state/
│       ├── init.yml
│       └── update.yml
```

Struktur tersebut merupakan template adaptif, bukan kewajiban membuat semua file di setiap project.

### **8.3 Knowledge confidence**

| Status       | Definisi                                 |
| ------------ | ---------------------------------------- |
| `CONFIRMED`  | Dikonfirmasi pengguna                    |
| `DISCOVERED` | Ditemukan langsung dari source           |
| `INFERRED`   | Kesimpulan berdasarkan evidence          |
| `UNKNOWN`    | Belum diketahui                          |
| `STALE`      | Pernah valid tetapi perlu validasi ulang |

Contoh:

```
authentication:
  strategy: jwt
  status: discovered
  evidence:
    - src/middleware/auth.ts
    - src/services/token.ts
  last_verified: "2026-11-28"
```

Aturan:

- Jangan mengubah UNKNOWN menjadi DISCOVERED tanpa evidence.
- Jangan mengubah INFERRED menjadi CONFIRMED tanpa konfirmasi.
- Jika dokumentasi berbeda dari implementasi, catat konflik.
- Jangan menghapus keputusan yang sudah dikonfirmasi secara diam-diam.

### **8.4 Schema validation**

YAML harus divalidasi menggunakan schema versioned.

Setiap file memiliki `version` atau `schema_version` yang jelas.

Invalid schema harus menghasilkan error atau warning yang dapat ditindaklanjuti, bukan membuat agent menebak struktur yang dimaksud.

## **9. Graphify Integration**

### **9.1 Ownership**

Graphify merupakan external code intelligence provider.

VERITY MIND tidak membuat pengganti Graphify dan tidak mengambil alih command atau konfigurasi miliknya.

### **9.2 Detection policy**

Deteksi dilakukan saat `/eng init`.

| Kondisi               | Behavior                                      |
| --------------------- | --------------------------------------------- |
| Graphify CLI tersedia | Reuse command Graphify                        |
| Graphify MCP tersedia | Reuse MCP tools                               |
| CLI dan MCP tersedia  | Pilih jalur paling sesuai                     |
| Tidak tersedia        | Tawarkan instalasi                            |
| Pengguna menolak      | Catat dan gunakan native agent fallback       |
| Graphify gagal        | Laporkan error dan fallback bila memungkinkan |

### **9.3 Installation policy**

- Tidak ada auto-install.
- Meminta persetujuan pengguna.
- Tidak mengubah konfigurasi Graphify tanpa izin.
- Tidak membuat command pengganti.
- Tidak menduplikasi knowledge graph.
- Simpan metode integrasi yang dipilih dalam `integrations.yml`.

### **9.4 Usage policy**

Graphify digunakan untuk:

- Code relationship discovery.
- Dependency tracing.
- Affected component analysis.
- Architecture exploration.
- Structural consistency analysis.

Graphify bukan bukti bahwa runtime behavior benar. Source inspection dan live testing tetap diperlukan.

## **10. Existing Global Skills Integration**

VERITY MIND harus dapat memanfaatkan skills yang sudah dimiliki pengguna.

Lokasi discovery awal:

```
~/.cursor/skills/
/.cursor/skills/
~/.agents/skills/
.agents/skills/
```

Adapter lain dapat menambahkan lokasi yang relevan.

### **Rules**

1. Jangan menyalin semua global skills ke project.
2. Jangan menimpa skill yang sudah ada.
3. Jangan menghapus skill eksternal.
4. Discovery dilakukan saat init.
5. Simpan registry metadata.
6. Load skill sesuai kebutuhan.
7. Deteksi konflik instruksi.
8. Jangan menganggap setiap agent mendukung pemanggilan skill lain sebagai sub-agent.

Contoh `skills.yml`:

```
version: 1

skills:
  code-review:
    source: cursor-global
    path: ~/.cursor/skills/code-review/SKILL.md
    capabilities:
      - review
      - critic
    status: available
```

Path di atas hanya contoh; harus ditemukan dari environment aktual.

## **11. Adaptive Engineering Workflow**

VERITY MIND tidak boleh menjalankan proses berat untuk setiap perubahan.

| Level | Kondisi                                                    | Workflow                                                                               |
| ----- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| L1    | Perubahan kecil, risiko rendah                             | Inspect → Change → Targeted test                                                       |
| L2    | Perubahan normal                                           | Discover → Impact → Plan → Implement → Test → Review                                   |
| L3    | Auth, payment, security, schema, concurrency, cross-domain | Full analysis → Detailed test plan → Implementation → Independent verification → Audit |

Agent harus menentukan level berdasarkan risiko dan menjelaskan alasan jika level tinggi diperlukan.

Approval hanya diperlukan untuk keputusan ambigu, perubahan berisiko tinggi, tindakan destruktif, atau keputusan yang memang membutuhkan otorisasi.

## **12. Testing & Verification Requirements**

Core requirement

Testing merupakan salah satu pembeda utama VERITY MIND.

### **12.1 Testing layers**

| Layer           | Tujuan                     | Contoh                 |
| --------------- | -------------------------- | ---------------------- |
| Unit            | Isolated logic             | Token expiry           |
| Integration     | Interaksi komponen         | Service + PostgreSQL   |
| Live functional | Actual running application | HTTP request ke server |
| E2E             | User journey               | Login sampai logout    |

### **12.2 Live testing policy**

Live test wajib dilakukan ketika:

- Ada endpoint yang dapat dipanggil.
- Ada UI yang dapat diuji.
- Ada database test yang aman.
- Ada sandbox untuk external integration.
- Ada user journey yang perlu dibuktikan.

Jika tidak tersedia environment aman, laporkan `BLOCKED` atau `UNVERIFIED`.

Dilarang mengklaim live test berhasil jika hanya menjalankan mocked unit test atau memanggil service secara langsung.

### **12.3 Mandatory test plan**

Sebelum testing, agent harus menjelaskan:

1. Objective.
2. Business scenario.
3. Preconditions.
4. Environment.
5. Test data.
6. Input.
7. Exact action sequence.
8. Expected response.
9. Expected state transitions.
10. Database persistence.
11. Negative cases.
12. Boundary cases.
13. Regression cases.
14. Assertions.
15. Cleanup.

### **12.4 Test report**

Setelah testing, laporan wajib menyertakan:

- Status.
- Environment dan target.
- Command aktual.
- Output dan exit code.
- Actual request/action.
- Expected vs actual.
- Assertions.
- Database before/after bila relevan.
- Mocked dependencies.
- Untested scenarios.
- Limitations.
- Business requirement evaluation.

### **12.5 Verification status**

| Status           | Makna                                    |
| ---------------- | ---------------------------------------- |
| `VERIFIED`       | Bukti cukup untuk acceptance criteria    |
| `FAILED`         | Pemeriksaan gagal                        |
| `BLOCKED`        | Tidak dapat diuji karena blocker         |
| `UNVERIFIED`     | Bukti belum cukup                        |
| `NOT_APPLICABLE` | Pemeriksaan tidak relevan, dengan alasan |

Lulus test tidak otomatis berarti seluruh acceptance criteria terpenuhi.

## **13. Task Lifecycle Management**

### **13.1 Task states**

```
CREATED
   |
   v
IN_PROGRESS
   |
   +------> BLOCKED
   |
   +------> INTERRUPTED
   |
   v
VERIFYING
   |
   +------> FAILED
   |
   +------> PARTIAL
   |
   v
COMPLETE
```

### **13.2 Task record**

Setiap task menyimpan:

- Task ID.
- Owner/agent.
- Objective.
- Acceptance criteria.
- Current status.
- Progress.
- Completed work.
- Remaining work.
- Changed files.
- Checkpoint.
- Verification evidence.

### **13.3 Checkpoints**

Checkpoint dilakukan setelah:

- Discovery.
- Impact analysis.
- Implementation plan.
- Implementation.
- Test planning.
- Test execution.
- Verification.
- Sebelum context compaction jika memungkinkan.

### **13.4 Completion gate**

Controller atau mekanisme validasi harus memastikan status completion berdasarkan acceptance criteria dan evidence.

```
COMPLETE  = seluruh acceptance criteria terverifikasi
PARTIAL   = sebagian pekerjaan selesai
BLOCKED   = pekerjaan terhambat
FAILED    = implementasi atau pemeriksaan wajib gagal
```

Hook tidak boleh dianggap menjamin pemulihan dari semua jenis crash atau session termination.

## **14. Multi-Agent Coordination**

VERITY MIND dirancang untuk developer yang menggunakan beberapa agent pada codebase yang sama.

### **Requirements**

- Setiap task memiliki ownership.
- Satu task memiliki satu primary writer.
- Agent lain dapat melakukan research, review, dan test planning.
- Perubahan file harus memiliki scope.
- Konflik perubahan harus terdeteksi.
- Shared database dan migration harus diperhatikan.
- Runtime state tidak boleh menganggap semua worktree memiliki perubahan yang sama.

Git Worktree menjadi strategi yang direkomendasikan untuk task independen.

Contoh:

```
git worktree add ../project-auth -b feature/auth
git worktree add ../project-report -b feature/report
```

Ini merupakan panduan workflow, bukan fitur yang harus otomatis membuat worktree tanpa persetujuan.

## **15. npm Package & Distribution**

### **15.1 Product distribution**

VERITY MIND didistribusikan melalui npm sebagai CLI dan installer.

Contoh:

```
npx verity-mind install
```

Nama tersebut adalah kandidat, belum dikonfirmasi tersedia di npm.

### **15.2 Separation of responsibilities**

Ini wajib dibedakan:

| Interface                 | Fungsi                            |
| ------------------------- | --------------------------------- |
| `npx verity-mind install` | Memasang VERITY MIND              |
| `npx verity-mind update`  | Memperbarui instalasi VERITY MIND |
| `/eng init`               | Discovery codebase                |
| `/eng update`             | Update project intelligence       |
| `/eng ...`                | Engineering workflows             |

npm tidak digunakan untuk menjalankan semua workflow engineering.

### **15.3 Installer requirements**

Installer wajib:

- Mendukung global dan project installation.
- Detect agent environments.
- Install hanya komponen milik VERITY MIND.
- Memeriksa konflik file dan command.
- Membuat backup sebelum perubahan.
- Menyimpan manifest.
- Menyediakan dry-run.
- Menyediakan doctor.
- Mendukung safe uninstall.
- Menjaga file yang dimodifikasi pengguna.

Dilarang menggunakan operasi yang menimpa keseluruhan `hooks.json` tanpa merge dan validasi.

### **15.4 Ownership manifest**

Contoh:

```
{
  "product": "verity-mind",
  "version": "0.1.0",
  "managed_files": [
    "~/.cursor/skills/eng/SKILL.md"
  ],
  "integrations": {
    "graphify": {
      "managed": false,
      "detected": true
    }
  }
}
```

Manifest adalah sumber informasi ownership file, bukan izin untuk menghapus file eksternal.

## **16. Technical Architecture**

### **16.1 Proposed package structure**

```
verity-mind/
├── package.json
├── tsconfig.json
├── README.md
├── LICENSE
│
├── bin/
│   └── verity-mind.js
│
├── src/
│   ├── cli/
│   │   ├── index.ts
│   │   └── commands/
│   │       ├── install.ts
│   │       ├── update.ts
│   │       ├── uninstall.ts
│   │       ├── status.ts
│   │       └── doctor.ts
│   │
│   ├── core/
│   │   ├── installer.ts
│   │   ├── registry.ts
│   │   ├── discovery.ts
│   │   ├── config-manager.ts
│   │   └── migration.ts
│   │
│   ├── adapters/
│   │   ├── cursor/
│   │   ├── opencode/
│   │   └── generic/
│   │
│   ├── integrations/
│   │   ├── graphify/
│   │   ├── skills/
│   │   └── mcp/
│   │
│   ├── intelligence/
│   │   ├── discovery/
│   │   ├── knowledge/
│   │   └── validation/
│   │
│   └── runtime/
│       ├── task-registry.ts
│       ├── checkpoint.ts
│       ├── evidence.ts
│       └── recovery.ts
│
├── packages/
│   ├── skills/
│   │   └── eng/
│   │       ├── SKILL.md
│   │       ├── references/
│   │       └── templates/
│   ├── rules/
│   ├── hooks/
│   └── schemas/
│
└── tests/
    ├── installer/
    ├── integrations/
    ├── adapters/
    ├── schemas/
    └── lifecycle/
```

Ini rancangan awal. Implementasi aktual harus mengikuti kemampuan masing-masing agent dan platform, bukan menganggap semua agent punya mekanisme yang sama.

### **16.2 Technology choices**

| Area                         | Proposed technology |
| ---------------------------- | ------------------- |
| CLI                          | TypeScript          |
| Runtime                      | Node.js             |
| Package manager distribution | npm                 |
| Project metadata             | YAML                |
| Project documentation        | Markdown            |
| Runtime persistence          | SQLite              |
| Code graph                   | Graphify            |
| Agent interface              | Agent Skills        |
| Tool integration             | MCP                 |
| Source control               | Git                 |

SQLite adalah rekomendasi untuk runtime registry, task state, dan evidence metadata. Belum menjadi keputusan final mengenai lokasi penyimpanan maupun skema.

## **17. Non-Functional Requirements**

| Requirement        | Expected behavior                               |
| ------------------ | ----------------------------------------------- |
| Portability        | Windows, macOS, Linux                           |
| Modularity         | Capability dipanggil sesuai kebutuhan           |
| Performance        | Tidak melakukan discovery berulang tanpa alasan |
| Reliability        | Error dan status harus transparan               |
| Safety             | Tidak menimpa file pengguna                     |
| Compatibility      | Adapter per agent                               |
| Maintainability    | Versioned schemas dan migrations                |
| Traceability       | Evidence dan source references                  |
| Extensibility      | External tools dapat diintegrasikan             |
| Context efficiency | Rules singkat, references on demand             |

## **18. Acceptance Criteria**

### **Installer**

- Dapat diinstal melalui npm/npx.
- Mendukung global dan project installation.
- Mendeteksi konflik sebelum menulis.
- Tidak menimpa global skills eksternal.
- Memiliki manifest ownership.
- Uninstall hanya menghapus file milik VERITY MIND.
- Update installer mempertahankan perubahan pengguna.

### **Init & Update**

- Init mendeteksi stack, framework, dan struktur project.
- Init mendeteksi Graphify CLI dan MCP.
- Init menawarkan instalasi jika Graphify tidak ditemukan.
- Penolakan instalasi tetap memungkinkan native fallback.
- Init menemukan global skills tanpa menyalinnya.
- Knowledge disimpan dalam YAML dan Markdown.
- Semua fakta penting memiliki evidence atau confidence status.
- Update bekerja incremental.
- Update tidak mengubah confirmed decisions tanpa persetujuan.
- Schema validation tersedia.

### **Engineering**

- `/eng` memahami intent implement, debug, impact, dan find.
- Existing logic dicari sebelum membuat logic baru.
- Risk level menentukan kedalaman workflow.
- Agent tidak berhenti sebelum acceptance criteria terpenuhi atau blocker dilaporkan.

### **Critic & Think**

- Critic mencakup requirements hingga implementation.
- Findings memiliki evidence atau label hypothesis.
- Think dapat membandingkan dan mensimulasikan alternatif.
- Recommendation menyebutkan trade-offs dan asumsi.

### **Test**

- Test plan dijelaskan sebelum eksekusi.
- Live testing dilakukan ketika applicable dan aman.
- Mocked test tidak diklaim sebagai live test.
- Test report mencakup actual execution evidence.
- Tidak ada completion claim tanpa verification evidence.

### **Task lifecycle**

- Task memiliki ID dan state.
- Checkpoints tersimpan.
- Interrupted task dapat dipulihkan.
- Completion gate memeriksa acceptance criteria.
- Multi-agent ownership dapat dilacak.

## **19. Release Roadmap**

1. **v0.1.0 · Foundation & Installer**
   - TypeScript CLI.
   - npm package.
   - Cursor adapter.
   - Skill installation.
   - Global/project installation.
   - Manifest, backup, dry-run, doctor.
2. **v0.2.0 · Project Intelligence**
   - `/eng init`.
   - `/eng update`.
   - YAML/Markdown schemas.
   - Codebase discovery.
   - Skills registry.
   - Graphify detection dan reuse.
3. **v0.3.0 · Engineering Intelligence**
   - Main `/eng` workflow.
   - Critic.
   - Think.
   - Adaptive workflow.
   - Evidence-based reasoning.
4. **v0.4.0 · Verification System**
   - Test planning.
   - Live functional testing.
   - Verification reports.
   - Completion gates.
5. **v0.5.0 · Lifecycle & Recovery**
   - Task registry.
   - Checkpoints.
   - Recovery.
   - Hook integration.
   - Watchdog.
6. **v0.6.0 · Multi-Agent & Portability**
   - OpenCode adapter.
   - Cross-agent task awareness.
   - Worktree integration.
   - Shared runtime registry.
7. **v1.0.0 · Stable Release**
   - Compatibility matrix.
   - Migration system.
   - Complete documentation.
   - Installer and integration tests.
   - Stable schemas and command contracts.

## **20. Risks & Mitigations**

| Risk                              | Mitigation                                 |
| --------------------------------- | ------------------------------------------ |
| Agent mengarang project knowledge | Evidence references dan confidence states  |
| Graphify tidak kompatibel         | Capability detection dan fallback          |
| Konflik global skills             | Read-only discovery dan registry           |
| Rules terlalu banyak              | Modular skill loading                      |
| Update merusak knowledge          | Incremental update dan diff                |
| Live test berbahaya               | Isolated environment dan explicit approval |
| Multi-agent file conflict         | Ownership dan worktree                     |
| Hook tidak berjalan               | Checkpoint dan recovery di luar hook       |
| Installer menghapus file pengguna | Ownership manifest dan backup              |

## **21. Product Success Metrics**

Target angka di bawah adalah **target awal yang perlu divalidasi**, bukan hasil yang sudah terbukti.

| Metric                                        | Initial target       |
| --------------------------------------------- | -------------------- |
| Installer idempotency test                    | 100%                 |
| External file overwrite                       | 0                    |
| Critical knowledge claims without evidence    | 0                    |
| Completion claims without verification status | 0                    |
| Schema validation pass                        | 100%                 |
| Existing skills preserved                     | 100%                 |
| Live test execution reporting                 | 100% when applicable |
| Duplicate Graphify implementation             | 0                    |

Product effectiveness juga perlu diuji melalui benchmark project nyata: jumlah duplikasi logic yang terdeteksi, akurasi impact analysis, kualitas test scenario, serta tingkat false-positive critic.

## **22. Open Decisions Before Implementation**

Ada beberapa hal yang belum seharusnya dianggap final. Ini penting supaya PRD tidak berubah menjadi kumpulan asumsi yang kebetulan terlihat rapi.

## **Keputusan arsitektur**

**1. Distribution model**

Cara instalasi dan penggunaan VERITY MIND.

Hybrid: global + project installation (Recommended)

Global only

Project-first

**2. Graphify integration**

Cara memanfaatkan Graphify setelah init.

CLI + MCP detection, reuse whichever fits (Recommended)

CLI only

MCP only

**3. Runtime persistence**

Lokasi penyimpanan task state dan evidence.

Local SQLite runtime

Project-local YAML files

Hybrid: SQLite runtime + project metadata (Recommended)

**4. Agent support priority**

Urutan implementasi adapter.

Cursor first, OpenCode second (Recommended)

Cursor and OpenCode together

Generic Agent Skills first

**5. Knowledge ownership**

Bagaimana knowledge diperlakukan di Git.

Project intelligence committed, runtime state local (Recommended)

Everything project-local and committed

Everything local

Kunci keputusan arsitektur

## **23. Definition of Done for VERITY MIND v1.0**

VERITY MIND baru dapat dianggap siap rilis stabil ketika:

1. Installer aman dan dapat dipakai lintas environment yang didukung.
2. Init menghasilkan project intelligence yang tervalidasi.
3. Update dapat menjaga knowledge tetap konsisten dengan codebase.
4. Graphify dan existing skills dapat digunakan tanpa konflik.
5. Engineering workflow dapat menjalankan task secara konsisten.
6. Critic mampu memberikan findings berbasis evidence.
7. Test workflow dapat melakukan live verification ketika applicable.
8. Task lifecycle mendukung checkpoint dan recovery.
9. Agent tidak mengklaim completion tanpa bukti.
10. Dokumentasi dan compatibility matrix tersedia.

## **Penutup: Product Identity**

# **VERITY MIND**

Engineering Intelligence System

## **_Think critically. Engineer deliberately. Prove everything._**

**The founding principle**

An AI agent should never be trusted merely because it sounds confident. It should earn trust through understanding, reasoning, and evidence.

**Status dokumen:** PRD v0.1, siap untuk review dan penguncian keputusan arsitektur. Belum merupakan spesifikasi implementasi final. Struktur teknis, nama package, schema, dan roadmap masih perlu diuji melalui prototype serta compatibility testing.

Langkah berikut yang paling masuk akal adalah mengunci lima keputusan di atas, lalu memecah PRD ini menjadi technical design, schema specification, dan implementation backlog agar coding tidak dimulai dari asumsi yang belum disepakati.
