import { Scenes } from "telegraf";
import { MyContext } from "../types/index.js";
import { AppService } from "../services/appService.js";

const appService = new AppService();

export const menuEditWizard = new Scenes.WizardScene<MyContext>(
  "MENU_EDIT_WIZARD",
  async (ctx) => {
    const menuId = ctx.session.menuState?.editingMenuId;
    const riceMenu = await appService.getRiceMenu();
    if (menuId === riceMenu.id) {
      await ctx.reply(
        '🍚 ထမင်းသက်သက် ဈေးနှုန်းအသစ်ထည့်ပါ\n*(ဥပမာ - ၂၀ / 20 သို့မဟုတ် ဖယ်ဖျက်လိုပါက "0")*',
        { parse_mode: "Markdown" },
      );
      return ctx.wizard.selectStep(3); // jump to custom rice price handling
    }

    await ctx.reply(
      '📝 မီနူးအမည်သစ်ထည့်ပါ\n*(မပြောင်းလိုပါက "1" ဟုရိုက်ပါ ၊ ဖယ်ဖျက်လိုပါက "0" ဟုရိုက်ပါ)*:',
      { parse_mode: "Markdown" },
    );
    return ctx.wizard.next();
  },
  async (ctx) => {
    if (!ctx.message || !("text" in ctx.message)) return;
    const text = ctx.message.text.trim();
    if (text === "0") {
      await ctx.reply("⚠️ မီနူးပြင်ဆင်ခြင်း ဖျက်သိမ်းလိုက်ပါသည်။");
      return ctx.scene.leave();
    }
    if (text !== "1") {
      const existingMenu = await appService.getMenuByName(text);
      const menuId = ctx.session.menuState?.editingMenuId;
      if (existingMenu && existingMenu.id !== menuId) {
        await ctx.reply(
          '❌ ဤမီနူးအမည်ရှိနှင့်ပြီးဖြစ်ပါသည်။ တခြားအမည်တစ်ခုထည့်ပါ (သို့မဟုတ် မပြောင်းလိုပါက "1" ဟုရိုက်ပါ):',
        );
        return;
      }
      ctx.wizard.state.name = text;
    }
    await ctx.reply(
      '🍛 ဟင်းသက်သက် ဈေးနှုန်းအသစ်ထည့်ပါ\n*(ဥပမာ - ၃၀ / 30 သို့မဟုတ် "1")*',
      { parse_mode: "Markdown" },
    );
    return ctx.wizard.next();
  },
  async (ctx) => {
    if (!ctx.message || !("text" in ctx.message)) return;
    const text = ctx.message.text.trim();
    if (text === "0") {
      await ctx.reply("⚠️ မီနူးပြင်ဆင်ခြင်း ဖျက်သိမ်းလိုက်ပါသည်။");
      return ctx.scene.leave();
    }

    if (text !== "1") {
      const price = parseInt(text, 10);
      if (isNaN(price))
        return ctx.reply(
          '⚠️ မှန်ကန်သော ဈေးနှုန်း(ဂဏန်း) သို့မဟုတ် "1" ကိုသာထည့်ပါ။',
        );
      ctx.wizard.state.curryOnlyPrice = price;
    }

    const updates = { ...ctx.wizard.state };
    const menuId = ctx.session.menuState?.editingMenuId;

    if (menuId) {
      try {
        // Need to update combo price too if curry price is changed
        const riceMenu = await appService.getRiceMenu();
        if (updates.curryOnlyPrice !== undefined) {
          updates.comboPrice = updates.curryOnlyPrice + riceMenu.riceOnlyPrice;
          updates.riceOnlyPrice = riceMenu.riceOnlyPrice;
        }
        await appService.updateMenu(menuId, updates);
        await ctx.reply("✅ မီနူးအောင်မြင်စွာ ပြင်ဆင်ပြီးပါပြီ!");
      } catch (e: any) {
        await ctx.reply(`❌ မီနူးပြင်ဆင်၍မရပါ။ Error: ${e.message}`);
      }
    } else {
      await ctx.reply("❌ Menu ID အမှားဖြစ်နေပါသည်။");
    }

    return ctx.scene.leave();
  },
  async (ctx) => {
    // Step for Rice Menu Special Edit
    if (!ctx.message || !("text" in ctx.message)) return;
    const text = ctx.message.text.trim();
    if (text === "0") {
      await ctx.reply("⚠️ ပြင်ဆင်ခြင်း ဖျက်သိမ်းလိုက်ပါသည်။");
      return ctx.scene.leave();
    }

    const price = parseInt(text, 10);
    if (isNaN(price)) {
      return ctx.reply(
        '⚠️ မှန်ကန်သော ဈေးနှုန်း(ဂဏန်း) သို့မဟုတ် ဖယ်ဖျက်လိုပါက "0" ကိုသာထည့်ပါ။',
      );
    }

    const menuId = ctx.session.menuState?.editingMenuId;
    if (menuId) {
      try {
        await appService.updateMenu(menuId, {
          riceOnlyPrice: price,
          comboPrice: price,
        });

        // Cascade update to all other menus
        const allMenus = await appService.getMenus();
        for (const m of allMenus) {
          await appService.updateMenu(m.id, {
            riceOnlyPrice: price,
            comboPrice: m.curryOnlyPrice + price,
          });
        }

        await ctx.reply(
          "✅ ထမင်းသက်သက်ဈေးနှုန်း အောင်မြင်စွာ ပြင်ဆင်ပြီးပါပြီ! အခြား ဟင်းများ၏ ထမင်း+ဟင်း ဈေးနှုန်းများကိုလည်း အလိုအလျောက် ပြင်ဆင်လိုက်ပါသည်။",
        );
      } catch (e: any) {
        await ctx.reply(`❌ ဈေးနှုန်းပြင်ဆင်၍မရပါ။ Error: ${e.message}`);
      }
    }
    return ctx.scene.leave();
  },
);
