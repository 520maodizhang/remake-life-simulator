import { defineConfig } from 'eslint/config'
import parser from '@typescript-eslint/parser'
import plugin from '@typescript-eslint/eslint-plugin'

export default defineConfig([
    {
        // 全局忽略：只带 ignores、不带 files 的对象才是「完全不扫描」
        ignores: ['dist/**', 'dist-single/**', 'node_modules/**'],
    },
    {
        files: ['**/*.{js,jsx,ts,tsx}'],
    },
    {
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
            parser,
            parserOptions: {
                ecmaFeatures: {
                    jsx: true,
                },
            },
        },
        // @ts-ignore
        plugins: { '@typescript-eslint': plugin },
    },
])
