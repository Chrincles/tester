import { db } from "@/db";
import { exams, questions } from "@/db/schema";

const starterExams = [
  {
    title: "Matematika Dasar",
    subject: "Matematika",
    description: "Latihan berhitung, pecahan, perbandingan, dan aljabar dasar.",
    durationMinutes: 20,
    level: "Dasar",
    questions: [
      { prompt: "Berapakah 25% dari 240?", options: ["48", "60", "72", "80"], correctAnswer: 1 },
      { prompt: "Berapakah hasil dari ¾ + ⅔?", options: ["1 ¼", "1 ⅓", "1 5⁄12", "1 7⁄12"], correctAnswer: 2 },
      { prompt: "Sebuah persegi memiliki panjang sisi 8 cm. Berapakah kelilingnya?", options: ["16 cm", "24 cm", "32 cm", "64 cm"], correctAnswer: 2 },
      { prompt: "Bentuk paling sederhana dari perbandingan 12 : 18 adalah …", options: ["2 : 3", "3 : 2", "4 : 5", "6 : 9"], correctAnswer: 0 },
      { prompt: "Jika 2x + 5 = 17, berapakah nilai x?", options: ["5", "6", "7", "11"], correctAnswer: 1 },
    ],
  },
  {
    title: "Sains di Sekitar Kita",
    subject: "IPA",
    description: "Kenali konsep dasar makhluk hidup, energi, dan alam sekitar.",
    durationMinutes: 25,
    level: "Menengah",
    questions: [
      { prompt: "Gas apa yang diserap tumbuhan saat proses fotosintesis?", options: ["Oksigen", "Karbon dioksida", "Nitrogen", "Hidrogen"], correctAnswer: 1 },
      { prompt: "Organel yang dikenal sebagai tempat berlangsungnya respirasi sel adalah …", options: ["Ribosom", "Nukleus", "Mitokondria", "Kloroplas"], correctAnswer: 2 },
      { prompt: "Pada tekanan udara normal, air mendidih pada suhu …", options: ["0°C", "50°C", "100°C", "150°C"], correctAnswer: 2 },
      { prompt: "Satuan gaya dalam Sistem Internasional (SI) adalah …", options: ["Joule", "Watt", "Pascal", "Newton"], correctAnswer: 3 },
      { prompt: "Manakah sumber energi yang dapat diperbarui?", options: ["Batu bara", "Minyak bumi", "Matahari", "Gas alam"], correctAnswer: 2 },
    ],
  },
  {
    title: "Bahasa Indonesia: Pemahaman",
    subject: "Bahasa Indonesia",
    description: "Uji kemampuan memahami bacaan, kosakata, dan penggunaan bahasa.",
    durationMinutes: 15,
    level: "Dasar",
    questions: [
      { prompt: "Gagasan utama dalam sebuah paragraf biasanya disebut …", options: ["Kalimat penjelas", "Ide pokok", "Kata penghubung", "Kesimpulan akhir"], correctAnswer: 1 },
      { prompt: "Sinonim dari kata ‘cermat’ adalah …", options: ["Teliti", "Lalai", "Ragu", "Cepat"], correctAnswer: 0 },
      { prompt: "Tanda baca yang tepat untuk mengapit petikan langsung adalah …", options: ["Tanda kurung ( )", "Tanda petik (\" \" )", "Tanda hubung (-)", "Tanda garis miring (/ )"], correctAnswer: 1 },
      { prompt: "Kata dasar ‘baca’ jika mendapat awalan meN- menjadi …", options: ["Mebaca", "Membaca", "Menbaca", "Mengbaca"], correctAnswer: 1 },
      { prompt: "Antonim dari kata ‘optimis’ adalah …", options: ["Semangat", "Pesimis", "Percaya", "Yakin"], correctAnswer: 1 },
    ],
  },
];

export async function ensureStarterExams() {
  const existing = await db.select({ id: exams.id }).from(exams).limit(1);
  if (existing.length > 0) return;

  const created = await db
    .insert(exams)
    .values(
      starterExams.map(({ questions: _questions, ...exam }) => exam),
    )
    .returning({ id: exams.id });

  const questionRows = starterExams.flatMap((exam, examIndex) =>
    exam.questions.map((question, questionIndex) => ({
      ...question,
      examId: created[examIndex].id,
      orderIndex: questionIndex + 1,
    })),
  );

  await db.insert(questions).values(questionRows);
}
