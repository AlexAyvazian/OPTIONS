import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins:[react(),tailwindcss()],
  resolve:{
    alias:{
      "@/components/smoothui/lib/animation":path.resolve(__dirname,"./src/components/smoothui/lib/animation.ts"),
      "@":path.resolve(__dirname,"./src/aceternity"),
      "@repo/smoothui/components/pinned-list":path.resolve(__dirname,"./src/components/smoothui/pinned-list/index.tsx"),
      "@repo/smoothui/components/glass-card":path.resolve(__dirname,"./src/components/smoothui/glass-card/index.tsx"),
      "@repo/smoothui/components/smooth-button":path.resolve(__dirname,"./src/components/smoothui/smooth-button/index.tsx"),
      "@smoothui/data/people":path.resolve(__dirname,"./src/smoothui-data/people.ts"),
      "@repo/smoothui/components/animated-list":path.resolve(__dirname,"./src/components/smoothui/animated-list/index.tsx"),
      "@repo/smoothui/components/number-flow":path.resolve(__dirname,"./src/components/smoothui/number-flow/index.tsx"),
      "@repo/shadcn-ui/lib/utils":path.resolve(__dirname,"./src/shadcn-utils.ts"),
      "@docs/hooks/use-outside-press":path.resolve(__dirname,"./src/docs-hooks/use-outside-press.ts"),
      "@repo/smoothui/components/content-skeleton":path.resolve(__dirname,"./src/components/smoothui/content-skeleton/index.tsx"),
      "@repo/smoothui/components/glow-hover-card":path.resolve(__dirname,"./src/components/smoothui/glow-hover-card/index.tsx"),
      "@repo/smoothui/components/border-beam":path.resolve(__dirname,"./src/components/smoothui/border-beam/index.tsx"),
      "@repo/smoothui/components/switchboard-card":path.resolve(__dirname,"./src/components/smoothui/switchboard-card/index.tsx"),
      "@repo/smoothui/components/count-badge":path.resolve(__dirname,"./src/components/smoothui/count-badge/index.tsx"),
      "@repo/smoothui/components":path.resolve(__dirname,"./src/components/smoothui/tweet-card/index.tsx"),
      "@repo/smoothui-utils":path.resolve(__dirname,"./src/smoothui-utils/index.ts"),
    },
  },
  build:{
    outDir:"public",
    emptyOutDir:true,
    sourcemap:true,
    target:"es2022",
    rollupOptions:{
      output:{
        entryFileNames:"app.js",
        chunkFileNames:"chunks/[name]-[hash].js",
        assetFileNames:(assetInfo)=>assetInfo.name?.endsWith(".css")
          ?"styles.css"
          :"assets/[name]-[hash][extname]",
      },
    },
  },
});
