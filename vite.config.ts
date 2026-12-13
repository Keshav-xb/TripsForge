import { jsxLocPlugin } from "@builder.io/vite-plugin-jsx-loc";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";
import { vitePluginManusRuntime as vitePluginHostedRuntime } from "vite-plugin-manus-runtime";

const plugins = [react(), tailwindcss(), jsxLocPlugin(), vitePluginHostedRuntime()];

function manualChunks(id: string) {
  if (!id.includes("node_modules")) return;

  const packagePath = id.split("node_modules/").pop() ?? "";

  if (/^(react|react-dom|scheduler)(\/|$)/.test(packagePath)) return "react-vendor";
  if (/^(@radix-ui|@floating-ui)(\/|$)/.test(packagePath)) return "ui-primitives";
  if (/^(recharts|d3-)(\/|$)/.test(packagePath)) return "charts-vendor";
  if (/^(framer-motion|motion|motion-dom|motion-utils)(\/|$)/.test(packagePath)) return "motion-vendor";
  if (/^(@supabase|@tanstack|@trpc|superjson)(\/|$)/.test(packagePath)) return "data-vendor";
  if (/^(date-fns|react-day-picker)(\/|$)/.test(packagePath)) return "date-vendor";
  if (/^lucide-react(\/|$)/.test(packagePath)) return "icons-vendor";
}

export default defineConfig({
  plugins,
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks,
      },
    },
  },
  server: {
    host: true,
    allowedHosts: ["localhost", "127.0.0.1"],
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
