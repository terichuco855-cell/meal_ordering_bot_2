import { Telegraf, Markup } from "telegraf";
import { MyContext } from "../types/index.js";
import { AppService } from "../services/appService.js";
import { hasRole } from "../middleware/index.js";

const appService = new AppService();

export function setupCommands(bot: Telegraf<MyContext>) {
  bot.start(async (ctx) => {
    await appService.upsertUser(
      ctx.from!.id.toString(),
      ctx.from!.username,
      ctx.from!.first_name,
    );
    return ctx.reply(
      "👋 Food Ordering Bot မှကြိုဆိုပါတယ်!\n\nအောက်ပါခလုတ်များကိုနှိပ်၍ အသုံးပြုနိုင်ပါသည်။\n\n📌 အော်ဒါတင်ရန်: /menu\n📌 မိမိအော်ဒါကြည့်ရန်: /myorder\n📌 အခြားအကူအညီများ: /help",
      Markup.keyboard([
        ["🍽️ ယနေ့မီနူးကြည့်ရန်", "📋 ကိုယ်ပိုင်အော်ဒါကြည့်ရန်"],
      ]).resize(),
    );
  });

  // Then we need to map those keyboard button texts to the commands
  bot.hears("🍽️ ယနေ့မီနူးကြည့်ရန်", async (ctx) => {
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

  bot.hears("📋 ကိုယ်ပိုင်အော်ဒါကြည့်ရန်", async (ctx) => {
    // Call myorder command logic
    await handleMyOrder(ctx, appService);
  });

  bot.help(async (ctx) => {
    const user = await appService.getUser(ctx.from!.id.toString());
    const isAdmin = user && hasRole(user.role, "ADMIN");

    let helpText =
      "📚 <b>ရနိုင်သော Command များ</b>\n\n" +
      "🔹 /start - Bot ကိုစတင်ရန်\n" +
      "🔹 /menu - ယနေ့မီနူးကြည့်ရန်\n" +
      "🔹 /myorder - ကိုယ်ပိုင်အော်ဒါကြည့်ရန် သို့မဟုတ် ပြင်ရန်\n" +
      "🔹 /help - အကူအညီများပြရန်\n";

    if (isAdmin) {
      helpText +=
        "\n🛠 <b>Admin (စီမံခန့်ခွဲသူ) Command များ</b>\n" +
        "🔸 /menu_create - မီနူးအသစ်ထည့်ရန်\n" +
        "🔸 /menu_list - မီနူးများပြင်ရန် သို့မဟုတ် ဖျက်ရန်\n" +
        "🔸 /open_order - အော်ဒါကောက်ခြင်းဖွင့်ရန်\n" +
        "🔸 /close_order - အော်ဒါကောက်ခြင်းပိတ်ရန်\n" +
        "🔸 /set_deadline - အော်ဒါပိတ်ချိန်သတ်မှတ်ရန်\n" +
        "🔸 /report - အော်ဒါချုပ် စာရင်းကြည့်ရန်\n" +
        "🔸 /reset_menu - မီနူးအဟောင်းများကိုဖျက်ရန်\n";
    }

    if (user && hasRole(user.role, "SUPER_ADMIN")) {
      helpText +=
        "\n👑 <b>Super Admin Command များ</b>\n" +
        "🔺 /admins - Admin စာရင်းကြည့်ရန်\n" +
        "🔺 /add_admin @username - Admin အသစ်ထည့်ရန်\n" +
        "🔺 /remove_admin @username - Admin ဖျက်ရန်\n" +
        "🔺 /reset_orders - ယနေ့အော်ဒါများရှင်းရန်\n";
    }

    return ctx.replyWithHTML(helpText);
  });

  bot.command("menu", async (ctx) => {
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

  const handleMyOrder = async (ctx: any, appService: AppService) => {
    const user = await appService.getUser(ctx.from!.id.toString());
    if (!user) return ctx.reply("⚠️ ကျေးဇူးပြု၍ /start ကိုအရင်နှိပ်ပါ။");

    const order = await appService.getMyOrder(user.id);

    if (!order || order.orderItems.length === 0) {
      return ctx.reply(
        "🤷‍♂️ ယနေ့အတွက် အော်ဒါမရှိသေးပါ။",
        Markup.inlineKeyboard([
          [Markup.button.callback("🍽️ အော်ဒါမှာမည်", "view_menu")],
        ]),
      );
    }

    let text = "📋 *My Order*\n\n";
    let total = 0;

    order.orderItems.forEach((item, index) => {
      let typeStr = "";
      if (item.orderType === "RICE_ONLY") typeStr = "Rice Only 🍚";
      if (item.orderType === "CURRY_ONLY") typeStr = "Curry Only 🍛";
      if (item.orderType === "CURRY_WITH_RICE") typeStr = "+ Rice 🍱";

      text += `🔸 ${index + 1}. *${item.menu.name}* (${typeStr}) x${item.quantity}\n`;
      total += item.subtotal;
    });

    text += `\n💰 *Total = ${total} Baht*`;

    await ctx.reply(text, {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [
          Markup.button.callback("✏️ Edit Item", `edit_item_list`),
          Markup.button.callback("🗑 Delete Item", `del_item_list`),
        ],
        [Markup.button.callback("➕ Add More", "view_menu")],
      ]),
    });
  };

  bot.command("myorder", async (ctx) => {
    await handleMyOrder(ctx, appService);
  });
}
