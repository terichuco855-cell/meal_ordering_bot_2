import { Context } from "telegraf";
import { AppService } from "../services/appService.js";
import { MyContext } from "../types/index.js";

const appService = new AppService();

const roleHierarchy: Record<string, number> = {
  USER: 1,
  ADMIN: 2,
  SUPER_ADMIN: 3,
};

export function hasRole(
  userRole: string | undefined | null,
  requiredRole: string,
): boolean {
  if (!userRole) return false;
  const userLevel = roleHierarchy[userRole] || 0;
  const requiredLevel = roleHierarchy[requiredRole] || 1;
  return userLevel >= requiredLevel;
}

export const checkAdmin = async (ctx: MyContext, next: () => Promise<void>) => {
  if (!ctx.from) return;
  const user = await appService.getUser(ctx.from.id.toString());
  if (user && hasRole(user.role, "ADMIN")) {
    return next();
  }
  if (ctx.callbackQuery) {
    await ctx.answerCbQuery(
      "❌ ခွင့်ပြုချက်မရှိပါ။ Admin သာဝင်ရောက်နိုင်ပါသည်။",
      { show_alert: true },
    );
  } else {
    await ctx.reply("❌ ခွင့်ပြုချက်မရှိပါ။ Admin သာဝင်ရောက်နိုင်ပါသည်။");
  }
};

export const checkSuperAdmin = async (
  ctx: MyContext,
  next: () => Promise<void>,
) => {
  if (!ctx.from) return;
  const user = await appService.getUser(ctx.from.id.toString());
  if (user && hasRole(user.role, "SUPER_ADMIN")) {
    return next();
  }
  if (ctx.callbackQuery) {
    await ctx.answerCbQuery(
      "❌ ခွင့်ပြုချက်မရှိပါ။ Super Admin သာဝင်ရောက်နိုင်ပါသည်။",
      { show_alert: true },
    );
  } else {
    await ctx.reply("❌ ခွင့်ပြုချက်မရှိပါ။ Super Admin သာဝင်ရောက်နိုင်ပါသည်။");
  }
};

export const checkOrderingOpen = async (
  ctx: MyContext,
  next: () => Promise<void>,
) => {
  const isOpen = await appService.isOrderingOpen();
  if (isOpen) {
    return next();
  }

  if (ctx.callbackQuery) {
    await ctx.answerCbQuery(
      "❌ ယခုအချိန်တွင် အော်ဒါကောက်ခြင်းကို ပိတ်ထားပါသည်။",
      { show_alert: true },
    );
  } else {
    await ctx.reply("❌ ယခုအချိန်တွင် အော်ဒါကောက်ခြင်းကို ပိတ်ထားပါသည်။");
  }
};

export const registerUser = async (
  ctx: MyContext,
  next: () => Promise<void>,
) => {
  if (ctx.from) {
    await appService.upsertUser(
      ctx.from.id.toString(),
      ctx.from.username,
      ctx.from.first_name,
    );
  }
  return next();
};
