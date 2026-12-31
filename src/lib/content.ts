export const siteName = "HC-ZHOU";
export const showProjects = false;

export type Locale = "zh-CN" | "en";

export const copy = {
  "zh-CN": {
    role: "独立开发者",
    intro: "兴趣：Agent 应用开发，算法应用开发",
    work: "精选项目",
    more: "全部仓库",
    top: "回到顶部",
    home: "首页",
    menu: "导航",
    about: "个人介绍",
    skip: "跳到项目",
    theme: "浅色模式",
    portrait: "金色双辫的女孩眨着眼，比了个剪刀手",
    scatter: "让头像粒子散开再聚拢",
  },
  en: {
    role: "Independent Developer",
    intro: "Interests: AI agent apps and applied algorithms",
    work: "Selected projects",
    more: "All repositories",
    top: "Back to top",
    home: "Home",
    menu: "Menu",
    about: "About me",
    skip: "Skip to projects",
    theme: "Light mode",
    portrait: "A girl with blonde braids winks and flashes a peace sign",
    scatter: "Scatter and regroup the portrait particles",
  },
};

export const projects = [
  {
    name: "HST-UNet",
    "zh-CN": "从遥感影像中逐像素分辨建筑、植被和车辆。",
    en: "Identify buildings, vegetation and vehicles in aerial imagery, pixel by pixel.",
  },
  {
    name: "gpt-codex-client",
    "zh-CN": "用 Python 流式读取 ChatGPT 和 Codex 的回复。",
    en: "Stream responses from ChatGPT and Codex in Python.",
  },
  {
    name: "SightTalk-AI",
    "zh-CN": "用语音聊聊镜头前的画面，随时打断，接着问。",
    en: "Talk about what your camera sees. Interrupt and ask a follow-up anytime.",
  },
];
