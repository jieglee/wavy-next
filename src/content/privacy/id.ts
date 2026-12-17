import type { PrivacySection } from "./types";

// Kebijakan Privasi Wavy — Bahasa Indonesia. Diadaptasi dari struktur Kebijakan Privasi LOKET sesuai fitur yang
// benar-benar ada di Wavy. Id & urutan bagian wajib sama dengan ./en.ts.
export const privacyId: PrivacySection[] = [
  {
    id: "definition",
    title: "Definisi",
    blocks: [
      {
        type: "p",
        text: 'Kebijakan Privasi berikut menjelaskan bagaimana Kami (PT Wavy Musik selaku pemilik dan pengelola brand Wavy, beserta pihak yang bekerja sama secara khusus dengan Kami untuk menyediakan layanan Kami, selanjutnya disebut "**Kami**" atau "**Wavy**") mengumpulkan, menyimpan, menggunakan, mengolah, mentransfer, mengungkapkan, dan melindungi Informasi Pribadi Anda. Kebijakan Privasi ini berlaku bagi setiap pengguna dan/atau pembeli tiket ("**Pengguna**") serta setiap penyelenggara atau kreator event yang mempublikasikan dan mengelola event ("**Event Creator**") di situs web Wavy dan aplikasi seluler Wavy (bersama-sama disebut "**Platform Wavy**"), kecuali diatur dalam kebijakan privasi tersendiri.',
      },
      {
        type: "p",
        text: "Mohon baca Kebijakan Privasi ini dengan saksama untuk memastikan Anda memahami bagaimana Kami mengumpulkan, menggunakan, dan mengolah data Anda. Kecuali didefinisikan lain, semua istilah berhuruf kapital dalam Kebijakan Privasi ini memiliki arti yang sama dengan yang tercantum dalam Syarat dan Ketentuan Wavy.",
      },
      { type: "p", text: "Kebijakan Privasi ini mencakup hal-hal berikut:" },
      {
        type: "ol",
        items: [
          { text: "Definisi" },
          { text: "Pengumpulan Informasi Pribadi" },
          { text: "Penggunaan Informasi Pribadi" },
          { text: "Pengungkapan Informasi Pribadi" },
          { text: "Penyimpanan Informasi Pribadi" },
          { text: "Akses dan Koreksi Informasi Pribadi" },
          { text: "Tempat Kami Menyimpan Informasi Pribadi Anda" },
          { text: "Keamanan Informasi Pribadi" },
          { text: "Perubahan atas Kebijakan Privasi" },
          { text: "Pengakuan dan Persetujuan" },
          { text: "Materi Pemasaran dan Promosi" },
          { text: "Data Anonim" },
          { text: "Platform Pihak Ketiga" },
          { text: "Cara Menghubungi Kami" },
        ],
      },
    ],
  },
  {
    id: "collection",
    title: "Pengumpulan Informasi Pribadi",
    blocks: [
      {
        type: "p",
        text: 'Kami mengumpulkan informasi yang mengidentifikasi atau dapat digunakan untuk mengidentifikasi, menghubungi, atau menemukan orang atau perangkat yang terkait dengan informasi tersebut ("**Informasi Pribadi**"). Kami mengumpulkan informasi dalam berbagai bentuk dan untuk berbagai tujuan, termasuk tujuan yang diizinkan oleh peraturan perundang-undangan yang berlaku.',
      },
      {
        type: "ol",
        items: [
          {
            title: "Pengumpulan Informasi Pribadi Pengguna",
            text: "Saat Anda membuat akun di Platform Wavy atau memberikan Informasi Pribadi melalui Platform Wavy, Informasi Pribadi yang Kami kumpulkan dapat meliputi: alamat email, nama lengkap, nomor telepon, tanggal lahir, jenis kelamin, dan foto profil. Informasi yang terkait atau digabungkan dengan Informasi Pribadi, seperti nomor pesanan, informasi e-tiket, dan kode QR tiket, juga dianggap sebagai Informasi Pribadi. Informasi tersebut Anda berikan secara langsung, misalnya saat Anda masuk dengan kode verifikasi (OTP) email, masuk dengan akun Google, melengkapi atau mengubah profil, membeli tiket, atau menghubungi layanan pelanggan Kami.",
          },
          {
            title: "Pengumpulan Informasi Pribadi Event Creator",
            text: "Kami mengumpulkan Informasi Pribadi Event Creator saat Event Creator mendaftar di Platform Wavy dan menggunakan Creator Studio. Informasi tersebut meliputi: nama perorangan atau penyelenggara, alamat email, kata sandi akun, nomor WhatsApp, jenis event yang diselenggarakan, tautan media sosial, dan informasi profil penyelenggara (seperti alamat, deskripsi, dan nama pengguna media sosial). Untuk keperluan pencairan dana dan verifikasi, Kami juga mengumpulkan informasi rekening bank (nama bank, nama pemilik rekening, nomor rekening, cabang, dan kota) serta dokumen legal sesuai jenis entitas, yaitu KTP untuk perorangan, atau NPWP, akta pendirian, dan NIB untuk badan hukum, termasuk berkas dokumen yang diunggah. Kami juga mencatat informasi transaksi atas event yang dikelola Event Creator, termasuk pemesanan dan penjualan tiket.",
          },
          {
            title: "Informasi yang Kami kumpulkan langsung dari Anda atau perangkat Anda",
            bullets: [
              "Saat Anda mendaftar dan menggunakan Platform Wavy, Anda memberikan Informasi Pribadi tertentu seperti nama, alamat email, dan nomor telepon. Pengguna masuk dengan kode verifikasi yang dikirim ke email atau dengan akun Google; Event Creator masuk dengan email dan kata sandi.",
              "Jika Anda adalah Pengguna, saat membeli tiket Anda memberikan informasi transaksi seperti event, kategori tiket, jumlah tiket, paket proteksi yang dipilih (jika ada), metode pembayaran, dan total nilai transaksi.",
              "Jika Anda mentransfer tiket kepada orang lain, Anda memberikan alamat email penerima agar tiket dapat dipindahkan ke akunnya.",
              "Jika Anda adalah Event Creator, Anda memberikan data event, kategori tiket, harga dan kuota, data yang berkaitan dengan pengelolaan tiket, serta informasi rekening bank untuk pencairan dana hasil penjualan tiket.",
              "Pembayaran diproses oleh mitra pembayaran Kami. Wavy mencatat metode, status, dan nilai setiap transaksi, tetapi tidak menyimpan nomor kartu Anda maupun data masuk dompet digital atau rekening bank Anda.",
            ],
          },
          {
            title: "Informasi yang dikumpulkan setiap kali Anda menggunakan Platform Wavy",
            bullets: [
              "Saat Anda mengakses Platform Wavy, server dan penyedia layanan Kami dapat secara otomatis mencatat informasi teknis yang diperlukan untuk menjalankan layanan, seperti alamat IP, jenis peramban atau perangkat, sistem operasi, dan waktu akses.",
              "Situs web Wavy menggunakan cookie, yaitu berkas data kecil yang disimpan di perangkat Anda. Kami menggunakan cookie untuk menjaga sesi masuk Event Creator dan petugas gate serta mengingat pilihan bahasa Anda. Sebagian besar peramban memungkinkan Anda menolak atau menghapus cookie, tetapi hal tersebut dapat memengaruhi beberapa fungsi, seperti tetap dalam keadaan masuk.",
              "Aplikasi seluler Wavy menyimpan sesi masuk dan preferensi Anda (seperti bahasa) di perangkat Anda agar Anda tidak perlu masuk setiap kali membuka aplikasi.",
              "Wavy tidak melacak lokasi geografis (GPS) perangkat Anda.",
            ],
          },
          {
            title: "Informasi yang dikumpulkan dari pihak ketiga",
            text: "Jika Anda memilih masuk dengan akun Google, Kami menerima informasi dari akun Google Anda, seperti nama dan alamat email, untuk membuat atau menghubungkan akun Wavy Anda. Kami juga menerima informasi status pembayaran dari mitra pembayaran Kami untuk mengonfirmasi pesanan Anda. Kami hanya mengumpulkan informasi tersebut untuk tujuan keterlibatan pihak ketiga yang bersangkutan.",
          },
          {
            title: "Informasi mengenai pihak ketiga yang Anda berikan kepada Kami",
            text: "Anda dapat memberikan Informasi Pribadi mengenai orang lain kepada Kami, misalnya alamat email penerima tiket saat Anda mentransfer tiket. Anda wajib memperoleh persetujuan mereka terlebih dahulu; lihat bagian **Pengakuan dan Persetujuan** di bawah untuk informasi lebih lanjut.",
          },
        ],
      },
    ],
  },
  {
    id: "use",
    title: "Penggunaan Informasi Pribadi",
    blocks: [
      {
        type: "p",
        text: "Anda setuju untuk memberikan Informasi Pribadi kepada Kami, dan Kami dapat menggunakan Informasi Pribadi Anda untuk tujuan berikut, atau tujuan lain yang diizinkan oleh peraturan perundang-undangan yang berlaku:",
      },
      {
        type: "ol",
        items: [
          {
            text: "Jika Anda adalah Pengguna, Kami dapat menggunakan Informasi Pribadi Anda untuk:",
            bullets: [
              "mengidentifikasi dan mendaftarkan Anda sebagai Pengguna, serta mengadministrasikan, mengelola, atau menonaktifkan akun Anda;",
              "memverifikasi alamat email Anda melalui kode verifikasi (OTP) saat Anda masuk atau menonaktifkan akun;",
              "menyediakan akses ke Platform Wavy, termasuk pencarian event dan konser, detail event, dan daftar favorit;",
              "memproses pemesanan dan pembayaran tiket, serta mengonfirmasi status transaksi Anda;",
              "menerbitkan e-tiket dan kode QR, menampilkannya di Tiket Saya, serta memverifikasinya di gate event;",
              "memproses transfer tiket kepada penerima yang Anda tentukan dan mencatat riwayat transfer;",
              "memproses pengembalian dana (refund) dan klaim proteksi tiket sesuai ketentuan yang berlaku;",
              "mengirimkan pemberitahuan terkait pesanan, tiket, dan akun Anda melalui email atau di dalam Platform Wavy;",
              "menanggapi pertanyaan, keluhan, dan saran yang Anda sampaikan kepada layanan pelanggan Kami;",
              "memelihara, mengembangkan, menguji, dan meningkatkan Platform Wavy agar lebih sesuai dengan kebutuhan Anda; dan",
              "penggunaan lain sesuai dengan peraturan perundang-undangan yang berlaku.",
            ],
          },
          {
            text: "Jika Anda adalah Event Creator, Kami dapat menggunakan Informasi Pribadi Anda untuk:",
            bullets: [
              "mengidentifikasi dan mendaftarkan Anda sebagai Event Creator, serta mengadministrasikan, mengelola, atau memverifikasi akun Anda;",
              "memverifikasi identitas dan dokumen legal Anda sebelum Anda dapat mencairkan dana;",
              "memungkinkan Anda mempublikasikan event dan menjual tiket kepada Pengguna;",
              "memproses, memfasilitasi, dan menyelesaikan pencairan dana hasil penjualan tiket ke rekening bank Anda;",
              "berkomunikasi dengan Anda dan mengirimkan informasi terkait event, pesanan, dan status akun Anda;",
              "menyediakan laporan dan statistik penjualan atas event yang Anda kelola;",
              "menampilkan profil publik penyelenggara Anda kepada Pengguna;",
              "memelihara, mengembangkan, menguji, dan meningkatkan Platform Wavy, termasuk Creator Studio; dan",
              "penggunaan lain sesuai dengan peraturan perundang-undangan yang berlaku.",
            ],
          },
          {
            text: "Baik Anda Pengguna maupun Event Creator, Kami juga dapat menggunakan Informasi Pribadi Anda secara lebih umum untuk tujuan berikut (dalam hal ini Kami akan bertindak secara wajar dan tidak menggunakan Informasi Pribadi Anda melebihi yang diperlukan untuk tujuan tersebut):",
            bullets: [
              "menjalankan proses dan fungsi bisnis terkait;",
              "memantau penggunaan Platform Wavy serta meningkatkan kinerja, pengalaman pengguna, dan fungsinya;",
              "membantu menyelesaikan kesulitan teknis atau masalah operasional pada Platform Wavy;",
              "menghasilkan informasi statistik dan data analitik anonim untuk pengujian, penelitian, analisis, dan pengembangan produk;",
              "mencegah, mendeteksi, dan menyelidiki aktivitas yang dilarang, ilegal, tidak sah, atau curang, termasuk penyalahgunaan tiket; dan",
              "memungkinkan Kami memenuhi kewajiban berdasarkan peraturan perundang-undangan yang berlaku, termasuk menanggapi permintaan dari instansi yang berwenang.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "disclosure",
    title: "Pengungkapan Informasi Pribadi",
    blocks: [
      {
        type: "ol",
        items: [
          {
            text: "Kami dapat mengungkapkan atau membagikan Informasi Pribadi Anda kepada pihak lain untuk tujuan berikut, serta tujuan lain yang diizinkan oleh peraturan perundang-undangan yang berlaku:",
            bullets: [
              "jika Anda adalah Pengguna, kepada Event Creator dari event yang tiketnya Anda beli, sebatas yang diperlukan untuk menyelenggarakan event dan memverifikasi Anda di gate (misalnya nama pemegang tiket dan status tiket);",
              "jika Anda adalah Event Creator, kepada Pengguna, berupa informasi profil publik penyelenggara Anda;",
              "kepada penerima transfer tiket, berupa informasi bahwa tiket dikirim dari akun Anda;",
              "kepada mitra pembayaran Kami, untuk memproses pembayaran dan mengonfirmasi status transaksi;",
              "kepada penyedia layanan yang membantu Kami menjalankan Platform Wavy, seperti penyedia penyimpanan data dan hosting, penyimpanan gambar, pengiriman email, dan layanan masuk dengan Google, sebatas yang diperlukan untuk layanan tersebut;",
              "apabila diwajibkan atau diizinkan oleh peraturan perundang-undangan yang berlaku, termasuk untuk menanggapi permintaan dari regulator atau penegak hukum;",
              "sehubungan dengan proses hukum apa pun antara Anda dan Kami, atau antara Anda dan pihak lain, yang berkaitan dengan layanan Kami; dan",
              "dalam keadaan darurat terkait kesehatan dan/atau keselamatan Anda, untuk menangani keadaan darurat tersebut.",
            ],
          },
          {
            text: "Apabila Informasi Pribadi tidak lagi perlu dikaitkan dengan Anda, Kami akan melakukan upaya yang wajar untuk menghapus keterkaitan tersebut sebelum mengungkapkan atau membagikan informasi tersebut.",
          },
          { text: "Kami tidak akan menjual atau menyewakan Informasi Pribadi Anda." },
          {
            text: "Selain yang diatur dalam Kebijakan Privasi ini, Kami dapat mengungkapkan dan membagikan Informasi Pribadi Anda apabila Kami telah memberitahukan kepada Anda dan memperoleh persetujuan Anda untuk itu.",
          },
        ],
      },
    ],
  },
  {
    id: "storage",
    title: "Penyimpanan Informasi Pribadi",
    blocks: [
      {
        type: "ol",
        items: [
          {
            text: "Informasi Pribadi Anda hanya akan disimpan selama diperlukan untuk memenuhi tujuan pengumpulannya, atau selama penyimpanan tersebut diwajibkan atau diizinkan oleh peraturan perundang-undangan yang berlaku. Kami akan berhenti menyimpan Informasi Pribadi, atau menghapus cara yang memungkinkan Informasi Pribadi tersebut dikaitkan dengan Anda, segera setelah tujuan pengumpulannya tidak lagi diperlukan dan penyimpanannya tidak lagi diwajibkan untuk keperluan bisnis atau hukum.",
          },
          {
            text: "Anda dapat menonaktifkan akun kapan saja melalui pengaturan akun di Platform Wavy. Setelah dinonaktifkan, akun tidak dapat diakses lagi, tetapi data transaksi tertentu (seperti catatan pesanan dan pembayaran) dapat tetap disimpan sesuai kebutuhan pencatatan keuangan dan kewajiban hukum.",
          },
          {
            text: "Mohon diperhatikan bahwa sebagian Informasi Pribadi Anda mungkin tetap disimpan oleh pihak lain dengan cara tertentu (misalnya oleh Event Creator jika Anda adalah Pengguna, atau oleh Pengguna jika Anda adalah Event Creator). Informasi yang dipertukarkan melalui komunikasi di luar Platform Wavy (seperti panggilan telepon, pesan singkat, atau aplikasi pesan lainnya) juga dapat tersimpan dengan berbagai cara. Kami tidak mengizinkan atau mendorong penyimpanan dengan cara tersebut, dan Kami tidak bertanggung jawab atas Informasi Pribadi yang disimpan dengan cara tersebut.",
          },
        ],
      },
    ],
  },
  {
    id: "access",
    title: "Akses dan Koreksi Informasi Pribadi",
    blocks: [
      {
        type: "ol",
        items: [
          {
            text: "Dengan tunduk pada peraturan perundang-undangan yang berlaku, Anda dapat memperbarui Informasi Pribadi kapan saja melalui akun Anda: Pengguna melalui halaman Akun di aplikasi atau situs web Wavy, dan Event Creator melalui Creator Studio. Jika Anda tidak dapat melakukannya, Anda dapat menghubungi Kami melalui alamat email di bawah.",
          },
          {
            text: "Kami dapat membagikan pembaruan Informasi Pribadi Anda kepada pihak ketiga terkait apabila Informasi Pribadi tersebut masih diperlukan untuk tujuan yang disebutkan di atas.",
          },
          {
            text: "Jika Anda ingin melihat Informasi Pribadi yang Kami simpan tentang Anda, atau menanyakan bagaimana Informasi Pribadi Anda telah digunakan atau diungkapkan oleh Kami, silakan hubungi Kami melalui alamat email di bawah.",
          },
          {
            text: "Jika Anda memiliki akun Platform Wavy, Anda dapat melihat detail pesanan, tiket (termasuk riwayat transfer dan refund), serta informasi profil Anda dengan masuk ke akun Anda.",
          },
        ],
      },
    ],
  },
  {
    id: "location",
    title: "Tempat Kami Menyimpan Informasi Pribadi Anda",
    blocks: [
      {
        type: "ol",
        items: [
          {
            text: "Informasi Pribadi yang Kami kumpulkan disimpan di server penyedia layanan cloud yang Kami gunakan untuk menjalankan Platform Wavy (termasuk layanan basis data, penyimpanan gambar, dan pengiriman email). Kami akan melakukan upaya yang wajar untuk memastikan penyedia layanan tersebut melindungi Informasi Pribadi Anda pada tingkat yang setara dengan komitmen Kami dalam Kebijakan Privasi ini.",
          },
          {
            text: "Informasi Pribadi Anda dapat disimpan atau diolah di luar Indonesia oleh penyedia layanan tersebut. Dalam hal demikian, Kami akan memastikan Informasi Pribadi tersebut tetap mendapatkan tingkat perlindungan yang setara dengan yang diwajibkan oleh peraturan perundang-undangan di Indonesia dan sejalan dengan komitmen Kami dalam Kebijakan Privasi ini.",
          },
        ],
      },
    ],
  },
  {
    id: "security",
    title: "Keamanan Informasi Pribadi",
    blocks: [
      {
        type: "ol",
        items: [
          {
            text: "Kerahasiaan Informasi Pribadi Anda sangat penting bagi Kami. Kami akan melakukan upaya yang wajar untuk melindungi data dan Informasi Pribadi Anda dari akses, pengumpulan, penggunaan, atau pengungkapan yang tidak sah, serta dari pengolahan yang melanggar hukum, kehilangan, kerusakan, atau penghancuran yang tidak disengaja. Namun, pengiriman informasi melalui internet tidak pernah sepenuhnya aman. Kami tidak dapat menjamin bahwa Informasi Pribadi yang Anda kirimkan melalui internet tidak akan disadap, diakses, diungkapkan, diubah, atau dihancurkan oleh pihak ketiga yang tidak berwenang karena faktor di luar kendali Kami.",
          },
          {
            text: "Kami melindungi Informasi Pribadi Anda antara lain dengan:",
            bullets: [
              "membatasi akses terhadap Informasi Pribadi sesuai peran (Pengguna, Event Creator, petugas gate, dan tim Wavy);",
              "memverifikasi proses masuk Pengguna dengan kode sekali pakai yang dikirim ke alamat email terdaftar;",
              "menyimpan kata sandi akun Event Creator dalam bentuk hash, bukan teks asli;",
              "tidak menyimpan nomor kartu maupun data masuk dompet digital dan rekening bank Anda, karena pembayaran diproses oleh mitra pembayaran Kami; dan",
              "menghapus atau menganonimkan Informasi Pribadi yang tidak lagi diperlukan untuk keperluan bisnis atau hukum.",
            ],
          },
          {
            text: "Anda bertanggung jawab menjaga kerahasiaan detail akun Anda, termasuk kata sandi, kode verifikasi yang dikirim ke email Anda, dan kode QR e-tiket Anda, serta tidak membagikannya kepada siapa pun. Jika Anda membagikannya, Anda bertanggung jawab atas seluruh tindakan yang dilakukan melalui akun Anda. Jika Anda menduga akun Anda diakses tanpa izin, segera hubungi Kami dan, jika Anda adalah Event Creator, ubah kata sandi Anda. Selalu keluar dari akun Anda saat menggunakan perangkat bersama.",
          },
          {
            text: "Spam, malware, atau virus tidak diizinkan di Platform Wavy. Anda tidak diperbolehkan menggunakan Informasi Pribadi Pengguna lain yang Anda peroleh melalui Platform Wavy untuk mengirimkan pesan tanpa persetujuan mereka. Jika Anda menerima pesan mencurigakan yang mengatasnamakan Wavy, silakan laporkan kepada Kami melalui alamat email di bawah.",
          },
        ],
      },
    ],
  },
  {
    id: "changes",
    title: "Perubahan atas Kebijakan Privasi",
    blocks: [
      {
        type: "p",
        text: "Kami dapat meninjau dan mengubah Kebijakan Privasi ini dari waktu ke waktu atas kebijakan Kami sendiri, agar tetap sesuai dengan perkembangan Platform Wavy dan/atau perubahan ketentuan hukum. Setiap perubahan akan dipublikasikan di Platform Wavy atau dikirimkan ke alamat email yang terdaftar pada akun Anda. Anda bertanggung jawab untuk meninjau Kebijakan Privasi ini secara berkala. Dengan tetap menggunakan Platform Wavy, berkomunikasi dengan Kami, atau mengakses dan menggunakan layanan Kami setelah Kebijakan Privasi ini berubah, Anda dianggap telah menerima Kebijakan Privasi beserta perubahannya.",
      },
    ],
  },
  {
    id: "consent",
    title: "Pengakuan dan Persetujuan",
    blocks: [
      {
        type: "ol",
        items: [
          {
            text: "Dengan menyetujui Kebijakan Privasi ini, Anda mengakui bahwa Anda telah membaca, memahami, dan menerima seluruh ketentuannya. Secara khusus, Anda setuju dan memberikan persetujuan kepada Kami untuk mengumpulkan, menggunakan, membagikan, mengungkapkan, menyimpan, mentransfer, dan/atau mengolah Informasi Pribadi Anda sesuai dengan Kebijakan Privasi ini.",
          },
          {
            text: "Apabila Anda memberikan Informasi Pribadi mengenai orang lain kepada Kami (misalnya alamat email penerima transfer tiket), Anda menyatakan dan menjamin bahwa Anda telah memperoleh persetujuan mereka, dan dengan ini memberikan persetujuan atas nama mereka, atas pengumpulan, penggunaan, pengungkapan, dan pengolahan Informasi Pribadi mereka oleh Kami.",
          },
          {
            text: "Anda dapat menarik persetujuan atas sebagian atau seluruh pengumpulan, penggunaan, atau pengungkapan Informasi Pribadi Anda kapan saja dengan memberikan pemberitahuan tertulis yang wajar kepada Kami melalui detail kontak di bawah. Tergantung pada keadaan dan persetujuan yang ditarik, Anda mungkin tidak dapat lagi menggunakan Platform Wavy atau layanan Kami, dan penarikan tersebut dapat mengakibatkan penonaktifan akun Anda. Sebelum memproses penarikan, Kami akan memberitahukan kemungkinan konsekuensinya agar Anda dapat memutuskan apakah akan melanjutkannya.",
          },
        ],
      },
    ],
  },
  {
    id: "marketing",
    title: "Materi Pemasaran dan Promosi",
    blocks: [
      {
        type: "p",
        text: 'Anda memberikan persetujuan kepada Kami untuk mengirimkan informasi mengenai event, promosi, dan pembaruan lain dari Wavy melalui pemberitahuan di dalam Platform Wavy dan/atau email ("**Materi Pemasaran**"). Anda dapat memilih untuk tidak menerima Materi Pemasaran kapan saja dengan menggunakan pilihan "berhenti berlangganan" pada pesan yang bersangkutan, jika tersedia, atau dengan menghubungi Kami melalui detail kontak di bawah. Jika Anda memilih untuk tidak menerimanya, Kami tetap akan mengirimkan pesan non-promosi, seperti konfirmasi pesanan, e-tiket, kode verifikasi, dan informasi mengenai akun Anda.',
      },
    ],
  },
  {
    id: "anonymous",
    title: "Data Anonim",
    blocks: [
      {
        type: "p",
        text: "Kami dapat membuat, menggunakan, atau mengungkapkan data yang berasal dari Informasi Pribadi, dengan ketentuan bahwa (i) semua unsur yang dapat mengidentifikasi telah dihapus sehingga data tersebut, baik sendiri maupun digabungkan dengan data lain yang tersedia, tidak dapat dikaitkan atau digunakan untuk mengidentifikasi individu mana pun, dan (ii) data tersebut telah digabungkan sehingga menjadi bagian dari kumpulan data yang lebih besar, misalnya statistik jumlah tiket yang terjual untuk suatu event.",
      },
    ],
  },
  {
    id: "third-party",
    title: "Platform Pihak Ketiga",
    blocks: [
      {
        type: "p",
        text: "Platform Wavy dan Materi Pemasaran dapat memuat tautan ke situs web atau layanan yang dioperasikan oleh pihak ketiga, seperti media sosial Event Creator dan halaman mitra pembayaran. Kami tidak mengendalikan dan tidak bertanggung jawab atas situs web atau layanan tersebut, maupun atas cara pihak ketiga tersebut mengumpulkan, menggunakan, menyimpan, membagikan, atau mengungkapkan data dan informasi. Silakan baca syarat dan ketentuan serta kebijakan privasi pihak ketiga tersebut untuk memahami bagaimana mereka mengumpulkan dan menggunakan Informasi Pribadi Anda.",
      },
      {
        type: "p",
        text: "Saat Anda masuk dengan akun Google atau melakukan pembayaran melalui mitra pembayaran Kami, informasi yang Anda berikan di halaman mereka juga tunduk pada kebijakan privasi pihak yang bersangkutan.",
      },
    ],
  },
  {
    id: "contact",
    title: "Cara Menghubungi Kami",
    blocks: [
      {
        type: "p",
        text: "Jika Anda ingin menarik persetujuan atas penggunaan Informasi Pribadi Anda, meminta akses dan/atau koreksi atas Informasi Pribadi Anda, memiliki pertanyaan, komentar, atau keluhan, atau membutuhkan bantuan terkait hal teknis, silakan hubungi Kami di:",
      },
      {
        type: "contact",
        lines: [
          "PT Wavy Musik",
          "[Alamat kantor PT Wavy Musik: akan dilengkapi]",
          "Email: support@wavy.com",
          "Telepon: +62 878-3961-5005",
        ],
      },
    ],
  },
];
