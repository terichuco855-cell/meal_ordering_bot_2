import { Telegraf, session } from "telegraf";
import express from "express";
import dotenv from "dotenv";
import { MyContext } from "./types/index.js";
import { stage } from "./scenes/index.js";
import { setupCommands as setupUserCommands } from "./commands/userCommands.js";
import { setupAdminCommands } from "./commands/adminCommands.js";
import { setupHandlers } from "./handlers/index.js";
import { registerUser } from "./middleware/index.js";
import { AppService } from "./services/appService.js";

dotenv.config();

const BOT_TOKEN = process.env.BOT_TOKEN;

if (!BOT_TOKEN || BOT_TOKEN === "YOUR_TELEGRAM_BOT_TOKEN") {
  console.warn(
    "BOT_TOKEN is missing or invalid. Bot will not start correctly.",
  );
}

const bot = new Telegraf<MyContext>(BOT_TOKEN || "");
const appService = new AppService();

// Middleware
bot.use(session());
bot.use(stage.middleware());
bot.use(registerUser);

// Controllers
setupUserCommands(bot);
setupAdminCommands(bot);
setupHandlers(bot);

// We run Express to bind to port 3000 required by Cloud Run / AI Studio
const app = express();
const PORT = 3000;
const APP_URL = process.env.APP_URL;

app.use(express.json());

app.get("/", (req, res) => {
  res.send(
    "Telegram Food Ordering Bot is running. Send /start to the bot on Telegram.",
  );
});

// Setup webhook or polling
// We default to polling since AI Studio dev environments are behind auth proxies
// which block Telegram's incoming webhook requests.
console.log("Using long polling for Telegram Bot...");

if (BOT_TOKEN && BOT_TOKEN !== "YOUR_TELEGRAM_BOT_TOKEN") {
  bot
    .launch()
    .then(async () => {
      console.log(
        "Telegram bot is successfully up and running with long polling.",
      );

      // Seed default Rice Only menu
      await appService.getRiceMenu();

      // Set up commands so they appear in the auto-complete menu
      await bot.telegram.setMyCommands([
        { command: "start", description: "Bot ကို စတင်ရန်" },
        { command: "menu", description: "ယနေ့မီနူးကြည့်ရန်" },
        { command: "myorder", description: "ကိုယ်ပိုင်အော်ဒါကြည့်ရန်" },
        { command: "help", description: "ရနိုင်သော command များပြရန်" },
        { command: "menu_create", description: "ADMIN: မီနူးအသစ်ထည့်ရန်" },
        { command: "menu_list", description: "ADMIN: မီနူးများပြင်ရန်" },
        {
          command: "open_order",
          description: "ADMIN: အော်ဒါကောက်ခြင်းဖွင့်ရန်",
        },
        {
          command: "close_order",
          description: "ADMIN: အော်ဒါကောက်ခြင်းပိတ်ရန်",
        },
        {
          command: "set_deadline",
          description: "ADMIN: အော်ဒါပိတ်ချိန်သတ်မှတ်ရန်",
        },
        { command: "report", description: "ADMIN: အော်ဒါချုပ် စာရင်းကြည့်ရန်" },
        { command: "reset_menu", description: "ADMIN: မီနူးများရှင်းရန်" },
        { command: "admins", description: "SUPER_ADMIN: Admin စာရင်း" },
        { command: "add_admin", description: "SUPER_ADMIN: Admin အသစ်ထည့်" },
        { command: "remove_admin", description: "SUPER_ADMIN: Admin ဖျက်" },
        {
          command: "reset_orders",
          description: "SUPER_ADMIN: ယနေ့အော်ဒါများရှင်းရန်",
        },
      ]);
    })
    .catch((err) => {
      console.error("Failed to start bot:", err);
    });
} else {
  console.log("Bot token not available. Please set BOT_TOKEN in your secrets.");
}

app.listen(PORT, () => {
  console.log(`Server is listening on port ${PORT}`);
});

// Enable graceful stop
process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
