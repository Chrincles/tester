"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon, type IconName } from "@/components/icon";

type ExamQuestion = { id: number; prompt: string; options: string[]; orderIndex: number };
type ReviewQuestion = {
  id: number;
  prompt: string;
  options: string[];
  correctOption: number;
  selectedOption: number | null;
  isCorrect: boolean;
};
type ExamResult = { score: number; correctCount: number; total: number; review: ReviewQuestion[] };
type AttemptPayload = {
  attempt: {
    id: number;
    examId: number;
    participantId: string;
    status: string;
    score: number;
    startedAt: string;
    title: string;
    subject: string;
    durationMinutes: number;
  };
  questions: ExamQuestion[];
  answers: Record<string, number>;
  result?: ExamResult;
  expired?: boolean;
};

const subjectIcons: Record<string, { icon: IconName; color: string }> = {
  Matematika: { icon: "target", color: "purple" },
  IPA: { icon: "sparkles", color: "blue" },
  "Bahasa Indonesia": { icon: "book", color: "orange" },
};
const letters = ["A", "B", "C", "D", "E", "F"];

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function LoadingState({ message }: { message: string }) {
  return <main className="exam-page"><div className="loading-page"><div className="loading-dots"><span className="spinner" />{message}</div></div></main>;
}

export function ExamRoom({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const [payload, setPayload] = useState<AttemptPayload | null>(null);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingQuestionId, setSavingQuestionId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadAttempt() {
      try {
        const response = await fetch(`/api/attempts/${attemptId}`, { cache: "no-store" });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Ujian tidak bisa dibuka.");
        const data = body as AttemptPayload;
        if (cancelled) return;
        setPayload(data);
        if (data.result) setResult(data.result);
        if (data.attempt.status === "in_progress") {
          const endTime = new Date(data.attempt.startedAt).getTime() + data.attempt.durationMinutes * 60_000;
          setSecondsLeft(Math.max(0, Math.ceil((endTime - Date.now()) / 1000)));
        }
      } catch (error) {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : "Ujian tidak bisa dimuat.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadAttempt();
    return () => { cancelled = true; };
  }, [attemptId]);

  const questions = payload?.questions ?? [];
  const currentQuestion = questions[currentIndex];
  const answers = payload?.answers ?? {};
  const answeredCount = useMemo(() => Object.keys(answers).length, [answers]);
  const unansweredCount = Math.max(0, questions.length - answeredCount);
  const subjectStyle = payload ? subjectIcons[payload.attempt.subject] ?? { icon: "book" as IconName, color: "" } : { icon: "book" as IconName, color: "" };

  const submitExam = useCallback(async (automatic = false) => {
    if (submitting || result) return;
    setSubmitting(true);
    setConfirmOpen(false);
    try {
      const response = await fetch(`/api/attempts/${attemptId}`, { method: "POST" });
      const body = (await response.json()) as ExamResult & { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Ujian belum bisa dikumpulkan.");
      setResult(body);
      setSecondsLeft(0);
      if (automatic) setToast("Waktu selesai. Jawabanmu sudah dikumpulkan otomatis.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Coba kumpulkan lagi sebentar.");
      setSubmitting(false);
    }
  }, [attemptId, result, submitting]);

  useEffect(() => {
    if (secondsLeft === null || result || loading) return;
    if (secondsLeft <= 0) {
      void submitExam(true);
      return;
    }
    const timer = window.setTimeout(() => setSecondsLeft((value) => value === null ? null : Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft, result, loading, submitExam]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function selectAnswer(question: ExamQuestion, selectedOption: number) {
    if (!payload || savingQuestionId !== null || result || answers[question.id] === selectedOption) return;
    setSavingQuestionId(question.id);
    setPayload((current) => current ? { ...current, answers: { ...current.answers, [question.id]: selectedOption } } : current);
    try {
      const response = await fetch(`/api/attempts/${attemptId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: question.id, selectedOption }),
      });
      const body = await response.json();
      if (!response.ok) {
        if (body.result) setResult(body.result as ExamResult);
        throw new Error(body.error ?? "Jawaban belum tersimpan.");
      }
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Jawaban belum tersimpan.");
    } finally {
      setSavingQuestionId(null);
    }
  }

  async function restartExam() {
    if (!payload) return;
    try {
      const response = await fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examId: payload.attempt.examId, participantId: payload.attempt.participantId }),
      });
      const body = await response.json();
      if (!response.ok || !body.attemptId) throw new Error(body.error ?? "Ujian belum bisa dimulai.");
      router.push(`/ujian/${body.attemptId}`);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Coba mulai lagi sebentar.");
    }
  }

  if (loading) return <LoadingState message="Menyiapkan soal ujian…" />;
  if (loadError || !payload) {
    return <main className="exam-page"><div className="loading-page"><div className="error-box">{loadError || "Ujian tidak ditemukan."}<div style={{ marginTop: 14 }}><Link className="text-link" href="/">Kembali ke beranda <Icon name="arrow-right" size={13} /></Link></div></div></div></main>;
  }

  const isResult = Boolean(result);
  const timerIsLow = secondsLeft !== null && secondsLeft <= 60;

  return (
    <main className="exam-page">
      <header className="exam-topbar">
        <div className="exam-top-left">
          <Link className="exam-back" href="/"><Icon name="chevron-left" size={17} /><span>Keluar</span></Link>
          <span className="exam-top-divider" />
          <div className="exam-brand"><div className="brand-mark"><Icon name="target" size={17} /></div>ruangujian</div>
        </div>
        <div className="exam-live-label"><i /> <span>{isResult ? "Ujian selesai" : "Sesi ujian berlangsung"}</span></div>
      </header>

      {isResult && result ? (
        <section className="result-page">
          <div className="result-top-label"><Icon name="check-circle" size={14} /> HASIL LATIHANMU</div>
          <div className="result-hero">
            <div className="result-medal"><Icon name="trophy" size={27} /></div>
            <h1>{result.score >= 80 ? "Kerja bagus, peserta!" : result.score >= 60 ? "Kamu sudah berusaha!" : "Terus berlatih, ya!"}</h1>
            <p>Ujian <strong>{payload.attempt.title}</strong> sudah selesai. Setiap latihan adalah progres.</p>
            <div className="result-score">{result.score}<span> / 100</span></div>
            <div className="result-substats"><span><Icon name="check-circle" size={14} /> {result.correctCount} benar</span><span><Icon name="clipboard" size={14} /> {result.total} soal</span></div>
          </div>
          <div className="result-review">
            <h2>Tinjau jawabanmu</h2>
            {result.review.map((item, index) => (
              <div className="review-row" key={item.id}>
                <Icon className={`review-indicator ${item.isCorrect ? "good" : "bad"}`} name={item.isCorrect ? "check-circle" : "x-circle"} size={17} />
                <div className="review-copy">
                  <strong>{index + 1}. {item.prompt}</strong>
                  {item.isCorrect ? (
                    <span>Jawabanmu: {item.options[item.correctOption]}</span>
                  ) : (
                    <><span>Jawabanmu: {item.selectedOption === null ? "Belum dijawab" : item.options[item.selectedOption]}</span><span className="correct-answer">Jawaban benar: {item.options[item.correctOption]}</span></>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="result-actions">
            <Link className="secondary-button" href="/hasil"><Icon name="chart" size={14} /> Riwayat nilai</Link>
            <button className="next-button" onClick={() => void restartExam()}><Icon name="refresh" size={14} /> Coba lagi</button>
            <Link className="secondary-button" href="/">Kembali ke beranda</Link>
          </div>
        </section>
      ) : (
        <section className="exam-workspace">
          <article className="question-panel">
            <div className="exam-detail-row">
              <div className="exam-category-label"><span className={`subject-symbol ${subjectStyle.color}`}><Icon name={subjectStyle.icon} size={15} /></span>{payload.attempt.subject} <span style={{ color: "#a4aca5", fontWeight: 500 }}>·</span> {payload.attempt.title}</div>
              <span className="question-count-label">{questions.length} soal</span>
            </div>
            {currentQuestion ? (
              <>
                <div className="question-title-row">
                  <div className="question-number-label">PERTANYAAN <strong>{String(currentIndex + 1).padStart(2, "0")}</strong></div>
                  <div className={`save-indicator${savingQuestionId === currentQuestion.id ? " pending" : ""}`}>
                    <Icon name={savingQuestionId === currentQuestion.id ? "clock" : "check-circle"} size={13} />{savingQuestionId === currentQuestion.id ? "Menyimpan…" : answers[currentQuestion.id] !== undefined ? "Tersimpan" : "Pilih jawaban"}
                  </div>
                </div>
                <h1>{currentQuestion.prompt}</h1>
                <p className="question-help">Pilih satu jawaban yang menurutmu paling tepat.</p>
                <div className="option-list">
                  {currentQuestion.options.map((option, optionIndex) => {
                    const selected = answers[currentQuestion.id] === optionIndex;
                    return (
                      <button
                        className={`option-button${selected ? " selected" : ""}`}
                        type="button"
                        key={`${currentQuestion.id}-${optionIndex}`}
                        aria-pressed={selected}
                        disabled={savingQuestionId !== null || submitting}
                        onClick={() => void selectAnswer(currentQuestion, optionIndex)}
                      >
                        <span className="option-letter">{letters[optionIndex] ?? optionIndex + 1}</span>
                        <span>{option}</span>
                        <span className="option-check"><Icon name="check" size={12} /></span>
                      </button>
                    );
                  })}
                </div>
                <div className="question-bottom">
                  <div className="question-nav-buttons">
                    <button className="secondary-button" disabled={currentIndex === 0} onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))}><Icon name="chevron-left" size={14} /> Sebelumnya</button>
                  </div>
                  {currentIndex < questions.length - 1 ? (
                    <button className="next-button" onClick={() => setCurrentIndex((index) => Math.min(questions.length - 1, index + 1))}>Selanjutnya <Icon name="arrow-right" size={14} /></button>
                  ) : (
                    <button className="next-button" disabled={submitting} onClick={() => setConfirmOpen(true)}>{submitting ? "Mengumpulkan…" : "Selesaikan ujian"}<Icon name="check" size={14} /></button>
                  )}
                </div>
              </>
            ) : <div className="error-box" style={{ marginTop: 25 }}>Soal belum tersedia untuk ujian ini.</div>}
          </article>

          <aside className="exam-sidebar-panel">
            <div className="timer-box">
              <div className="timer-title"><Icon name="clock" size={15} /> Sisa waktu</div>
              <div className={`timer-value${timerIsLow ? " warning" : ""}`}>{formatTime(secondsLeft ?? payload.attempt.durationMinutes * 60)}</div>
              <div className="timer-note">Waktu tersimpan otomatis</div>
            </div>
            <div className="question-map-heading"><span>Nomor soal</span><span>{answeredCount}/{questions.length} terjawab</span></div>
            <div className="question-map">
              {questions.map((question, index) => (
                <button
                  key={question.id}
                  className={`question-map-button${index === currentIndex ? " current" : ""}${answers[question.id] !== undefined ? " answered" : ""}`}
                  aria-label={`Buka soal ${index + 1}${answers[question.id] !== undefined ? ", sudah dijawab" : ", belum dijawab"}`}
                  onClick={() => setCurrentIndex(index)}
                >{index + 1}</button>
              ))}
            </div>
            <div className="map-legend"><span><i className="legend-dot active" />Dibuka</span><span><i className="legend-dot done" />Dijawab</span><span><i className="legend-dot" />Kosong</span></div>
            <div className="exam-progress">
              <div className="exam-progress-label"><span>Progres ujian</span><strong>{Math.round((answeredCount / Math.max(questions.length, 1)) * 100)}%</strong></div>
              <div className="progress-track"><div className="progress-fill" style={{ width: `${(answeredCount / Math.max(questions.length, 1)) * 100}%` }} /></div>
            </div>
            <button className="submit-exam-button" disabled={submitting} onClick={() => setConfirmOpen(true)}><Icon name="send" size={14} /> Kumpulkan ujian</button>
            <p className="exam-sidebar-note"><Icon name="shield" size={13} /> Jawabanmu tersimpan otomatis setiap kali memilih opsi.</p>
          </aside>
        </section>
      )}

      {confirmOpen && !result && <div className="confirm-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmOpen(false); }}>
        <section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <div className="confirm-icon"><Icon name="alert" size={21} /></div>
          <h2 id="confirm-title">Kumpulkan jawaban sekarang?</h2>
          <p>{unansweredCount > 0 ? `Masih ada ${unansweredCount} soal yang belum dijawab. Kamu tetap bisa mengumpulkan ujian, tetapi soal kosong akan dihitung salah.` : "Semua soal sudah terjawab. Setelah dikumpulkan, jawaban tidak dapat diubah."}</p>
          <div className="confirm-actions">
            <button className="secondary-button" onClick={() => setConfirmOpen(false)}>Periksa lagi</button>
            <button className="next-button" disabled={submitting} onClick={() => void submitExam()}>{submitting ? "Mengumpulkan…" : "Ya, kumpulkan"}<Icon name="arrow-right" size={14} /></button>
          </div>
        </section>
      </div>}
      {toast && <div className="toast" role="status"><Icon name="alert" size={16} />{toast}</div>}
    </main>
  );
}
