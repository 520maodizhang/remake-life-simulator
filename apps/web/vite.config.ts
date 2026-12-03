import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const dataSplitRule = {
    test: /[\\/]packages[\\/]data[\\/]|@remake\/data/,
    priority: 40,
    debugName: 'data-chunks',
    name(id: string) {
        const name = id.split(/[\/\\]/).pop()!
        const baseName = name.substring(0, name.lastIndexOf('.'))
        if (baseName && baseName !== 'index') return `data-${baseName}`
        return null
    },
}

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    resolve: { tsconfigPaths: true },
    base: './',
    build: {
        // age.ts 是数组字面量（gzip 后约 22KB），已按数据文件拆成独立 chunk。
        // 阈值设为 900：高于此值会提示，但不再靠拉高阈值掩盖问题。
        chunkSizeWarningLimit: 900,
        rolldownOptions: {
            output: {
                codeSplitting: {
                    minSize: 1024,
                    groups: [dataSplitRule],
                },
            },
        },
    },
})
