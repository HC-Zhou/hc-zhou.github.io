import type { Locale } from "./content";

export const about = {
  "zh-CN": {
    greeting: "你好，我是",
    bio: "我是一名独立开发者，喜欢琢磨怎么让程序看懂图像、听懂人说的话。",
    voice: {
      title: "AI Agent 应用",
      text: "我做了一个语音助手，可以和你聊聊镜头里的画面。遇到感兴趣的细节，你随时可以打断它，接着问。",
    },
    vision: {
      title: "图像分割",
      text: "我用算法给遥感影像里的每个像素分类，勾勒出建筑、植被和车辆各自的轮廓。",
    },
    github: "在 GitHub 上看我的代码",
  },
  en: {
    greeting: "Hi, I’m",
    bio: "I’m an independent developer working with images and speech.",
    voice: {
      title: "AI agents",
      text: "I built a voice assistant that talks about what your camera sees. You can interrupt it mid-sentence to ask a follow-up.",
    },
    vision: {
      title: "Image segmentation",
      text: "I use algorithms to trace the outlines of buildings, vegetation and vehicles in aerial images, one pixel at a time.",
    },
    github: "See my code on GitHub",
  },
} satisfies Record<Locale, object>;
