"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMiniApp } from "@/components/miniapp-provider";

type Leader = {
  fid: number;
  username?: string | null;
  rating: number;
  wins: number;
  losses: number;
  draws: number;
};

export function Lobby() {
  const { ready, user, isMiniApp, authFetch, addMiniApp, composeCast } = useMiniApp();
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [timeControl, setTimeControl] = useState("5+0");
  const [handle, setHandle] = useState("");
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const run = async () => {
      const res = await fetch("/api/leaderboard");
      if (res.ok) setLeaders(await res.json());
    };
    void run();
  }, []);

  async function createChallenge(kind: "direct" | "quick") {
    if (creating) return;
    setCreating(true);
    setMessage("");

    const res = await authFetch("/api/challenges", {
      method: "POST",
      body: JSON.stringify({
        kind,
        targetHandle: kind === "direct" ? handle : null,
        timeControl,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setMessage(data.error ?? "Could not create challenge.");
      setCreating(false);
      return;
    }

    if (kind === "direct") {
      await composeCast(
        `@${handle} I challenge you to a ${timeControl} game on ChessCast!`,
        [data.shareUrl]
      );
      window.location.href = `/challenge/${data.challenge.id}`;
      return;
    }

    if (data.gameId) {
      window.location.href = `/game/${data.gameId}`;
      return;
    }

    if (data.challenge?.id) {
      window.location.href = `/challenge/${data.challenge.id}`;
    }
    setCreating(false);
  }

  if (!ready) return null;

  const timeControls = [
    { value: "1+0", label: "1 min", tag: "Bullet" },
    { value: "3+0", label: "3 min", tag: "Blitz" },
    { value: "3+2", label: "3+2", tag: "Blitz" },
    { value: "5+0", label: "5 min", tag: "Blitz" },
    { value: "5+3", label: "5+3", tag: "Blitz" },
    { value: "10+0", label: "10 min", tag: "Rapid" },
    { value: "10+5", label: "10+5", tag: "Rapid" },
    { value: "15+10", label: "15+10", tag: "Rapid" },
  ];

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className="rounded-2xl border border-white/10 bg-panel p-5 shadow-glow">
        <div className="mb-1 text-[10px] uppercase tracking-[0.25em] text-accent2">ChessCast</div>
        <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
          Social chess on Farcaster
        </h1>
        <p className="mt-1.5 max-w-xl text-sm text-slate-400">
          Challenge friends, play quick matches, climb the leaderboard.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300">
            {user.username
              ? `@${user.username}`
              : isMiniApp
                ? "Mini App detected"
                : "Open in Farcaster for full experience"}
          </div>
          {isMiniApp ? (
            <>
              <button
                type="button"
                onClick={() => void addMiniApp()}
                className="rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-white transition hover:bg-accent/90"
              >
                Add to Apps
              </button>
              <button
                type="button"
                onClick={() => void composeCast("Play me on ChessCast!", [`${window.location.origin}`])}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-white transition hover:border-accent/60"
              >
                Share
              </button>
            </>
          ) : null}
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        {/* Create match */}
        <div className="rounded-2xl border border-white/10 bg-panel p-5 shadow-glow">
          <div className="mb-3 text-[10px] uppercase tracking-[0.25em] text-slate-500">
            New game
          </div>

          {/* Time control grid */}
          <div className="mb-3">
            <div className="mb-1.5 text-xs text-slate-400">Time control</div>
            <div className="grid grid-cols-4 gap-1.5">
              {timeControls.map((tc) => (
                <button
                  key={tc.value}
                  type="button"
                  onClick={() => setTimeControl(tc.value)}
                  className={`rounded-lg border px-2 py-2 text-center text-xs font-medium transition ${
                    timeControl === tc.value
                      ? "border-accent/60 bg-accent/20 text-white"
                      : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
                  }`}
                >
                  <div>{tc.label}</div>
                  <div className="text-[9px] text-slate-500">{tc.tag}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Direct challenge input */}
          <div className="mb-3">
            <div className="mb-1.5 text-xs text-slate-400">Challenge by handle (optional)</div>
            <input
              value={handle}
              onChange={(e) => setHandle(e.target.value.replace("@", ""))}
              placeholder="username"
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none placeholder:text-slate-600 focus:border-accent/50"
            />
          </div>

          {message ? (
            <div className="mb-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {message}
            </div>
          ) : null}

          <div className="grid gap-2 sm:grid-cols-3">
            <button
              type="button"
              disabled={creating || !handle.trim()}
              onClick={() => void createChallenge("direct")}
              className="rounded-xl bg-accent px-3 py-3 text-sm font-semibold text-white transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Challenge
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={() => void createChallenge("quick")}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm font-semibold text-white transition hover:border-accent/60 hover:bg-accent/20"
            >
              Quick match
            </button>
            <Link
              href="/history"
              className="flex items-center justify-center rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm font-semibold text-white transition hover:border-accent/60 hover:bg-accent/20"
            >
              History
            </Link>
          </div>
        </div>

        {/* Leaderboard preview */}
        <div className="rounded-2xl border border-white/10 bg-panel p-5 shadow-glow">
          <div className="mb-3 flex items-center justify-between">
            <div className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Leaderboard</div>
            <Link href="/leaderboard" className="text-xs text-accent2 hover:underline">
              View all
            </Link>
          </div>
          <div className="space-y-1.5">
            {leaders.map((leader, index) => (
              <div
                key={leader.fid}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs font-bold text-slate-500 w-5 shrink-0">
                    {index + 1}
                  </span>
                  <span className="font-semibold text-sm text-white truncate">
                    @{leader.username || `fid${leader.fid}`}
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold text-accent2">{leader.rating}</div>
                  <div className="text-[10px] text-slate-500">
                    {leader.wins}W {leader.losses}L {leader.draws}D
                  </div>
                </div>
              </div>
            ))}
            {leaders.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">No games yet.</div>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
