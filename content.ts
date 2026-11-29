export type VideoStatus = "draft" | "published" | "archived";

export type VideoRecord = {
  id: number;
  ownerOpenId: string;
  title: string;
  description: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  durationSeconds: number;
  tags: string[];
  status: VideoStatus;
  views: number;
  createdAt: string;
  updatedAt: string;
};

const now = new Date().toISOString();

export const demoVideos: VideoRecord[] = [
  {
    id: 1,
    ownerOpenId: "demo-owner",
    title: "Lumière rouge, plan séquence",
    description: "Une capsule de démonstration pour présenter le lecteur et l’esprit éditorial de la plateforme.",
    videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    thumbnailUrl: null,
    durationSeconds: 38,
    tags: ["Plan séquence", "Studio"],
    status: "published",
    views: 1248,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 2,
    ownerOpenId: "demo-owner",
    title: "Après minuit",
    description: "Exemple de fiche vidéo avec une description courte et un ton de magazine nocturne.",
    videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    thumbnailUrl: null,
    durationSeconds: 52,
    tags: ["Nocturne", "Original"],
    status: "published",
    views: 893,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 3,
    ownerOpenId: "demo-owner",
    title: "Collection privée 01",
    description: "Brouillon de démonstration visible dans l’espace propriétaire.",
    videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    thumbnailUrl: null,
    durationSeconds: 64,
    tags: ["Brouillon"],
    status: "draft",
    views: 0,
    createdAt: now,
    updatedAt: now,
  },
];

export const cloneDemoVideos = () => demoVideos.map(video => ({ ...video, tags: [...video.tags] }));
