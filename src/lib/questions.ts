export interface SurveyAnswer {
  text: string; // Maksimal 15 karakter agar pas di papan LED klasik
  points: number;
  synonyms: string[];
}

export interface SurveyQuestion {
  id: string;
  question: string;
  category: string;
  answers: SurveyAnswer[];
  isCustom?: boolean;
  isClassicReference?: boolean;
}

export const BUILT_IN_QUESTIONS: SurveyQuestion[] = [
  {
    id: 'classic-white-round',
    question: 'Sebutkan benda berbentuk bulat dan berwarna putih!',
    category: 'Klasik',
    isClassicReference: true,
    answers: [
      { text: 'BOLA GOLF', points: 38, synonyms: ['golf', 'bola golf', 'golf ball'] },
      { text: 'BOLA PINGPONG', points: 14, synonyms: ['ping pong', 'pingpong', 'tenis meja', 'bola ping pong', 'bola pingpong', 'bola tenis meja'] },
      { text: 'MANUSIA SALJU', points: 12, synonyms: ['snowman', 'manusia salju', 'boneka salju', 'salju', 'bola salju'] },
      { text: 'BOLA BISBOL', points: 10, synonyms: ['baseball', 'bisbol', 'kasti', 'bola baseball', 'bola kasti', 'bola bisbol'] },
      { text: 'HIASAN NATAL', points: 8, synonyms: ['xmas ornament', 'x-mas ornament', 'hiasan natal', 'ornamen natal', 'bola natal', 'dekorasi natal', 'christmas ornament'] },
      { text: 'ORANG BULE', points: 7, synonyms: ['bule', 'orang bule', 'orang putih', 'white dudes', 'marshmallow'] },
      { text: 'BOLA BILIAR', points: 6, synonyms: ['billiard ball', 'biliar', 'billiard', 'bola biliar', 'bola billiard', 'cue ball', 'bola putih biliar'] },
      { text: 'TELUR REBUS', points: 5, synonyms: ['telur', 'telur rebus', 'telor', 'bakpao', 'mutiara'] },
    ],
  },
  {
    id: 'id-sarapan',
    question: 'Menu sarapan paling populer orang Indonesia di pagi hari?',
    category: 'Kuliner',
    answers: [
      { text: 'NASI GORENG', points: 32, synonyms: ['nasgor', 'nasi goreng', 'sego goreng'] },
      { text: 'BUBUR AYAM', points: 22, synonyms: ['bubur', 'bubur ayam', 'burayam'] },
      { text: 'NASI UDUK', points: 15, synonyms: ['nasi uduk', 'uduk', 'nasi kuning'] },
      { text: 'ROTI BAKAR', points: 10, synonyms: ['roti', 'roti bakar', 'roti tawar', 'selai roti', 'sandwich'] },
      { text: 'MIE INSTAN', points: 8, synonyms: ['mie', 'mi', 'indomie', 'mie instan', 'mi instan', 'mie goreng', 'mie rebus'] },
      { text: 'LONTONG SAYUR', points: 5, synonyms: ['lontong', 'lontong sayur', 'ketupat', 'ketupat sayur'] },
      { text: 'GORENGAN', points: 4, synonyms: ['gorengan', 'bakwan', 'tempe goreng', 'pisang goreng', 'tahu isi'] },
      { text: 'TELUR CEPLOK', points: 4, synonyms: ['telur', 'telor', 'telur ceplok', 'telur dadar', 'omelet'] },
    ],
  },
  {
    id: 'id-tertinggal',
    question: 'Barang yang paling bikin panik kalau ketinggalan saat mau berangkat?',
    category: 'Sehari-hari',
    answers: [
      { text: 'HP', points: 38, synonyms: ['hp', 'handphone', 'ponsel', 'smartphone', 'telepon', 'hape', 'iphone', 'android'] },
      { text: 'DOMPET', points: 24, synonyms: ['dompet', 'uang', 'duit', 'wallet', 'kartu atm'] },
      { text: 'KUNCI', points: 13, synonyms: ['kunci', 'kunci motor', 'kunci mobil', 'kunci rumah', 'key'] },
      { text: 'STNK / SIM', points: 7, synonyms: ['stnk', 'sim', 'ktp', 'identitas', 'surat kendaraan'] },
      { text: 'CASAN HP', points: 6, synonyms: ['casan', 'charger', 'powerbank', 'kabel data', 'charge'] },
      { text: 'BOTOL MINUM', points: 5, synonyms: ['tumbler', 'botol minum', 'minum', 'air minum'] },
      { text: 'KACAMATA', points: 4, synonyms: ['kacamata', 'kaca mata', 'glasses'] },
      { text: 'PAYUNG', points: 3, synonyms: ['payung', 'jas hujan', 'mantel hujan'] },
    ],
  },
  {
    id: 'id-telat',
    question: 'Alasan paling klasik saat terlambat datang ke sekolah atau kantor?',
    category: 'Sehari-hari',
    answers: [
      { text: 'MACET', points: 36, synonyms: ['macet', 'jalanan macet', 'traffic', 'lalu lintas'] },
      { text: 'KESIANGAN', points: 23, synonyms: ['kesiangan', 'bangun kesiangan', 'telat bangun', 'ketiduran', 'alarm mati'] },
      { text: 'BAN BOCOR', points: 12, synonyms: ['ban bocor', 'bocor ban', 'mogok', 'motor rusak', 'mobil rusak', 'kempes'] },
      { text: 'HUJAN DERAS', points: 9, synonyms: ['hujan', 'hujan deras', 'gerimis', 'banjir', 'neduh'] },
      { text: 'SAKIT PERUT', points: 6, synonyms: ['sakit', 'sakit perut', 'diare', 'mulas', 'kurang enak badan', 'masuk angin'] },
      { text: 'ANTRI TRANSPORT', points: 5, synonyms: ['ojol', 'bus', 'kereta', 'angkot', 'telat kereta', 'nunggu ojol', 'krl'] },
      { text: 'KELUARGA / ANAK', points: 5, synonyms: ['antar anak', 'keluarga', 'urusan keluarga', 'orang tua'] },
      { text: 'LUPA BARANG', points: 4, synonyms: ['balik lagi', 'ketinggalan', 'lupa barang', 'lupa dompet', 'lupa tugas'] },
    ],
  },
  {
    id: 'id-warung',
    question: 'Sesuatu yang pasti kamu temui di warung kopi atau angkringan?',
    category: 'Gaya Hidup',
    answers: [
      { text: 'KOPI SACHET', points: 30, synonyms: ['kopi', 'kopi hitam', 'kopi susu', 'kopi sachet', 'kapal api', 'es kopi'] },
      { text: 'GORENGAN', points: 22, synonyms: ['gorengan', 'bakwan', 'tahu isi', 'tempe mendoan', 'mendoan', 'pisang goreng'] },
      { text: 'INDOMIE REBUS', points: 15, synonyms: ['indomie', 'mie', 'mi', 'mie rebus', 'mie goreng', 'warmindo', 'mie tektek'] },
      { text: 'ES TEH MANIS', points: 10, synonyms: ['es teh', 'teh', 'teh manis', 'teh hangat', 'teh panas'] },
      { text: 'BANGKU KAYU', points: 7, synonyms: ['bangku', 'kursi', 'tikar', 'lesehan', 'meja', 'bangku panjang'] },
      { text: 'ORANG NONGKRONG', points: 6, synonyms: ['nongkrong', 'ngobrol', 'bapak bapak', 'orang ngobrol', 'teman', 'pemuda'] },
      { text: 'TERPAL/SPANDUK', points: 5, synonyms: ['terpal', 'spanduk', 'tenda', 'gerobak', 'kompor'] },
      { text: 'KACANG REBUS', points: 5, synonyms: ['kacang', 'kacang rebus', 'kuaci', 'kerupuk', 'camilan'] },
    ],
  },
  {
    id: 'id-kamar',
    question: 'Benda yang paling sering dicari karena suka hilang di kamar?',
    category: 'Rumah',
    answers: [
      { text: 'CASAN HP', points: 29, synonyms: ['casan', 'charger', 'kabel charger', 'kabel', 'cas'] },
      { text: 'KAOS KAKI', points: 20, synonyms: ['kaos kaki', 'kaus kaki', 'sebelah kaos kaki'] },
      { text: 'REMOT TV / AC', points: 14, synonyms: ['remot', 'remote', 'remot tv', 'remot ac', 'remote tv', 'remote ac'] },
      { text: 'IKAT RAMBUT', points: 10, synonyms: ['ikat rambut', 'karet rambut', 'jepitan', 'jepit', 'kuncir', 'scrunchie'] },
      { text: 'KUNCI', points: 8, synonyms: ['kunci', 'kunci kamar', 'kunci lemari', 'kunci motor'] },
      { text: 'PULPEN', points: 7, synonyms: ['pulpen', 'bolpoin', 'pena', 'pensil', 'pen'] },
      { text: 'HEADSET / TWS', points: 6, synonyms: ['earphone', 'tws', 'headset', 'airpods', 'buds'] },
      { text: 'GUNTING KUKU', points: 6, synonyms: ['gunting kuku', 'pemotong kuku', 'gunting', 'sisir'] },
    ],
  },
  {
    id: 'id-liburan',
    question: 'Destinasi liburan favorit di Indonesia selain Bali?',
    category: 'Wisata',
    answers: [
      { text: 'YOGYAKARTA', points: 34, synonyms: ['jogja', 'yogyakarta', 'yogya', 'djogja', 'malioboro'] },
      { text: 'BANDUNG', points: 22, synonyms: ['bandung', 'lembang', 'dago', 'ciwidey'] },
      { text: 'LABUAN BAJO', points: 12, synonyms: ['labuan bajo', 'bajo', 'komodo', 'pulau komodo', 'ntt', 'flores'] },
      { text: 'RAJA AMPAT', points: 9, synonyms: ['raja ampat', 'papua', 'wayag'] },
      { text: 'MALANG / BATU', points: 7, synonyms: ['malang', 'batu', 'bromo', 'kota batu', 'gunung bromo'] },
      { text: 'LOMBOK', points: 6, synonyms: ['lombok', 'gili', 'gili trawangan', 'mandalika'] },
      { text: 'DANAU TOBA', points: 5, synonyms: ['toba', 'danau toba', 'samosir', 'medan'] },
      { text: 'BELITUNG', points: 5, synonyms: ['belitung', 'bangka', 'laskar pelangi', 'tanjung tinggi'] },
    ],
  },
  {
    id: 'id-hp',
    question: 'Aplikasi yang paling pertama dibuka begitu bangun tidur?',
    category: 'Teknologi',
    answers: [
      { text: 'WHATSAPP', points: 35, synonyms: ['wa', 'whatsapp', 'chat', 'pesan'] },
      { text: 'INSTAGRAM', points: 21, synonyms: ['ig', 'instagram', 'insta'] },
      { text: 'TIKTOK', points: 16, synonyms: ['tiktok', 'tik tok', 'tt'] },
      { text: 'ALARM / JAM', points: 8, synonyms: ['jam', 'alarm', 'lihat jam', 'cek jam', 'waktu'] },
      { text: 'YOUTUBE', points: 6, synonyms: ['yt', 'youtube'] },
      { text: 'X / TWITTER', points: 5, synonyms: ['x', 'twitter', 'twit'] },
      { text: 'EMAIL KERJA', points: 5, synonyms: ['email', 'gmail', 'slack', 'kerjaan', 'teams'] },
      { text: 'CUACA / BERITA', points: 4, synonyms: ['berita', 'cuaca', 'news', 'google', 'telegram'] },
    ],
  },
  {
    id: 'id-kue-lebaran',
    question: 'Kue kering yang wajib ada di meja tamu saat Lebaran?',
    category: 'Kuliner',
    answers: [
      { text: 'NASTAR', points: 40, synonyms: ['nastar', 'kue nastar', 'nanas'] },
      { text: 'KASTENGEL', points: 22, synonyms: ['kastengel', 'kaasstengels', 'kue keju', 'keju'] },
      { text: 'PUTRI SALJU', points: 14, synonyms: ['putri salju', 'kue salju', 'salju'] },
      { text: 'LIDAH KUCING', points: 7, synonyms: ['lidah kucing'] },
      { text: 'SAGU KEJU', points: 5, synonyms: ['sagu', 'sagu keju', 'kue sagu'] },
      { text: 'SEMPRIT', points: 4, synonyms: ['semprit', 'kue semprit', 'kue mawar'] },
      { text: 'KUE KACANG', points: 4, synonyms: ['kue kacang', 'kacang', 'kacang bawang'] },
      { text: 'KUPING GAJAH', points: 4, synonyms: ['kuping gajah', 'rengginang', 'kembang goyang', 'emping'] },
    ],
  },
  {
    id: 'id-sifat-kucing',
    question: 'Hal lucu yang paling sering dilakukan kucing di rumah?',
    category: 'Hewan',
    answers: [
      { text: 'TIDUR TERUS', points: 31, synonyms: ['tidur', 'molor', 'ngantuk', 'tidur terus', 'bobo'] },
      { text: 'MASUK KARDUS', points: 19, synonyms: ['kardus', 'masuk kardus', 'dus', 'kotak', 'box'] },
      { text: 'MINTA MAKAN', points: 15, synonyms: ['minta makan', 'ngeong', 'mengeong', 'meong', 'lapar', 'makan'] },
      { text: 'MENJATUHKAN', points: 10, synonyms: ['jatuhin barang', 'menjatuhkan', 'nyenggol', 'gelas jatuh', 'iseng', 'rusak'] },
      { text: 'LARI KENCANG', points: 8, synonyms: ['lari', 'lompat', 'zoomies', 'kejar kejaran', 'main', 'hiperaktif'] },
      { text: 'CAKAR SOFA', points: 6, synonyms: ['cakar', 'nyakar', 'garuk sofa', 'cakar sofa', 'nggaruk'] },
      { text: 'DUDUK DI LAPTOP', points: 6, synonyms: ['laptop', 'keyboard', 'duduk di laptop', 'tidur di laptop', 'gangguin'] },
      { text: 'MENJILAT BULU', points: 5, synonyms: ['jilat', 'menjilat', 'mandi', 'grooming', 'bersih bersih'] },
    ],
  },
  {
    id: 'id-hujan',
    question: 'Hal yang paling enak dilakukan waktu hujan deras sore-sore?',
    category: 'Gaya Hidup',
    answers: [
      { text: 'TIDUR / REBAHAN', points: 32, synonyms: ['tidur', 'rebahan', 'selimutan', 'bobo', 'tiduran', 'istirahat'] },
      { text: 'MAKAN MIE REBUS', points: 24, synonyms: ['mie', 'indomie', 'mie rebus', 'bakso', 'seblak', 'makan mie', 'kuah'] },
      { text: 'KOPI / TEH', points: 14, synonyms: ['kopi', 'teh', 'minum hangat', 'coklat panas', 'teh hangat', 'ngopi'] },
      { text: 'NONTON FILM', points: 9, synonyms: ['nonton', 'film', 'netflix', 'drakor', 'movie', 'youtube'] },
      { text: 'MAKAN GORENGAN', points: 6, synonyms: ['gorengan', 'bakwan', 'pisang goreng', 'makan gorengan'] },
      { text: 'MAIN GAME', points: 5, synonyms: ['game', 'main game', 'mabar', 'gaming'] },
      { text: 'MELAMUN', points: 5, synonyms: ['melamun', 'galau', 'denger lagu', 'musik'] },
      { text: 'BACA BUKU', points: 5, synonyms: ['baca', 'buku', 'novel', 'komik', 'baca buku'] },
    ],
  },
  {
    id: 'id-mall',
    question: 'Tempat yang langsung dituju saat jalan-jalan ke mal?',
    category: 'Gaya Hidup',
    answers: [
      { text: 'RESTORAN', points: 34, synonyms: ['makan', 'restoran', 'food court', 'foodcourt', 'kuliner', 'cafe', 'kafe'] },
      { text: 'BIOSKOP', points: 22, synonyms: ['bioskop', 'xxi', 'cgv', 'nonton', 'film'] },
      { text: 'TOKO BAJU', points: 13, synonyms: ['baju', 'toko baju', 'belanja', 'fashion', 'uniqlo', 'zara', 'pakaian'] },
      { text: 'TOKO BUKU', points: 8, synonyms: ['toko buku', 'gramedia', 'buku', 'stationery'] },
      { text: 'SUPERMARKET', points: 7, synonyms: ['supermarket', 'belanja bulanan', 'grocery', 'hypermart', 'minimarket'] },
      { text: 'ARENA BERMAIN', points: 6, synonyms: ['timezone', 'arcade', 'game', 'tempat main', 'capit boneka'] },
      { text: 'TOILET', points: 5, synonyms: ['toilet', 'wc', 'kamar mandi', 'kamar kecil'] },
      { text: 'KEDAI KOPI', points: 5, synonyms: ['kopi', 'kedai kopi', 'coffee shop', 'starbucks', 'nongkrong'] },
    ],
  },
  {
    id: 'id-sebut-kuning',
    question: 'Sebutkan benda atau makanan yang identik dengan warna kuning!',
    category: 'Pengetahuan',
    answers: [
      { text: 'PISANG', points: 33, synonyms: ['pisang', 'buah pisang', 'banana'] },
      { text: 'MATAHARI', points: 20, synonyms: ['matahari', 'surya', 'sun'] },
      { text: 'LEMON / JERUK', points: 13, synonyms: ['lemon', 'jeruk', 'jeruk nipis', 'nanas', 'mangga'] },
      { text: 'KEJU', points: 9, synonyms: ['keju', 'cheese', 'mentega'] },
      { text: 'BEBEK KARET', points: 7, synonyms: ['bebek', 'bebek karet', 'rubber duck'] },
      { text: 'JAGUNG', points: 6, synonyms: ['jagung', 'corn'] },
      { text: 'EMAS', points: 6, synonyms: ['emas', 'gold', 'cincin emas', 'kalung emas'] },
      { text: 'KUNYIT', points: 6, synonyms: ['kunyit', 'bunga matahari', 'taksi', 'telur', 'lampu'] },
    ],
  },
  {
    id: 'id-kondangan',
    question: 'Hal yang paling dicari tamu saat datang ke acara kondangan?',
    category: 'Budaya',
    answers: [
      { text: 'PRASMANAN', points: 40, synonyms: ['makanan', 'makan', 'prasmanan', 'menu', 'catering', 'buffet'] },
      { text: 'SUVENIR', points: 17, synonyms: ['souvenir', 'suvenir', 'hadiah', 'bingkisan', 'oleh oleh'] },
      { text: 'ES KRIM', points: 11, synonyms: ['es krim', 'dessert', 'kue', 'puding', 'buah', 'minuman'] },
      { text: 'TEMPAT FOTO', points: 9, synonyms: ['foto', 'photo booth', 'photobooth', 'spot foto', 'selfie'] },
      { text: 'TEMPAT DUDUK', points: 6, synonyms: ['kursi', 'tempat duduk', 'duduk', 'meja'] },
      { text: 'PENGANTIN', points: 6, synonyms: ['pengantin', 'pelaminan', 'salaman', 'mempelai'] },
      { text: 'KOTAK AMPLOP', points: 6, synonyms: ['amplop', 'angpao', 'kotak amplop', 'buku tamu'] },
      { text: 'TEMAN LAMA', points: 5, synonyms: ['teman', 'reuni', 'ketemu teman', 'kerabat', 'saudara'] },
    ],
  },
  {
    id: 'id-olahraga',
    question: 'Olahraga yang paling populer dan sering dimainkan di Indonesia?',
    category: 'Olahraga',
    answers: [
      { text: 'BULU TANGKIS', points: 33, synonyms: ['bulu tangkis', 'bulutangkis', 'badminton', 'bultang'] },
      { text: 'SEPAK BOLA', points: 29, synonyms: ['sepak bola', 'sepakbola', 'bola', 'football', 'soccer'] },
      { text: 'FUTSAL', points: 10, synonyms: ['futsal', 'mini soccer'] },
      { text: 'LARI / JOGGING', points: 9, synonyms: ['lari', 'jogging', 'joging', 'running', 'marathon'] },
      { text: 'BASKET', points: 6, synonyms: ['basket', 'bola basket', 'basketball'] },
      { text: 'VOLI', points: 5, synonyms: ['voli', 'bola voli', 'volleyball'] },
      { text: 'SEPEDA / GOWES', points: 4, synonyms: ['sepeda', 'gowes', 'cycling', 'bersepeda'] },
      { text: 'RENANG', points: 4, synonyms: ['renang', 'berenang', 'swimming'] },
    ],
  },
  {
    id: 'id-suara-malam',
    question: 'Suara yang sering terdengar saat malam hari sudah sepi?',
    category: 'Sehari-hari',
    answers: [
      { text: 'JANGKRIK', points: 31, synonyms: ['jangkrik', 'serangga', 'tonggeret'] },
      { text: 'CICAK / TOKEK', points: 18, synonyms: ['cicak', 'tokek', 'kadal'] },
      { text: 'KNALPOT MOTOR', points: 14, synonyms: ['motor', 'knalpot', 'mobil', 'kendaraan', 'klakson', 'brong'] },
      { text: 'KUCING / ANJING', points: 10, synonyms: ['kucing', 'anjing', 'gonggongan', 'meong', 'berkelahi'] },
      { text: 'PEDAGANG LEWAT', points: 9, synonyms: ['tukang', 'pedagang', 'nasgor', 'sekoteng', 'sate', 'bakso', 'kentongan'] },
      { text: 'MENDENGKUR', points: 7, synonyms: ['ngorok', 'mendengkur', 'dengkur'] },
      { text: 'ANGIN / JAM', points: 6, synonyms: ['angin', 'jam', 'detak jam', 'hujan'] },
      { text: 'KIPAS / AC', points: 5, synonyms: ['kipas', 'kipas angin', 'ac', 'kulkas', 'suara ac'] },
    ],
  },
];

export function shuffleQuestions<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Mengacak jumlah jawaban (minimal 1 hingga maksimal 8) dan memilih
 * jawaban secara acak untuk setiap ronde permainan.
 */
export function randomizeQuestionAnswers(
  q: SurveyQuestion,
  exactCount?: number
): SurveyQuestion {
  const maxAvailable = Math.min(8, q.answers.length);
  if (maxAvailable <= 0) return q;

  const targetCount =
    exactCount !== undefined
      ? Math.max(1, Math.min(maxAvailable, exactCount))
      : Math.floor(Math.random() * maxAvailable) + 1;

  const picked = shuffleQuestions(q.answers).slice(0, targetCount);
  picked.sort((a, b) => b.points - a.points);

  return {
    ...q,
    answers: picked,
  };
}
