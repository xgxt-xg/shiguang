import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { fileURLToPath } from "node:url";
const asset = (file: string) =>
  fileURLToPath(new URL("./src/web/" + file, import.meta.url));
export default defineConfig(({ mode }) => {
  const web = mode === "web";
  return {
    base: "./",
    resolve: {
      alias: web
        ? [
            { find: "./chef.png", replacement: asset("chef.webp") },
            { find: "./emoji.json", replacement: asset("faces.json") },
            {
              find: "@fontsource/zcool-kuaile/files/zcool-kuaile-chinese-simplified-400-normal.woff2",
              replacement: asset("display.woff"),
            },
          ]
        : [],
    },
    plugins: [
      react(),
      tailwind(),
      web
        ? {
            name: "web-manifest",
            transformIndexHtml(html: string) {
              return html.replace(
                "</head>",
                '<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./icon-192.png"></head>',
              );
            },
          }
        : viteSingleFile(),
    ],
    build: {
      outDir: web ? "dist-web" : "dist",
      chunkSizeWarningLimit: 4000,
      ...(web
        ? {
            assetsInlineLimit: 0,
            rollupOptions: {
              output: { manualChunks: { react: ["react", "react-dom"] } },
            },
          }
        : {}),
    },
  };
});
