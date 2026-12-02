"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon, type IconName } from "@/components/icon";

type HistoryItem = {
  id: number;
  examId: number;
  status: string;
  score: number;
  startedAt: string;
  submittedAt: string | null;
  examTitle: string;
  subject: string;
};
type ResultsPayload = { history: HistoryItem[]; stats: { available: number; completed: number; averageScore: number } };

const subjectStyles: Record<string, { icon: IconName; color: string }> = {
  Matematika: { icon: "target", color: "purple" },
  IPA: { icon: "sparkles", color: "blue" },
  "Bahasa Indonesia": { icon: "book", color: "orange" },
};

function participantId() {
  const key = "ruang-ujian-participant";
  const saved = window.localStorage.getItem(key);
  if (saved) return saved;
  const generated = typeof window.crypto?.randomUUID === "function" ? window.crypto.randomUUID() : `peserta-${Date.now()}`;
  window.localStorage.setItem(key, generated);
  return generated;
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date(value));
}

export function ResultsPage() {
  const [payload, setPayload] = useState<ResultsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch(`/api/exams?participantId=${encodeURIComponent(participantId())}`, { cache: "no-store" });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Riwayat ujian belum bisa dimuat.");
        if (!cancelled) setPayload(body as ResultsPayload);
      } catch (issue) {
        if (!cancelled) setError(issue instanceof Error ? issue.message : "Riwayat ujian belum bisa dimuat.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  const completed = useMemo(() => (payload?.history ?? []).filter((item) => item.status === "submitted"), [payload?.history]);
  const bestScore = completed.length ? Math.max(...completed.map((item) => item.score)) : 0;

  return (
    <div className="app-shell results-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><Icon name="target" size={21} /></div><div className="brand-name">ruang<span>ujian</span></div></div>
        <div className="side-label">MENU UTAMA</div>
        <nav className="side-nav" aria-label="Navigasi utama">
          <Link className="side-link" href="/"><Icon name="grid" size={18} /> Beranda</Link>
          <Link className="side-link" href="/#semua-ujian"><Icon name="book" size={18} /> Ujian tersedia</Link>
          <Link className="side-link active" href="/hasil"><Icon name="chart" size={18} /> Hasil ujian</Link>
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-promo"><div className="promo-icon"><Icon name="sparkles" size={17} /></div><strong>Belajar dari progres</strong><p>Setiap hasil memberi petunjuk untuk langkah belajarmu berikutnya.</p></div>
        <div className="side-profile"><div className="avatar">P</div><div className="profile-copy"><strong>Peserta</strong><span>Semangat belajar!</span></div><Icon name="more" size={17} style={{ color: "#9ea7a0" }} /></div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left"><div className="breadcrumb">Ruang belajar <strong>/ Hasil ujian</strong></div></div>
          <div className="topbar-right"><Link href="/" className="results-back-link"><Icon name="arrow-right" size={14} /> Kembali ke beranda</Link><div className="top-user"><div className="avatar">P</div><div className="top-user-copy"><strong>Peserta</strong><span>Ruang belajar</span></div></div></div>
        </header>
        <main className="dashboard-content results-content">
          <div className="page-heading">
            <div><div className="eyebrow"><span className="eyebrow-mark" /> PERJALANAN BELAJARMU</div><h1>Hasil <span>ujian</span></h1><p>Tinjau hasil latihanmu dan lihat seberapa jauh progresmu.</p></div>
          </div>
          <section className="result-stats-grid">
            <div className="result-stat-card"><div className="stat-icon"><Icon name="check-circle" size={19} /></div><div><span>Ujian selesai</span><strong>{loading ? "—" : completed.length}</strong></div></div>
            <div className="result-stat-card"><div className="stat-icon purple"><Icon name="chart" size={19} /></div><div><span>Nilai rata-rata</span><strong>{loading ? "—" : completed.length ? `${payload?.stats.averageScore}/100` : "—"}</strong></div></div>
            <div className="result-stat-card"><div className="stat-icon peach"><Icon name="trophy" size={19} /></div><div><span>Nilai terbaik</span><strong>{loading ? "—" : completed.length ? `${bestScore}/100` : "—"}</strong></div></div>
          </section>
          <section className="history-section">
            <div className="section-header"><div><h2>Riwayat percobaan</h2><p>{completed.length ? `${completed.length} hasil tersimpan di ruang belajarmu` : "Semua hasil ujian yang kamu kumpulkan akan muncul di sini"}</p></div><span className="history-count">{completed.length} hasil</span></div>
            {error ? <div className="error-box">{error}</div> : null}
            {loading ? <div className="history-list"><div className="history-row"><span className="spinner" /> Memuat riwayat…</div></div> : completed.length ? (
              <div className="history-list">
                {completed.map((item, index) => {
                  const style = subjectStyles[item.subject] ?? { icon: "book" as IconName, color: "" };
                  const date = item.submittedAt ?? item.startedAt;
                  return (
                    <article className="history-row" key={item.id}>
                      <div className={`subject-symbol ${style.color}`}><Icon name={style.icon} size={17} /></div>
                      <div className="history-main"><span className="history-subject">{item.subject} <i /> Percobaan #{completed.length - index}</span><strong>{item.examTitle}</strong><span className="history-date"><Icon name="calendar" size={12} /> {dateLabel(date)}</span></div>
                      <div className={`score-badge${item.score >= 80 ? " high" : item.score < 60 ? " low" : ""}`}><strong>{item.score}</strong><span>/100</span></div>
                      <Link className="history-review" href={`/ujian/${item.id}`}>Tinjau jawaban <Icon name="arrow-up-right" size={14} /></Link>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="history-empty">
                <div className="history-empty-icon"><Icon name="clipboard" size={26} /></div>
                <h2>Belum ada hasil ujian</h2>
                <p>Setelah kamu menyelesaikan latihan, nilai dan pembahasannya akan tersimpan di sini.</p>
                <Link className="primary-button" href="/#semua-ujian">Pilih ujian pertama <Icon name="arrow-right" size={15} /></Link>
              </div>
            )}
          </section>
          <footer className="page-footer"><span>© 2026 Ruang Ujian · Belajar, berlatih, bertumbuh.</span><span>Setiap progres layak dirayakan.</span></footer>
        </main>
      </div>
    </div>
  );
}
