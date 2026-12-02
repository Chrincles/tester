import { ExamRoom } from "@/components/exam-room";

export default async function ExamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ExamRoom attemptId={id} />;
}
