import { PrismaClient, UserRole, VouchSource, ProviderVerificationStatus, DataSource } from "@prisma/client";
import {
  SEED_CATEGORIES,
  SEED_PROVIDERS,
  SEED_DEMO_CUSTOMER,
  SEED_DEMO_CONVERSATION_MESSAGES,
} from "./seed-data";

const prisma = new PrismaClient();

async function main() {
  console.log("→ Seeding categories");
  const categoryRecords = new Map<string, string>();
  for (const c of SEED_CATEGORIES) {
    const row = await prisma.category.upsert({
      where: { slug: c.slug },
      create: c,
      update: c,
    });
    categoryRecords.set(c.slug, row.id);
  }

  console.log("→ Seeding providers");
  const providerUserIds: string[] = [];
  for (const p of SEED_PROVIDERS) {
    const user = await prisma.user.upsert({
      where: { email: p.email },
      update: {},
      create: {
        email: p.email,
        emailVerified: true,
        name: p.displayName,
        displayName: p.displayNameJa,
        preferredLanguage: "ja",
        source: DataSource.SEED,
        roles: {
          create: [{ role: UserRole.PROVIDER }],
        },
      },
    });
    providerUserIds.push(user.id);

    const provider = await prisma.provider.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        displayName: p.displayName,
        displayNameJa: p.displayNameJa,
        originCountry: p.originCountry,
        bio: p.bio,
        hourlyRate: p.hourlyRate,
        verificationStatus: ProviderVerificationStatus.VERIFIED,
        responseTimeAvgMin: p.responseTimeAvgMin,
        completedJobsCount: p.completedJobsCount,
        source: DataSource.SEED,
      },
    });

    const categoryId = categoryRecords.get(p.categorySlug)!;
    await prisma.providerSkill.deleteMany({ where: { providerId: provider.id } });
    for (const skill of p.skillsJa) {
      await prisma.providerSkill.create({
        data: { providerId: provider.id, categoryId, skillLabelJa: skill },
      });
    }

    await prisma.providerLanguage.deleteMany({ where: { providerId: provider.id } });
    for (const language of p.languages) {
      await prisma.providerLanguage.create({
        data: { providerId: provider.id, language },
      });
    }

    await prisma.serviceArea.deleteMany({ where: { providerId: provider.id } });
    for (const area of p.area) {
      await prisma.serviceArea.create({
        data: { providerId: provider.id, prefecture: area.prefecture, city: area.city },
      });
    }

    // Vouches: each named neighbor becomes a SEED user with a single LEGACY_SEED vouch.
    // Real production vouches will use VouchSource.BOOKING (weighted higher).
    for (const name of p.vouchNames) {
      const voucherEmail = `seed-vouch+${name}-${provider.id}@kinjo.demo`;
      const voucher = await prisma.user.upsert({
        where: { email: voucherEmail },
        update: {},
        create: {
          email: voucherEmail,
          emailVerified: true,
          displayName: name,
          source: DataSource.SEED,
          roles: { create: [{ role: UserRole.CUSTOMER }] },
        },
      });
      await prisma.vouch.upsert({
        where: {
          providerId_voucherUserId: {
            providerId: provider.id,
            voucherUserId: voucher.id,
          },
        },
        update: {},
        create: {
          providerId: provider.id,
          voucherUserId: voucher.id,
          source: VouchSource.LEGACY_SEED,
          weight: 1,
        },
      });
    }
  }

  console.log("→ Seeding demo customer + demo conversation");
  const demoCustomer = await prisma.user.upsert({
    where: { email: SEED_DEMO_CUSTOMER.email },
    update: {},
    create: {
      email: SEED_DEMO_CUSTOMER.email,
      emailVerified: true,
      displayName: SEED_DEMO_CUSTOMER.displayName,
      preferredLanguage: SEED_DEMO_CUSTOMER.preferredLanguage,
      source: DataSource.SEED,
      roles: { create: [{ role: UserRole.CUSTOMER }] },
    },
  });

  // First seeded provider hosts the demo conversation.
  const firstProvider = await prisma.provider.findFirst({
    where: { source: DataSource.SEED },
    orderBy: { createdAt: "asc" },
  });
  if (!firstProvider) throw new Error("No seeded provider found");

  const existingConv = await prisma.conversation.findFirst({
    where: { customerId: demoCustomer.id, providerId: firstProvider.id },
  });
  const conversation =
    existingConv ??
    (await prisma.conversation.create({
      data: { customerId: demoCustomer.id, providerId: firstProvider.id },
    }));

  // Reset messages so re-running seed is idempotent.
  await prisma.message.deleteMany({ where: { conversationId: conversation.id } });

  for (const m of SEED_DEMO_CONVERSATION_MESSAGES) {
    const senderId = m.senderRole === "customer" ? demoCustomer.id : firstProvider.userId;
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId,
        body: m.body,
        sourceLanguage: m.sourceLanguage,
      },
    });
  }

  console.log("✓ Seed complete");
  console.log(`  Demo customer:  ${SEED_DEMO_CUSTOMER.email}`);
  console.log(`  Demo conversation id:  ${conversation.id}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
