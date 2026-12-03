import type { Metadata } from "next";
import { BoardCard, BoardTabs } from "@/components/gamify";
import { LEVEL_LABEL, isLevel } from "@/lib/categories";
import { loadBoards } from "@/lib/boards-data";
import { isBoardPeriod } from "@/lib/leaderboard";
import { todayIst } from "@/lib/week";

export const metadata: Metadata = { title: "Leaderboards | Riyaz Tracker" };

export default async function AdminBoards({ searchParams }: { searchParams: Promise<{ level?: string; period?: string }> }) {
  const sp = await searchParams;
  const level = isLevel(sp.level) ? sp.level : "beginner";
  const period = isBoardPeriod(sp.period) ? sp.period : "week";
  const { range, boards, count } = await loadBoards(level, period, todayIst(), { includeDemo: true });
  return (
    <main className="wrap stack-lg">
      <div className="stack-sm">
        <p className="eyebrow">Recognition</p>
        <h1>Leaderboards</h1>
        <p className="muted">Students compete with others in their own batch. They see the top five on each board (first name and initial) and their own place. Here you see everyone.</p>
      </div>
      <BoardTabs base="/admin/leaderboards" period={period} level={level} />
      <p className="muted small">{LEVEL_LABEL[level]} batch · {count} student{count === 1 ? "" : "s"} · {range.label}, up to today</p>
      <div className="boards">{boards.map((b) => <BoardCard key={b.id} board={b} limit={10} fullNames />)}</div>
    </main>
  );
}
