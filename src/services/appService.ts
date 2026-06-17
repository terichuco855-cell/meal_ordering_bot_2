import { UserRepository } from "../repositories/userRepository.js";
import { MenuRepository } from "../repositories/menuRepository.js";
import { OrderRepository } from "../repositories/orderRepository.js";
import { SystemSettingRepository } from "../repositories/systemSettingRepository.js";
import { OrderType } from "@prisma/client";
import prisma from "../database/index.js";

export class AppService {
  private userRepo = new UserRepository();
  private menuRepo = new MenuRepository();
  private orderRepo = new OrderRepository();
  private settingRepo = new SystemSettingRepository();

  public async getSettings() {
    return this.settingRepo.getSettings();
  }

  public async setOrderingOpen(isOpen: boolean) {
    return this.settingRepo.updateOrderingStatus(isOpen);
  }

  public async setOrderDeadline(deadline: string | null) {
    return this.settingRepo.updateOrderDeadline(deadline);
  }

  public async isOrderingOpen(): Promise<boolean> {
    const settings = await this.getSettings();
    if (!settings.orderingOpen) return false;

    if (settings.orderDeadline) {
      const nowStr = new Date().toLocaleString("en-US", {
        timeZone: "Asia/Bangkok",
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
      });
      const [hStr, mStr] = nowStr.split(":");
      let currentHour = parseInt(hStr, 10);
      if (currentHour === 24) currentHour = 0;
      const currentMinute = parseInt(mStr, 10);
      const currentTimeVal = currentHour * 60 + currentMinute;

      const [dhStr, dmStr] = settings.orderDeadline.split(":");
      const deadlineVal = parseInt(dhStr, 10) * 60 + parseInt(dmStr, 10);

      if (currentTimeVal >= deadlineVal) {
        await this.settingRepo.updateOrderingStatus(false);
        return false;
      }
    }
    return true;
  }

  public async getAdmins() {
    return this.userRepo.getAdmins();
  }

  public async setRole(telegramId: string, role: any) {
    return this.userRepo.setRole(telegramId, role);
  }

  public async getUserByUsername(username: string) {
    return this.userRepo.findByUsername(username);
  }

  public async upsertUser(
    telegramId: string,
    username?: string,
    firstName?: string,
  ) {
    return this.userRepo.upsertUser(telegramId, username, firstName);
  }

  public async updateUser(telegramId: string, data: any) {
    return this.userRepo.updateUser(telegramId, data);
  }

  public async getUser(telegramId: string) {
    return this.userRepo.findByTelegramId(telegramId);
  }

  public async getMenuByName(name: string) {
    return this.menuRepo.getByName(name);
  }

  public async getRiceMenu() {
    let riceMenu = await this.menuRepo.getByName("ထမင်းသက်သက် (Rice Only)");
    if (!riceMenu) {
      riceMenu = await this.createMenu({
        name: "ထမင်းသက်သက် (Rice Only)",
        riceOnlyPrice: 20,
        curryOnlyPrice: 0,
        comboPrice: 20,
      });
    }
    return riceMenu;
  }

  public async getMenus(admin = false) {
    const menus = admin
      ? await this.menuRepo.getAllAdmin()
      : await this.menuRepo.getAll();
    return menus.filter((m) => m.name !== "ထမင်းသက်သက် (Rice Only)"); // filter it out from normal list
  }

  public async getMenuById(id: string) {
    return this.menuRepo.getById(id);
  }

  public async createMenu(data: {
    name: string;
    riceOnlyPrice: number;
    curryOnlyPrice: number;
    comboPrice: number;
  }) {
    return this.menuRepo.create(data);
  }

  public async updateMenu(id: string, data: any) {
    return this.menuRepo.update(id, data);
  }

  public async deleteMenu(id: string) {
    return this.menuRepo.delete(id);
  }

  public async getMyOrder(userId: string) {
    return this.orderRepo.getOrderForToday(userId);
  }

