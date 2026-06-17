import { Scenes } from "telegraf";
import { MyContext } from "../types/index.js";
import { PrismaClient } from "@prisma/client";
import { AppService } from "../services/appService.js";

const prisma = new PrismaClient();
const appService = new AppService();

export const resetDbWizard = new Scenes.WizardScene<MyContext>(
  "RESET_DB_WIZARD",
  async (ctx) => {
    await ctx.reply(
      '⚠️ သတိပေးချက်: ဤလုပ်ဆောင်ချက်သည် Database အတွင်းရှိ data များ (Order များ၊ Menu များ) အားလုံးကို ဖျက်ပစ်မည်ဖြစ်သည်။\n\nသေချာပါက "CONFIRM" ဟုအကြီးစာလုံးဖြင့် ရိုက်ထည့်ပါ။ မလုပ်လိုပါက "0" ဟုရိုက်ပါ။',
    );
    return ctx.wizard.next();
  },
  async (ctx) => {
    if (!ctx.message || !("text" in ctx.message)) return;
    const text = ctx.message.text.trim();
    if (text === "0") {
      await ctx.reply("Database ရှင်းလင်းခြင်းကို ရပ်နားလိုက်ပါသည်။");
      return ctx.scene.leave();
    }

    if (text === "CONFIRM") {
      try {
        await ctx.reply("Database ကို ရှင်းလင်းနေပါသည်...");
        // Need to delete in correct order to respect foreign key constraints
        await prisma.orderItem.deleteMany({});
        await prisma.order.deleteMany({});
        await prisma.menu.deleteMany({});
        await prisma.user.deleteMany({});
        await prisma.systemSetting.deleteMany({});

        // Re-seed Rice menu right after deletion
        await appService.getRiceMenu();

        await ctx.reply("✅ Database ကို အောင်မြင်စွာ ရှင်းလင်းပြီးပါပြီ။");
      } catch (e: any) {
        await ctx.reply(`❌ ရှင်းလင်း၍မရပါ: ${e.message}`);
      }
    } else {
      await ctx.reply(
        '❌ ဖျက်သိမ်းခြင်း မအောင်မြင်ပါ။ စကားလုံး "CONFIRM" ဟု မှန်ကန်စွာရိုက်ထည့်ရပါမည်။ ရပ်နားလိုက်ပါသည်။',
      );
    }
    return ctx.scene.leave();
  },
);
