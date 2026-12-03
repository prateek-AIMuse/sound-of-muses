import { CATEGORIES, CATEGORY_LABEL, exercisesIn } from "@/lib/categories";
import { GOAL_KINDS, GOAL_KIND_LABEL } from "@/lib/goals";
import { addDays } from "@/lib/week";
import { addGoal } from "@/app/admin/actions";

/* Set a goal. audiences: the batches and/or students it can be for (value "level:x" or "student:id") */
export function GoalForm({ audiences, back, today, idPrefix = "g" }: { audiences: { value: string; label: string; group?: string }[]; back: string; today: string; idPrefix?: string }) {
  const id = (k: string) => `${idPrefix}-${k}`;
  const groups = [...new Set(audiences.map((a) => a.group ?? ""))];
  return (
    <form action={addGoal} className="stack" data-testid="goal-form">
      <input type="hidden" name="back" value={back} />
      {audiences.length > 1 ? (
        <div className="field">
          <label htmlFor={id("audience")}>For</label>
          <select id={id("audience")} name="audience" required>
            {groups.map((g) => g ? (
              <optgroup key={g} label={g}>{audiences.filter((a) => a.group === g).map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}</optgroup>
            ) : audiences.filter((a) => !a.group).map((a) => <option key={a.value} value={a.value}>{a.label}</option>))}
          </select>
        </div>
      ) : <input type="hidden" name="audience" value={audiences[0]?.value ?? ""} />}
      <div className="form-row form-row-2">
        <div className="field">
          <label htmlFor={id("kind")}>Goal</label>
          <select id={id("kind")} name="kind" defaultValue="daily_minutes">
            {GOAL_KINDS.map((k) => <option key={k} value={k}>{GOAL_KIND_LABEL[k]}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={id("target")}>Target</label>
          <input id={id("target")} name="target" type="number" inputMode="numeric" min={1} max={100000} step={1} defaultValue={15} required />
          <span className="hint">Minutes, or days for a practice-days goal.</span>
        </div>
      </div>
      <div className="field">
        <label htmlFor={id("scope")}>Counts</label>
        <select id={id("scope")} name="scope" defaultValue="">
          <option value="">All riyaz</option>
          <optgroup label="One category">{CATEGORIES.map((c) => <option key={c} value={`cat:${c}`}>{CATEGORY_LABEL[c]}</option>)}</optgroup>
          {CATEGORIES.map((c) => <optgroup key={c} label={`${CATEGORY_LABEL[c]} exercise`}>{exercisesIn(c).map((e) => <option key={e.id} value={`ex:${e.id}`}>{e.label}</option>)}</optgroup>)}
        </select>
      </div>
      <div className="form-row form-row-2">
        <div className="field"><label htmlFor={id("from")}>From</label><input id={id("from")} name="starts_on" type="date" defaultValue={today} required /></div>
        <div className="field"><label htmlFor={id("to")}>To</label><input id={id("to")} name="ends_on" type="date" defaultValue={addDays(today, 29)} required /></div>
      </div>
      <div className="field"><label htmlFor={id("title")}>Name <span className="muted small">(optional)</span></label><input id={id("title")} name="title" maxLength={120} placeholder="e.g. December daily riyaz" /></div>
      <div className="field"><label htmlFor={id("note")}>Message to students <span className="muted small">(optional)</span></label><input id={id("note")} name="note" maxLength={500} placeholder="e.g. Little and often beats long and rare!" /></div>
      <button className="btn" type="submit">Set goal</button>
    </form>
  );
}
