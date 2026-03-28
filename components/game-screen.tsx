"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import { ChessBoard, PromotionPicker } from "@/components/chess-board";
import { useMiniApp } from "@/components/miniapp-provider";
import { formatClock, groupMovesPaired } from "@/lib/utils";

type GamePayload = {
  game: {
    id: string;
    white_fid: number;
    black_fid: number;
    white_time_ms_live: number;
    black_time_ms_live: number;
    white_time_ms: number;
    black_time_ms: number;
    status: string;
    result: string;
    termination: string | null;
    fen: string;
    pgn: string;
    turn: "w" | "b";
    time_control: string;
    white_draw_offer?: boolean;
    black_draw_offer?: boolean;
    server_time?: number;
    last_move_at?: string;
    rematch_requested_by?: number | null;
  };
  players: {
    white: { fid: number; username?: string | null; pfp_url?: string | null };
    black: { fid: number; username?: string | null; pfp_url?: string | null };
  };
  moves: Array<{ ply: number; san: string; uci: string; moved_by_fid: number }>;
  viewerFid?: number;
};

export function GameScreen({ gameId, spectator = false }: { gameId: string; spectator?: boolean }) {
  const { authFetch, user, composeCast } = useMiniApp();

  const [payload, setPayload] = useState<GamePayload | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [moveHints, setMoveHints] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  // Promotion state
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
  } | null>(null);

  // Client-side clocks
  const [whiteClock, setWhiteClock] = useState(0);
  const [blackClock, setBlackClock] = useState(0);
  const clockRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Polling ──
  const fetchGame = useCallback(async () => {
    const res = await authFetch(`/api/games/${gameId}`);
    if (res.ok) {
      const data: GamePayload = await res.json();
      setPayload(data);
      setWhiteClock(data.game.white_time_ms_live);
      setBlackClock(data.game.black_time_ms_live);
    }
  }, [authFetch, gameId]);

  useEffect(() => {
    void fetchGame();
    const timer = setInterval(fetchGame, 2000);
    return () => clearInterval(timer);
  }, [fetchGame]);

  // ── Client-side clock tick (100ms for smooth countdown) ──
  useEffect(() => {
    if (clockRef.current) clearInterval(clockRef.current);

    if (!payload || payload.game.status !== "active") return;

    clockRef.current = setInterval(() => {
      const turn = payload.game.turn;
      if (turn === "w") {
        setWhiteClock((prev) => Math.max(0, prev - 100));
      } else {
        setBlackClock((prev) => Math.max(0, prev - 100));
      }
    }, 100);

    return () => {
      if (clockRef.current) clearInterval(clockRef.current);
    };
  }, [payload?.game.turn, payload?.game.status, payload?.game.last_move_at]);

  // ── Derived state ──
  const orientation = useMemo(() => {
    if (!payload || !user.fid) return "white" as const;
    return payload.game.black_fid === user.fid ? ("black" as const) : ("white" as const);
  }, [payload, user.fid]);

  const lastMoveSquares = useMemo(() => {
    const last = payload?.moves?.[payload.moves.length - 1]?.uci;
    if (!last) return [];
    return [last.slice(0, 2), last.slice(2, 4)];
  }, [payload?.moves]);

  const chess = useMemo(() => {
    if (!payload) return null;
    return new Chess(payload.game.fen);
  }, [payload?.game.fen]);

  const inCheckSquare = useMemo(() => {
    if (!chess || !chess.inCheck()) return null;
    // Find king position of the side in check
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = board[r][c];
        if (sq?.type === "k" && sq.color === turn) {
          const file = "abcdefgh"[c];
          const rank = 8 - r;
          return `${file}${rank}`;
        }
      }
    }
    return null;
  }, [chess]);

  const myTurn =
    !spectator &&
    Boolean(user.fid) &&
    payload?.game.status === "active" &&
    ((payload.game.turn === "w" && payload.game.white_fid === user.fid) ||
      (payload.game.turn === "b" && payload.game.black_fid === user.fid));

  const viewerColor = useMemo(() => {
    if (!payload || !user.fid) return null;
    if (payload.game.white_fid === user.fid) return "w";
    if (payload.game.black_fid === user.fid) return "b";
    return null;
  }, [payload, user.fid]);

  // ── Move handling ──
  async function handleSquareClick(square: string) {
    if (!payload || !chess || spectator || !myTurn || busy) return;

    if (!selectedSquare) {
      const piece = chess.get(square as any);
      if (!piece || piece.color !== viewerColor) return;

      const moves = chess.moves({ square: square as any, verbose: true });
      if (moves.length === 0) return;

      setSelectedSquare(square);
      setMoveHints(moves.map((m) => m.to));
      return;
    }

    if (selectedSquare === square) {
      setSelectedSquare(null);
      setMoveHints([]);
      return;
    }

    // Check if clicking another own piece → re-select
    const clickedPiece = chess.get(square as any);
    if (clickedPiece && clickedPiece.color === viewerColor) {
      const moves = chess.moves({ square: square as any, verbose: true });
      setSelectedSquare(square);
      setMoveHints(moves.map((m) => m.to));
      return;
    }

    // Check if this is a promotion move
    const possibleMoves = chess.moves({ square: selectedSquare as any, verbose: true });
    const targetMove = possibleMoves.find((m) => m.to === square);
    if (!targetMove) {
      setSelectedSquare(null);
      setMoveHints([]);
      return;
    }

    if (targetMove.flags.includes("p")) {
      // Pawn promotion → show picker
      setPendingPromotion({ from: selectedSquare, to: square });
      return;
    }

    await sendMove({ from: selectedSquare, to: square });
  }

  async function handlePromotion(piece: "q" | "r" | "b" | "n") {
    if (!pendingPromotion) return;
    await sendMove({ ...pendingPromotion, promotion: piece });
    setPendingPromotion(null);
  }

  async function sendMove(move: { from: string; to: string; promotion?: string }) {
    setBusy(true);
    setMessage("");

    const res = await authFetch(`/api/games/${gameId}/move`, {
      method: "POST",
      body: JSON.stringify(move),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: "Move failed." }));
      setMessage(data.error ?? "Move failed.");
    } else {
      // Use the response data directly instead of double-fetching
      const data = await res.json().catch(() => null);
      if (data?.game) {
        // Refresh full payload for moves list
        await fetchGame();
      }
    }

    setSelectedSquare(null);
    setMoveHints([]);
    setBusy(false);
  }

  async function perform(path: string) {
    setBusy(true);
    setMessage("");

    const res = await authFetch(path, { method: "POST" });
    const body = await res.json().catch(() => ({}));

    if (!res.ok) {
      setMessage(body.error ?? "Action failed.");
    } else if (body.gameId) {
      window.location.href = `/game/${body.gameId}`;
      return;
    }

    await fetchGame();
    setBusy(false);
  }

  // ── Loading ──
  if (!payload) {
    return (
      <div className="rounded-2xl border border-white/10 bg-panel p-6 text-sm text-slate-300 animate-pulse">
        Loading game...
      </div>
    );
  }

  const top = orientation === "white" ? payload.players.black : payload.players.white;
  const bottom = orientation === "white" ? payload.players.white : payload.players.black;
  const topClock = orientation === "white" ? blackClock : whiteClock;
  const bottomClock = orientation === "white" ? whiteClock : blackClock;
  const topTurn = payload.game.turn === (orientation === "white" ? "b" : "w");
  const bottomTurn = payload.game.turn === (orientation === "white" ? "w" : "b");

  const incomingDrawOffer =
    (user.fid === payload.game.white_fid && payload.game.black_draw_offer) ||
    (user.fid === payload.game.black_fid && payload.game.white_draw_offer);

  const movePairs = groupMovesPaired(payload.moves);
  const isFinished = payload.game.status === "finished";

  return (
    <div className="space-y-3">
      {/* Promotion modal */}
      {pendingPromotion && viewerColor ? (
        <PromotionPicker
          color={viewerColor}
          onSelect={handlePromotion}
          onCancel={() => {
            setPendingPromotion(null);
            setSelectedSquare(null);
            setMoveHints([]);
          }}
        />
      ) : null}

      {/* Top player */}
      <PlayerStrip
        username={top.username}
        fid={top.fid}
        clockMs={topClock}
        active={payload.game.status === "active" && topTurn}
        isFinished={isFinished}
      />

      {/* Board */}
      <ChessBoard
        fen={payload.game.fen}
        orientation={orientation}
        selectable={!spectator && payload.game.status === "active"}
        selectedSquare={selectedSquare}
        moveHints={moveHints}
        lastMove={lastMoveSquares}
        inCheck={inCheckSquare}
        onSquareClick={handleSquareClick}
      />

      {/* Bottom player */}
      <PlayerStrip
        username={bottom.username}
        fid={bottom.fid}
        clockMs={bottomClock}
        active={payload.game.status === "active" && bottomTurn}
        isFinished={isFinished}
      />

      {/* Game info panel */}
      <div className="rounded-2xl border border-white/10 bg-panel p-4 space-y-3">
        {/* Status badges */}
        <div className="flex flex-wrap gap-2 text-xs text-slate-300">
          <Badge>{payload.game.time_control}</Badge>
          <Badge>{payload.game.status}</Badge>
          {payload.game.termination ? <Badge>{payload.game.termination}</Badge> : null}
          {payload.game.result !== "*" ? (
            <Badge className="bg-accent/20 text-accent2">{payload.game.result}</Badge>
          ) : null}
        </div>

        {/* Messages */}
        {message ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">
            {message}
          </div>
        ) : null}

        {incomingDrawOffer ? (
          <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/10 px-4 py-2.5 text-sm text-yellow-200">
            Your opponent offers a draw.
          </div>
        ) : null}

        {/* Actions */}
        {!spectator ? (
          <div className="flex flex-wrap gap-2 text-sm">
            {!isFinished ? (
              <>
                <ActionButton
                  disabled={busy}
                  onClick={() => perform(`/api/games/${gameId}/draw/offer`)}
                >
                  Draw
                </ActionButton>
                {incomingDrawOffer ? (
                  <ActionButton
                    disabled={busy}
                    accent
                    onClick={() => perform(`/api/games/${gameId}/draw/accept`)}
                  >
                    Accept draw
                  </ActionButton>
                ) : null}
                <ActionButton
                  disabled={busy}
                  danger
                  onClick={() => perform(`/api/games/${gameId}/resign`)}
                >
                  Resign
                </ActionButton>
              </>
            ) : (
              <ActionButton
                disabled={busy}
                onClick={() => perform(`/api/games/${gameId}/rematch`)}
              >
                {payload.game.rematch_requested_by
                  ? Number(payload.game.rematch_requested_by) === user.fid
                    ? "Rematch sent"
                    : "Accept rematch"
                  : "Rematch"}
              </ActionButton>
            )}
            <ActionButton
              disabled={busy}
              onClick={() =>
                composeCast(
                  `${isFinished ? `Result: ${payload.game.result}` : "Live game"} on ChessCast`,
                  [`${window.location.origin}/game/${gameId}`]
                )
              }
            >
              Share
            </ActionButton>
          </div>
        ) : null}

        {/* Move list */}
        <div className="rounded-xl border border-white/5 bg-panel2 p-3">
          <div className="mb-2 text-[10px] uppercase tracking-[0.2em] text-slate-500">
            Moves
          </div>
          <div className="max-h-40 overflow-y-auto scrollbar-thin">
            {movePairs.length === 0 ? (
              <span className="text-xs text-slate-500">No moves yet.</span>
            ) : (
              <div className="space-y-0.5 font-mono text-xs">
                {movePairs.map(([white, black], i) => (
                  <div key={i} className="flex">
                    <span className="w-7 shrink-0 text-slate-500">{i + 1}.</span>
                    <span className="w-16 text-slate-200">{white}</span>
                    <span className="w-16 text-slate-200">{black ?? ""}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Sub-components ── */

function PlayerStrip({
  username,
  fid,
  clockMs,
  active,
  isFinished,
}: {
  username?: string | null;
  fid: number;
  clockMs: number;
  active?: boolean;
  isFinished?: boolean;
}) {
  const low = clockMs < 30_000 && !isFinished;

  return (
    <div
      className={`flex items-center justify-between rounded-xl border px-4 py-2.5 ${
        active ? "border-accent/50 bg-accent/10" : "border-white/10 bg-panel"
      }`}
    >
      <div className="flex flex-col min-w-0">
        <span className="text-sm font-semibold text-white truncate">
          {username ? `@${username}` : `fid:${fid}`}
        </span>
      </div>
      <div
        className={`font-mono text-lg tabular-nums ${
          active ? "text-accent2" : low ? "text-red-400" : "text-slate-300"
        }`}
      >
        {formatClock(clockMs)}
      </div>
    </div>
  );
}

function Badge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`rounded-full bg-white/5 px-2.5 py-0.5 ${className ?? ""}`}>
      {children}
    </span>
  );
}

function ActionButton({
  children,
  disabled,
  onClick,
  accent,
  danger,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  onClick: () => void | Promise<void>;
  accent?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => void onClick()}
      className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition
        disabled:cursor-not-allowed disabled:opacity-40
        ${
          accent
            ? "border-accent/40 bg-accent/20 text-white hover:bg-accent/30"
            : danger
              ? "border-red-500/30 bg-red-500/10 text-red-200 hover:bg-red-500/20"
              : "border-white/10 bg-white/5 text-slate-200 hover:border-white/20 hover:bg-white/10"
        }`}
    >
      {children}
    </button>
  );
}
