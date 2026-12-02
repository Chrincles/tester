"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon, type IconName } from "@/components/icon";

type Exam = {
  id: number;
  title: string;
  subject: string;
  description: string;
  durationMinutes: number;
  level: string;
  questionCount: number;
};

type AttemptHistory = {
  id: number;
  examId: number;
  status: string;
  score: number;
  startedAt: string;
  submittedAt: string | null;
  examTitle: string;
  subject: string;
};

type DashboardResponse = {
  exams: Exam[];
  history: AttemptHistory[];
  stats: { available: number; completed: number; averageScore: number };
};

const subjectStyles: Record<string, { icon: IconName; color: string }> = {
  Matematika: { icon: "target", color: "purple" },
  IPA: { icon: "sparkles", color: "blue" },
  "Bahasa Indonesia": { icon: "book", color: "orange" },
};

function getParticipantId() {
  const key = "ruang-ujian-participant";
  const saved = window.localStorage.getItem(key);
  if (saved) return saved;
  const generated = typeof window.crypto?.randomUUID === "function"
    ? window.crypto.randomUUID()
    : `peserta-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  window.localStorage.setItem(key, generated);
  return generated;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date(value));
}

export function Dashboard() {
  const router = useRouter();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [participantId, setParticipantId] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [startingExam, setStartingExam] = useState<number | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [today, setToday] = useState("");
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const id = getParticipantId();
    setParticipantId(id);
    setToday(new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long" }).format(new Date()));

    async function loadDashboard() {
      try {
        const response = await fetch(`/api/exams?participantId=${encodeURIComponent(id)}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Koneksi ke ruang ujian sedang terganggu.");
        const payload = (await response.json()) as DashboardResponse;
        if (!cancelled) {
          setData(payload);
          setLoadError("");
        }
      } catch (error) {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : "Data belum bisa dimuat.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadDashboard();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filteredExams = useMemo(() => {
    const list = data?.exams ?? [];
    const term = search.trim().toLocaleLowerCase("id-ID");
    if (!term) return list;
    return list.filter((exam) => `${exam.title} ${exam.subject} ${exam.description}`.toLocaleLowerCase("id-ID").includes(term));
  }, [data?.exams, search]);

  const completedAttempts = useMemo(
    () => (data?.history ?? []).filter((attempt) => attempt.status === "submitted"),
    [data?.history],
  );
  const average = data?.stats.completed ? data.stats.averageScore : null;
  const weeklyProgress = Math.min(100, Math.round(((data?.stats.completed ?? 0) / 3) * 100));

  async function startExam(exam: Exam) {
    if (!participantId || startingExam !== null) return;
    setStartingExam(exam.id);
    try {
      const response = await fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examId: exam.id, participantId }),
      });
      const payload = (await response.json()) as { attemptId?: number; error?: string };
      if (!response.ok || !payload.attemptId) throw new Error(payload.error ?? "Ujian belum bisa dimulai.");
      router.push(`/ujian/${payload.attemptId}`);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Coba mulai lagi sebentar.");
    } finally {
      setStartingExam(null);
    }
  }

  const nav = (
    <>
      <div className="brand">
        <div className="brand-mark"><Icon name="target" size={21} /></div>
        <div className="brand-name">ruang<span>ujian</span></div>
      </div>
      <div className="side-label">MENU UTAMA</div>
      <nav className="side-nav" aria-label="Navigasi utama">
        <a className="side-link active" href="/" onClick={() => setMobileNavOpen(false)}><Icon name="grid" size={18} /> Beranda</a>
        <a className="side-link" href="#semua-ujian" onClick={() => setMobileNavOpen(false)}><Icon name="book" size={18} /> Ujian tersedia<span className="side-count">{data?.exams.length ?? "—"}</span></a>
        <Link className="side-link" href="/hasil" onClick={() => setMobileNavOpen(false)}><Icon name="chart" size={18} /> Hasil ujian</Link>
      </nav>
      <div className="sidebar-spacer" />
      <div className="sidebar-promo">
        <div className="promo-icon"><Icon name="sparkles" size={17} /></div>
        <strong>Langkah kecil, hasil besar</strong>
        <p>Latihan rutin membantumu makin siap menghadapi ujian.</p>
      </div>
      <div className="side-profile">
        <div className="avatar">P</div>
        <div className="profile-copy"><strong>Peserta</strong><span>Semangat belajar!</span></div>
        <Icon name="more" size={17} style={{ color: "#9ea7a0" }} />
      </div>
    </>
  );

  return (
    <div className="app-shell">
      {mobileNavOpen && <button className="sidebar-scrim" aria-label="Tutup menu" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar${mobileNavOpen ? " open" : ""}`}>{nav}</aside>
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" aria-label={mobileNavOpen ? "Tutup navigasi" : "Buka navigasi"} onClick={() => setMobileNavOpen(!mobileNavOpen)}>
              <Icon name={mobileNavOpen ? "close" : "menu"} size={18} />
            </button>
            <div className="breadcrumb">Ruang belajar <strong>/ Beranda</strong></div>
          </div>
          <div className="topbar-right">
            <label className="search-wrap">
              <Icon name="search" size={17} />
              <input aria-label="Cari ujian" placeholder="Cari ujian..." value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <button className="icon-button" aria-label="Notifikasi" onClick={() => setToast("Kamu sudah melihat semua pembaruan.")}>
              <Icon name="bell" size={17} /><span className="notification-dot" />
            </button>
            <span className="top-divider" />
            <div className="top-user"><div className="avatar">P</div><div className="top-user-copy"><strong>Peserta</strong><span>Ruang belajar</span></div></div>
          </div>
        </header>

        <main className="dashboard-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-mark" /> RUANG BELAJAR PRIBADIMU</div>
              <h1>Halo, <span>peserta!</span></h1>
              <p>Siap menambah satu langkah kecil menuju target belajarmu?</p>
            </div>
            <div className="today-pill"><Icon name="calendar" size={15} /> {today || "Hari ini"}</div>
          </div>

          <section className="hero-card" aria-label="Mulai belajar">
            <div className="hero-copy">
              <div className="hero-label"><Icon name="sparkles" size={13} /> WAKTUNYA TUMBUH</div>
              <h2>Siap uji kemampuanmu?</h2>
              <p>Pilih latihan yang kamu suka, kerjakan dengan tenang, lalu lihat progres belajarmu berkembang.</p>
              <div className="hero-actions">
                <button className="primary-button" onClick={() => document.getElementById("semua-ujian")?.scrollIntoView({ behavior: "smooth" })}>
                  Jelajahi ujian <Icon name="arrow-right" size={15} />
                </button>
                <span className="hero-note"><Icon name="shield" size={14} /> Belajar dengan ritmemu</span>
              </div>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="hero-orbit" />
              <div className="hero-sun" />
              <div className="hero-book"><Icon name="book" size={34} /></div>
              <div className="hero-float one"><Icon name="check-circle" size={14} /> Siap belajar</div>
              <div className="hero-float two"><Icon name="sparkles" size={14} /> Satu soal, satu progres</div>
            </div>
          </section>

          <section className="stats-grid" aria-label="Ringkasan belajar">
            <div className="stat-card"><div className="stat-icon"><Icon name="clipboard" size={19} /></div><div className="stat-copy"><span>Ujian tersedia</span><strong>{loading ? "—" : data?.stats.available ?? 0}<small>latihan</small></strong></div></div>
            <div className="stat-card"><div className="stat-icon purple"><Icon name="check-circle" size={19} /></div><div className="stat-copy"><span>Ujian selesai</span><strong>{loading ? "—" : data?.stats.completed ?? 0}<small>percobaan</small></strong></div></div>
            <div className="stat-card"><div className="stat-icon peach"><Icon name="trophy" size={19} /></div><div className="stat-copy"><span>Nilai rata-rata</span><strong>{loading ? "—" : average === null ? "—" : `${average}`}<small>{average === null ? "mulai ujian" : "/ 100"}</small></strong></div></div>
          </section>

          <div className="dashboard-grid">
            <section id="semua-ujian" className="exam-section">
              <div className="section-header">
                <div><h2>Ujian untukmu</h2><p>Pilih materi dan mulai kapan saja</p></div>
                <a className="text-link" href="#semua-ujian">Semua ujian <Icon name="arrow-right" size={13} /></a>
              </div>
              {loadError ? <div className="error-box">{loadError} <button className="text-link" onClick={() => window.location.reload()}>Muat ulang</button></div> : null}
              {loading ? (
                <div className="exam-list">
                  {[0, 1, 2].map((item) => <div className="exam-card" key={item}><div className="loading-dots"><span className="spinner" /> Menyiapkan ruang ujian…</div></div>)}
                </div>
              ) : (
                <div className="exam-list">
                  {filteredExams.map((exam) => {
                    const style = subjectStyles[exam.subject] ?? { icon: "book" as IconName, color: "" };
                    const activeAttempt = data?.history.find((item) => item.examId === exam.id && item.status === "in_progress");
                    const latestCompleted = data?.history.find((item) => item.examId === exam.id && item.status === "submitted");
                    const buttonLabel = activeAttempt ? "Lanjutkan" : startingExam === exam.id ? "Menyiapkan…" : "Mulai ujian";
                    return (
                      <article className="exam-card" key={exam.id}>
                        <div className="exam-card-top">
                          <div className="subject-badge"><span className={`subject-symbol ${style.color}`}><Icon name={style.icon} size={16} /></span>{exam.subject}</div>
                          <span className="duration-chip"><Icon name="clock" size={12} /> {exam.durationMinutes} menit</span>
                        </div>
                        <h3>{exam.title}</h3>
                        <div className="exam-description">{exam.description}</div>
                        <div className="exam-meta"><span>{exam.questionCount} soal</span><span>{exam.level}</span></div>
                        <div className="exam-card-bottom">
                          {activeAttempt ? <span className="exam-status active"><i className="status-dot" /> Sedang berlangsung</span> : latestCompleted ? <span className="exam-status done"><i className="status-dot" /> Nilai terakhir {latestCompleted.score}</span> : <span className="exam-status"><i className="status-dot" /> Belum dikerjakan</span>}
                          <button className="exam-button" disabled={startingExam !== null} onClick={() => void startExam(exam)}>
                            {buttonLabel}<Icon name="arrow-right" size={14} />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                  {filteredExams.length === 0 && <div className="empty-exams">Tidak ada ujian yang cocok dengan “{search}”. Coba kata kunci lain.</div>}
                </div>
              )}
            </section>

            <aside className="side-column">
              <section className="side-panel">
                <div className="side-panel-heading"><h3>Target latihan</h3><span>Minggu ini</span></div>
                <div className="weekly-box">
                  <div className="weekly-ring" style={{ "--ring": `${weeklyProgress}%` } as React.CSSProperties}><div className="weekly-ring-inner">{weeklyProgress}%</div></div>
                  <div className="weekly-copy"><strong>Terus jaga ritmemu</strong><p>{data?.stats.completed ?? 0} dari 3 ujian latihan selesai</p></div>
                </div>
                <div className="weekly-progress"><div className="progress-label"><span>Progres belajar</span><strong>{data?.stats.completed ?? 0}/3</strong></div><div className="progress-track"><div className="progress-fill" style={{ width: `${weeklyProgress}%` }} /></div></div>
              </section>

              <section className="side-panel">
                <div className="side-panel-heading"><h3>Rencana belajarmu</h3><span>3 langkah</span></div>
                <div className="plan-list">
                  <div className="plan-item"><div className="plan-step">1</div><div><strong>Pilih materi</strong><span>Tentukan ujian yang ingin dicoba</span></div>{(data?.history.length ?? 0) > 0 && <Icon className="plan-check" name="check-circle" size={14} />}</div>
                  <div className="plan-item"><div className="plan-step">2</div><div><strong>Kerjakan dengan fokus</strong><span>Jawab soal satu per satu</span></div>{completedAttempts.length > 0 && <Icon className="plan-check" name="check-circle" size={14} />}</div>
                  <div className="plan-item"><div className="plan-step">3</div><div><strong>Tinjau hasilmu</strong><span>Jadikan nilai sebagai panduan</span></div><Link href="/hasil" aria-label="Lihat hasil" className="plan-check"><Icon name="arrow-right" size={14} /></Link></div>
                </div>
              </section>

              <section className="side-panel">
                <div className="side-panel-heading"><h3>Aktivitas terbaru</h3><Link className="text-link" href="/hasil">Lihat semua</Link></div>
                {completedAttempts.length === 0 ? (
                  <div className="recent-empty"><div className="recent-empty-icon"><Icon name="clock" size={16} /></div><p>Hasil ujian yang sudah kamu kumpulkan akan muncul di sini.</p></div>
                ) : completedAttempts.slice(0, 2).map((attempt) => (
                  <div className="recent-row" key={attempt.id}><div className="recent-mark"><Icon name="check" size={15} /></div><div className="recent-text"><strong>{attempt.examTitle}</strong><span>{attempt.submittedAt ? formatDate(attempt.submittedAt) : formatDate(attempt.startedAt)}</span></div><span className="recent-score">{attempt.score}</span></div>
                ))}
              </section>
            </aside>
          </div>
          <footer className="page-footer"><span>© 2025 Ruang Ujian · Belajar, berlatih, bertumbuh.</span><span>Kerjakan dengan tenang. Kamu pasti bisa.</span></footer>
        </main>
      </div>
      {toast && <div className="toast" role="status"><Icon name="check-circle" size={16} />{toast}</div>}
    </div>
  );
}
