import { launch } from './main'
const key = 'dashu:leafer:v1'
const loading = document.getElementById('loading')!
launch({
  view: 'game',
  size: () => ({ width: innerWidth, height: innerHeight, ratio: devicePixelRatio }),
  image: () => new Image(),
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  read: () => localStorage.getItem(key),
  write: (value) => localStorage.setItem(key, value),
})
  .then((resize) => {
    loading.remove()
    addEventListener('resize', resize)
  })
  .catch((e) => {
    loading.textContent = e.message
    console.error(e)
  })
