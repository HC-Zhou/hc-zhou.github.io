import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://hc-zhou.github.io",
  output: "static",
  // Keep Astro's floating toolbar clear of the bottom-center projects link.
  devToolbar: { enabled: false },
});
