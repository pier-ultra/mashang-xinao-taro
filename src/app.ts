import { PropsWithChildren } from 'react'
import { useLaunch } from '@tarojs/taro'

import './app.scss'

function App({ children }: PropsWithChildren) {
    useLaunch(() => {
        console.log('马上小信奥 跨端版启动')
    })

    // children 是将要会渲染的页面
    return children
}

export default App
