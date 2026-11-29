import { and, desc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { InsertUser, reports, InsertVideo, users, videos, visits } from "../drizzle/schema";
import { ENV } from "./_core/env";
import type { VideoRecord, VideoStatus } from "./content";

const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sqlText = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sqlText === "string" && /^\s*(select|show)\b/i.test(sqlText);
}

function createDb(uri: string) {
  const pool = mysql.createPool({ uri, connectionLimit: 10, maxIdle: 5, idleTimeout: IDLE_TIMEOUT_MS });
  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    };
    Object.assign(pool, { [method]: runWithRetry });
  }
  return drizzle(pool);
}

let _db: ReturnType<typeof createDb> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = createDb(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;
  for (const field of textFields) {
    if (user[field] !== undefined) {
      values[field] = user[field] ?? null;
      updateSet[field] = user[field] ?? null;
    }
  }
  values.lastSignedIn = user.lastSignedIn ?? new Date();
  updateSet.lastSignedIn = values.lastSignedIn;
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

function toVideoRecord(video: typeof videos.$inferSelect): VideoRecord {
  return {
    id: video.id,
    ownerOpenId: video.ownerOpenId,
    title: video.title,
    description: video.description,
    videoUrl: video.videoUrl,
    thumbnailUrl: video.thumbnailUrl,
    durationSeconds: video.durationSeconds,
    tags: video.tags ? video.tags.split(",").map(tag => tag.trim()).filter(Boolean) : [],
    status: video.status as VideoStatus,
    views: video.views,
    createdAt: video.createdAt.toISOString(),
    updatedAt: video.updatedAt.toISOString(),
  };
}

export async function getPublishedVideosFromDb() {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(videos).where(eq(videos.status, "published")).orderBy(desc(videos.createdAt));
  return result.map(toVideoRecord);
}

export async function getAllVideosFromDb() {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(videos).orderBy(desc(videos.createdAt));
  return result.map(toVideoRecord);
}

export async function createVideoInDb(input: {
  ownerOpenId: string;
  title: string;
  description: string;
  videoUrl: string;
  thumbnailUrl?: string;
  durationSeconds: number;
  tags: string[];
  status: VideoStatus;
}) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.insert(videos).values({
    ownerOpenId: input.ownerOpenId,
    title: input.title,
    description: input.description,
    videoUrl: input.videoUrl,
    thumbnailUrl: input.thumbnailUrl || null,
    durationSeconds: input.durationSeconds,
    tags: input.tags.join(","),
    status: input.status,
  });
  const created = await db.select().from(videos).where(eq(videos.id, Number(result[0].insertId))).limit(1);
  return created[0] ? toVideoRecord(created[0]) : null;
}

export async function updateVideoInDb(id: number, input: Partial<Omit<VideoRecord, "id" | "createdAt" | "updatedAt" | "ownerOpenId" | "views">>) {
  const db = await getDb();
  if (!db) return null;
  await db.update(videos).set({
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.videoUrl !== undefined ? { videoUrl: input.videoUrl } : {}),
    ...(input.thumbnailUrl !== undefined ? { thumbnailUrl: input.thumbnailUrl } : {}),
    ...(input.durationSeconds !== undefined ? { durationSeconds: input.durationSeconds } : {}),
    ...(input.tags !== undefined ? { tags: input.tags.join(",") } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
  }).where(eq(videos.id, id));
  const updated = await db.select().from(videos).where(eq(videos.id, id)).limit(1);
  return updated[0] ? toVideoRecord(updated[0]) : null;
}

export async function deleteVideoInDb(id: number) {
  const db = await getDb();
  if (!db) return false;
  await db.update(videos).set({ status: "archived" }).where(eq(videos.id, id));
  return true;
}

export async function recordVisitInDb(videoId: number | undefined, path: string, visitorKey?: string) {
  const db = await getDb();
  if (!db) return false;
  await db.insert(visits).values({ videoId, path, visitorKey: visitorKey || null });
  if (videoId) await db.update(videos).set({ views: sql`${videos.views} + 1` }).where(eq(videos.id, videoId));
  return true;
}

export async function createReportInDb(videoId: number, reason: string, details: string) {
  const db = await getDb();
  if (!db) return false;
  await db.insert(reports).values({ videoId, reason, details });
  return true;
}

export async function getStatsFromDb() {
  const db = await getDb();
  if (!db) return null;
  const [visitsCount, viewsCount, openReports] = await Promise.all([
    db.select({ total: sql<number>`count(*)` }).from(visits),
    db.select({ total: sql<number>`coalesce(sum(${videos.views}), 0)` }).from(videos),
    db.select({ total: sql<number>`count(*)` }).from(reports).where(eq(reports.status, "open")),
  ]);
  return {
    totalVisits: Number(visitsCount[0]?.total ?? 0),
    totalViews: Number(viewsCount[0]?.total ?? 0),
    openReports: Number(openReports[0]?.total ?? 0),
  };
}

export async function getOpenReportsFromDb() {
  const db = await getDb();
  if (!db) return null;
  return db.select().from(reports).where(eq(reports.status, "open")).orderBy(desc(reports.createdAt));
}

export async function resolveReportInDb(id: number) {
  const db = await getDb();
  if (!db) return false;
  await db.update(reports).set({ status: "resolved" }).where(and(eq(reports.id, id), eq(reports.status, "open")));
  return true;
}
