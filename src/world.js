// Sayfa ile 3D sahne arasında paylaşılan küçük durum.
// React render'ı tetiklemez; sahne her karede okur.
export const world = {
  section: 'hero', // hero | about | work | experience | contact
  hoverProject: null, // content.projects içindeki proje ya da null
  waveUntil: 0, // performance.now() zamanı; o zamana kadar el sallar
  bubble: null, // sahnede baloncuk metni
  bubbleUntil: 0,
  mouse: { x: 0.56, z: 0.06 }, // masadaki mouse'un anlık yeri
}

export function say(text, ms = 2600) {
  world.bubble = text
  world.bubbleUntil = performance.now() + ms
}

export function wave(ms = 1800) {
  world.waveUntil = performance.now() + ms
}

export function istanbulHour() {
  const h = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    hour12: false,
  }).format(new Date())
  return Number(h)
}

export const isNight = () => {
  const h = istanbulHour()
  return h >= 20 || h < 7
}
