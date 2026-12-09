import { createApp } from 'vue'

import App from './App.vue'
import { ensureSeeded } from './data/local-store'
import './styles/global.css'

// 先挂载保证首屏脚本不被种子包拖住；播种在后台进行，视图就绪后自行刷新数据。
const app = createApp(App)
app.mount('#app')
// 触发后台播种（种子 chunk 仅在本机无数据时才会拉取）。
void ensureSeeded()
