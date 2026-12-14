import path from 'path'
import { defineConfig, type UserConfigExport } from '@tarojs/cli'

import devConfig from './dev'
import prodConfig from './prod'

// 引擎依赖（lodash/printf）在 Node 环境分支引用了内置模块 util/stream，
// 小程序与 H5 端用浏览器垫片替换（绝对路径，避免别名自引用造成解析递归）
const nodeShims = {
    resolve: {
        fallback: {
            util: path.resolve(__dirname, '..', 'node_modules', 'util'),
            stream: path.resolve(__dirname, '..', 'node_modules', 'stream-browserify')
        }
    }
}

// 垫片包内部裸引用了 process（如 process.nextTick），
// 用 ProvidePlugin 注入浏览器版 process 对象
function applyShims(chain: { merge: Function; plugin: Function }) {
    chain.merge(nodeShims)
    chain.plugin('process-shim').use(require('webpack').ProvidePlugin, [
        { process: 'process/browser.js' }
    ])
}

export default defineConfig(async (merge) => {
    const baseConfig: UserConfigExport = {
        projectName: 'mashang-xinao-taro',
        date: '2026-12-13',
        designWidth: 750,
        deviceRatio: {
            640: 2.34 / 2,
            750: 1,
            375: 2,
            828: 1.81 / 2
        },
        sourceRoot: 'src',
        // h5 与小程序分开输出，避免互相覆盖
        outputRoot: process.env.TARO_ENV === 'h5' ? 'dist-h5' : 'dist',
        plugins: [],
        defineConstants: {},
        copy: { patterns: [], options: {} },
        framework: 'react',
        compiler: 'webpack5',
        mini: {
            webpackChain(chain) {
                applyShims(chain)
            }
        },
        h5: {
            webpackChain(chain) {
                applyShims(chain)
            }
        }
    }
    if (process.env.NODE_ENV === 'development') {
        return merge({}, baseConfig, devConfig)
    }
    return merge({}, baseConfig, prodConfig)
})
