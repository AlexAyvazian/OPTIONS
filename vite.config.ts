import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins:[react()],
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
