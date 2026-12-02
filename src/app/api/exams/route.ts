import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { attempts, exams, questions } from "@/db/schema";
import { ensureStarterExams } from "@/db/seed";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureStarterExams();
    const { searchParams } = new URL(request.url);
    const participantId = searchParams.get("participantId")?.slice(0, 80);

    const examList = await db
      .select({
        id: exams.id,
        title: exams.title,
        subject: exams.subject,
        description: exams.description,
        durationMinutes: exams.durationMinutes,
        level: exams.level,
        questionCount: sql<number>`(select count(*)::int from ${questions} where ${questions.examId} = ${exams.id})`,
      })
      .from(exams)
      .where(eq(exams.isPublished, true))
      .orderBy(exams.id);

    const history = participantId
      ? await db
          .select({
            id: attempts.id,
            examId: attempts.examId,
            status: attempts.status,
            score: attempts.score,
            startedAt: attempts.startedAt,
            submittedAt: attempts.submittedAt,
            examTitle: exams.title,
            subject: exams.subject,
          })
          .from(attempts)
          .innerJoin(exams, eq(attempts.examId, exams.id))
          .where(eq(attempts.participantId, participantId))
          .orderBy(desc(attempts.startedAt))
          .limit(50)
      : [];

    const completed = history.filter((attempt) => attempt.status === "submitted");
    const averageScore = completed.length
      ? Math.round(completed.reduce((total, attempt) => total + attempt.score, 0) / completed.length)
      : 0;

    return NextResponse.json({
      exams: examList,
      history,
      stats: {
        available: examList.length,
        completed: completed.length,
        averageScore,
      },
    });
  } catch (error) {
    console.error("Unable to load exams:", error);
    return NextResponse.json({ error: "Daftar ujian belum bisa dimuat." }, { status: 500 });
  }
}
