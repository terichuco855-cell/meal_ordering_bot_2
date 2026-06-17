import prisma from "../database/index.js";
import { Order, OrderItem, OrderType } from "@prisma/client";

export class OrderRepository {
  async getOrderForToday(userId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return prisma.order.findFirst({
      where: {
        userId,
        createdAt: { gte: today },
      },
      include: {
        orderItems: {
          include: { menu: true },
        },
      },
    });
  }

  async createOrder(userId: string): Promise<Order> {
    return prisma.order.create({
      data: { userId },
    });
  }

  async addOrderItem(
    orderId: string,
    menuId: string,
    orderType: OrderType,
    quantity: number,
    unitPrice: number,
    subtotal: number,
  ): Promise<OrderItem> {
    const existingItem = await prisma.orderItem.findFirst({
      where: {
        orderId,
        menuId,
        orderType,
      },
    });

    if (existingItem) {
      const newQuantity = existingItem.quantity + quantity;
      const newSubtotal = newQuantity * unitPrice;
      return prisma.orderItem.update({
        where: { id: existingItem.id },
        data: {
          quantity: newQuantity,
          subtotal: newSubtotal,
        },
      });
    } else {
      return prisma.orderItem.create({
        data: {
          orderId,
          menuId,
          orderType,
          quantity,
          unitPrice,
          subtotal,
        },
      });
    }
  }

  async getOrderItem(orderItemId: string) {
    return prisma.orderItem.findUnique({
      where: { id: orderItemId },
    });
  }

  async updateOrderItem(
    orderItemId: string,
    orderType: OrderType,
    quantity: number,
    unitPrice: number,
    subtotal: number,
  ) {
    return prisma.orderItem.update({
      where: { id: orderItemId },
      data: { orderType, quantity, unitPrice, subtotal },
    });
  }

  async removeOrderItem(orderItemId: string): Promise<void> {
    await prisma.orderItem.delete({
      where: { id: orderItemId },
    });
  }

  async clearAllOrders(): Promise<void> {
    await prisma.order.deleteMany();
  }

  async getAggregatedTodayOrders() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const aggregated = await prisma.$queryRaw<any[]>`
      SELECT 
        m.id as "menuId",
        m.name as "menuName",
        oi."orderType",
        CAST(SUM(oi.quantity) AS INTEGER) as "totalQuantity",
        CAST(SUM(oi.subtotal) AS INTEGER) as "totalRevenue",
        array_agg(
          CASE 
            WHEN oi.quantity > 1 THEN COALESCE(u."firstName", u.username, 'Unknown') || ' x' || CAST(oi.quantity AS VARCHAR)
            ELSE COALESCE(u."firstName", u.username, 'Unknown')
          END
        ) as "users"
      FROM "OrderItem" oi
      JOIN "Order" o ON oi."orderId" = o.id
      JOIN "User" u ON o."userId" = u.id
      JOIN "Menu" m ON oi."menuId" = m.id
      WHERE o."createdAt" >= ${today}
      GROUP BY m.id, m.name, oi."orderType"
    `;

    const userTotals = await prisma.$queryRaw<any[]>`
      SELECT 
        COALESCE(u."firstName", u.username, 'Unknown') as "userName",
        CAST(SUM(oi.subtotal) AS INTEGER) as "totalAmount"
      FROM "OrderItem" oi
      JOIN "Order" o ON oi."orderId" = o.id
      JOIN "User" u ON o."userId" = u.id
      WHERE o."createdAt" >= ${today}
      GROUP BY u.id, u."firstName", u.username
    `;

    return { aggregated, userTotals };
  }
}
