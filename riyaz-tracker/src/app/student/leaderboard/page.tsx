import type { Metadata } from "next";
import { BoardCard, BoardTabs, LevelPill } from "@/components/gamify";
import { requireStudent } from "@/lib/auth";
import { LEVEL_LABEL } from "@/lib/categories";
import { loadBoards } from "@/lib/boards-data";
import { isBoardPeriod } from "@/lib/leaderboard";
import { todayIst } from "@/lib/week";

export const metadata: Metadata = { title: "Leaderboard | Riyaz Tracker" };

export default async function StudentBoards({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { student } = await requireStudent("/student/leaderboard");
  const sp = await searchParams;
  const period = isBoardPeriod(sp.period) ? sp.period : "week";
  const { range, boards, count } = await loadBoards(student.level, period, todayIst(), { includeDemo: student.is_demo });
  const podiums = boards.filter((b) => b.rows.some((r) => r.student.id === student.id && r.rank <= 3));
  return (
    <main className="wrap stack-lg">
      <div className="stack-sm">
        <p className="eyebrow">Recognition</p>
        <h1>Leaderboard</h1>
        <p className="muted">You&apos;re competing with the {count} student{count === 1 ? "" : "s"} in the <LevelPill level={student.level} /> batch. {range.label}, up to today. Boards start fresh every week and every month.</p>
      </div>
      <BoardTabs base="/student/leaderboard" period={period} />
      {podiums.length > 0 && <p className="notice notice-ok" role="status">🎉 You&apos;re in the top three on {podiums.map((b) => b.title).join(", ")}!</p>}
      <div className="boards">{boards.map((b) => <BoardCard key={b.id} board={b} me={student.id} />)}</div>
      <p className="small muted">Only first names and an initial are shown. Boards count {LEVEL_LABEL[student.level]} students only.</p>
    </main>
  );
}
