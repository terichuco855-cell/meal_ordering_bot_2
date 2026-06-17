import { Telegraf, Markup } from "telegraf";
import { MyContext } from "../types/index.js";
import { AppService } from "../services/appService.js";
import { checkOrderingOpen, hasRole } from "../middleware/index.js";

const appService = new AppService();

export function setupHandlers(bot: Telegraf<MyContext>) {
  bot.action("view_menu", async (ctx) => {
    await ctx.answerCbQuery();
    const menus = await appService.getMenus();

    const buttons = menus.map((m) => [
      Markup.button.callback(`🔹 ${m.name}`, `select_menu_${m.id}`),
    ]);
    buttons.push([
      Markup.button.callback("🍚 ထမင်းသက်သက် (Rice Only)", "select_rice"),
    ]);

    await ctx.reply("🍛 *ယနေ့မီနူး*\n\nတစ်ခုရွေးချယ်ပါ:", {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard(buttons),
    });
  });

  bot.action("select_rice", checkOrderingOpen, async (ctx) => {
    await ctx.answerCbQuery();
    const riceMenu = await appService.getRiceMenu();
    ctx.session.orderState = { menuId: riceMenu.id, orderType: "RICE_ONLY" };
    await ctx.scene.enter("ORDER_WIZARD");
  });

  bot.action(/^select_menu_(.+)$/, checkOrderingOpen, async (ctx) => {
    await ctx.answerCbQuery();
    const menuId = ctx.match[1];
    try {
      const menu = await appService.getMenuById(menuId);
      if (!menu) {
        return ctx.reply("❌ ဤမီနူးမှာ ယခုမရှိတော့ပါ။");
      }
      ctx.session.orderState = { menuId };
      await ctx.scene.enter("ORDER_WIZARD");
    } catch (e: any) {
      return ctx.reply("❌ ပြဿနာဖြစ်နေပါသည်: မီနူးရှာမတွေ့ပါ။");
    }
  });

  bot.action("edit_item_list", checkOrderingOpen, async (ctx) => {
    await ctx.answerCbQuery();
    const user = await appService.getUser(ctx.from!.id.toString());
    if (!user) return;
    const order = await appService.getMyOrder(user.id);
    if (!order || order.orderItems.length === 0) {
      return ctx.reply("⚠️ ပြင်ဆင်ရန် အော်ဒါမရှိပါ။");
    }

    let text = "✏️ ပြင်ဆင်မည့် အော်ဒါကို ရွေးချယ်ပါ:\n\n";
    const buttons = order.orderItems.map((item, i) => {
      return [
        Markup.button.callback(`✏️ Edit Item ${i + 1}`, `edit_item_${item.id}`),
      ];
    });

    await ctx.reply(text, Markup.inlineKeyboard(buttons));
  });

  bot.action("del_item_list", checkOrderingOpen, async (ctx) => {
    await ctx.answerCbQuery();
    const user = await appService.getUser(ctx.from!.id.toString());
    if (!user) return;
    const order = await appService.getMyOrder(user.id);
    if (!order || order.orderItems.length === 0) {
      return ctx.reply("⚠️ ဖျက်ရန် အော်ဒါမရှိပါ။");
    }

    let text = "🗑 ဖျက်မည့် အော်ဒါကို ရွေးချယ်ပါ:\n\n";
    const buttons = order.orderItems.map((item, i) => {
      return [
        Markup.button.callback(
          `🗑 Delete Item ${i + 1}`,
          `del_item_${item.id}`,
        ),
      ];
    });

    await ctx.reply(text, Markup.inlineKeyboard(buttons));
  });

  bot.action(/^edit_item_(.+)$/, checkOrderingOpen, async (ctx) => {
    await ctx.answerCbQuery();
    const itemId = ctx.match[1];
    try {
      const item = await appService.getOrderItem(itemId);
      if (!item) return ctx.reply("Item not found.");
      ctx.session.orderState = {
        menuId: item.menuId,
        orderType: item.orderType,
      };
      await appService.removeOrderItem(itemId);
      await ctx.scene.enter("ORDER_WIZARD");
    } catch (e: any) {
      await ctx.reply(`❌ Error: ${e.message}`);
    }
  });

  bot.action(/^del_item_(.+)$/, checkOrderingOpen, async (ctx) => {
    const itemId = ctx.match[1];
    try {
      await appService.removeOrderItem(itemId);
      await ctx.answerCbQuery("အော်ဒါဖျက်ပြီးပါပြီ");
      await ctx.reply(
        "✅ အော်ဒါဖျက်ပြီးပါပြီ။ နောက်ဆုံးအခြေအနေကိုကြည့်ရန် /myorder ကိုနှိပ်ပါ။",
      );
    } catch (e: any) {
      await ctx.answerCbQuery("ဖျက်၍မရပါ");
      await ctx.reply(`❌ ပြဿနာဖြစ်နေပါသည်: ${e.message}`);
    }
  });

  // Admin dynamic actions from menu_list
  bot.action(/^toggle_menu_(.+)$/, async (ctx) => {
    const user = await appService.getUser(ctx.from!.id.toString());
    if (user && hasRole(user.role, "ADMIN")) {
      const id = ctx.match[1].replace(/_/g, "-");
      const riceMenu = await appService.getRiceMenu();
      if (id === riceMenu.id) {
        return ctx.answerCbQuery("❌ ထမင်းသက်သက် မီနူးကို ပြောင်း၍မရပါ။");
      }
      try {
        const currentMenu = await appService.getMenuById(id);
        if (!currentMenu) {
          return ctx.answerCbQuery("❌ မီနူးရှာမတွေ့ပါ။");
        }
        await appService.updateMenu(id, { isActive: !currentMenu.isActive });
        await ctx.answerCbQuery(
          currentMenu.isActive
            ? "❌ မီနူးကို Inactive လုပ်လိုက်ပါပြီ"
            : "✅ မီနူးကို Active ပြန်လုပ်လိုက်ပါပြီ",
        );

        // Refresh the menu list
        const menus = await appService.getMenus(true);
        let text = "📋 *မီနူးများ*\n\n";

        menus.forEach((m, i) => {
          const statusText = m.isActive ? "✅ (Active)" : "❌ (Inactive)";
          text += `🔹 ${i + 1}. *${m.name}* ${statusText}\n     🍛 ဟင်းသက်သက်: ${m.curryOnlyPrice} Baht | 🍱 ထမင်း+ဟင်း: ${m.comboPrice} Baht\n\n`;
        });

        text += `🔹 ${menus.length + 1}. *${riceMenu.name}*\n     🍚 ထမင်းသက်သက်: ${riceMenu.riceOnlyPrice} Baht\n`;

        const buttons = [];
        menus.forEach((m, i) => {
          const idStr = m.id.replace(/-/g, "_");
          const statusIcon = m.isActive ? "✅" : "❌";
          buttons.push([
            Markup.button.callback(`✏️ Edit ${i + 1}`, `edit_menu_${idStr}`),
            Markup.button.callback(
              `${statusIcon} Toggle`,
              `toggle_menu_${idStr}`,
            ),
          ]);
        });
        const riceIdStr = riceMenu.id.replace(/-/g, "_");
        buttons.push([
          Markup.button.callback(
            `✏️ Edit ${menus.length + 1}`,
            `edit_menu_${riceIdStr}`,
          ),
        ]);

        await ctx.editMessageText(text, {
          parse_mode: "Markdown",
          ...Markup.inlineKeyboard(buttons),
        });
      } catch (e) {
        await ctx.answerCbQuery("❌ error ဖြစ်နေပါသည်။", { show_alert: true });
      }
    } else {
      await ctx.answerCbQuery(
        "❌ ခွင့်ပြုချက်မရှိပါ။ Admin သာဝင်ရောက်နိုင်ပါသည်။",
        { show_alert: true },
      );
    }
  });

  bot.action(/^edit_menu_(.+)$/, async (ctx) => {
    const user = await appService.getUser(ctx.from!.id.toString());
    if (user && hasRole(user.role, "ADMIN")) {
      const id = ctx.match[1].replace(/_/g, "-");
      ctx.session.menuState = { editingMenuId: id };
      await ctx.answerCbQuery();
      await ctx.scene.enter("MENU_EDIT_WIZARD");
    } else {
      await ctx.answerCbQuery(
        "❌ ခွင့်ပြုချက်မရှိပါ။ Admin သာဝင်ရောက်နိုင်ပါသည်။",
        { show_alert: true },
      );
    }
  });
}
