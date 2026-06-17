import prisma from "../database/index.js";
import { SETTING_KEY } from "../constants/index.js";

export class SystemSettingRepository {
  async getSettings() {
    let settings = await prisma.systemSetting.findUnique({
      where: { key: SETTING_KEY },
    });

    if (!settings) {
      settings = await prisma.systemSetting.create({
        data: { key: SETTING_KEY, orderingOpen: false },
      });
    }
    return settings;
  }

  async updateOrderingStatus(isOpen: boolean) {
    return prisma.systemSetting.upsert({
      where: { key: SETTING_KEY },
      update: { orderingOpen: isOpen },
      create: { key: SETTING_KEY, orderingOpen: isOpen },
    });
  }

  async updateOrderDeadline(deadline: string | null) {
    return prisma.systemSetting.upsert({
      where: { key: SETTING_KEY },
      update: { orderDeadline: deadline },
      create: { key: SETTING_KEY, orderDeadline: deadline },
    });
  }
}
