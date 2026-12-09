import { defineAsyncComponent, markRaw, ref, type Component } from 'vue'

import { MODULE_BY_KEY } from '@/data/modules'

// 仅需「概览 + 模块工作台」两种路由形态的内部系统：用极简 history 路由替代
// 完整路由库，路由组件仍按需动态加载；保持链接跳转、前进后退与深链直达。
const currentPath = ref(window.location.pathname || '/')
window.addEventListener('popstate', () => {
  currentPath.value = window.location.pathname || '/'
})

export function navigate(to: string) {
  if (to === currentPath.value) return
  window.history.pushState({}, '', to)
  currentPath.value = to
}

export function useRouterPath() {
  return currentPath
}

function moduleKeyOf(path: string): string {
  return path.replace(/^\//, '').split('/')[0]
}

/** 路径是否对应一个已登记的模块；未知路径回退到概览，避免渲染空白工作台。 */
export function isKnownPath(path: string): boolean {
  if (path === '/') return true
  return MODULE_BY_KEY.has(moduleKeyOf(path))
}

// 形如 /leveling、/verification 的模块路由统一进工作台，组件按路径懒加载。
export function currentView(): Component {
  const path = currentPath.value
  if (path === '/' || !isKnownPath(path)) {
    return markRaw(defineAsyncComponent(() => import('@/views/Overview.vue')))
  }
  return markRaw(defineAsyncComponent(() => import('@/views/WorkbenchView.vue')))
}

export function routeModuleKey(): string {
  const path = currentPath.value
  if (path === '/' || !isKnownPath(path)) return ''
  return moduleKeyOf(path)
}
