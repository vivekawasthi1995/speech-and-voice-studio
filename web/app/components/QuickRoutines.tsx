import { Link } from "react-router";
import { Section } from "./ui";

export function QuickRoutines() {
  return (
    <Section title="Free quick warm-up">
      <Link to="/practice?type=quick&min=5" className="card group flex items-center justify-between">
        <div>
          <div className="text-xl font-bold">5-minute Quick Warm-up</div>
          <div className="text-xs text-ink-400">Pre-call, pre-audition or morning wake-up · free without sign-in</div>
        </div>
        <span className="text-xs font-semibold text-saffron-300 group-hover:underline">Start ▶</span>
      </Link>
    </Section>
  );
}
