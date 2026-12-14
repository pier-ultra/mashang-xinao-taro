/**
 * JSCPP 引擎（engine/lib 下的 CommonJS 构建产物）类型声明。
 * 引擎本体无 UI 依赖，微信小程序 / H5 均可直接打包引用。
 */
declare module '*engine/lib/commonjs' {
    /** 调试模式下某个作用域变量的信息 */
    export interface DebugVar {
        name: string
        type: string
        value: string
    }

    /** 当前执行的 AST 节点（含源码位置） */
    export interface DebugNode {
        type: string | null
        sLine: number
        sColumn: number
        eLine: number
        eColumn: number
    }

    /** debug: true 时 run() 返回的调试器实例 */
    export interface CppDebugger {
        /** 程序是否已执行完毕 */
        done: boolean
        /** 单步执行一条语句；返回 false 表示仍在运行，否则为返回值 */
        next(): false | { v: number } | number
        /** 运行到下一个满足停机条件的位置（默认：行变化） */
        continue(): false | { v: number } | number
        /** 当前语句节点位置 */
        nextNode(): DebugNode
        /** 当前语句的源码文本 */
        nextNodeText(): string
        /** 不带参：列出当前所有作用域变量；带参：读取单个变量 */
        variable(name?: string): DebugVar[] | { type: string; value: unknown }
    }

    const JSCPP: {
        /**
         * 运行 C++ 代码。
         * @returns 普通模式返回 main 的退出码（number）；debug: true 时返回 CppDebugger
         * 程序输出通过 options.stdio.write 回调送出
         */
        run: (code: string, input: string, options?: Record<string, unknown>) => number | CppDebugger
    }
    export default JSCPP
}
