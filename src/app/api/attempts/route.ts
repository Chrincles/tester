import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, exams } from "@/db/schema";
import { ensureStarterExams } from "@/db/seed";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { examId?: unknown; participantId?: unknown };
    const examId = Number(body.examId);
    const participantId = typeof body.participantId === "string" ? body.participantId.trim().slice(0, 80) : "";

    if (!Number.isInteger(examId) || examId < 1 || participantId.length < 8) {
      return NextResponse.json({ error: "Data peserta atau ujian tidak valid." }, { status: 400 });
    }

    await ensureStarterExams();
    const [exam] = await db
      .select({ id: exams.id })
      .from(exams)
      .where(and(eq(exams.id, examId), eq(exams.isPublished, true)))
      .limit(1);

    if (!exam) {
      return NextResponse.json({ error: "Ujian tidak ditemukan." }, { status: 404 });
    }

    const [activeAttempt] = await db
      .select({ id: attempts.id })
      .from(attempts)
      .where(and(eq(attempts.examId, examId), eq(attempts.participantId, participantId), eq(attempts.status, "in_progress")))
      .orderBy(desc(attempts.startedAt))
      .limit(1);

    if (activeAttempt) {
      return NextResponse.json({ attemptId: activeAttempt.id, resumed: true });
    }

    const [created] = await db
      .insert(attempts)
      .values({ examId, participantId })
      .returning({ id: attempts.id });

    return NextResponse.json({ attemptId: created.id, resumed: false }, { status: 201 });
  } catch (error) {
    console.error("Unable to start exam:", error);
    return NextResponse.json({ error: "Ujian belum bisa dimulai. Coba lagi sebentar." }, { status: 500 });
  }
}
