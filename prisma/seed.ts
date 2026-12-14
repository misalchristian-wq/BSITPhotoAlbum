import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const curatedTags = [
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

  for (const t of curatedTags) {
    await prisma.circleTag.upsert({
      where: { slug: t.slug },
      update: { label: t.label, isCurated: t.isCurated, sortOrder: t.sortOrder },
      create: t,
    });
  }

  console.log("Seeded BSIT Friends curated circle hashtags!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
