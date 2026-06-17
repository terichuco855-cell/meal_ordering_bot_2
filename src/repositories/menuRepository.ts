import prisma from "../database/index.js";
import { Menu } from "@prisma/client";

export class MenuRepository {
  async getAll(): Promise<Menu[]> {
    return prisma.menu.findMany({
      orderBy: { createdAt: "asc" },
      where: { isActive: true },
    });
  }

  async getAllAdmin(): Promise<Menu[]> {
    return prisma.menu.findMany({
      orderBy: { createdAt: "asc" },
    });
  }

  async getById(id: string): Promise<Menu | null> {
    return prisma.menu.findUnique({ where: { id } });
  }

  async getByName(name: string): Promise<Menu | null> {
    return prisma.menu.findFirst({ where: { name } });
  }

  async create(data: {
    name: string;
    riceOnlyPrice: number;
    curryOnlyPrice: number;
    comboPrice: number;
  }): Promise<Menu> {
    return prisma.menu.create({ data });
  }

  async update(id: string, data: Partial<Menu>): Promise<Menu> {
    return prisma.menu.update({ where: { id }, data });
  }

  async delete(id: string): Promise<Menu> {
    return prisma.menu.delete({ where: { id } });
  }
}
