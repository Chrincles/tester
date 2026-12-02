import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { attemptAnswers, attempts, exams, questions } from "@/db/schema";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

async function getAttempt(id: number) {
  const [attempt] = await db
    .select({
      id: attempts.id,
      examId: attempts.examId,
      participantId: attempts.participantId,
      status: attempts.status,
      score: attempts.score,
      startedAt: attempts.startedAt,
      title: exams.title,
      subject: exams.subject,
      durationMinutes: exams.durationMinutes,
    })
    .from(attempts)
    .innerJoin(exams, eq(attempts.examId, exams.id))
    .where(eq(attempts.id, id))
    .limit(1);
  return attempt;
}

async function buildResult(attemptId: number, examId: number) {
  const examQuestions = await db
    .select({
      id: questions.id,
      prompt: questions.prompt,
      options: questions.options,
      correctAnswer: questions.correctAnswer,
      orderIndex: questions.orderIndex,
    })
    .from(questions)
    .where(eq(questions.examId, examId))
    .orderBy(asc(questions.orderIndex));
  const savedAnswers = await db
    .select({ questionId: attemptAnswers.questionId, selectedOption: attemptAnswers.selectedOption })
    .from(attemptAnswers)
    .where(eq(attemptAnswers.attemptId, attemptId));
  const answerByQuestion = new Map(savedAnswers.map((answer) => [answer.questionId, answer.selectedOption]));
  const review = examQuestions.map((question) => {
    const selectedOption = answerByQuestion.get(question.id) ?? null;
    return {
      id: question.id,
      prompt: question.prompt,
      options: question.options,
      correctOption: question.correctAnswer,
      selectedOption,
      isCorrect: selectedOption === question.correctAnswer,
    };
  });
  const correctCount = review.filter((question) => question.isCorrect).length;
  const score = examQuestions.length ? Math.round((correctCount / examQuestions.length) * 100) : 0;
  return { score, correctCount, total: examQuestions.length, review };
}

async function finalizeAttempt(attemptId: number, examId: number) {
  const result = await buildResult(attemptId, examId);
  await db
    .update(attempts)
    .set({ status: "submitted", score: result.score, submittedAt: new Date() })
    .where(and(eq(attempts.id, attemptId), eq(attempts.status, "in_progress")));
  return result;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const id = Number((await context.params).id);
    if (!Number.isInteger(id) || id < 1) {
      return NextResponse.json({ error: "Percobaan tidak valid." }, { status: 400 });
    }
    const attempt = await getAttempt(id);
    if (!attempt) return NextResponse.json({ error: "Ujian tidak ditemukan." }, { status: 404 });

    if (attempt.status === "submitted") {
      const result = await buildResult(attempt.id, attempt.examId);
      return NextResponse.json({ attempt, questions: [], answers: {}, result });
    }

    const elapsed = Date.now() - new Date(attempt.startedAt).getTime();
    if (elapsed >= attempt.durationMinutes * 60_000) {
      const result = await finalizeAttempt(attempt.id, attempt.examId);
      const completedAttempt = await getAttempt(id);
      return NextResponse.json({ attempt: completedAttempt, questions: [], answers: {}, result, expired: true });
    }

    const examQuestions = await db
      .select({
        id: questions.id,
        prompt: questions.prompt,
        options: questions.options,
        orderIndex: questions.orderIndex,
      })
      .from(questions)
      .where(eq(questions.examId, attempt.examId))
      .orderBy(asc(questions.orderIndex));
    const savedAnswers = await db
      .select({ questionId: attemptAnswers.questionId, selectedOption: attemptAnswers.selectedOption })
      .from(attemptAnswers)
      .where(eq(attemptAnswers.attemptId, attempt.id));
    const answers = Object.fromEntries(savedAnswers.map((answer) => [answer.questionId, answer.selectedOption]));

    return NextResponse.json({ attempt, questions: examQuestions, answers });
  } catch (error) {
    console.error("Unable to load attempt:", error);
    return NextResponse.json({ error: "Soal ujian belum bisa dimuat." }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const id = Number((await context.params).id);
    const body = (await request.json()) as { questionId?: unknown; selectedOption?: unknown };
    const questionId = Number(body.questionId);
    const selectedOption = Number(body.selectedOption);

    if (!Number.isInteger(id) || id < 1 || !Number.isInteger(questionId) || !Number.isInteger(selectedOption)) {
      return NextResponse.json({ error: "Jawaban tidak valid." }, { status: 400 });
    }

    const attempt = await getAttempt(id);
    if (!attempt) return NextResponse.json({ error: "Ujian tidak ditemukan." }, { status: 404 });
    if (attempt.status !== "in_progress") {
      return NextResponse.json({ error: "Ujian ini sudah dikumpulkan." }, { status: 409 });
    }
    if (Date.now() - new Date(attempt.startedAt).getTime() >= attempt.durationMinutes * 60_000) {
      const result = await finalizeAttempt(attempt.id, attempt.examId);
      return NextResponse.json({ error: "Waktu ujian habis.", result }, { status: 409 });
    }

    const [question] = await db
      .select({ id: questions.id, options: questions.options })
      .from(questions)
      .where(and(eq(questions.id, questionId), eq(questions.examId, attempt.examId)))
      .limit(1);
    if (!question || selectedOption < 0 || selectedOption >= question.options.length) {
      return NextResponse.json({ error: "Pilihan jawaban tidak tersedia." }, { status: 400 });
    }

    await db
      .insert(attemptAnswers)
      .values({ attemptId: attempt.id, questionId, selectedOption, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: [attemptAnswers.attemptId, attemptAnswers.questionId],
        set: { selectedOption, updatedAt: new Date() },
      });

    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Unable to save answer:", error);
    return NextResponse.json({ error: "Jawaban belum tersimpan." }, { status: 500 });
  }
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const id = Number((await context.params).id);
    if (!Number.isInteger(id) || id < 1) {
      return NextResponse.json({ error: "Percobaan tidak valid." }, { status: 400 });
    }
    const attempt = await getAttempt(id);
    if (!attempt) return NextResponse.json({ error: "Ujian tidak ditemukan." }, { status: 404 });
    if (attempt.status === "submitted") {
      return NextResponse.json(await buildResult(attempt.id, attempt.examId));
    }

    const result = await finalizeAttempt(attempt.id, attempt.examId);
    return NextResponse.json(result);
  } catch (error) {
    console.error("Unable to submit exam:", error);
    return NextResponse.json({ error: "Ujian belum bisa dikumpulkan." }, { status: 500 });
  }
}
