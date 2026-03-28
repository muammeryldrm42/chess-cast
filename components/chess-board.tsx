"use client";

import { cn } from "@/lib/utils";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1];

/* ── SVG piece paths ── */

const PIECE_SVG: Record<string, string> = {
  K: "M22.5 11.63V6M20 8h5M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5M12.5 37c5.5 3.5 14.5 3.5 20 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-2.5-7.5-12-10.5-16-4-3 6 6 10.5 6 10.5v7",
  Q: "M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-3.5-12.5-5 15-5-15L14 25 6.5 13.5 9 26zM9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z",
  R: "M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12zM14 29.5v-13h17v13H14zM14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z",
  B: "M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.46 3-2 3-2zM15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2zM25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z",
  N: "M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3",
  P: "M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03C15.41 27.09 11 31.58 11 39.5H34c0-7.92-4.41-12.41-7.41-13.47A5.993 5.993 0 0 0 29 21c0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z",
};

function PieceSvg({ piece }: { piece: string }) {
  const type = piece.toUpperCase();
  const isWhite = piece === piece.toUpperCase();
  const path = PIECE_SVG[type];
  if (!path) return null;

  return (
    <svg
      viewBox="0 0 45 45"
      className="pointer-events-none select-none w-[80%] h-[80%]"
    >
      <g
        fill={isWhite ? "#fff" : "#1a1a2e"}
        stroke={isWhite ? "#333" : "#eeeed2"}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={path} />
      </g>
    </svg>
  );
}

/* ── Promotion picker ── */

export function PromotionPicker({
  color,
  onSelect,
  onCancel,
}: {
  color: "w" | "b";
  onSelect: (piece: "q" | "r" | "b" | "n") => void;
  onCancel: () => void;
}) {
  const pieces: Array<"q" | "r" | "b" | "n"> = ["q", "r", "b", "n"];
  const labels = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onCancel}>
      <div
        className="rounded-2xl border border-white/20 bg-panel p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 text-center text-xs uppercase tracking-widest text-slate-400">
          Promote to
        </div>
        <div className="flex gap-3">
          {pieces.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onSelect(p)}
              className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-3 transition hover:border-accent/60 hover:bg-accent/20"
            >
              <svg viewBox="0 0 45 45" className="w-10 h-10">
                <g
                  fill={color === "w" ? "#fff" : "#1a1a2e"}
                  stroke={color === "w" ? "#333" : "#eeeed2"}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d={PIECE_SVG[p.toUpperCase()]} />
                </g>
              </svg>
              <span className="text-[10px] text-slate-400">{labels[p]}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Board ── */

export function ChessBoard({
  fen,
  orientation = "white",
  selectable = false,
  selectedSquare,
  moveHints = [],
  lastMove = [],
  inCheck,
  onSquareClick,
}: {
  fen: string;
  orientation?: "white" | "black";
  selectable?: boolean;
  selectedSquare?: string | null;
  moveHints?: string[];
  lastMove?: string[];
  inCheck?: string | null;
  onSquareClick?: (square: string) => void;
}) {
  const board = parseFenBoard(fen);
  const visualFiles = orientation === "white" ? FILES : [...FILES].reverse();
  const visualRanks = orientation === "white" ? RANKS : [...RANKS].reverse();

  return (
    <div className="w-full max-w-[min(100vw-2rem,560px)] mx-auto">
      <div className="grid grid-cols-8 overflow-hidden rounded-lg border border-white/10 shadow-glow aspect-square">
        {visualRanks.flatMap((rank, rankIdx) =>
          visualFiles.map((file, fileIdx) => {
            const square = `${file}${rank}`;
            const piece = board[8 - rank][FILES.indexOf(file)];
            const dark = (fileIdx + rank) % 2 === 0;
            const isSelected = square === selectedSquare;
            const isHint = moveHints.includes(square);
            const isLastMove = lastMove.includes(square);
            const isInCheck = square === inCheck;

            const showFileLabel = rankIdx === 7;
            const showRankLabel = fileIdx === 0;

            return (
              <button
                key={square}
                type="button"
                onClick={() => onSquareClick?.(square)}
                className={cn(
                  "relative aspect-square flex items-center justify-center touch-manipulation",
                  dark ? "bg-[#779952]" : "bg-[#edeed1]",
                  selectable && "cursor-pointer",
                  isSelected && "!bg-[#f6f669]",
                  isLastMove && !isSelected && "!bg-[#cdd16a]",
                  isInCheck && "!bg-red-500/70"
                )}
              >
                {piece ? <PieceSvg piece={piece} /> : null}

                {isHint && !piece ? (
                  <span className="absolute h-[26%] w-[26%] rounded-full bg-black/20" />
                ) : null}
                {isHint && piece ? (
                  <span className="absolute inset-[3px] rounded-full ring-[6px] ring-inset ring-black/20" />
                ) : null}

                {showRankLabel ? (
                  <span className={cn(
                    "absolute top-[2px] left-[3px] text-[9px] font-bold leading-none",
                    dark ? "text-[#edeed1]" : "text-[#779952]"
                  )}>
                    {rank}
                  </span>
                ) : null}
                {showFileLabel ? (
                  <span className={cn(
                    "absolute bottom-[1px] right-[3px] text-[9px] font-bold leading-none",
                    dark ? "text-[#edeed1]" : "text-[#779952]"
                  )}>
                    {file}
                  </span>
                ) : null}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

function parseFenBoard(fen: string) {
  const [placement] = fen.split(" ");
  return placement.split("/").map((row) => {
    const squares: string[] = [];
    for (const char of row) {
      const empty = Number(char);
      if (Number.isInteger(empty) && empty > 0) {
        for (let i = 0; i < empty; i++) squares.push("");
      } else {
        squares.push(char);
      }
    }
    return squares;
  });
}
