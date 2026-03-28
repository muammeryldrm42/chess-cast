import postgres from "postgres";
import { requireDatabaseUrl } from "@/lib/env";

declare global {
  var __chesscast_sql: ReturnType<typeof postgres> | undefined;
  var __chesscast_ready: boolean | undefined;
}

function getSqlClient() {
  if (!globalThis.__chesscast_sql) {
    globalThis.__chesscast_sql = postgres(requireDatabaseUrl(), {
      prepare: false,
      max: 3,
      idle_timeout: 20,
    });
  }
  return globalThis.__chesscast_sql;
}

// Tagged template literal function that lazily creates the client
type SqlTagged = ReturnType<typeof postgres>;
export const sql: SqlTagged = new Proxy((() => {}) as any, {
  get(_target, prop) {
    const client = getSqlClient();
    const val = (client as any)[prop];
    return typeof val === "function" ? val.bind(client) : val;
  },
  apply(_target, _thisArg, args) {
    const client = getSqlClient();
    return (client as any)(...args);
  },
});

export async function ensureDb() {
  if (globalThis.__chesscast_ready) return;

  const db = getSqlClient();

  await db`
    create table if not exists _migrations (
      version integer primary key,
      applied_at timestamptz not null default now()
    )
  `;

  const [latest] = await db`
    select coalesce(max(version), 0) as v from _migrations
  `;
  const currentVersion = Number(latest.v);

  const migrations: Array<(tx: any) => Promise<void>> = [
    // v1: core tables
    async (tx) => {
      await tx`
        create table if not exists users (
          fid bigint primary key,
          username text,
          display_name text,
          pfp_url text,
          rating integer not null default 1200,
          wins integer not null default 0,
          losses integer not null default 0,
          draws integer not null default 0,
          created_at timestamptz not null default now(),
          updated_at timestamptz not null default now()
        )
      `;
      await tx`
        create table if not exists challenges (
          id text primary key,
          kind text not null default 'direct',
          creator_fid bigint not null,
          target_fid bigint,
          target_handle text,
          color_pref text not null default 'random',
          time_control text not null default '5+0',
          status text not null default 'pending',
          game_id text,
          created_at timestamptz not null default now(),
          expires_at timestamptz not null default now() + interval '1 day'
        )
      `;
      await tx`
        create table if not exists games (
          id text primary key,
          challenge_id text,
          white_fid bigint not null,
          black_fid bigint not null,
          status text not null default 'active',
          result text not null default '*',
          termination text,
          fen text not null,
          pgn text not null default '',
          turn text not null default 'w',
          time_control text not null default '5+0',
          white_time_ms bigint not null,
          black_time_ms bigint not null,
          last_move_at timestamptz not null default now(),
          started_at timestamptz not null default now(),
          finished_at timestamptz,
          white_draw_offer boolean not null default false,
          black_draw_offer boolean not null default false,
          rematch_requested_by bigint
        )
      `;
      await tx`
        create table if not exists game_moves (
          id bigserial primary key,
          game_id text not null,
          ply integer not null,
          san text not null,
          uci text not null,
          fen_after text not null,
          moved_by_fid bigint not null,
          created_at timestamptz not null default now()
        )
      `;
      await tx`
        create table if not exists notification_tokens (
          id bigserial primary key,
          fid bigint not null,
          notification_url text not null,
          notification_token text not null unique,
          client_fid bigint,
          enabled boolean not null default true,
          created_at timestamptz not null default now(),
          updated_at timestamptz not null default now()
        )
      `;
      await tx`create index if not exists idx_challenges_status on challenges(status)`;
      await tx`create index if not exists idx_games_status on games(status)`;
      await tx`create index if not exists idx_games_white on games(white_fid)`;
      await tx`create index if not exists idx_games_black on games(black_fid)`;
      await tx`create index if not exists idx_moves_game on game_moves(game_id, ply)`;
      await tx`create index if not exists idx_notifications_fid on notification_tokens(fid, enabled)`;
    },
  ];

  for (let i = currentVersion; i < migrations.length; i++) {
    await db.begin(async (tx: any) => {
      await migrations[i](tx);
      await tx`insert into _migrations (version) values (${i + 1})`;
    });
  }

  globalThis.__chesscast_ready = true;
}
