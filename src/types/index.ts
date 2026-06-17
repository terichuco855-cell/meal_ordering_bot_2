import { Context, Scenes } from "telegraf";

export interface MySession extends Scenes.WizardSessionData {}

export interface CustomSession extends Scenes.WizardSession<MySession> {
  orderState?: {
    menuId?: string;
    orderType?: "RICE_ONLY" | "CURRY_ONLY" | "CURRY_WITH_RICE";
    quantity?: number;
  };
  menuState?: {
    editingMenuId?: string;
  };
}

export interface MyContext extends Context {
  session: CustomSession;
  scene: Scenes.SceneContextScene<MyContext, Scenes.WizardSessionData>;
  wizard: Scenes.WizardContextWizard<MyContext> & { state: any };
}
