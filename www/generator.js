(function() {
  const SEEN_FP_KEY = 'bahasamaster6_v4_seen_fp';
  const RECENT_TPL_KEY = 'bahasamaster6_v4_recent_tpl';
  const MAX_SEEN = 600;
  const COOLDOWN_LEN = 7;

  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

  function loadSet(key) {
    try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch { return new Set(); }
  }
  function loadArr(key) {
    try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
  }
  function recordSeen(fp) {
    if (!fp) return;
    const arr = loadArr(SEEN_FP_KEY).filter(x => x !== fp);
    arr.push(fp);
    if (arr.length > MAX_SEEN) arr.splice(0, arr.length - MAX_SEEN);
    try { localStorage.setItem(SEEN_FP_KEY, JSON.stringify(arr)); } catch {}
  }
  function recordTemplate(tplId) {
    if (!tplId) return;
    const arr = loadArr(RECENT_TPL_KEY).filter(x => x !== tplId);
    arr.push(tplId);
    if (arr.length > COOLDOWN_LEN) arr.splice(0, arr.length - COOLDOWN_LEN);
    try { localStorage.setItem(RECENT_TPL_KEY, JSON.stringify(arr)); } catch {}
  }

  // ============================================================================
  // KAMUS SEMANTIK MINI TERSTRUKTUR (OFFLINE 100%)
  // ============================================================================
  const FIELD_TERMS = [
    { field: 'Kesehatan', terms: ['diagnosis', 'resep', 'imunisasi', 'vaksin', 'stetoskop', 'steril', 'antibiotik', 'dehidrasi'] },
    { field: 'Pertanian', terms: ['irigasi', 'pupuk', 'panen', 'hama', 'bibit', 'cangkul', 'pestisida', 'lahan'] },
    { field: 'Olahraga', terms: ['wasit', 'penalti', 'gol', 'skor', 'atlet', 'estafet', 'stadion', 'kiper'] },
    { field: 'Ekonomi', terms: ['modal', 'laba', 'rugi', 'transaksi', 'konsumen', 'koperasi', 'inflasi', 'ekspor'] },
    { field: 'Teknologi', terms: ['unggah', 'unduh', 'aplikasi', 'jaringan', 'perangkat', 'sandi', 'server', 'gawai'] },
    { field: 'Lingkungan', terms: ['biopori', 'reboisasi', 'kompos', 'ekosistem', 'mangrove', 'daur ulang', 'abrasi', 'polusi'] }
  ];

  const OBJECT_RIDDLES = [
    {
      key: 'kepiting', name: 'Kepiting', wrong: ['Penyu', 'Udang', 'Bintang laut'],
      text: 'Hewan ini bertubuh pipih dengan cangkang keras di punggungnya. Ia berjalan menyamping dengan sepuluh kaki dan memiliki sepasang capit besar untuk menjepit makanan di pantai dan hutan bakau.',
      clues: [{ label: 'Bentuk', value: 'Pipih, bercangkang keras' }, { label: 'Gerak', value: 'Berjalan menyamping' }, { label: 'Fungsi', value: 'Capit untuk menjepit' }, { label: 'Tempat', value: 'Pantai & bakau' }]
    },
    {
      key: 'termometer', name: 'Termometer', wrong: ['Stetoskop', 'Kompas', 'Stopwatch'],
      text: 'Benda ini berbentuk tabung kecil ramping dari kaca atau plastik dengan skala angka di permukaannya. Alat ini sering digunakan dokter atau perawat untuk mengukur suhu tubuh seseorang saat demam.',
      clues: [{ label: 'Bentuk', value: 'Tabung kecil berskala' }, { label: 'Bahan', value: 'Kaca / plastik' }, { label: 'Fungsi', value: 'Mengukur suhu tubuh' }, { label: 'Tempat', value: 'Klinik / ruang UKS' }]
    },
    {
      key: 'kompas', name: 'Kompas', wrong: ['Jam tangan', 'Termometer', 'Penggaris'],
      text: 'Benda ini berbentuk bundar pipih sebesar genggaman tangan. Di dalamnya terdapat jarum bermagnet yang selalu menunjuk arah utara dan selatan untuk membantu pendaki atau pelaut menentukan arah mata angin.',
      clues: [{ label: 'Bentuk', value: 'Bundar pipih' }, { label: 'Ciri Khas', value: 'Jarum bermagnet' }, { label: 'Fungsi', value: 'Menentukan arah' }, { label: 'Pengguna', value: 'Pendaki & pelaut' }]
    },
    {
      key: 'bunglon', name: 'Bunglon', wrong: ['Cicak', 'Kura-kura', 'Katak'],
      text: 'Reptil ini memiliki kulit yang dapat berubah warna menyerupai lingkungan di sekitarnya untuk mengelabui pemangsa. Ia bergerak perlahan di dahan pohon dan menangkap serangga dengan lidahnya yang panjang dan lengket.',
      clues: [{ label: 'Warna', value: 'Berubah sesuai lingkungan' }, { label: 'Gerak', value: 'Perlahan di dahan' }, { label: 'Fungsi Lidah', value: 'Menangkap serangga' }, { label: 'Tempat', value: 'Pepohonan' }]
    },
    {
      key: 'angklung', name: 'Angklung', wrong: ['Gamelan', 'Seruling', 'Gendang'],
      text: 'Alat musik tradisional asal Jawa Barat ini terbuat dari potongan tabung bambu yang disusun bertingkat. Untuk menghasilkan bunyi nada yang merdu, alat musik ini dimainkan dengan cara digoyangkan.',
      clues: [{ label: 'Bahan', value: 'Tabung bambu bertingkat' }, { label: 'Cara Main', value: 'Digoyangkan' }, { label: 'Asal', value: 'Jawa Barat' }, { label: 'Fungsi', value: 'Alat musik tradisional' }]
    },
    {
      key: 'mikroskop', name: 'Mikroskop', wrong: ['Teropong', 'Kaca pembesar', 'Kamera'],
      text: 'Alat laboratorium ini memiliki lensa okuler dan lensa objektif untuk mengamati benda-benda sangat kecil seperti bakteri atau sel tumbuhan yang tidak dapat dilihat dengan mata telanjang.',
      clues: [{ label: 'Bagian', value: 'Lensa okuler & objektif' }, { label: 'Objek', value: 'Bakteri & sel kecil' }, { label: 'Fungsi', value: 'Memperbesar objek mikro' }, { label: 'Tempat', value: 'Laboratorium IPA' }]
    }
  ];

  const FLOW_TOPICS = [
    {
      key: 'kompos', title: 'Cara Membuat Kompos Daun Kering',
      text: 'Membuat kompos dari daun kering sangat bermanfaat. Pertama, kumpulkan daun kering di halaman sekolah. Kedua, cacah daun menjadi potongan kecil agar cepat membusuk. Setelah itu, masukkan potongan daun ke dalam tong komposter dan siram sedikit air. Terakhir, tutup rapat tong dan aduk seminggu sekali hingga menjadi kompos.',
      steps: ['Kumpulkan daun kering', 'Cacah daun jadi kecil', 'Masukkan ke tong & siram air', 'Tutup rapat & aduk rutin']
    },
    {
      key: 'cucitangan', title: 'Langkah Mencuci Tangan yang Benar',
      text: 'Mencuci tangan mencegah penyebaran kuman penyakit. Pertama, basahi kedua tangan dengan air mengalir. Kedua, tuangkan sabun secukupnya lalu gosok telapak, punggung tangan, dan sela jari selama 20 detik. Setelah itu, bilas tangan hingga bersih dari busa. Terakhir, keringkan tangan dengan handuk bersih atau tisu.',
      steps: ['Basahi tangan dengan air mengalir', 'Gosok dengan sabun 20 detik', 'Bilas hingga bersih dari busa', 'Keringkan dengan handuk/tisu']
    },
    {
      key: 'cabai', title: 'Proses Menanam Bibit Cabai di Pot',
      text: 'Menanam cabai di pot bisa dilakukan di rumah. Pertama, siapkan pot berlubang dan isi dengan campuran tanah serta pupuk kompos. Kedua, buat lubang tanam kecil di tengah tanah. Setelah itu, masukkan bibit cabai secara hati-hati lalu tutup kembali akarnya dengan tanah. Terakhir, siram bibit secukupnya dan letakkan pot di tempat yang terkena sinar matahari.',
      steps: ['Isi pot dengan tanah & kompos', 'Buat lubang tanam kecil', 'Masukkan bibit & tutup akar', 'Siram & taruh di tempat terang']
    },
    {
      key: 'biopori', title: 'Membuat Lubang Resapan Biopori',
      text: 'Lubang biopori membantu mencegah genangan air hujan. Pertama, pilih titik tanah di halaman yang sering tergenang air. Kedua, buat lubang silinder sedalam sekitar 80–100 cm menggunakan bor biopori. Setelah itu, masukkan sampah organik seperti daun kering ke dalam lubang. Terakhir, tutup mulut lubang dengan penutup berlubang agar aman saat diinjak.',
      steps: ['Pilih titik tanah tergenang', 'Bor tanah sedalam 80–100 cm', 'Isi dengan sampah organik', 'Tutup lubang dengan penutup berlubang']
    }
  ];

  const IDIOMS = [
    { key: 'besarkepala', expr: 'besar kepala', meaning: 'sombong', fake: 'ukuran kepalanya sangat besar', sample: 'Meski menang lomba, Doni tidak menjadi besar kepala.' },
    { key: 'keraskepala', expr: 'keras kepala', meaning: 'sulit dinasihati', fake: 'kepalanya sekeras batu', sample: 'Karena sifatnya yang keras kepala, ia mengabaikan peringatan guru.' },
    { key: 'ringantangan', expr: 'ringan tangan', meaning: 'suka menolong', fake: 'tangannya sangat ringan saat diangkat', sample: 'Raka dikenal sebagai anak yang ringan tangan di kelas.' },
    { key: 'panjangtangan', expr: 'panjang tangan', meaning: 'suka mencuri', fake: 'lengannya lebih panjang dari teman lain', sample: 'Anak yang panjang tangan tidak akan dipercaya oleh teman-temannya.' },
    { key: 'buahbibir', expr: 'buah bibir', meaning: 'bahan pembicaraan banyak orang', fake: 'buah yang berwarna merah', sample: 'Prestasi desa wisata itu menjadi buah bibir di kabupaten.' },
    { key: 'buahhati', expr: 'buah hati', meaning: 'anak tersayang', fake: 'makanan yang menyehatkan jantung', sample: 'Ibu selalu menjaga buah hatinya dengan penuh kasih sayang.' },
    { key: 'buahtangan', expr: 'buah tangan', meaning: 'oleh-oleh', fake: 'hasil kerajinan tangan dari buah', sample: 'Ayah membawa buah tangan berupa batik dari Yogyakarta.' },
    { key: 'naikdarah', expr: 'naik darah', meaning: 'marah', fake: 'tekanan darahnya meningkat tinggi', sample: 'Pak Joko hampir naik darah saat melihat kaca jendela pecah.' },
    { key: 'kepaladingin', expr: 'kepala dingin', meaning: 'tenang dan sabar', fake: 'kepalanya terasa dingin karena hujan', sample: 'Ketua kelas menyelesaikan perselisihan itu dengan kepala dingin.' },
    { key: 'bantingtulang', expr: 'banting tulang', meaning: 'bekerja keras', fake: 'mengalami cedera tulang saat bekerja', sample: 'Ayah rela banting tulang demi membiayai sekolah anak-anaknya.' },
    { key: 'angkattangan', expr: 'angkat tangan', meaning: 'menyerah', fake: 'mengacungkan tangan untuk bertanya', sample: 'Meskipun soal itu rumit, Rani tidak mau cepat angkat tangan.' },
    { key: 'kambinghitam', expr: 'kambing hitam', meaning: 'orang yang dipersalahkan', fake: 'hewan ternak berwarna hitam', sample: 'Dika dijadikan kambing hitam atas hilangnya bola kelas.' },
    { key: 'diamseribubahasa', expr: 'diam seribu bahasa', meaning: 'tidak berkata sepatah kata pun', fake: 'menguasai seribu bahasa asing', sample: 'Saat ditanya siapa yang memecahkan pot, mereka diam seribu bahasa.' },
    { key: 'bintangkelas', expr: 'bintang kelas', meaning: 'siswa paling berprestasi di kelas', fake: 'hiasan bintang di dinding kelas', sample: 'Berkat ketekunannya membaca, Nadia menjadi bintang kelas tahun ini.' }
  ];

  const RELEVANCE_CASES = [
    {
      key: 'pidato', title: 'Berlatih Pidato',
      text: 'Nisa awalnya gugup dan berkali-kali lupa teks saat berlatih pidato di depan cermin. Namun, ia terus berlatih setiap sore hingga akhirnya tampil lancar saat lomba.',
      core: 'sikap pantang menyerah dan tekun berlatih',
      correct: 'Seorang siswa terus berlatih soal pecahan setiap hari meskipun awalnya sering salah.',
      wrongs: ['Seorang anak membeli mikrofon dan cermin baru di toko.', 'Seorang siswa langsung mundur dari lomba karena merasa gugup.', 'Seorang anak menonton video pidato di televisi sambil bermain gim.']
    },
    {
      key: 'kembalian', title: 'Mengembalikan Kembalian Berlebih',
      text: 'Saat membeli buku tulis di koperasi, petugas keliru memberikan uang kembalian lebih Rp5.000 kepada Bagus. Bagus langsung menghitung ulang dan mengembalikan kelebihan uang itu kepada petugas.',
      core: 'sikap jujur dalam kehidupan sehari-hari',
      correct: 'Tika mengembalikan penghapus milik temannya yang tidak sengaja terbawa di tasnya.',
      wrongs: ['Reno membeli lima buku tulis baru di koperasi sekolah.', 'Sandi menyimpan uang temuan di jalan untuk membeli jajanan.', 'Lia menghitung uang tabungannya di celengan setiap minggu.']
    },
    {
      key: 'selokan', title: 'Gotong Royong Membersihkan Selokan',
      text: 'Menjelang musim hujan, warga RT 03 bersama anak-anak bekerja sama membersihkan sampah yang menyumbat selokan agar lingkungan tidak kebanjiran.',
      core: 'sikap kerja sama dan peduli lingkungan',
      correct: 'Siswa kelas VI membagi tugas piket bersama-sama membersihkan ruang kelas sebelum pulang.',
      wrongs: ['Seorang anak bermain perahu kertas di selokan saat hujan turun.', 'Warga membiarkan sampah menumpuk di depan rumah tetangga.', 'Seorang siswa membeli payung baru untuk menghadapi musim hujan.']
    },
    {
      key: 'antre', title: 'Sabar Mengantre di Kantin',
      text: 'Meski sangat lapar saat jam istirahat, Dimas tetap berdiri tertib di barisan belakang kantin dan menegur temannya dengan sopan agar tidak menyerobot antrean.',
      core: 'sikap disiplin dan menghormati hak orang lain',
      correct: 'Rani menunggu gilirannya meminjam buku di perpustakaan tanpa mendahului adik kelas.',
      wrongs: ['Budi membawa bekal nasi goreng dari rumah setiap pagi.', 'Fajar langsung berlari paling depan agar mendapat tempat duduk.', 'Siti membeli dua gelas es teh di kantin sekolah.']
    }
  ];

  const POEMS = [
    {
      key: 'pelita', title: 'Pelita di Ruang Kelas',
      stanza: 'Engkau pelita di tengah gulita\nMembimbing langkah kami tanpa lelah\nIlmu yang kau tanam tak kan pernah sirna\nMenjadi bekal menatap masa depan cerah',
      line: 'Engkau pelita di tengah gulita',
      ans: 'Guru yang memberi penerangan ilmu saat murid belum mengerti',
      wrongs: ['Lampu listrik yang menyala di ruang kelas saat malam hari', 'Seorang murid yang membawa senter ke sekolah', 'Ruang kelas yang gelap karena listrik padam']
    },
    {
      key: 'sahabat', title: 'Sahabat Sejati',
      stanza: 'Tanganmu selalu terulur saat aku terjatuh\nTawamu menghangatkan hari yang kelabu\nJanji kita tak akan lekang oleh waktu\nMeski jarak memisahkan langkah kita nanti',
      line: 'Janji kita tak akan lekang oleh waktu',
      ans: 'Persahabatan yang tetap kuat dan abadi meski waktu terus berjalan',
      wrongs: ['Jam dinding yang tidak pernah rusak sepanjang hari', 'Janji untuk bertemu di sekolah pada jam istirahat', 'Kenangan yang cepat terlupakan setelah lulus sekolah']
    },
    {
      key: 'hutan', title: 'Paru-Paru Hijau',
      stanza: 'Daun-daunmu menari menyambut embun pagi\nAkar kuatmu memeluk erat tanah pertiwi\nEngkau paru-paru dunia yang menjaga napas kami\nJangan biarkan gergaji merenggut senyummu lagi',
      line: 'Engkau paru-paru dunia yang menjaga napas kami',
      ans: 'Hutan yang menghasilkan oksigen penting bagi kehidupan makhluk hidup',
      wrongs: ['Seorang dokter yang memeriksa kesehatan paru-paru pasien', 'Angin kencang yang merobohkan pepohonan di gunung', 'Suara daun kering yang berguguran saat musim kemarau']
    }
  ];

  // ============================================================================
  // TEMPLATE REGISTRY — 10 MODULAR LITERACY TEMPLATES (ENGINE v4)
  // ============================================================================
  const TEMPLATES = [
    // 1. K1 — A.1: Pasangan Istilah Khusus & Bidang (MCMA)
    {
      id: 'BI_ISTILAH_MCMA', topic: 'tekstual', types: ['mcma'],
      build() {
        const pf = shuffle(FIELD_TERMS).slice(0, 4);
        const t0 = pick(pf[0].terms), t1 = pick(pf[1].terms), t2 = pick(pf[2].terms), t3 = pick(pf[3].terms);
        const raw = [
          { text: `${t0} — ${pf[0].field}`, ok: true },
          { text: `${t1} — ${pf[1].field}`, ok: true },
          { text: `${t2} — ${pf[2].field}`, ok: true },
          { text: `${t3} — ${pf[0].field}`, ok: false }
        ];
        const sh = shuffle(raw);
        return {
          templateId: 'BI_ISTILAH_MCMA', fingerprint: `BI_IST|${t0}|${t1}|${t3}`,
          topic: 'tekstual', topicName: 'Pemahaman Tekstual', compCode: 'K1', subCode: 'A.1', type: 'mcma',
          question: 'Pilih SEMUA pasangan istilah khusus dan bidangnya yang tepat!',
          options: sh.map(x => x.text),
          answerIndices: sh.map((x, i) => x.ok ? i : -1).filter(i => i >= 0),
          explanation: `Istilah '${t3}' termasuk bidang ${pf[3].field}, bukan ${pf[0].field}. Tiga pasangan lainnya sudah tepat.`
        };
      }
    },

    // 2. K1 — A.1: Alat vs Bahan Teks Prosedur (MCMA)
    {
      id: 'BI_ALAT_BAHAN_MCMA', topic: 'tekstual', types: ['mcma'],
      build() {
        const crafts = [
          { key: 'celengan', title: 'Membuat Celengan dari Botol Bekas', tools: ['Gunting', 'Penggaris'], mats: ['Botol plastik bekas', 'Kertas warna'] },
          { key: 'pembatas', title: 'Membuat Pembatas Buku dari Kardus', tools: ['Gunting', 'Spidol'], mats: ['Kardus bekas', 'Pita warna'] },
          { key: 'lampion', title: 'Membuat Lampion dari Gelas Kertas', tools: ['Cutter', 'Kuas cat'], mats: ['Gelas kertas', 'Lampu LED mini'] },
          { key: 'bingkai', title: 'Membuat Bingkai Foto Stik Es Krim', tools: ['Penggaris', 'Gunting'], mats: ['Stik es krim', 'Lem kayu'] }
        ];
        const c = pick(crafts);
        const raw = [
          { text: c.tools[0], ok: true },
          { text: c.tools[1], ok: true },
          { text: c.mats[0], ok: false },
          { text: c.mats[1], ok: false }
        ];
        const sh = shuffle(raw);
        return {
          templateId: 'BI_ALAT_BAHAN_MCMA', fingerprint: `BI_DIY|${c.key}`,
          topic: 'tekstual', topicName: 'Pemahaman Tekstual', compCode: 'K1', subCode: 'A.1', type: 'mcma',
          visual: {
            type: 'diy_steps', title: c.title,
            tools: [`Alat: ${c.tools.join(', ')}`, `Bahan: ${c.mats.join(', ')}`],
            steps: ['Siapkan seluruh alat dan bahan di meja kerja.', 'Potong dan rangkai bahan dengan rapi.', 'Hias sesuai selera hingga kerajinan siap digunakan!']
          },
          question: 'Manakah yang termasuk ALAT kerja (bukan bahan) pada teks prosedur di atas?\nPilih SEMUA jawaban yang benar!',
          options: sh.map(x => x.text),
          answerIndices: sh.map((x, i) => x.ok ? i : -1).filter(i => i >= 0),
          explanation: `${c.tools[0]} dan ${c.tools[1]} adalah alat yang dipakai berulang, sedangkan ${c.mats[0]} dan ${c.mats[1]} adalah bahan yang menyatu ke kerajinan.`
        };
      }
    },

    // 3. K1 — A.2: Identifikasi Objek dari Kata Ciri (Category / PG)
    {
      id: 'BI_OBJEK_CIRI', topic: 'tekstual', types: ['category', 'pg'],
      build(qType) {
        const obj = pick(OBJECT_RIDDLES);
        if (qType === 'pg') {
          const opts = shuffle([obj.name, ...obj.wrong]);
          return {
            templateId: 'BI_OBJEK_CIRI', fingerprint: `BI_OBJ_PG|${obj.key}`,
            topic: 'tekstual', topicName: 'Pemahaman Tekstual', compCode: 'K1', subCode: 'A.2', type: 'pg',
            visual: { type: 'combo', items: [{ type: 'passage', title: 'Teks Deskripsi Objek', genre: 'A.2 Identifikasi Objek', paragraphs: [obj.text] }, { type: 'clue_cards', title: 'Peta Kata Ciri', clues: obj.clues }] },
            question: 'Berdasarkan kosakata dan ciri-ciri pada teks di atas, objek yang digambarkan adalah ....',
            options: opts, answerIndex: opts.indexOf(obj.name),
            explanation: `Gabungan ciri (${obj.clues.map(c => c.value).join(', ')}) merujuk tepat pada ${obj.name}.`
          };
        }
        const wrongName = pick(obj.wrong);
        return {
          templateId: 'BI_OBJEK_CIRI', fingerprint: `BI_OBJ_CAT|${obj.key}|${wrongName}`,
          topic: 'tekstual', topicName: 'Pemahaman Tekstual', compCode: 'K1', subCode: 'A.2', type: 'category',
          visual: { type: 'combo', items: [{ type: 'passage', title: 'Teks Deskripsi Objek', genre: 'A.2 Identifikasi Objek', paragraphs: [obj.text] }, { type: 'clue_cards', title: 'Peta Kata Ciri', clues: obj.clues }] },
          question: 'Tentukan Sesuai atau Tidak Sesuai setiap pernyataan berikut berdasarkan teks deskripsi di atas!',
          statements: [
            { text: `Objek yang digambarkan pada teks tersebut adalah ${obj.name}.`, answer: true },
            { text: `Objek yang digambarkan pada teks tersebut adalah ${wrongName}.`, answer: false },
            { text: `Salah satu ciri penting objek tersebut adalah: ${obj.clues[2].value}.`, answer: true }
          ],
          explanation: `Teks mendeskripsikan ${obj.name} (bukan ${wrongName}) dengan ciri utama ${obj.clues[2].value}.`
        };
      }
    },

    // 4. K1 — A.3: Bagan Alur Urutan Langkah (PG)
    {
      id: 'BI_BAGAN_ALUR', topic: 'tekstual', types: ['pg'],
      build() {
        const flow = pick(FLOW_TOPICS);
        const s = flow.steps;
        const correctStr = s.join(' → ');
        const opts = shuffle([
          correctStr,
          [s[1], s[0], s[2], s[3]].join(' → '),
          [s[0], s[2], s[1], s[3]].join(' → '),
          [s[3], s[1], s[2], s[0]].join(' → ')
        ]);
        return {
          templateId: 'BI_BAGAN_ALUR', fingerprint: `BI_FLOW|${flow.key}`,
          topic: 'tekstual', topicName: 'Pemahaman Tekstual', compCode: 'K1', subCode: 'A.3', type: 'pg',
          visual: { type: 'passage', title: flow.title, genre: 'A.3 Ikhtisar & Bagan', paragraphs: [flow.text] },
          question: 'Bagan alur langkah yang tepat sesuai urutan pada teks di atas adalah ....',
          options: opts, answerIndex: opts.indexOf(correctStr),
          explanation: `Ikuti kata penanda urutan (pertama → kedua → setelah itu → terakhir): ${correctStr}.`
        };
      }
    },

    // 5. K2 — B.3: Ungkapan / Idiom (PG / MCMA / Category)
    {
      id: 'BI_UNGKAPAN_MULTI', topic: 'inferensial', types: ['pg', 'mcma', 'category'],
      build(qType) {
        if (qType === 'mcma') {
          const picked = shuffle(IDIOMS).slice(0, 4);
          const raw = [
            { text: `"${picked[0].sample}" → ${picked[0].meaning}`, ok: true },
            { text: `"${picked[1].sample}" → ${picked[1].meaning}`, ok: true },
            { text: `"${picked[2].sample}" → ${picked[2].fake}`, ok: false },
            { text: `"${picked[3].sample}" → ${picked[3].fake}`, ok: false }
          ];
          const sh = shuffle(raw);
          return {
            templateId: 'BI_UNGKAPAN_MULTI', fingerprint: `BI_IDIOM_MCMA|${picked[0].key}|${picked[1].key}`,
            topic: 'inferensial', topicName: 'Pemahaman Inferensial', compCode: 'K2', subCode: 'B.3', type: 'mcma',
            question: 'Pilih SEMUA kalimat yang pasangan makna ungkapannya tepat!',
            options: sh.map(x => x.text),
            answerIndices: sh.map((x, i) => x.ok ? i : -1).filter(i => i >= 0),
            explanation: `Makna kiasan yang benar: ${picked[0].expr} = ${picked[0].meaning}; ${picked[1].expr} = ${picked[1].meaning}.`
          };
        }
        if (qType === 'category') {
          const picked = shuffle(IDIOMS).slice(0, 3);
          return {
            templateId: 'BI_UNGKAPAN_MULTI', fingerprint: `BI_IDIOM_CAT|${picked[0].key}|${picked[1].key}|${picked[2].key}`,
            topic: 'inferensial', topicName: 'Pemahaman Inferensial', compCode: 'K2', subCode: 'B.3', type: 'category',
            question: 'Tentukan Sesuai atau Tidak Sesuai makna ungkapan pada setiap pernyataan berikut!',
            statements: [
              { text: `Ungkapan '${picked[0].expr}' bermakna ${picked[0].meaning}.`, answer: true },
              { text: `Ungkapan '${picked[1].expr}' bermakna ${picked[1].fake}.`, answer: false },
              { text: `Ungkapan '${picked[2].expr}' bermakna ${picked[2].meaning}.`, answer: true }
            ],
            explanation: `'${picked[0].expr}' = ${picked[0].meaning} (Sesuai). '${picked[1].expr}' bermakna ${picked[1].meaning}, bukan ${picked[1].fake} (Tidak Sesuai). '${picked[2].expr}' = ${picked[2].meaning} (Sesuai).`
          };
        }
        const target = pick(IDIOMS);
        const others = shuffle(IDIOMS.filter(x => x.key !== target.key)).slice(0, 2);
        const opts = shuffle([target.meaning, target.fake, others[0].meaning, others[1].meaning]);
        return {
          templateId: 'BI_UNGKAPAN_MULTI', fingerprint: `BI_IDIOM_PG|${target.key}`,
          topic: 'inferensial', topicName: 'Pemahaman Inferensial', compCode: 'K2', subCode: 'B.3', type: 'pg',
          visual: { type: 'passage', title: 'Penggalan Teks', genre: 'B.3 Makna Ungkapan', paragraphs: [target.sample] },
          question: `Makna ungkapan '${target.expr}' pada kalimat di atas adalah ....`,
          options: opts, answerIndex: opts.indexOf(target.meaning),
          explanation: `Ungkapan '${target.expr}' bermakna kiasan '${target.meaning}', bukan diartikan kata per kata.`
        };
      }
    },

    // 6. K2 — B.3: Makna Larik Puisi Kiasan (PG)
    {
      id: 'BI_PUISI_KIAS', topic: 'inferensial', types: ['pg'],
      build() {
        const p = pick(POEMS);
        const opts = shuffle([p.ans, ...p.wrongs]);
        return {
          templateId: 'BI_PUISI_KIAS', fingerprint: `BI_POEM|${p.key}`,
          topic: 'inferensial', topicName: 'Pemahaman Inferensial', compCode: 'K2', subCode: 'B.3', type: 'pg',
          visual: { type: 'poem', title: p.title, stanzas: [p.stanza] },
          question: `“${p.line}”\nMakna larik puisi tersebut adalah ....`,
          options: opts, answerIndex: opts.indexOf(p.ans),
          explanation: `Larik puisi bersifat kiasan (konotatif). Makna yang paling tepat adalah: ${p.ans}.`
        };
      }
    },

    // 7. K3 — C.1: Relevansi Peristiwa dengan Kehidupan Sehari-hari (PG)
    {
      id: 'BI_RELEVANSI_PG', topic: 'evaluasi', types: ['pg'],
      build() {
        const c = pick(RELEVANCE_CASES);
        const opts = shuffle([c.correct, ...c.wrongs]);
        return {
          templateId: 'BI_RELEVANSI_PG', fingerprint: `BI_REL|${c.key}`,
          topic: 'evaluasi', topicName: 'Evaluasi & Apresiasi', compCode: 'K3', subCode: 'C.1', type: 'pg',
          visual: { type: 'passage', title: c.title, genre: 'C.1 Relevansi Kehidupan', paragraphs: [c.text] },
          question: 'Peristiwa dalam teks di atas paling relevan dengan kejadian dalam kehidupan sehari-hari, yaitu ....',
          options: opts, answerIndex: opts.indexOf(c.correct),
          explanation: `Inti peristiwa adalah ${c.core}. Pilihan yang tepat mencerminkan sikap yang sama, bukan sekadar kesamaan benda.`
        };
      }
    },

    // 8. K3 — C.2: Kesesuaian Teks vs Tabel Dinamis (Category)
    {
      id: 'BI_TEKS_TABEL_CAT', topic: 'evaluasi', types: ['category'],
      build() {
        const events = [
          { key: 'seni', school: 'SD Merdeka', title: 'Gebyar Seni', a1: 'lomba membaca puisi', a2: 'lomba menyanyi solo', a3: 'pameran lukisan' },
          { key: 'literasi', school: 'SD Harapan', title: 'Pekan Literasi', a1: 'lomba mendongeng', a2: 'bazar buku murah', a3: 'kunjungan perpustakaan' },
          { key: 'olahraga', school: 'SD Nusantara', title: 'Class Meeting', a1: 'lomba lari estafet', a2: 'pertandingan futsal', a3: 'senam pagi bersama' }
        ];
        const ev = pick(events);
        const places = shuffle(['Aula Sekolah', 'Lapangan Utama', 'Perpustakaan', 'Ruang Kelas VI']);
        const p1 = places[0], p2 = places[1], p3 = places[2], mismatch = places[3];
        return {
          templateId: 'BI_TEKS_TABEL_CAT', fingerprint: `BI_TT|${ev.key}|${p1}|${p2}`,
          topic: 'evaluasi', topicName: 'Evaluasi & Apresiasi', compCode: 'K3', subCode: 'C.2', type: 'category',
          visual: {
            type: 'passage_table',
            passage: {
              title: `${ev.title} ${ev.school}`, genre: 'C.2 Kesesuaian Teks ↔ Tabel',
              paragraphs: [`${ev.school} menggelar ${ev.title} selama tiga hari. Hari Senin diadakan ${ev.a1} di ${p1} untuk kelas 4–6. Hari Selasa diisi ${ev.a2} di ${p2} untuk semua kelas. Pada hari Rabu dilaksanakan ${ev.a3} di ${p3} untuk kelas 5–6.`]
            },
            table: {
              title: `Jadwal ${ev.title} ${ev.school}`,
              headers: ['Hari', 'Kegiatan', 'Tempat', 'Peserta'],
              rows: [['Senin', ev.a1, p1, 'Kelas 4–6'], ['Selasa', ev.a2, mismatch, 'Semua kelas'], ['Rabu', ev.a3, p3, 'Kelas 5–6']]
            }
          },
          question: 'Bandingkan teks dengan tabel di atas, lalu tentukan Sesuai atau Tidak Sesuai pernyataan berikut!',
          statements: [
            { text: `Teks dan tabel sama-sama menyebutkan ${ev.a1} diadakan di ${p1}.`, answer: true },
            { text: `Tempat ${ev.a2} pada teks sama dengan yang tertera pada tabel.`, answer: false },
            { text: `Kegiatan hari Rabu (${ev.a3}) diikuti oleh siswa kelas 5–6 di ${p3}.`, answer: true }
          ],
          explanation: `Periksa baris Selasa: di teks tertulis ${p2}, sedangkan di tabel tertulis ${mismatch} (Tidak Sesuai). Baris Senin dan Rabu sudah cocok.`
        };
      }
    },

    // 9. K3 — C.2: Evaluasi Judul & Warna Infografis (PG / Category)
    {
      id: 'BI_EVAL_JUDUL_INFOGRAFIS', topic: 'evaluasi', types: ['pg', 'category'],
      build(qType) {
        if (qType === 'category') {
          const topics = [
            { key: 'hemat', word: 'HEMAT', title: 'Energi Listrik di Rumah', desc: 'Menekankan pesan utama agar pembaca langsung menangkap topik hemat energi.' },
            { key: 'cegah', word: 'CEGAH', title: 'Demam Berdarah dengan 3M', desc: 'Menonjolkan tindakan utama pencegahan yang dibahas pada infografis.' },
            { key: 'pilah', word: 'PILAH', title: 'Sampah Organik & Anorganik', desc: 'Menyoroti aksi utama pemilahan sampah sejak dari rumah.' }
          ];
          const it = pick(topics);
          return {
            templateId: 'BI_EVAL_JUDUL_INFOGRAFIS', fingerprint: `BI_INFO_CAT|${it.key}`,
            topic: 'evaluasi', topicName: 'Evaluasi & Apresiasi', compCode: 'K3', subCode: 'C.2', type: 'category',
            visual: {
              type: 'infographic_compare', highlightWord: it.word, title: it.title,
              left: { title: 'Kebiasaan Kurang Baik', color: '#dc2626', bg: '#fef2f2', points: ['Membiarkan masalah berlarut', 'Kurang peduli lingkungan sekitar'] },
              right: { title: 'Langkah Tepat', color: '#16a34a', bg: '#f0fdf4', points: ['Menerapkan langkah praktis setiap hari', 'Mengajak keluarga ikut disiplin'] }
            },
            question: `Mengapa kata "${it.word}" pada judul infografis diberi warna oranye mencolok?\nTentukan Sesuai atau Tidak Sesuai!`,
            statements: [
              { text: 'Menekankan pokok utama yang ingin disampaikan dalam infografis.', answer: true },
              { text: 'Menonjolkan informasi penting yang sedang dibahas.', answer: true },
              { text: 'Sekadar menghabiskan sisa warna tinta pembuat infografis.', answer: false }
            ],
            explanation: `${it.desc} Warna kontras digunakan untuk menonjolkan kata kunci utama.`
          };
        }
        const cases = [
          { key: 'taman', oldTitle: 'Kegiatan Pagi', text: 'Setiap Jumat pagi, seluruh siswa SD Harapan membawa bibit tanaman dan bergotong royong menanam di taman sekolah agar udara menjadi sejuk dan halaman makin asri.', ans: 'Gotong Royong Menghijaukan Taman Sekolah', wrongs: ['Jadwal Pelajaran Hari Jumat', 'Cara Membeli Bibit di Pasar', 'Berolahraga Pagi di Lapangan'] },
          { key: 'gigi', oldTitle: 'Kebiasaan Baik', text: 'Bakteri sisa gula dapat merusak gigi dan menimbulkan lubang. Oleh karena itu, kita harus rajin menyikat gigi setelah sarapan dan sebelum tidur malam.', ans: 'Pentingnya Rajin Menyikat Gigi Setiap Hari', wrongs: ['Jenis Makanan Manis Kesukaan Anak', 'Jadwal Tidur Malam yang Nyenyak', 'Cara Memilih Sikat Gigi Berwarna'] },
          { key: 'sarapan', oldTitle: 'Makanan Pagi', text: 'Sarapan bergizi sebelum berangkat sekolah membantu siswa lebih fokus belajar, menjaga daya tahan tubuh, dan mencegah rasa lemas saat pelajaran olahraga.', ans: 'Manfaat Sarapan Bergizi bagi Siswa Sekolah', wrongs: ['Resep Membuat Kue Ulang Tahun', 'Jadwal Pelajaran Olahraga di Sekolah', 'Daftar Harga Makanan di Kantin'] }
        ];
        const cs = pick(cases);
        const opts = shuffle([cs.ans, ...cs.wrongs]);
        return {
          templateId: 'BI_EVAL_JUDUL_INFOGRAFIS', fingerprint: `BI_JUDUL|${cs.key}`,
          topic: 'evaluasi', topicName: 'Evaluasi & Apresiasi', compCode: 'K3', subCode: 'C.2', type: 'pg',
          visual: { type: 'passage', title: cs.oldTitle, genre: 'Evaluasi Judul', paragraphs: [cs.text] },
          question: `Judul "${cs.oldTitle}" masih terlalu umum. Judul manakah yang paling tepat untuk menggantikannya?`,
          options: opts, answerIndex: opts.indexOf(cs.ans),
          explanation: `Judul yang tepat harus spesifik dan merangkum inti teks, yaitu: "${cs.ans}".`
        };
      }
    },

    // 10. K3 — C.3: Respons Emosional Terhadap Teks Fiksi (MCMA)
    {
      id: 'BI_EMOSI_MCMA', topic: 'evaluasi', types: ['mcma'],
      build() {
        const sets = [
          {
            key: 'set1',
            raw: [
              { text: 'Kagum kepada tokoh yang tetap tekun berlatih meski berkali-kali gagal.', ok: true },
              { text: 'Terharu saat melihat keluarga memeluk dan memuji perjuangan tokoh.', ok: true },
              { text: 'Bangga melihat tokoh berbuat curang demi meraih juara pertama.', ok: false },
              { text: 'Lega ketika tokoh yang sebelumnya dirawat akhirnya sembuh dan pulang.', ok: true }
            ]
          },
          {
            key: 'set2',
            raw: [
              { text: 'Terharu saat tokoh mengakui kesalahannya dan meminta maaf dengan tulus.', ok: true },
              { text: 'Senang melihat warga desa bergotong royong membantu tetangga yang kesulitan.', ok: true },
              { text: 'Gembira melihat tokoh mengejek temannya yang sedang kesusahan.', ok: false },
              { text: 'Kesal ketika ada tokoh yang menyerobot antrean tanpa merasa bersalah.', ok: true }
            ]
          }
        ];
        const s = pick(sets);
        const sh = shuffle(s.raw);
        return {
          templateId: 'BI_EMOSI_MCMA', fingerprint: `BI_EMO|${s.key}`,
          topic: 'evaluasi', topicName: 'Evaluasi & Apresiasi', compCode: 'K3', subCode: 'C.3', type: 'mcma',
          question: 'Pilih SEMUA contoh respons emosional pembaca yang LOGIS dan tepat terhadap peristiwa dalam cerita fiksi!',
          options: sh.map(x => x.text),
          answerIndices: sh.map((x, i) => x.ok ? i : -1).filter(i => i >= 0),
          explanation: 'Respons emosional harus selaras dengan nilai moral cerita: kagum/terharu/senang pada sikap terpuji, dan kesal pada perilaku curang/mengejek.'
        };
      }
    }

    // 11. K3: FAKTA VS OPINI 4 PERNYATAAN (PGK KATEGORI CUSTOM LABEL)
    ,{
      id: 'BI6_FAKTA_OPINI_CAT', topic: 'evaluasi', types: ['category'],
      build() {
        const cases = [
          {
            key: 'air_putih', title: 'Ayo Minum Air Putih',
            para: 'Tubuh kita banyak mengandung air. Air keluar dari tubuh saat kita berkeringat dan buang air kecil. Air putih tidak mengandung gula sehingga aman bagi gigi. Air putih adalah minuman terbaik. Menurut saya, botol minum yang lucu membuat anak lebih rajin minum.',
            stmts: [
              { text: 'Menurut saya, botol minum yang lucu membuat anak lebih rajin minum.', answer: false },
              { text: 'Air putih tidak mengandung gula.', answer: true },
              { text: 'Air putih adalah minuman terbaik.', answer: false },
              { text: 'Air keluar dari tubuh saat kita berkeringat.', answer: true }
            ],
            exp: 'Fakta dapat dibuktikan kebenarannya (air putih tanpa gula, air keluar lewat keringat). Opini berisi pendapat/penilaian subjektif ("menurut saya", "terbaik").'
          },
          {
            key: 'sarapan', title: 'Pentingnya Sarapan Pagi',
            para: 'Sarapan memberi energi bagi tubuh sebelum berangkat ke sekolah. Nasi, roti, dan telur merupakan contoh makanan sumber energi. Siswa yang tidak sarapan sering merasa lemas di kelas. Menurutku, sarapan roti selai cokelat adalah menu paling lezat. Sebaiknya anak bangun lebih pagi agar sempat sarapan.',
            stmts: [
              { text: 'Nasi, roti, dan telur merupakan contoh makanan sumber energi.', answer: true },
              { text: 'Menurutku, sarapan roti selai cokelat adalah menu paling lezat.', answer: false },
              { text: 'Sarapan memberi energi bagi tubuh sebelum berangkat ke sekolah.', answer: true },
              { text: 'Sebaiknya anak bangun lebih pagi agar sempat sarapan.', answer: false }
            ],
            exp: 'Fakta adalah pernyataan objektif yang dapat dibuktikan (Pernyataan 1 & 3). Opini ditandai kata penilaian/saran seperti "menurutku", "paling lezat", dan "sebaiknya" (Pernyataan 2 & 4).'
          }
        ];
        const c = pick(cases);
        return {
          templateId: 'BI6_FAKTA_OPINI_CAT', fingerprint: `BI6_FO|${c.key}`,
          topic: 'evaluasi', topicName: 'Evaluasi & Apresiasi', compCode: 'K3', subCode: 'C.2', type: 'category',
          trueLabel: 'Fakta', falseLabel: 'Opini',
          visual: { type: 'passage', title: c.title, genre: 'Teks Informasi', paragraphs: [c.para] },
          question: 'Tentukan apakah setiap kalimat dari teks di atas termasuk Fakta atau Opini!',
          statements: c.stmts, explanation: c.exp
        };
      }
    },

    // 12. K3/K1: PENGUMUMAN SEKOLAH & EVALUASI KEPATUHAN ATURAN (PG / MCMA)
    {
      id: 'BI6_PENGUMUMAN_EVAL', topic: 'evaluasi', types: ['pg', 'mcma'],
      build(actualType) {
        const para = 'PENGUMUMAN LOMBA KEBERSIHAN KELAS. Penilaian dilakukan hari Kamis pukul 08.00–11.00 tanpa pemberitahuan. Empat hal yang dinilai: (1) lantai dan meja bersih, (2) sampah terpilah, (3) tanaman hias terawat, (4) jadwal piket ditempel. Peserta tidak boleh membeli hiasan mahal dan tidak boleh menyewa petugas kebersihan. Hiasan sebaiknya dibuat dari barang bekas.';
        if (actualType === 'mcma') {
          const raw = [
            { text: 'Jadwal piket yang ditempel di kelas', ok: true },
            { text: 'Tanaman hias yang terawat', ok: true },
            { text: 'Kebersihan lantai dan meja', ok: true },
            { text: 'Jumlah siswa terbanyak di kelas', ok: false }
          ];
          const sh = shuffle(raw);
          return {
            templateId: 'BI6_PENGUMUMAN_EVAL', fingerprint: 'BI6_ANN_MCMA',
            topic: 'tekstual', topicName: 'Pemahaman Tekstual', compCode: 'K1', subCode: 'A.2', type: 'mcma',
            visual: { type: 'passage', title: 'Pengumuman Lomba Kebersihan Kelas', genre: 'Pengumuman', paragraphs: [para] },
            question: 'Hal yang dinilai dalam lomba menurut pengumuman tersebut adalah ....\nPilih SEMUA jawaban yang benar!',
            options: sh.map(x => x.text),
            answerIndices: sh.map((x, i) => x.ok ? i : -1).filter(i => i >= 0),
            explanation: 'Empat aspek yang dinilai tertulis jelas: lantai/meja bersih, sampah terpilah, tanaman hias terawat, dan jadwal piket ditempel. Jumlah siswa tidak dinilai.'
          };
        }
        const badPlan = 'Membeli bunga plastik mahal untuk menghias kelas';
        const opts = shuffle([
          badPlan,
          'Membuat pot bunga dari botol bekas',
          'Menempel jadwal piket di dinding kelas',
          'Menyediakan tempat sampah organik dan anorganik'
        ]);
        return {
          templateId: 'BI6_PENGUMUMAN_EVAL', fingerprint: 'BI6_ANN_PG',
          topic: 'evaluasi', topicName: 'Evaluasi & Apresiasi', compCode: 'K3', subCode: 'C.1', type: 'pg',
          visual: { type: 'passage', title: 'Pengumuman Lomba Kebersihan Kelas', genre: 'Pengumuman', paragraphs: [para] },
          question: 'Rencana persiapan kelas berikut yang TIDAK SESUAI dengan aturan pengumuman adalah ....',
          options: opts, answerIndex: opts.indexOf(badPlan),
          explanation: 'Pengumuman melarang peserta membeli hiasan mahal dan menyarankan hiasan dari barang bekas.'
        };
      }
    },

    // 13. K1: CITRAAN BUNYI / INDERA PADA PUISI ANAK (PGK MCMA)
    {
      id: 'BI6_CITRAAN_PUISI_MCMA', topic: 'tekstual', types: ['mcma'],
      build() {
        const poems = [
          {
            key: 'hujan_sore', title: 'Hujan Sore',
            stanzas: [
              'Langit menangis sore ini\nTitik air menari di genting\nTik tik tik, lagunya berbunyi\nKodok bernyanyi di parit yang bening',
              'Aku duduk di dekat jendela\nTeh hangat buatan Nenek di tangan\nBau tanah basah menyapa\nHatiku tenang, penuh kedamaian'
            ],
            ok: ['Tik tik tik, lagunya berbunyi', 'Kodok bernyanyi di parit yang bening'],
            bad: ['Sawah hijau bersinar terang', 'Bau tanah basah menyapa'],
            exp: '"Tik tik tik, lagunya berbunyi" dan "Kodok bernyanyi" menggambarkan bunyi (citraan pendengaran). "Bersinar terang" adalah penglihatan, sedangkan "Bau tanah basah" adalah penciuman.'
          },
          {
            key: 'pagi_desa', title: 'Pagi di Desa',
            stanzas: [
              'Ayam jantan berkokok nyaring\nMenyambut mentari berwarna kuning\nGemericik air di parit sawah\nBunga melati harum merekah'
            ],
            ok: ['Ayam jantan berkokok nyaring', 'Gemericik air di parit sawah'],
            bad: ['Menyambut mentari berwarna kuning', 'Bunga melati harum merekah'],
            exp: '"Berkokok nyaring" dan "Gemericik air" adalah tiruan bunyi (citraan pendengaran).'
          }
        ];
        const p = pick(poems);
        const sh = shuffle([
          { text: p.ok[0], ok: true }, { text: p.ok[1], ok: true },
          { text: p.bad[0], ok: false }, { text: p.bad[1], ok: false }
        ]);
        return {
          templateId: 'BI6_CITRAAN_PUISI_MCMA', fingerprint: `BI6_CITRA|${p.key}`,
          topic: 'tekstual', topicName: 'Pemahaman Tekstual', compCode: 'K1', subCode: 'A.3', type: 'mcma',
          visual: { type: 'poem', title: p.title, stanzas: p.stanzas },
          question: 'Larik puisi yang menggambarkan BUNYI (citraan pendengaran) adalah ....\nPilih SEMUA jawaban yang benar!',
          options: sh.map(x => x.text),
          answerIndices: sh.map((x, i) => x.ok ? i : -1).filter(i => i >= 0),
          explanation: p.exp
        };
      }
    },

    // 14. K2: PERUBAHAN KARAKTER & PERASAAN TOKOH (PGK KATEGORI 4 PERNYATAAN)
    {
      id: 'BI6_PERUBAHAN_KARAKTER_CAT', topic: 'inferensial', types: ['category'],
      build() {
        const stories = [
          {
            key: 'sekolah_baru', title: 'Hari Pertama di Sekolah Baru',
            para: 'Hari pertama pindah ke sekolah baru membuatku gugup. Saat diperkenalkan di depan kelas, beberapa teman tertawa kecil dan wajahku terasa panas. Saat istirahat, Bimo menghampiriku dengan ramah dan mengajak bergabung ke klub menggambar. Sepulang sekolah, ternyata tawa mereka tadi pagi bukan ejekan melainkan ikut senang melihat teman baru. Malam itu rasa gugupku hilang dan aku tidak sabar menunggu hari esok.',
            stmts: [
              { text: 'Pada pagi hari, tokoh Aku merasa gugup.', answer: true },
              { text: 'Tokoh Aku merasa senang saat beberapa teman tertawa kecil di kelas.', answer: false },
              { text: 'Sampai akhir cerita, tokoh Aku tetap takut pergi ke sekolah.', answer: false },
              { text: 'Pada malam hari, tokoh Aku tidak sabar menunggu hari esok.', answer: true }
            ],
            exp: 'Tokoh Aku gugup di pagi hari (1 Benar), sempat malu/panas wajahnya saat teman tertawa (2 Salah), namun di akhir cerita gugupnya hilang (3 Salah) dan tidak sabar menunggu esok (4 Benar).'
          },
          {
            key: 'kucing_belang', title: 'Sahabat Baru Bernama Belang',
            para: 'Dulu Dimas sangat takut pada kucing karena menganggapnya galak. Suatu sore ia melihat anak kucing terjebak di pot besar dekat kebun. Meski awalnya ragu, Dimas mengangkat anak kucing itu perlahan. Induk kucing bernama Belang menggesekkan kepalanya dengan lembut seolah berterima kasih. Sejak hari itu, Dimas tidak takut lagi dan rutin memberi Belang makanan setiap sore.',
            stmts: [
              { text: 'Pada awalnya, Dimas takut pada kucing.', answer: true },
              { text: 'Dimas membiarkan anak kucing tetap terjebak di dalam pot.', answer: false },
              { text: 'Sikap Dimas berubah dari takut menjadi sayang pada kucing.', answer: true },
              { text: 'Setelah peristiwa itu, Dimas melarang kucing masuk ke kebunnya.', answer: false }
            ],
            exp: 'Dimas awalnya takut (1 Benar), lalu menolong anak kucing (2 Salah), sehingga sikapnya berubah menjadi penyayang (3 Benar) dan rutin memberi makan (4 Salah).'
          }
        ];
        const s = pick(stories);
        return {
          templateId: 'BI6_PERUBAHAN_KARAKTER_CAT', fingerprint: `BI6_CHAR|${s.key}`,
          topic: 'inferensial', topicName: 'Pemahaman Inferensial', compCode: 'K2', subCode: 'B.2', type: 'category',
          trueLabel: 'Benar', falseLabel: 'Salah',
          visual: { type: 'passage', title: s.title, genre: 'Teks Fiksi', paragraphs: [s.para] },
          question: 'Berdasarkan cerita tersebut, tentukan Benar atau Salah setiap pernyataan tentang perasaan dan perubahan sikap tokoh!',
          statements: s.stmts, explanation: s.exp
        };
      }
    },

    // 15. K1: BAGAN URUTAN KEGIATAN / SIKLUS ALAM (PG)
    {
      id: 'BI6_URUTAN_SIKLUS_PG', topic: 'tekstual', types: ['pg'],
      build() {
        const cases = [
          {
            key: 'sepeda', title: 'Jumat Bersepeda di Sekolah',
            para: 'Setiap Jumat pagi, siswa datang naik sepeda. Sebelum berangkat, siswa mengecek rem dan ban terlebih dahulu. Setelah itu, mereka memakai helm. Sesampainya di sekolah, mereka memarkir sepeda dengan rapi di samping lapangan.',
            ans: 'mengecek rem dan ban → memakai helm → bersepeda ke sekolah → memarkir sepeda di samping lapangan',
            wrongs: [
              'memakai helm → memarkir sepeda → mengecek rem dan ban → bersepeda ke sekolah',
              'bersepeda ke sekolah → mengecek rem dan ban → memakai helm → memarkir sepeda',
              'mengecek rem dan ban → bersepeda ke sekolah → memakai helm → memarkir sepeda'
            ]
          },
          {
            key: 'kupu', title: 'Metamorfosis Kupu-Kupu',
            para: 'Mula-mula kupu-kupu betina bertelur di balik daun. Beberapa hari kemudian telur menetas menjadi ulat yang rakus makan daun. Setelah cukup besar, ulat terbungkus kulit keras yang disebut kepompong. Sekitar dua minggu kemudian, kepompong terbuka dan keluarlah kupu-kupu.',
            ans: 'telur → ulat → kepompong → kupu-kupu',
            wrongs: [
              'ulat → telur → kepompong → kupu-kupu',
              'telur → kepompong → ulat → kupu-kupu',
              'kepompong → telur → ulat → kupu-kupu'
            ]
          }
        ];
        const c = pick(cases);
        const opts = shuffle([c.ans, ...c.wrongs]);
        return {
          templateId: 'BI6_URUTAN_SIKLUS_PG', fingerprint: `BI6_SEQ|${c.key}`,
          topic: 'tekstual', topicName: 'Pemahaman Tekstual', compCode: 'K1', subCode: 'A.4', type: 'pg',
          visual: { type: 'passage', title: c.title, genre: 'Teks Informasi', paragraphs: [c.para] },
          question: 'Bagan urutan yang paling sesuai dengan isi teks tersebut adalah ....',
          options: opts, answerIndex: opts.indexOf(c.ans),
          explanation: `Sesuai urutan kronologis dalam teks: ${c.ans}.`
        };
      }
    }

  ];

  window.QuestionGenerator = {
    recordSeen,
    getSeenSet: () => loadSet(SEEN_FP_KEY),
    generate(topic, qType, sessionUsedFps = null) {
      const seenSet = loadSet(SEEN_FP_KEY);
      const recentTpls = loadArr(RECENT_TPL_KEY);

      let candidates = TEMPLATES.filter(tpl =>
        (topic === 'all' || tpl.topic === topic) &&
        (qType === 'all' || tpl.types.includes(qType))
      );
      if (!candidates.length) {
        candidates = TEMPLATES.filter(tpl => topic === 'all' || tpl.topic === topic);
      }
      if (!candidates.length) candidates = TEMPLATES;

      const freshCandidates = candidates.filter(tpl => !recentTpls.includes(tpl.id));
      const pool = freshCandidates.length ? freshCandidates : candidates;

      let chosenQ = null;
      for (let attempt = 0; attempt < 15; attempt++) {
        const tpl = pick(pool);
        const actualType = (qType !== 'all' && tpl.types.includes(qType)) ? qType : pick(tpl.types);
        const q = tpl.build(actualType);
        const fp = q.fingerprint || q.question;
        const alreadySeen = seenSet.has(fp) || (sessionUsedFps && sessionUsedFps.has(fp));
        chosenQ = q;
        if (!alreadySeen) break;
      }

      chosenQ.id = 'GEN4-BI-' + Date.now().toString(36) + '-' + rand(100, 999);
      chosenQ.isGenerated = true;
      recordTemplate(chosenQ.templateId);
      if (sessionUsedFps && chosenQ.fingerprint) sessionUsedFps.add(chosenQ.fingerprint);
      return chosenQ;
    }
  };
})();
