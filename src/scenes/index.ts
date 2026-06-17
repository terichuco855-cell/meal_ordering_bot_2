import { Scenes } from "telegraf";
import { orderWizard } from "./orderWizard.js";
import { menuCreateWizard } from "./menuCreateWizard.js";
import { menuEditWizard } from "./menuEditWizard.js";
import { resetDbWizard } from "./resetDbWizard.js";
import { MyContext } from "../types/index.js";

export const stage = new Scenes.Stage<MyContext>([
  orderWizard,
  menuCreateWizard,
  menuEditWizard,
  resetDbWizard,
]);