  public async addOrderItem(
    userId: string,
    menuId: string,
    orderType: OrderType,
    quantity: number,
  ) {
    const isOpen = await this.isOrderingOpen();
    if (!isOpen) {
      throw new Error("Ordering is currently closed.");
    }

    let order = await this.orderRepo.getOrderForToday(userId);
    let orderId = order ? order.id : null;
    if (!orderId) {
      const newOrder = await this.orderRepo.createOrder(userId);
      orderId = newOrder.id;
    }

    const menu = await this.menuRepo.getById(menuId);
    if (!menu) throw new Error("Menu item not found.");

    let unitPrice = 0;
    if (orderType === "RICE_ONLY") unitPrice = menu.riceOnlyPrice;
    if (orderType === "CURRY_ONLY") unitPrice = menu.curryOnlyPrice;
    if (orderType === "CURRY_WITH_RICE") unitPrice = menu.comboPrice;

    const subtotal = unitPrice * quantity;

    return this.orderRepo.addOrderItem(
      orderId,
      menu.id,
      orderType,
      quantity,
      unitPrice,
      subtotal,
    );
  }

  public async updateOrderItem(
    orderItemId: string,
    orderType: OrderType,
    quantity: number,
  ) {
    const isOpen = await this.isOrderingOpen();
    if (!isOpen) {
      throw new Error("Ordering is currently closed.");
    }

    const existingItem = await this.orderRepo.getOrderItem(orderItemId);
    if (!existingItem) throw new Error("Order item not found.");

    const menu = await this.menuRepo.getById(existingItem.menuId);
    if (!menu) throw new Error("Menu not found.");

    let unitPrice = 0;
    if (orderType === "RICE_ONLY") unitPrice = menu.riceOnlyPrice;
    if (orderType === "CURRY_ONLY") unitPrice = menu.curryOnlyPrice;
    if (orderType === "CURRY_WITH_RICE") unitPrice = menu.comboPrice;

    const subtotal = unitPrice * quantity;

    return this.orderRepo.updateOrderItem(
      orderItemId,
      orderType,
      quantity,
      unitPrice,
      subtotal,
    );
  }

  public async getOrderItem(orderItemId: string) {
    return this.orderRepo.getOrderItem(orderItemId);
  }

  public async removeOrderItem(orderItemId: string) {
    const isOpen = await this.isOrderingOpen();
    if (!isOpen) {
      throw new Error("Ordering is currently closed.");
    }
    return this.orderRepo.removeOrderItem(orderItemId);
  }

  public async generateDailyReport() {
    return this.orderRepo.getAggregatedTodayOrders();
  }

  public async resetOrders() {
    return this.orderRepo.clearAllOrders();
  }

  public async resetAllMenusSafely(adminName: string, adminTelegramId: string) {
    return prisma.$transaction(async (tx) => {
      // Get counts before deletion
      const menusCount = await tx.menu.count();
      const orderItemsCount = await tx.orderItem.count();

      const ordersWithItems = await tx.order.findMany({
        include: { _count: { select: { orderItems: true } } },
      });
      // Deleting all menus will cascade to delete all order items.
      // All orders will become empty so we can safely delete all orders.
      const ordersCount = await tx.order.count();

      // Delete empty orders logic (since we'll delete all menues, all orders effectively become empty and we can just delete them)
      await tx.orderItem.deleteMany({});
      await tx.order.deleteMany({});

      await tx.menu.deleteMany({});

      const usersKeptInfo = await tx.user.count();

      // Log the action
      await tx.auditLog.create({
        data: {
          action: "RESET_MENU",
          performedBy: `${adminName} (${adminTelegramId})`,
        },
      });

      return {
        menusDeleted: menusCount,
        orderItemsDeleted: orderItemsCount,
        ordersDeleted: ordersCount,
        usersKept: usersKeptInfo,
      };
    });
  }
}
