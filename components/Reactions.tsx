"use client";

import { useState, useTransition } from "react";
import { toggleReaction } from "@/app/(app)/amis/actions";

const EMOJIS = ["🔥", "💪", "👏"];

export function Reactions({ activityId, counts, mine, own }: { activityId: string; counts: Record<string, number>; mine: string | null; own: boolean }) {
  const [state, setState] = useState({ counts, mine });
  const [, start] = useTransition();
  const click = (e: string) => {
    if (own) return;
    const c = { ...state.counts };
    let m: string | null = e;
    if (state.mine) c[state.mine] = Math.max(0, (c[state.mine] ?? 1) - 1);
    if (state.mine === e) m = null;
    else c[e] = (c[e] ?? 0) + 1;
    setState({ counts: c, mine: m });
    start(() => toggleReaction(activityId, e));
  };
  return (
    <div className="flex gap-1.5">
      {EMOJIS.map((e) => {
        const n = state.counts[e] ?? 0;
        if (own && !n) return null;
        return (
          <button
            key={e}
            type="button"
            onClick={() => click(e)}
            disabled={own}
            className={`rounded-full border px-2 py-0.5 text-sm transition ${state.mine === e ? "border-arrow-500 bg-arrow-600/25" : "border-white/10 bg-white/5 hover:border-white/30"} ${own ? "cursor-default" : ""}`}
          >
            {e}{n ? <span className="ml-1 text-xs text-zinc-300">{n}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
