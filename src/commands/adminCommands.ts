import { Telegraf, Markup } from "telegraf";
import { MyContext } from "../types/index.js";
import { AppService } from "../services/appService.js";
import { checkAdmin, checkSuperAdmin } from "../middleware/index.js";
import { OrderTypeLabels } from "../constants/index.js";

const appService = new AppService();

export function setupAdminCommands(bot: Telegraf<MyContext>) {
  bot.command("menu_create", checkAdmin, async (ctx) => {
    await ctx.scene.enter("MENU_CREATE_WIZARD");
  });

  bot.command("menu_list", checkAdmin, async (ctx) => {
    const menus = await appService.getMenus(true);
    const riceMenu = await appService.getRiceMenu();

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
        Markup.button.callback(`${statusIcon} Toggle`, `toggle_menu_${idStr}`),
      ]);
    });
    const riceIdStr = riceMenu.id.replace(/-/g, "_");
    buttons.push([
      Markup.button.callback(
        `✏️ Edit ${menus.length + 1}`,
        `edit_menu_${riceIdStr}`,
      ),
    ]);

    return ctx.reply(text, {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard(buttons),
    });
  });

  bot.command("open_order", checkAdmin, async (ctx) => {
    await appService.setOrderingOpen(true);
    await ctx.reply(
      "✅ အော်ဒါကောက်ခြင်း ဖွင့်လိုက်ပါပြီ။ တခြားသူများအော်ဒါတင်နိုင်ပါပြီ။",
    );
  });

  bot.command("close_order", checkAdmin, async (ctx) => {
    await appService.setOrderingOpen(false);
    await ctx.reply(
      "❌ အော်ဒါကောက်ခြင်း ပိတ်လိုက်ပါပြီ။ တခြားသူများအော်ဒါမတင်နိုင်တော့ပါ။",
    );
  });

  bot.command("set_deadline", checkAdmin, async (ctx) => {
    const args = ctx.message.text.split(" ");
    if (args.length !== 2) {
      return ctx.reply(
        "Usage: /set_deadline HH:mm (e.g., /set_deadline 11:00) or /set_deadline none (to remove)",
      );
    }
    const time = args[1];
    if (time.toLowerCase() === "none") {
      await appService.setOrderDeadline(null);
      return ctx.reply("✅ အော်ဒါပိတ်မည့်အချိန်ကို ဖျက်လိုက်ပါပြီ။");
    }
    if (!/^\d{2}:\d{2}$/.test(time)) {
      return ctx.reply("❌ အချိန် format မှားနေပါသည်။ HH:mm ဖြင့်ရေးပါ။");
    }
    await appService.setOrderDeadline(time);
    return ctx.reply(`✅ အော်ဒါပိတ်မည့်အချိန်ကို ${time} သတ်မှတ်လိုက်ပါပြီ။`);
  });

  bot.command("admins", checkSuperAdmin, async (ctx) => {
    const admins = await appService.getAdmins();
    let text = "👑 <b>Admin List</b>\n\n";
    for (let i = 0; i < admins.length; i++) {
      const a = admins[i];
      let currentUsername = a.username;
      let currentFirstName = a.firstName;
      try {
        const chat = await ctx.telegram.getChat(a.telegramId);
        if (chat && chat.type === "private") {
          currentUsername = chat.username || null;
          currentFirstName = chat.first_name || null;

          // Optionally update the database if username changed
          if (
            currentUsername !== a.username ||
            currentFirstName !== a.firstName
          ) {
            await appService.updateUser(a.telegramId, {
              username: currentUsername || null,
              firstName: currentFirstName || null,
            });
          }
        }
      } catch (e) {
        console.error(`Failed to get chat info for user ${a.telegramId}`);
      }

      const name = currentFirstName || currentUsername || "Unknown";
      const roleStr = a.role.replace("_", "");
      text += `${i + 1}. ${name} (@${currentUsername || "-"}) - <i>${roleStr}</i>\n`;
    }
    return ctx.replyWithHTML(text);
  });

  bot.command("add_admin", checkSuperAdmin, async (ctx) => {
    const args = ctx.message.text.split(" ");
    if (args.length !== 2) return ctx.reply("Usage: /add_admin @username");
    const username = args[1];
    const cleanUsername = username.replace(/^@/, "");
    const user = await appService.getUserByUsername(username);
    if (!user)
      return ctx.reply(`❌ ပြဿနာရှိနေပါသည်။ 

@${cleanUsername} ရဲ့အချက်အလက်ကို database တွင် ရှာမတွေ့ပါ။

Bot ကို အသုံးပြုခွင့်ရရန်နှင့် Admin ခန့်အပ်နိုင်ရန်၊ @${cleanUsername} ကိုယ်တိုင် Telegram ပေါ်ရှိ ဒီ Bot (@${ctx.botInfo.username}) ဆီသို့ သွားပြီး /start ဟု ပထမဆုံး စာပို့ရပါမည်။

သူ /start ဟု ပို့ပြီးမှသာ ဤ /add_admin ကို ပြန်လည်အသုံးပြုပါ။`);
    if (user.role === "SUPER_ADMIN")
      return ctx.reply("❌ User is already a SUPER_ADMIN.");
    await appService.setRole(user.telegramId, "ADMIN");
    return ctx.reply(`✅ @${user.username} is now an ADMIN.`);
  });

  bot.command("remove_admin", checkSuperAdmin, async (ctx) => {
    const args = ctx.message.text.split(" ");
    if (args.length !== 2) return ctx.reply("Usage: /remove_admin @username");
    const username = args[1];
    const cleanUsername = username.replace(/^@/, "");
    const user = await appService.getUserByUsername(username);
    if (!user)
      return ctx.reply(`❌ ပြဿနာရှိနေပါသည်။ 

@${cleanUsername} ရဲ့အချက်အလက်ကို database တွင် ရှာမတွေ့ပါ။

Bot ကို အသုံးပြုခွင့်ရရန်နှင့် Admin ခန့်အပ်နိုင်ရန်၊ @${cleanUsername} ကိုယ်တိုင် Telegram ပေါ်ရှိ ဒီ Bot (@${ctx.botInfo.username}) ဆီသို့ သွားပြီး /start ဟု ပထမဆုံး စာပို့ရပါမည်။`);
    if (user.role === "SUPER_ADMIN")
      return ctx.reply("❌ Cannot remove SUPER_ADMIN.");
    await appService.setRole(user.telegramId, "USER");
    return ctx.reply(`✅ @${user.username} is removed from ADMIN.`);
  });

  bot.command("reset_orders", checkSuperAdmin, async (ctx) => {
    await ctx.reply(
      "⚠️ Are you sure you want to delete ALL orders?",
      Markup.inlineKeyboard([
        [Markup.button.callback("Confirm", "confirm_reset_orders")],
        [Markup.button.callback("Cancel", "cancel_reset_orders")],
      ]),
    );
  });

  bot.command("reset_menu", checkAdmin, async (ctx) => {
    await ctx.reply(
      "⚠️ WARNING\n\nThis action will permanently delete:\n\n• All menus\n• All linked order items\n• Empty orders created from those menu items\n\nThis action cannot be undone.\n\nDo you want to continue?",
      Markup.inlineKeyboard([
        [Markup.button.callback("Confirm Reset", "confirm_reset_menu")],
        [Markup.button.callback("Cancel", "cancel_reset_menu")],
      ]),
    );
  });

  bot.action("confirm_reset_orders", checkSuperAdmin, async (ctx) => {
    await appService.resetOrders();
    await ctx.editMessageText("✅ All orders have been reset.");
  });
  bot.action("cancel_reset_orders", checkSuperAdmin, async (ctx) => {
    await ctx.editMessageText("❌ Reset orders cancelled.");
  });

  bot.action("confirm_reset_menu", checkAdmin, async (ctx) => {
    try {
      const user = await appService.getUser(ctx.from!.id.toString());
      const adminName = user?.firstName || user?.username || "Unknown Admin";
      const result = await appService.resetAllMenusSafely(
        adminName,
        user?.telegramId || ctx.from!.id.toString(),
      );

      const successMessage = `✅ Menu reset completed.\n\nDeleted:\nMenus: ${result.menusDeleted}\nOrderItems: ${result.orderItemsDeleted}\nOrders: ${result.ordersDeleted}\nUsers kept: ${result.usersKept}`;
      await ctx.editMessageText(successMessage);
    } catch (e: any) {
      await ctx.editMessageText(
        `❌ Failed to delete menus.\n(Error: ${e.message})`,
      );
    }
  });

  bot.action("cancel_reset_menu", checkAdmin, async (ctx) => {
    await ctx.editMessageText("✅ Operation cancelled.");
  });

  bot.command("report", checkAdmin, async (ctx) => {
    const reportData = await appService.generateDailyReport();
    const { aggregated, userTotals: userTotalsRaw } = reportData as {
      aggregated: any[];
      userTotals: any[];
    };

    if (aggregated.length === 0) {
      return ctx.reply("ယနေ့အတွက် အော်ဒါမရှိသေးပါ။");
    }

    const grouped: Record<
      string,
      {
        menuName: string;
        riceOnly: { count: number; users: string[] };
        curryOnly: { count: number; users: string[] };
        combo: { count: number; users: string[] };
        revenue: number;
      }
    > = {};

    let totalRiceOnly = 0;
    let totalCurryOnly = 0;
    let totalCombo = 0;
    let totalRevenue = 0;

    aggregated.forEach((item) => {
      if (!grouped[item.menuId]) {
        grouped[item.menuId] = {
          menuName: item.menuName,
          riceOnly: { count: 0, users: [] },
          curryOnly: { count: 0, users: [] },
          combo: { count: 0, users: [] },
          revenue: 0,
        };
      }

      const qty = item.totalQuantity || 0;
      const amount = item.totalRevenue || 0;
      const usersArray: string[] = item.users || [];

      if (item.orderType === "RICE_ONLY") {
        grouped[item.menuId].riceOnly.count += qty;
        grouped[item.menuId].riceOnly.users.push(...usersArray);
        totalRiceOnly += qty;
      }
      if (item.orderType === "CURRY_ONLY") {
        grouped[item.menuId].curryOnly.count += qty;
        grouped[item.menuId].curryOnly.users.push(...usersArray);
        totalCurryOnly += qty;
      }
      if (item.orderType === "CURRY_WITH_RICE") {
        grouped[item.menuId].combo.count += qty;
        grouped[item.menuId].combo.users.push(...usersArray);
        totalCombo += qty;
      }

      grouped[item.menuId].revenue += amount;
      totalRevenue += amount;
    });

    let text = "📋 *ယနေ့အော်ဒါချုပ်စာရင်း*\n\n";
    for (const key in grouped) {
      const g = grouped[key];
      text += `🔹 *${g.menuName}*\n`;
      if (g.riceOnly.count > 0)
        text += `   🍚 ထမင်း: ${g.riceOnly.count} ပွဲ _(${g.riceOnly.users.join(", ")})_\n`;
      if (g.curryOnly.count > 0)
        text += `   🍛 ဟင်း: ${g.curryOnly.count} ပွဲ _(${g.curryOnly.users.join(", ")})_\n`;
      if (g.combo.count > 0)
        text += `   🍱 ထမင်း+ဟင်း: ${g.combo.count} ပွဲ _(${g.combo.users.join(", ")})_\n`;
      text += `   💵 ရငွေ: ${g.revenue} THB\n\n`;
    }

    const totalRicePortions = totalRiceOnly + totalCombo;

    text += `📊 *စုစုပေါင်းအချက်အလက်*\n`;
    text += `------------------------\n`;
    if (totalRiceOnly > 0) text += `🍚 ထမင်းသက်သက် ➖ ${totalRiceOnly} ပွဲ\n`;
    if (totalCurryOnly > 0) text += `🍛 ဟင်းသက်သက် ➖ ${totalCurryOnly} ပွဲ\n`;
    if (totalCombo > 0) text += `🍱 ထမင်း+ဟင်း     ➖ ${totalCombo} ပွဲ\n`;
    text += `------------------------\n`;
    if (totalRicePortions > 0)
      text += `🔥 လိုအပ်ချက် ထမင်းပွဲရေ ➖ *${totalRicePortions}* ပွဲ\n`;
    text += `💰 စုစုပေါင်းရငွေ ➖ *${totalRevenue}* THB\n\n`;

    text += `👤 *တစ်ဦးချင်း ကျသင့်ငွေ*\n`;
    text += `------------------------\n`;

    for (const u of userTotalsRaw) {
      text += `🔸 ${u.userName}: ${u.totalAmount} THB\n`;
    }

    await ctx.replyWithMarkdown(text);
  });
}
