import { Scenes, Markup } from "telegraf";
import { MyContext } from "../types/index.js";
import { AppService } from "../services/appService.js";
import { OrderTypeLabels } from "../constants/index.js";

const appService = new AppService();

export const orderWizard = new Scenes.WizardScene<MyContext>(
  "ORDER_WIZARD",
  async (ctx) => {
    // Step 1: Ask for Order Type
    if (ctx.session.orderState?.orderType === "RICE_ONLY") {
      await ctx.reply("🔢 အရေအတွက်ထည့်ပါ\n*(ဥပမာ - ၁၊ ၂၊ ၃)*", {
        parse_mode: "Markdown",
      });
      ctx.wizard.selectStep(2);
      return;
    }

    await ctx.reply(
      "🍽️ အမျိုးအစားရွေးချယ်ပါ",
      Markup.inlineKeyboard([
        [
          Markup.button.callback(
            `🍛 ${OrderTypeLabels.CURRY_ONLY}`,
            "type_CURRY_ONLY",
          ),
        ],
        [
          Markup.button.callback(
            `🍱 ${OrderTypeLabels.CURRY_WITH_RICE}`,
            "type_CURRY_WITH_RICE",
          ),
        ],
        [Markup.button.callback("❌ ဖျက်သိမ်းမည်", "cancel_order")],
      ]),
    );
    return ctx.wizard.next();
  },
  async (ctx) => {
    // Step 2: Handle Order Type selection and ask for Quantity
    if (ctx.callbackQuery && "data" in ctx.callbackQuery) {
      const data = ctx.callbackQuery.data;
      if (data === "cancel_order") {
        await ctx.reply("⚠️ အော်ဒါမှာခြင်းကို ဖျက်သိမ်းလိုက်ပါသည်။");
        return ctx.scene.leave();
      }

      if (data.startsWith("type_")) {
        const orderType = data.replace("type_", "") as
          | "RICE_ONLY"
          | "CURRY_ONLY"
          | "CURRY_WITH_RICE";
        ctx.session.orderState = { ...ctx.session.orderState, orderType };
        await ctx.reply("🔢 အရေအတွက်ထည့်ပါ\n*(ဥပမာ - ၁၊ ၂၊ ၃)*", {
          parse_mode: "Markdown",
        });
        return ctx.wizard.next();
      }
    }
    await ctx.reply("⚠️ ကျေးဇူးပြု၍ အပေါ်မှ ခလုတ်များကိုနှိပ်ပါ။");
    return undefined; // wait for input
  },
  async (ctx) => {
    // Step 3: Handle Quantity and save
    if (ctx.message && "text" in ctx.message) {
      const qtyText = ctx.message.text;
      const quantity = parseInt(qtyText, 10);

      if (isNaN(quantity) || quantity <= 0) {
        await ctx.reply("⚠️ ကျေးဇူးပြု၍ မှန်ကန်သော အရေအတွက်ဂဏန်းကိုသာထည့်ပါ။");
        return undefined; // stay in current step
      }

      ctx.session.orderState = { ...ctx.session.orderState, quantity };

      // Save order
      try {
        const { menuId, orderType } = ctx.session.orderState!;
        if (!menuId || !orderType)
          throw new Error("Missing order tracking data.");

        const user = await appService.getUser(ctx.from!.id.toString());
        if (!user) throw new Error("User not registered.");

        const orderItem = await appService.addOrderItem(
          user.id,
          menuId,
          orderType,
          quantity,
        );
        const menu = await appService.getMenuById(menuId);

        const typeLabel =
          OrderTypeLabels[orderType as keyof typeof OrderTypeLabels];
        await ctx.reply(
          `✅ *အော်ဒါမှတ်သားပြီးပါပြီ*\n\n🔹 *${menu?.name}* ${typeLabel} x${quantity}\n\n💰 ကျသင့်ငွေ = *${orderItem.subtotal} THB*`,
          { parse_mode: "Markdown" },
        );
        return ctx.scene.leave();
      } catch (e: any) {
        await ctx.reply(`❌ အော်ဒါမှတ်၍မရပါ: ${e.message}`);
        return ctx.scene.leave();
      }
    }

    await ctx.reply("⚠️ ကျေးဇူးပြု၍ အရေအတွက်ဂဏန်းကိုသာထည့်ပါ။");
    return undefined;
  },
);
