import { useEffect, useState } from "react";
import { request } from "./api.ts";
import type { summarize } from "../shared/study.ts";
import s from "./Folia.module.css";
type Summary = ReturnType<typeof summarize>;
export function Activity() {
  const [data, set] = useState<Summary>();
  const [error, fail] = useState(false);
  useEffect(() => {
    function refresh() {
      request<Summary>("activity")
        .then((value) => {
          set(value);
          fail(false);
        })
        .catch(() => fail(true));
    }
    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  if (error) return <p role="alert">Could not load activity.</p>;
  if (!data) return <p>Loading…</p>;
  const max = Math.max(1, ...data.bars.map((b) => b.count));
  return (
    <>
      <h1>Activity</h1>
      <div className={s.row}>
        {[
          ["Today", data.today],
          ["Daily average · last 30 days", data.monthly.toFixed(1)],
          ["Daily average · all time", data.average.toFixed(1)],
          ["Total reviews", data.total],
        ].map(([name, value]) => (
          <p key={name}>
            <small>{name}</small>
            <b className={s.answer}>{value}</b>
          </p>
        ))}
      </div>
      <h2>Cards reviewed per day</h2>
      <div className={s.chart}>
        {data.bars.map(({ date, count }) => (
          <div
            key={date}
            role="img"
            aria-label={date + " · " + count}
            title={date + " · " + count}
            style={{ height: Math.max(1, (count / max) * 100) + "%" }}
          />
        ))}
      </div>
      <div className={s.row}>
        <small>29 days ago</small>
        <small>Today</small>
      </div>
    </>
  );
}
