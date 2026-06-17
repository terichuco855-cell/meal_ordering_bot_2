import prisma from "../database/index.js";
import { User, Role } from "@prisma/client";

export class UserRepository {
  async findByTelegramId(telegramId: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { telegramId },
    });
  }

  async findByUsername(username: string): Promise<User | null> {
    const cleanUsername = username.replace(/^@/, "");
    return prisma.user.findFirst({
      where: { username: { equals: cleanUsername, mode: "insensitive" } },
    });
  }

  async upsertUser(
    telegramId: string,
    username?: string,
    firstName?: string,
  ): Promise<User> {
    const superAdminsCount = await prisma.user.count({
      where: { role: "SUPER_ADMIN" },
    });

    try {
      const upgradeToSuper = superAdminsCount === 0;
      return await prisma.user.upsert({
        where: { telegramId },
        update: {
          username: username || null,
          firstName: firstName || null,
          ...(upgradeToSuper ? { role: "SUPER_ADMIN" } : {}),
        },
        create: {
          telegramId,
          username: username || null,
          firstName: firstName || null,
          role: upgradeToSuper ? "SUPER_ADMIN" : "USER",
        },
      });
    } catch (error) {
      // Fallback if upsert has a glitch (e.g. concurrent race on upsert itself)
      return prisma.user.findUnique({
        where: { telegramId },
      }) as unknown as User;
    }
  }

  async updateUser(telegramId: string, data: Partial<User>): Promise<User> {
    return prisma.user.update({
      where: { telegramId },
      data,
    });
  }

  async getAdmins(): Promise<User[]> {
    return prisma.user.findMany({
      where: { role: { in: ["ADMIN", "SUPER_ADMIN"] } },
      orderBy: { createdAt: "asc" },
    });
  }

  async setRole(telegramId: string, role: Role): Promise<User> {
    return prisma.user.update({
      where: { telegramId },
      data: { role },
    });
  }
}
