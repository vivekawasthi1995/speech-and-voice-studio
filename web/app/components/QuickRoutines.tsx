import { Link } from "react-router";
import { Section } from "./ui";

export function QuickRoutines() {
  return (
    <Section title="Free quick warm-ups">
      <div className="grid grid-cols-2 gap-3">
        {[5, 7].map((m) => (
          <Link key={m} to={`/practice?type=quick&min=${m}`} className="card group">
            <div className="text-2xl font-bold">{m} min</div>
            <div className="text-xs text-ink-400">{m === 5 ? "Pre-call / pre-audition" : "Morning wake-up"}</div>
            <div className="mt-2 text-xs font-semibold text-saffron-300 group-hover:underline">Start ▶</div>
          </Link>
        ))}
      </div>
    </Section>
  );
}
