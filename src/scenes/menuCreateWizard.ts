import { Scenes } from "telegraf";
import { MyContext } from "../types/index.js";
import { AppService } from "../services/appService.js";

const appService = new AppService();

export const menuCreateWizard = new Scenes.WizardScene<MyContext>(
  "MENU_CREATE_WIZARD",
  async (ctx) => {
    await ctx.reply(
      '📝 မီနူးအမည်ထည့်ပါ\n*(ဥပမာ - ကြက်ဆီထမင်း၊ သို့မဟုတ် ထွက်ရန် "0" ဟုရိုက်ပါ)*',
      { parse_mode: "Markdown" },
    );
    return ctx.wizard.next();
  },
  async (ctx) => {
    if (!ctx.message || !("text" in ctx.message)) return;
    const text = ctx.message.text.trim();
    if (text === "0") {
      await ctx.reply("⚠️ မီနူးအသစ်ဖန်တီးခြင်းကို ရပ်နားလိုက်ပါသည်။");
      return ctx.scene.leave();
    }

    // Check for uniqueness
    const existingMenu = await appService.getMenuByName(text);
    if (existingMenu) {
      await ctx.reply(
        '❌ ဤမီနူးအမည်ရှိနှင့်ပြီးဖြစ်ပါသည်။ တခြားအမည်တစ်ခုထည့်ပါ။ (သို့မဟုတ် ထွက်ရန် "0")',
      );
      return; // stay on this step
    }

    ctx.wizard.state.name = text;
    await ctx.reply(
      '🍛 ဟင်းသက်သက် ဈေးနှုန်းထည့်ပါ\n*(ဥပမာ - ၃၀ / 30 သို့မဟုတ် ပုံမှန် ၃၀ ဖြစ်ပါက "1" ဟုရိုက်ပါ)*',
      { parse_mode: "Markdown" },
    );
    return ctx.wizard.next();
  },
  async (ctx) => {
    if (!ctx.message || !("text" in ctx.message)) return;
    const text = ctx.message.text.trim();
    let price = 30; // default
    if (text !== "1") {
      price = parseInt(text, 10);
      if (isNaN(price))
        return ctx.reply(
          '⚠️ ကျေးဇူးပြု၍ မှန်ကန်သော ဈေးနှုန်း(ဂဏန်း) ကိုသာထည့်ပါ၊ သို့မဟုတ် "1" ဟုရိုက်ပါ။',
        );
    }

    const riceMenu = await appService.getRiceMenu();
    ctx.wizard.state.curryOnlyPrice = price;
    ctx.wizard.state.riceOnlyPrice = riceMenu.riceOnlyPrice;
    ctx.wizard.state.comboPrice = price + riceMenu.riceOnlyPrice; // Auto compute combo price

    const { name, riceOnlyPrice, curryOnlyPrice, comboPrice } =
      ctx.wizard.state;

    try {
      await appService.createMenu({
        name,
        riceOnlyPrice,
        curryOnlyPrice,
        comboPrice,
      });
      await ctx.reply(
        `✅ မီနူးအသစ် ဖန်တီးပြီးပါပြီ!\n\n🔹 *${name}*\n🍛 ဟင်းသက်သက်: ${curryOnlyPrice} Baht\n🍱 ထမင်း+ဟင်း: ${comboPrice} Baht`,
        { parse_mode: "Markdown" },
      );
    } catch (e: any) {
      await ctx.reply(`❌ မီနူးအသစ် ဖန်တီး၍မရပါ။ Error: ${e.message}`);
    }

    return ctx.scene.leave();
  },
);
