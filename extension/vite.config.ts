import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";
import { copyFileSync, mkdirSync, existsSync } from "fs";

// manifest.json과 popup.css, popup.html을 dist에 복사하는 플러그인
function copyExtensionFiles() {
  return {
    name: "copy-extension-files",
    closeBundle() {
      // dist 디렉토리 구조 생성
      const dirs = ["dist", "dist/popup", "dist/background", "dist/content", "dist/icons"];
      for (const dir of dirs) {
        if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
      }
      // 정적 파일 복사
      copyFileSync("manifest.json", "dist/manifest.json");
      copyFileSync("popup/popup.html", "dist/popup/popup.html");
      copyFileSync("popup/popup.css", "dist/popup/popup.css");
    },
  };
}

export default defineConfig({
  plugins: [react(), copyExtensionFiles()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, "popup/popup.tsx"),
        service_worker: resolve(__dirname, "background/service_worker.ts"),
        content: resolve(__dirname, "content/content.ts"),
      },
      output: {
        entryFileNames: (chunk) => {
          if (chunk.name === "popup") return "popup/popup.js";
          if (chunk.name === "service_worker") return "background/service_worker.js";
          if (chunk.name === "content") return "content/content.js";
          return "[name]/[name].js";
        },
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: "[name][extname]",
      },
    },
  },
});
