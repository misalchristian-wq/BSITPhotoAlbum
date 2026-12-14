import { prisma } from "./prisma";

const DEFAULT_CIRCLES = [
  { slug: "bsit2026", label: "#BSIT2026", isCurated: true, sortOrder: 1 },
  { slug: "sectiona", label: "#SectionA", isCurated: true, sortOrder: 2 },
  { slug: "sectionb", label: "#SectionB", isCurated: true, sortOrder: 3 },
  {
    slug: "thesissurvivors",
    label: "#ThesisSurvivors",
    isCurated: true,
    sortOrder: 4,
  },
  { slug: "canteencrew", label: "#CanteenCrew", isCurated: true, sortOrder: 5 },
  {
    slug: "latenightcoders",
    label: "#LateNightCoders",
    isCurated: true,
    sortOrder: 6,
  },
];

let circlesChecked = false;

/**
 * Automatically seeds default curated BSIT circle hashtags on a fresh
 * cloud database (e.g. first deploy on Vercel + Neon) without manual CLI steps.
 */
export async function ensureDefaultCircles(): Promise<void> {
  if (circlesChecked) return;
  try {
    const count = await prisma.circleTag.count();
    if (count === 0) {
      for (const tag of DEFAULT_CIRCLES) {
        await prisma.circleTag.upsert({
          where: { slug: tag.slug },
          update: {},
          create: tag,
        });
      }
    }
    circlesChecked = true;
  } catch (err) {
    console.error("ensureDefaultCircles warning:", err);
  }
}
