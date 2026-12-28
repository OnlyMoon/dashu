import { useCanvas } from '@leafer-game/miniapp'
import { launch } from './main'
declare const miniAPI: any
const api = miniAPI,
  view = api.createCanvas(),
  key = 'dashu:leafer:v1'
useCanvas('canvas', {
  createOffscreenCanvas: (options: object) =>
    api.createOffscreenCanvas?.(options) ?? api.createOffScreenCanvas?.(options) ?? api.createCanvas(),
  getSystemInfoSync: () => api.getSystemInfoSync(),
  onWindowResize: (fn: Function) => api.onWindowResize?.(fn),
  offWindowResize: (fn: Function) => api.offWindowResize?.(fn),
})
// The existing synthesizer discovers Web Audio lazily, at the first tap.
if (!globalThis.AudioContext && api.createWebAudioContext) {
  Object.defineProperty(globalThis, 'AudioContext', {
    configurable: true,
    value: function () {
      return api.createWebAudioContext()
    },
  })
}
const eventer = { receiveEvent: (_: unknown) => {} }
async function boot() {
  if (api.loadSubpackage) {
    await new Promise<void>((resolve, reject) => {
      api.loadSubpackage({ name: 'moon', success: () => resolve(), fail: reject })
    })
  }
  return launch({
    view,
    eventer,
    image: () => api.createImage(),
    size: () => {
      const { windowWidth: width, windowHeight: height, pixelRatio: ratio } = api.getSystemInfoSync()
      return { width, height, ratio }
    },
    read: () => api.getStorageSync(key),
    write: (value) => api.setStorageSync(key, value),
  })
}
boot()
  .then((resize) => {
    api.onWindowResize?.(resize)
    for (const name of ['Start', 'Move', 'End', 'Cancel']) {
      api['onTouch' + name]?.((e: any) => {
        const points = (list: any[] = []) =>
          list.map((t) => ({ ...t, x: t.x ?? t.clientX, y: t.y ?? t.clientY }))
        eventer.receiveEvent({
          ...e,
          type: 'touch' + name.toLowerCase(),
          touches: points(e.touches),
          changedTouches: points(e.changedTouches),
        })
      })
    }
  })
  .catch((error) => {
    console.error(error)
    api.showModal?.({ title: '加载失败', content: '请检查网络后重新进入游戏。', showCancel: false })
  })
