import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { addMonths, addDays, setDate, startOfMonth } from "date-fns";
import { DEFAULT_CATEGORIES } from "../src/lib/constants";

const prisma = new PrismaClient();

// Deterministic PRNG so the seed data is reproducible.
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(42);
const rand = (min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;

const USD = "USD";

async function main() {
  console.log("Seeding database...");

  // ---------- Demo user ----------
  const demoEmail = "demo@flowfinance.app";
  const hashed = await bcrypt.hash("demo1234", 10);

  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      name: "Alex Morgan",
      email: demoEmail,
      hashedPassword: hashed,
      currency: USD,
      onboarded: true,
    },
  });

  // ---------- Categories (system defaults) ----------
  const categoryMap = new Map<string, { id: string; type: string }>();
  for (const c of DEFAULT_CATEGORIES) {
    const existing = await prisma.category.findFirst({
      where: { userId: null, name: c.name },
    });
    const cat =
      existing ??
      (await prisma.category.create({
        data: { userId: null, name: c.name, type: c.type, icon: c.icon, colorHex: c.colorHex },
      }));
    categoryMap.set(c.name, { id: cat.id, type: cat.type });
  }

  // A couple of user-specific custom categories
  const custom1 = await prisma.category.upsert({
    where: { id: `cat-pet_${user.id}` },
    update: {},
    create: {
      userId: user.id,
      name: "Pet Care",
      type: "EXPENSE",
      icon: "paw-print",
      colorHex: "#8d6e63",
    },
  });
  const custom2 = await prisma.category.upsert({
    where: { id: `cat-hobby_${user.id}` },
    update: {},
    create: {
      userId: user.id,
      name: "Hobbies",
      type: "EXPENSE",
      icon: "palette",
      colorHex: "#7c3aed",
    },
  });
  categoryMap.set("Pet Care", { id: custom1.id, type: "EXPENSE" });
  categoryMap.set("Hobbies", { id: custom2.id, type: "EXPENSE" });

  // ---------- Accounts ----------
  await prisma.transaction.deleteMany({ where: { userId: user.id } });
  await prisma.account.deleteMany({ where: { userId: user.id } });
  await prisma.budget.deleteMany({ where: { userId: user.id } });
  await prisma.savingsGoal.deleteMany({ where: { userId: user.id } });
  await prisma.recurringTransaction.deleteMany({ where: { userId: user.id } });
  await prisma.exchangeRate.deleteMany({ where: { userId: user.id } });

  const checking = await prisma.account.create({
    data: {
      userId: user.id,
      name: "Main Checking",
      type: "BANK",
      currency: USD,
      openingBalance: 250000,
    },
  });
  const creditCard = await prisma.account.create({
    data: {
      userId: user.id,
      name: "Visa Credit",
      type: "CARD",
      currency: USD,
      openingBalance: 0,
    },
  });
  const savings = await prisma.account.create({
    data: {
      userId: user.id,
      name: "High-Yield Savings",
      type: "INVESTMENT",
      currency: USD,
      openingBalance: 120000,
    },
  });
  const cash = await prisma.account.create({
    data: {
      userId: user.id,
      name: "Cash Wallet",
      type: "WALLET",
      currency: USD,
      openingBalance: 40000,
    },
  });
  const travelCard = await prisma.account.create({
    data: {
      userId: user.id,
      name: "Euro Travel Card",
      type: "CARD",
      currency: "EUR",
      openingBalance: 20000,
    },
  });

  // ---------- Exchange rates (base USD) ----------
  const baseRates: Record<string, number> = {
    EUR: 0.92,
    GBP: 0.79,
    JPY: 153.4,
    INR: 83.5,
    AUD: 1.52,
    CAD: 1.36,
    CHF: 0.87,
    CNY: 7.23,
    SEK: 10.5,
    SGD: 1.34,
    KRW: 1360,
    BRL: 5.3,
  };
  for (const [code, rate] of Object.entries(baseRates)) {
    await prisma.exchangeRate.upsert({
      where: {
        userId_baseCurrency_targetCurrency: {
          userId: user.id,
          baseCurrency: USD,
          targetCurrency: code,
        },
      },
      update: { rate },
      create: { userId: user.id, baseCurrency: USD, targetCurrency: code, rate },
    });
  }

  // ---------- Transactions over the last 6 months ----------
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const tx = async (accountId: string, opts: {
    type: "INCOME" | "EXPENSE";
    categoryName: string;
    amount: number;
    date: Date;
    note?: string;
    currency?: string;
    isRecurring?: boolean;
    recurrenceRule?: string;
  }) => {
    const cat = categoryMap.get(opts.categoryName);
    await prisma.transaction.create({
      data: {
        userId: user.id,
        accountId,
        categoryId: cat?.id ?? null,
        type: opts.type,
        amount: opts.amount,
        currency: opts.currency ?? USD,
        date: opts.date,
        note: opts.note,
        isRecurring: opts.isRecurring ?? false,
        recurrenceRule: opts.recurrenceRule,
      },
    });
  };

  const g = (d: Date, hour = 12, min = 0) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, min);

  for (let i = 5; i >= 0; i--) {
    const monthStart = startOfMonth(addMonths(today, -i));
    const month = monthStart.getMonth();
    const year = monthStart.getFullYear();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const inPast = (day: number) => new Date(year, month, day).getTime() <= today.getTime();

    // Salary on the 1st
    if (inPast(1)) {
      await tx(checking.id, {
        type: "INCOME",
        categoryName: "Salary",
        amount: 320000,
        date: g(new Date(year, month, 1, 9, 0)),
        note: "Monthly salary",
        isRecurring: true,
        recurrenceRule: "MONTHLY",
      });
    }

    // Freelance income every other month
    if ((month + i) % 2 === 0 && inPast(8)) {
      await tx(checking.id, {
        type: "INCOME",
        categoryName: "Freelance",
        amount: rand(45000, 150000),
        date: g(new Date(year, month, rand(8, 20), 14, 0)),
        note: "Freelance project",
      });
    }

    // Rent on the 1st
    if (inPast(1)) {
      await tx(checking.id, {
        type: "EXPENSE",
        categoryName: "Housing & Rent",
        amount: 150000,
        date: g(new Date(year, month, 1, 8, 0)),
        note: "Apartment rent",
        isRecurring: true,
        recurrenceRule: "MONTHLY",
      });
    }

    // Subscriptions
    await tx(checking.id, {
      type: "EXPENSE",
      categoryName: "Subscriptions",
      amount: 1599,
      date: g(new Date(year, month, Math.min(5, daysInMonth), 6, 0)),
      note: "Netflix",
      isRecurring: true,
      recurrenceRule: "MONTHLY",
    });
    await tx(checking.id, {
      type: "EXPENSE",
      categoryName: "Subscriptions",
      amount: 1199,
      date: g(new Date(year, month, Math.min(8, daysInMonth), 6, 0)),
      note: "Spotify",
      isRecurring: true,
      recurrenceRule: "MONTHLY",
    });
    await tx(checking.id, {
      type: "EXPENSE",
      categoryName: "Subscriptions",
      amount: 2999,
      date: g(new Date(year, month, Math.min(10, daysInMonth), 7, 0)),
      note: "Gym membership",
      isRecurring: true,
      recurrenceRule: "MONTHLY",
    });

    // Utilities
    await tx(checking.id, {
      type: "EXPENSE",
      categoryName: "Utilities",
      amount: rand(9000, 16000),
      date: g(new Date(year, month, Math.min(12, daysInMonth), 10, 0)),
      note: "Electricity + internet",
    });

    // Insurance on the 25th
    await tx(checking.id, {
      type: "EXPENSE",
      categoryName: "Insurance",
      amount: 12000,
      date: g(new Date(year, month, Math.min(25, daysInMonth), 11, 0)),
      note: "Health insurance",
    });

    // Groceries ~ every week
    for (let w = 1; w <= 5; w++) {
      const day = 2 + (w - 1) * 6;
      if (day <= daysInMonth && inPast(day)) {
        await tx(rand(0, 3) === 0 ? creditCard.id : checking.id, {
          type: "EXPENSE",
          categoryName: "Groceries",
          amount: rand(7000, 15000),
          date: g(new Date(year, month, day, rand(17, 20), rand(0, 59))),
          note: "Weekly groceries",
        });
      }
    }

    // Dining out
    const diningCount = rand(3, 6);
    for (let d = 0; d < diningCount; d++) {
      const day = rand(2, daysInMonth);
      if (!inPast(day)) continue;
      await tx(rand(0, 2) === 0 ? creditCard.id : checking.id, {
        type: "EXPENSE",
        categoryName: "Dining Out",
        amount: rand(1800, 8500),
        date: g(new Date(year, month, day, rand(18, 22), rand(0, 59))),
        note: "Restaurant",
      });
    }

    // Transport
    const transportCount = rand(4, 8);
    for (let d = 0; d < transportCount; d++) {
      const day = rand(2, daysInMonth);
      if (!inPast(day)) continue;
      await tx(cash.id, {
        type: "EXPENSE",
        categoryName: "Transport",
        amount: rand(1200, 6500),
        date: g(new Date(year, month, day, rand(8, 20), rand(0, 59))),
        note: "Metro / fuel",
      });
    }

    // Shopping
    const shoppingCount = rand(1, 3);
    for (let d = 0; d < shoppingCount; d++) {
      const day = rand(3, daysInMonth);
      if (!inPast(day)) continue;
      await tx(creditCard.id, {
        type: "EXPENSE",
        categoryName: "Shopping",
        amount: rand(3000, 22000),
        date: g(new Date(year, month, day, rand(12, 20), rand(0, 59))),
        note: "Shopping",
      });
    }

    // Entertainment
    const entCount = rand(1, 2);
    for (let d = 0; d < entCount; d++) {
      const day = rand(4, daysInMonth);
      if (!inPast(day)) continue;
      await tx(checking.id, {
        type: "EXPENSE",
        categoryName: "Entertainment",
        amount: rand(1200, 4500),
        date: g(new Date(year, month, day, rand(19, 23), rand(0, 59))),
        note: "Cinema / concert",
      });
    }

    // Pet care (custom category)
    if (rand(0, 1) === 1 && inPast(10)) {
      await tx(checking.id, {
        type: "EXPENSE",
        categoryName: "Pet Care",
        amount: rand(2000, 9000),
        date: g(new Date(year, month, rand(10, 20), 16, 0)),
        note: "Vet / pet supplies",
      });
    }

    // Occasional healthcare
    if (rand(0, 2) === 0 && inPast(12)) {
      await tx(checking.id, {
        type: "EXPENSE",
        categoryName: "Healthcare",
        amount: rand(2500, 9500),
        date: g(new Date(year, month, rand(12, 22), 13, 0)),
        note: "Pharmacy / doctor",
      });
    }

    // Travel every ~2 months
    if (i % 2 === 0 && inPast(15)) {
      await tx(creditCard.id, {
        type: "EXPENSE",
        categoryName: "Travel",
        amount: rand(30000, 60000),
        date: g(new Date(year, month, rand(15, 26), 8, 0)),
        note: "Trip booking",
      });
    }

    // A few EUR transactions on the travel card
    if (i === 2 || i === 0) {
      await tx(travelCard.id, {
        type: "EXPENSE",
        categoryName: "Dining Out",
        amount: rand(1200, 4500),
        date: g(new Date(year, month, rand(5, 20), 19, 0)),
        note: "Café in Paris (EUR)",
        currency: "EUR",
      });
      await tx(travelCard.id, {
        type: "EXPENSE",
        categoryName: "Transport",
        amount: rand(800, 3000),
        date: g(new Date(year, month, rand(5, 20), 10, 0)),
        note: "Metro pass (EUR)",
        currency: "EUR",
      });
    }
  }

  // ---------- Budgets ----------
  const budgetDefs: { category: string; amount: number; period: string }[] = [
    { category: "Groceries", amount: 52000, period: "MONTHLY" },
    { category: "Dining Out", amount: 30000, period: "MONTHLY" },
    { category: "Subscriptions", amount: 20000, period: "MONTHLY" },
    { category: "Transport", amount: 25000, period: "MONTHLY" },
    { category: "Shopping", amount: 40000, period: "MONTHLY" },
    { category: "Travel", amount: 150000, period: "YEARLY" },
  ];
  for (const b of budgetDefs) {
    const cat = categoryMap.get(b.category);
    if (!cat) continue;
    await prisma.budget.upsert({
      where: {
        userId_categoryId_period: {
          userId: user.id,
          categoryId: cat.id,
          period: b.period,
        },
      },
      update: { amount: b.amount },
      create: {
        userId: user.id,
        categoryId: cat.id,
        amount: b.amount,
        period: b.period,
        startDate: startOfMonth(addMonths(today, -5)),
      },
    });
  }

  // ---------- Savings goal ----------
  const goal = await prisma.savingsGoal.upsert({
    where: { id: `goal-emergency_${user.id}` },
    update: {},
    create: {
      userId: user.id,
      name: "Emergency Fund",
      targetAmount: 1000000,
      currentAmount: 460000,
      targetDate: addMonths(today, 14),
      icon: "shield",
    },
  });
  await prisma.contribution.deleteMany({ where: { goalId: goal.id } });
  for (let i = 5; i >= 0; i--) {
    await prisma.contribution.create({
      data: {
        goalId: goal.id,
        amount: rand(35000, 90000),
        date: g(new Date(addMonths(today, -i).getFullYear(), addMonths(today, -i).getMonth(), rand(1, 5))),
        note: "Monthly auto-save",
      },
    });
  }

  // ---------- Recurring transactions ----------
  const recurringDefs = [
    { name: "Salary", type: "INCOME" as const, category: "Salary", amount: 320000, frequency: "MONTHLY", day: 1 },
    { name: "Rent", type: "EXPENSE" as const, category: "Housing & Rent", amount: 150000, frequency: "MONTHLY", day: 1 },
    { name: "Netflix", type: "EXPENSE" as const, category: "Subscriptions", amount: 1599, frequency: "MONTHLY", day: 5 },
    { name: "Spotify", type: "EXPENSE" as const, category: "Subscriptions", amount: 1199, frequency: "MONTHLY", day: 8 },
    { name: "Gym", type: "EXPENSE" as const, category: "Subscriptions", amount: 2999, frequency: "MONTHLY", day: 10 },
    { name: "Health insurance", type: "EXPENSE" as const, category: "Insurance", amount: 12000, frequency: "MONTHLY", day: 25 },
    { name: "Car insurance", type: "EXPENSE" as const, category: "Insurance", amount: 24000, frequency: "YEARLY", day: 15 },
    { name: "Cloud storage", type: "EXPENSE" as const, category: "Subscriptions", amount: 1099, frequency: "MONTHLY", day: 18 },
  ];

  for (const r of recurringDefs) {
    const cat = categoryMap.get(r.category);
    const next = new Date(today);
    next.setDate(r.day);
    if (next < today) next.setMonth(next.getMonth() + 1);
    const existing = await prisma.recurringTransaction.findFirst({
      where: { userId: user.id, name: r.name },
    });
    if (!existing) {
      await prisma.recurringTransaction.create({
        data: {
          userId: user.id,
          name: r.name,
          accountId: r.type === "INCOME" ? checking.id : checking.id,
          categoryId: cat?.id ?? null,
          type: r.type,
          amount: r.amount,
          currency: USD,
          frequency: r.frequency,
          interval: 1,
          startDate: today,
          nextRunDate: next,
          isActive: true,
          reviewBeforePosting: r.name === "Car insurance" || r.name === "Cloud storage",
          note: `Auto ${r.type.toLowerCase()} — ${r.name.toLowerCase()}`,
        },
      });
    }
  }

  const txCount = await prisma.transaction.count({ where: { userId: user.id } });
  console.log(`Seed complete. Demo user: ${demoEmail} / password: demo1234`);
  console.log(`Created ${txCount} transactions, ${budgetDefs.length} budgets, ${recurringDefs.length} recurring rules, 1 savings goal.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
