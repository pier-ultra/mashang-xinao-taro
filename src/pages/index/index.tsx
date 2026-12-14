import { useEffect, useRef, useState } from 'react'
import { View, Text, Button, Textarea } from '@tarojs/components'
import Taro, { useShareAppMessage, useShareTimeline } from '@tarojs/taro'
import JSCPP, { type CppDebugger, type DebugVar } from '../../../engine/lib/commonjs'
import { EXAMPLES } from '../../examples'
import './index.scss'

// continue 模式的单步保险丝：超过该步数视为疑似死循环，暂停调试
const CONTINUE_STEP_LIMIT = 200000

export default function Index() {
    // 初始载入第一个示例（Hello World）；loadedIdx 记录当前示例，手动改码后置 -1
    const [code, setCode] = useState(EXAMPLES[0].code)
    const [stdin, setStdin] = useState(EXAMPLES[0].stdin)
    const [loadedIdx, setLoadedIdx] = useState(0)
    const [pickerOpen, setPickerOpen] = useState(false)
    const [output, setOutput] = useState('')
    const [running, setRunning] = useState(false)

    // ---- 调试状态 ----
    const dbgRef = useRef<CppDebugger | null>(null)
    const bufferRef = useRef<string[]>([])
    const [debugging, setDebugging] = useState(false)
    const [dbgLine, setDbgLine] = useState(0)
    const [dbgStmt, setDbgStmt] = useState('')
    const [dbgVars, setDbgVars] = useState<DebugVar[]>([])
    const [dbgExit, setDbgExit] = useState<number | null>(null)

    // 开启右上角菜单的「转发给朋友」「分享到朋友圈」，同时点亮「复制链接」
    useShareAppMessage(() => ({
        title: loadedIdx >= 0
            ? `马上小信奥：${EXAMPLES[loadedIdx].name} —— 粘贴代码，点一下就出结果`
            : '马上小信奥 C++ 试跑器：不用装软件，点一下就出结果',
        path: '/pages/index/index'
    }))
    useShareTimeline(() => ({ title: '马上小信奥 C++ 试跑器：粘贴代码，点一下就出结果' }))

    // 进入时展示欢迎指引弹层（自制弹层，排版可控：步骤分条、层次分明）
    const [welcomeOpen, setWelcomeOpen] = useState(true)
    // 底部完整使用须知：默认折叠，点击展开
    const [noticeOpen, setNoticeOpen] = useState(false)
    // 从弹层跳到页面底部的完整「使用须知」
    const goNotice = () => {
        setWelcomeOpen(false)
        setNoticeOpen(true)
        Taro.pageScrollTo({ scrollTop: 99999, duration: 300 })
    }

    const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

    // 常见报错的人话提示：保留原英文，末尾追加中文提示
    const hintFor = (msg: string): string => {
        if (msg.indexOf('method main is not defined') !== -1) {
            return '程序要有一个 main() 函数哦：int main() { ... return 0; }'
        }
        let m = msg.match(/variable (cout|cin|endl) does not exist/)
        if (m) {
            return '别忘了开头写 #include <iostream> 和 using namespace std;'
        }
        m = msg.match(/variable (\w+) does not exist/)
        if (m) {
            return '变量 "' + m[1] + '" 还没定义：检查是不是拼错了，或忘了先声明'
        }
        m = msg.match(/method (\w+) is not defined/)
        if (m) {
            return '函数 "' + m[1] + '" 还没定义：检查是不是拼错了'
        }
        let lm = msg.match(/cannot find library: (\S+)/)
        if (lm) {
            return '头文件 "' + lm[1] + '" 找不到，常用的是 #include <iostream>'
        }
        if (msg.indexOf('Time limit exceeded') !== -1) {
            return '程序可能停不下来（死循环），检查一下循环条件哦'
        }
        if (/Expected [\s\S]*?";"/.test(msg) || msg.indexOf("Expected ';'") !== -1) {
            return '是不是漏了分号 ; ？'
        }
        lm = msg.match(/line (\d+) \(column \d+\)/)
        if (msg.indexOf('Parsing Failure') !== -1 && lm) {
            return '第 ' + lm[1] + ' 行附近有写错的地方，检查括号、引号是否配对'
        }
        if (msg.indexOf('Preprocessing Failure') !== -1) {
            return '预处理阶段出错，检查 #include 行和宏定义的写法'
        }
        return ''
    }
    const errMsg = (e: unknown) => {
        const m = errText(e)
        const h = hintFor(m)
        return h ? m + '\n提示：' + h : m
    }

    const makeConfig = () => ({
        stdio: {
            write(s: string) {
                bufferRef.current.push(s)
            }
        },
        // 普通运行模式下的死循环保护；调试模式按步数保险丝控制
        maxTimeout: 10000
    })

    /** 用调试器当前状态刷新面板 */
    const refreshPanel = (d: CppDebugger) => {
        const node = d.nextNode()
        setDbgLine(node.sLine >= 0 ? node.sLine : 0)
        setDbgStmt(d.nextNodeText())
        setDbgVars(d.variable() as DebugVar[])
        setOutput(bufferRef.current.join(''))
    }

    /** 调试结束：显示全部输出与退出码 */
    const finishDebug = (exit: number) => {
        setDbgExit(exit)
        setDbgLine(0)
        setDbgStmt('（程序已结束）')
        setOutput(bufferRef.current.join('') + `\n（调试结束，退出码 ${exit}）`)
    }

    const stepFrom = (d: CppDebugger) => {
        try {
            const r = d.next()
            if (r !== false) {
                finishDebug(typeof r === 'object' && r !== null ? r.v : (r as number))
            } else {
                refreshPanel(d)
            }
        } catch (e) {
            setOutput(bufferRef.current.join('') + '\n运行出错：' + errMsg(e))
            setDebugging(false)
            dbgRef.current = null
        }
    }

    /** 进入调试模式：引擎返回 Debugger，先走一步到达 main 第一条语句 */
    const startDebug = () => {
        bufferRef.current = []
        setDbgExit(null)
        try {
            const d = JSCPP.run(code, stdin, { ...makeConfig(), debug: true })
            if (typeof d === 'number') {
                setOutput('（引擎未进入调试模式）')
                return
            }
            dbgRef.current = d
            setDebugging(true)
            stepFrom(d)
        } catch (e) {
            setOutput('运行出错：' + errMsg(e))
        }
    }

    /** 单步执行一条语句 */
    const stepOnce = () => {
        const d = dbgRef.current
        if (d) { stepFrom(d) }
    }

    /** 连续执行到下一行（带步数保险丝，防止死循环卡死页面） */
    const continueDebug = () => {
        const d = dbgRef.current
        if (!d) { return }
        const prevLine = dbgLine
        let guard = 0
        try {
            while (true) {
                if (++guard > CONTINUE_STEP_LIMIT) {
                    refreshPanel(d)
                    setOutput(bufferRef.current.join('') + '\n（已执行 ' + CONTINUE_STEP_LIMIT + ' 步仍未换行，疑似死循环，已暂停）')
                    return
                }
                const r = d.next()
                if (r !== false) {
                    finishDebug(typeof r === 'object' && r !== null ? r.v : (r as number))
                    return
                }
                const node = d.nextNode()
                if (node.sLine >= 0 && node.sLine !== prevLine) {
                    refreshPanel(d)
                    return
                }
            }
        } catch (e) {
            setOutput(bufferRef.current.join('') + '\n运行出错：' + errMsg(e))
            setDebugging(false)
            dbgRef.current = null
        }
    }

    /** 退出调试会话 */
    const stopDebug = () => {
        dbgRef.current = null
        setDebugging(false)
    }

    /** 载入预置示例：替换代码与输入，清空输出与调试会话 */
    const loadExample = (i: number) => {
        stopDebug()
        setCode(EXAMPLES[i].code)
        setStdin(EXAMPLES[i].stdin)
        setOutput('')
        setLoadedIdx(i)
    }

    const runProgram = () => {
        stopDebug()
        setRunning(true)
        // 引擎约定：输出通过 stdio.write 回调送出（写入 bufferRef），run() 返回 main 的退出码
        bufferRef.current = []
        try {
            const exitCode = JSCPP.run(code, stdin, makeConfig()) as number
            let buffer = bufferRef.current.join('')
            if (buffer.length === 0) {
                buffer = '（程序无输出，退出码 ' + exitCode + '）'
            }
            setOutput(buffer)
        } catch (e) {
            setOutput('运行出错：' + errMsg(e))
        }
        setRunning(false)
    }

    return (
        <View className='page'>
            <View className='tagline'>不用装软件，粘代码、点运行，几秒出结果。</View>
            <View className='section-title'>示例（来自《生活里的 C++ 入门》）</View>
            <View className='ex-select' onClick={() => setPickerOpen(!pickerOpen)}>
                <Text className='ex-select-label'>{loadedIdx >= 0 ? EXAMPLES[loadedIdx].name : '自定义代码'}</Text>
                <Text className='ex-select-arrow'>{pickerOpen ? '▲' : '▼'}</Text>
            </View>
            {pickerOpen && (
                <View className='ex-list'>
                    {EXAMPLES.map((ex, i) => (
                        <View
                            key={ex.name}
                            id={'ex-item-' + i}
                            className={'ex-item' + (loadedIdx === i ? ' ex-item-on' : '')}
                            onClick={() => { loadExample(i); setPickerOpen(false) }}
                        >
                            <View className='ex-item-name'>{ex.name}</View>
                            <View className='ex-item-desc'>{ex.desc}</View>
                        </View>
                    ))}
                </View>
            )}
            {loadedIdx >= 0 && (
                <View className='ex-desc'>{EXAMPLES[loadedIdx].desc}</View>
            )}
            <View className='section-title'>C++ 代码</View>
            <View className='code-editor'>
                {debugging && dbgLine > 0 && (
                    <View className='cur-line-hl' style={'top: ' + (16 + (dbgLine - 1) * 40) + 'rpx'} />
                )}
                <View className='line-gutter'>
                    {code.split('\n').map((_, i) => (
                        <View
                            className={'line-num' + (debugging && dbgLine === i + 1 ? ' line-num-cur' : '')}
                            key={i}
                        >
                            {i + 1}
                        </View>
                    ))}
                </View>
                <Textarea
                    className='code-input'
                    value={code}
                    onInput={(e) => { setCode(e.detail.value); setLoadedIdx(-1) }}
                    maxlength={-1}
                    autoHeight
                />
            </View>
            <View className='section-title'>输入（stdin，多个数据用空格或换行分隔）</View>
            <Textarea
                className='stdin-input'
                value={stdin}
                onInput={(e) => setStdin(e.detail.value)}
                maxlength={-1}
            />
            <View className='btn-row'>
                <Button
                    className='run-btn'
                    type='primary'
                    loading={running}
                    disabled={running}
                    onClick={runProgram}
                >
                    运行
                </Button>
                <Button
                    className='debug-btn'
                    disabled={running}
                    onClick={startDebug}
                >
                    调试
                </Button>
            </View>
            {debugging && (
                <View className='debug-panel'>
                    <View className='debug-title'>
                        {dbgExit !== null ? '调试结束' : '调试中 · 停在第 ' + dbgLine + ' 行'}
                    </View>
                    <View className='debug-stmt'>{dbgStmt || '（…）'}</View>
                    <View className='debug-btns'>
                        <Button className='step-btn' size='mini' type='primary' disabled={dbgExit !== null} onClick={stepOnce}>
                            下一步
                        </Button>
                        <Button className='cont-btn' size='mini' disabled={dbgExit !== null} onClick={continueDebug}>
                            继续
                        </Button>
                        <Button className='stop-btn' size='mini' type='warn' onClick={stopDebug}>
                            停止
                        </Button>
                    </View>
                    <View className='debug-vars'>
                        <View className='debug-title'>变量</View>
                        {dbgVars.length === 0 ? (
                            <View className='var-empty'>（暂无变量）</View>
                        ) : (
                            dbgVars.map((v) => (
                                <View className='var-row' key={v.name}>
                                    <Text className='var-name'>{v.name}</Text>
                                    <Text className='var-type'>{v.type}</Text>
                                    <Text className='var-value'>{v.value}</Text>
                                </View>
                            ))
                        )}
                    </View>
                </View>
            )}
            <View className='section-title'>输出</View>
            <View className='output-box'>
                <Text userSelect>{output || '（点击"运行"查看结果）'}</Text>
            </View>

            {/* 完整版使用须知：默认折叠，点击展开；体验 → 认知 → 资料 → 获取 */}
            <View className='notice-head' onClick={() => setNoticeOpen(!noticeOpen)}>
                <Text className='notice-head-title'>使用须知</Text>
                <Text className='notice-head-sub'>{noticeOpen ? '点击收起 ▲' : '支持范围 · 三本教程 · 获取方式 ▼'}</Text>
            </View>
            {noticeOpen && (
            <View className='notice-card'>
                <View className='notice-h'>这个试跑器是干什么的？</View>
                <View className='notice-p'>给刚开始学 C++ 的孩子用的。不用装软件、不用配环境，粘段代码、点运行，立刻看到结果——先让孩子觉得"我居然能写程序"，比讲一百遍语法有用。</View>
                <View className='notice-p'>它适合：想先试试水、看看孩子感不感兴趣的家庭。</View>

                <View className='notice-h'>能跑什么，不能跑什么</View>
                <View className='notice-p'>✅ 能跑：变量、加减乘除、if 判断、for/while 循环、函数、数组、排序，还有 cout 输出、cin 输入——入门该用的基本都在。</View>
                <View className='notice-p'>❌ 跑不了：string 字符串类型、类与对象、复杂模板。遇到这几样会报错，这不是你写错了，是这个轻量工具不支持。</View>
                <View className='notice-p'>⚠️ 想写完整的 C++、用上 string 和类？那要装一个本地编辑器，推荐「小熊猫 C++」（免费、中文、一步安装）。</View>
                <View className='notice-p'>一句话：这里用来"试"，真要系统学，往下看。</View>

                <View className='notice-h'>想系统学？三本一套的教程</View>
                <View className='notice-book'>📘《生活里的 C++ 入门》——30 课</View>
                <View className='notice-p'>从买铅笔找零、分糖果讲起，把变量、循环、判断这些讲透。不是干巴巴教语法，是让孩子发现"写代码就是把我怎么算的告诉电脑"。适合：完全零基础，小学 4 年级以上。</View>
                <View className='notice-book'>📗《进阶篇 · 数组栈队列》——11 课</View>
                <View className='notice-p'>入门之后学数组、栈、队列这些信奥必考的内容。一个知识点铺开成一片题，学完会做一类题，不是只会一道。</View>
                <View className='notice-book'>📙《练习册 41 题》</View>
                <View className='notice-p'>教程是"讲给你听"，这本是"你自己写"。题目和前两本对应，但只给题、答案放后半本——合上书能独立做出来，才算真学会。每道题的代码都在 g++ 上编译运行验证过，附标准输出，跑完能逐字对答案。</View>
                <View className='notice-p'>三本是一个体系：两本讲、一本练。配套这个试跑器——书上的代码可以直接粘进来跑。</View>

                <View className='notice-h'>怎么获取</View>
                <View className='notice-p'>👉 想要这套教程？在微信里搜索公众号「马上信奥」，关注后私信「教程」，就会告诉你获取方式。</View>
            </View>
            )}

            {welcomeOpen && (
                <View className='welcome-mask' onClick={() => setWelcomeOpen(false)}>
                    <View className='welcome-card' onClick={(e) => e.stopPropagation()}>
                        <View className='welcome-title'>马上小信奥 C++ 试跑器</View>
                        <View className='welcome-sub'>不用装任何软件，打开就能写 C++，点一下就能跑。</View>
                        <View className='welcome-section'>三步跑起来</View>
                        <View className='welcome-step'>
                            <Text className='step-num'>1</Text>
                            <Text className='step-text'>点开「示例」下拉框，选一个题目，代码自动填好</Text>
                        </View>
                        <View className='welcome-step'>
                            <Text className='step-num'>2</Text>
                            <Text className='step-text'>点「运行」</Text>
                        </View>
                        <View className='welcome-step'>
                            <Text className='step-num'>3</Text>
                            <Text className='step-text'>结果就出现在下面 ✔</Text>
                        </View>
                        <View className='welcome-tips'>
                            <View className='welcome-tip'>想自己写？直接把代码粘进编辑区，点「运行」就行。</View>
                            <View className='welcome-tip'>要用 cin 输入？把数字填在「输入」框里，用空格隔开。</View>
                        </View>
                        <View className='welcome-btn' onClick={() => setWelcomeOpen(false)}>开始玩</View>
                        <View className='welcome-more'>
                            <Text>进阶玩法看这里 → </Text>
                            <Text className='welcome-more-link' onClick={goNotice}>页面底部「使用须知」</Text>
                        </View>
                    </View>
                </View>
            )}
        </View>
    )
}
