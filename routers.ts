import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { cloneDemoVideos, demoVideos, type VideoRecord, type VideoStatus } from "./content";
import {
  createReportInDb,
  createVideoInDb,
  deleteVideoInDb,
  getAllVideosFromDb,
  getDb,
  getOpenReportsFromDb,
  getPublishedVideosFromDb,
  getStatsFromDb,
  recordVisitInDb,
  resolveReportInDb,
  updateVideoInDb,
} from "./db";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";

const videoInput = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().min(4).max(2000),
  videoUrl: z.string().url(),
  thumbnailUrl: z.string().url().optional().or(z.literal("")),
  durationSeconds: z.number().int().min(0).max(86400),
  tags: z.array(z.string().trim().min(1).max(40)).max(8),
  status: z.enum(["draft", "published", "archived"]),
});

const memoryVideos = cloneDemoVideos();
let memoryVisits = 157;
let memoryReports = 0;

function memoryStats() {
  return {
    totalVisits: memoryVisits,
    totalViews: memoryVideos.reduce((sum, video) => sum + video.views, 0),
    openReports: memoryReports,
  };
}

function nextMemoryId() {
  return Math.max(...memoryVideos.map(video => video.id), 0) + 1;
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  videos: router({
    list: publicProcedure.query(async () => {
      const dbVideos = await getPublishedVideosFromDb();
      return dbVideos ?? memoryVideos.filter(video => video.status === "published");
    }),
    recordVisit: publicProcedure.input(z.object({ videoId: z.number().int().positive().optional(), path: z.string().max(180) })).mutation(async ({ input, ctx }) => {
      const didPersist = await recordVisitInDb(input.videoId, input.path, ctx.req.headers["user-agent"]?.toString().slice(0, 120));
      if (!didPersist) {
        memoryVisits += 1;
        if (input.videoId) {
          const video = memoryVideos.find(item => item.id === input.videoId);
          if (video) video.views += 1;
        }
      }
      return { success: true } as const;
    }),
    report: publicProcedure.input(z.object({ videoId: z.number().int().positive(), reason: z.string().trim().min(2).max(120), details: z.string().trim().max(1000).default("") })).mutation(async ({ input }) => {
      const didPersist = await createReportInDb(input.videoId, input.reason, input.details);
      if (!didPersist) memoryReports += 1;
      return { success: true } as const;
    }),
  }),

  owner: router({
    list: adminProcedure.query(async () => {
      const dbVideos = await getAllVideosFromDb();
      return dbVideos ?? memoryVideos;
    }),
    stats: adminProcedure.query(async () => (await getStatsFromDb()) ?? memoryStats()),
    reports: adminProcedure.query(async () => {
      const dbReports = await getOpenReportsFromDb();
      return dbReports ?? [];
    }),
    create: adminProcedure.input(videoInput).mutation(async ({ input, ctx }) => {
      const dbVideo = await createVideoInDb({ ...input, ownerOpenId: ctx.user.openId });
      if (dbVideo) return dbVideo;
      const now = new Date().toISOString();
      const created: VideoRecord = { id: nextMemoryId(), ownerOpenId: ctx.user.openId, ...input, thumbnailUrl: input.thumbnailUrl || null, views: 0, createdAt: now, updatedAt: now };
      memoryVideos.unshift(created);
      return created;
    }),
    update: adminProcedure.input(z.object({ id: z.number().int().positive(), data: videoInput.partial() })).mutation(async ({ input }) => {
      const dbVideo = await updateVideoInDb(input.id, input.data);
      if (dbVideo) return dbVideo;
      const index = memoryVideos.findIndex(video => video.id === input.id);
      if (index < 0) throw new TRPCError({ code: "NOT_FOUND", message: "Vidéo introuvable" });
      memoryVideos[index] = { ...memoryVideos[index], ...input.data, thumbnailUrl: input.data.thumbnailUrl ?? memoryVideos[index].thumbnailUrl, updatedAt: new Date().toISOString() };
      return memoryVideos[index];
    }),
    remove: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
      const didPersist = await deleteVideoInDb(input.id);
      if (!didPersist) {
        const video = memoryVideos.find(item => item.id === input.id);
        if (!video) throw new TRPCError({ code: "NOT_FOUND", message: "Vidéo introuvable" });
        video.status = "archived";
      }
      return { success: true } as const;
    }),
    resolveReport: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
      const didPersist = await resolveReportInDb(input.id);
      if (!didPersist && memoryReports > 0) memoryReports -= 1;
      return { success: true } as const;
    }),
  }),
});

export type AppRouter = typeof appRouter;
