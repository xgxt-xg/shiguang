import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.shiguang.eatwhat",
  appName: "食光签",
  webDir: "dist-web",
  plugins: { SystemBars: { style: "LIGHT", insetsHandling: "native" } },
  backgroundColor: "#fffbf5",
};
export default config;
