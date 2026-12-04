import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * 单文件构建：产出可以直接双击打开的 HTML。
 *
 * 常规定制产物（vite.config.ts）是多文件 ES module，用 file:// 打开会被
 * 浏览器的 CORS 拦掉（origin null 不能加载 module 脚本）。这里把它压成
 * 一个 iife 包：没有 import/export，也就不需要任何外部请求。
 *
 * 用法：pnpm exec vite build --config vite.config.single.ts
 * 产物：apps/web/dist-single/（随后由 scripts/make-single-html.py 内联成单文件）
 */
export default defineConfig({
    plugins: [react()],
    resolve: { tsconfigPaths: true },
    base: './',
    build: {
        outDir: 'dist-single',
        emptyOutDir: true,
        cssCodeSplit: false,
        assetsInlineLimit: 10_000_000,
        rolldownOptions: {
            output: {
                format: 'iife',
                inlineDynamicImports: true,
                codeSplitting: false,
            },
        },
    },
})
