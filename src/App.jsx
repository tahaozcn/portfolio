import { useEffect, useRef, useState } from 'react'
import { profile, links, projects, work, small, experience, stack, quips } from './content.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const mail = links.find((l) => l.href.startsWith('mailto:'))
const ext = (href) => (href.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noreferrer' })

// Yükseklik göstergesindeki duraklar: [ad, bölüm, metre]
const STOPS = [
  ['Contact', 'contact', 167],
  ['Experience', 'experience', 112],
  ['At work', 'work', 74],
  ['Projects', 'projects', 10],
  ['About', 'about', -48],
]
const TOP_M = 185, LOW_M = -64
const pct = (m) => ((TOP_M - m) / (TOP_M - LOW_M)) * 100

// Tırmanış eskiden yeniye: aşağıdan yukarı
const climb = [experience[2], experience[3], experience[1], experience[0]]

const Arrow = () => (
  <svg className="arrow" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M2.5 9.5 9.5 2.5M4 2.5h5.5V8" />
  </svg>
)

// s0/s1: bu bölümün kamera yolundaki başlangıç ve bitiş durağı
function Stop({ id, s0, s1 = s0, side = 'left', tall, children, as: Tag = 'section', label }) {
  return (
    <Tag id={id} className={`stop stop--${side} ${tall ? 'stop--tall' : ''}`} data-s0={s0} data-s1={s1} data-side={side} aria-label={label}>
      <div className="stop__in">{children}</div>
    </Tag>
  )
}

function useScene(canvasRef, ui) {
  const [state, setState] = useState('loading')
  useEffect(() => {
    let engine, dead = false
    const root = document.documentElement
    const stops = [...document.querySelectorAll('.stop')]
    let table = []
    const touch = matchMedia('(pointer: coarse)').matches
    let vh = innerHeight, vw = innerWidth, scaleH = 0
    const measure = () => {
      vh = innerHeight
      vw = innerWidth
      scaleH = ui.mark.current.parentElement.clientHeight
      table = stops.flatMap((el) => {
        const r = el.getBoundingClientRect(), top = r.top + scrollY, a = +el.dataset.s0, b = +el.dataset.s1
        const mid = top + r.height / 2 - vh / 2
        return a === b ? [[mid, a]] : [[top, a], [top + r.height - vh, b]]
      })
      const max = root.scrollHeight - vh
      table.forEach((t) => (t[0] = Math.min(Math.max(t[0], 0), max)))
    }
    const at = (y) => {
      if (y <= table[0][0]) return table[0][1]
      for (let i = 1; i < table.length; i++) {
        const [y1, s1] = table[i], [y0, s0] = table[i - 1]
        if (y <= y1) {
          let u = (y - y0) / Math.max(1, y1 - y0)
          if (s1 - s0 !== 0.9) u = u * u * (3 - 2 * u) // duraklarda yavaşla
          return s0 + (s1 - s0) * u
        }
      }
      return table[table.length - 1][1]
    }
    const onScroll = () => engine?.setTarget(at(scrollY))
    const onSize = () => {
      if (touch && innerWidth === vw && Math.abs(innerHeight - vh) < 160) return // yalnız adres çubuğu oynadı
      measure()
      onScroll()
    }
    // Telefonda başlık genişliği durağa göre baştan sabittir: kaydırırken yazı düzeni yeniden hesaplanmaz
    if (touch) stops.forEach((el) => {
      const s = +el.dataset.s0
      el.style.setProperty('--press', s < 0.5 ? 100 : s < 1.5 ? 65 : s < 7 ? 101 : s < 8 ? 112 : s < 9.5 ? 118 : 125)
    })

    let shown = null, tone = '', wasNear = true
    const onFrame = ({ s, y, dawn, ax, ay }) => {
      const m = Math.round(y)
      if (m !== shown) {
        shown = m
        ui.alt.current.textContent = `${m < 0 ? '−' : ''}${Math.abs(m)} m`
        ui.mark.current.style.transform = `translateY(${((pct(Math.max(LOW_M, Math.min(TOP_M, y))) / 100) * scaleH).toFixed(1)}px)`
        // Basınç: derinde harfler sıkışır, yükseldikçe açılır
        const w = y < 0 ? 100 + (y / 50) * 38 : 100 + Math.min(1, y / 160) * 25
        if (!touch) root.style.setProperty('--press', w.toFixed(1))
      }
      const next = s > 7.95 ? 'day' : 'night'
      if (next !== tone) root.dataset.tone = tone = next
      const near = s > 9.75
      if (!near && !wasNear) return
      wasNear = near
      const st = ui.bubble.current.style
      st.transform = `translate(${ax}px, ${ay}px) translate(-50%, -100%)`
      ui.bubble.current.dataset.near = near ? '1' : '0'
      ui.hit.current.style.transform = `translate(${ax}px, ${ay}px)`
      ui.hit.current.style.visibility = near ? 'visible' : 'hidden'
    }

    ;(async () => {
      try {
        const c = document.createElement('canvas')
        if (!c.getContext('webgl2')) throw new Error('webgl2')
        await Promise.race([
          Promise.all([document.fonts.load('800 80px "Archivo"', 'TAHA ÖZCAN'), document.fonts.load('500 16px "Archivo"')]),
          new Promise((r) => setTimeout(r, 2500)),
        ])
        const { createEngine } = await import('./gl/engine.js')
        if (dead) return
        engine = await createEngine(canvasRef.current, {
          projects, small, fontFamily: '"Archivo", "Arial Black", sans-serif', reduced, onFrame,
          onReady: () => setState('ready'),
        })
        if (dead) return engine.dispose()
        window.__engine = engine
        ui.engine.current = engine
        measure()
        const q = new URLSearchParams(location.search).get('s')
        engine.snap(q !== null ? +q : at(scrollY))
        engine.start()
        if (q === null) {
          addEventListener('scroll', onScroll, { passive: true })
          addEventListener('resize', onSize)
          document.fonts.ready.then(onSize)
        }
      } catch (e) {
        console.warn('scene off:', e)
        root.dataset.tone = 'night'
        setState('off')
      }
    })()

    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-in', e.isIntersecting)), { rootMargin: '-22% 0px -22% 0px' })
    stops.forEach((el) => io.observe(el))
    const io2 = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-in', e.isIntersecting)), { rootMargin: innerWidth <= 760 ? '-34% 0px -6% 0px' : '-13% 0px -8% 0px', threshold: 0.35 })
    document.querySelectorAll('.fade').forEach((el) => io2.observe(el))
    // ekranın ortasındaki durak hangi taraftaysa perde oraya iner
    const io3 = new IntersectionObserver((es) => es.forEach((e) => {
      const side = e.target.dataset.side
      if (e.isIntersecting) root.dataset.side = side
      else if (root.dataset.at === e.target.dataset.s0) root.dataset.side = 'none'
      if (e.isIntersecting) root.dataset.at = e.target.dataset.s0
    }), { rootMargin: '-40% 0px -40% 0px' })
    stops.forEach((el) => io3.observe(el))
    return () => {
      dead = true
      engine?.dispose()
      io.disconnect()
      io2.disconnect()
      io3.disconnect()
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onSize)
    }
  }, [])
  return state
}

function Project({ p, i }) {
  return (
    <Stop as="article" s0={i + 2} side={i % 2 ? 'right' : 'left'} label={p.title}>
      <h3 className="press">{p.title}</h3>
      <p className="body">{p.text}</p>
      <p className="tags">{p.tags.join(', ')}</p>
      {p.href ? (
        <a className="btn" href={p.href} {...ext(p.href)}>
          {p.hrefLabel === 'live' ? 'Open the app' : 'See the code'} <Arrow />
        </a>
      ) : (
        <p className="quiet">Private repository</p>
      )}
    </Stop>
  )
}

export default function App() {
  const canvas = useRef()
  const ui = { alt: useRef(), mark: useRef(), bubble: useRef(), hit: useRef(), engine: useRef() }
  const state = useScene(canvas, ui)
  const [quip, setQuip] = useState(null)
  const n = useRef(0)
  const timer = useRef()

  const hello = () => {
    setQuip(quips[n.current++ % quips.length])
    ui.engine.current?.wave()
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setQuip(null), 3200)
  }

  return (
    <div className="page" data-state={state}>
      <a className="skip" href="#about">Skip to content</a>
      <canvas ref={canvas} className="scene" aria-hidden="true" />
      <div className="veil veil--left" /><div className="veil veil--right" /><div className="veil veil--hero" />

      <header className="bar">
        <a href="#top" className="bar__name">{profile.name}</a>
        <nav aria-label="Links">
          {links.map((l) => (
            <a key={l.label} href={l.href} {...ext(l.href)}>{l.label}</a>
          ))}
        </nav>
      </header>

      <nav className="alt" aria-label="Sections by altitude">
        <div className="alt__scale" aria-hidden="true">
          <i className="alt__sea" style={{ top: `${pct(0)}%` }} />
          <span className="alt__mark" ref={ui.mark}><b ref={ui.alt}>9 m</b></span>
        </div>
        <ul>
          {STOPS.map(([label, id, m]) => (
            <li key={id} style={{ top: `${pct(m)}%` }}><a href={`#${id}`}>{label}</a></li>
          ))}
        </ul>
      </nav>

      <div className="bubble" ref={ui.bubble} data-on={quip ? '1' : '0'} role="status">{quip}</div>
      <button className="hit" ref={ui.hit} onClick={hello} aria-label="Say hi to Taha" />

      <main id="top">
        <Stop s0={0} side="hero" as="header">
          <h1 className={state === 'off' ? '' : 'in-scene'}>{profile.name}</h1>
          <p className="lede">
            {profile.role} in {profile.location}, focused on systems, networking and cloud. I like things that fix themselves.
          </p>
          <div className="row">
            <a className="btn btn--solid" href="#projects">See the projects</a>
            <span className="quiet">{profile.status}</span>
          </div>
        </Stop>

        <Stop id="about" s0={1}>
          <h2 className="press">It starts at the bottom.</h2>
          <p className="body">{profile.about}</p>
          <ul className="stack">
            {stack.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </Stop>

        <div id="projects" className="group">
          <h2 className="sr">Projects</h2>
          {projects.map((p, i) => <Project key={p.id} p={p} i={i} />)}
        </div>

        <Stop s0={6} label="Smaller builds">
          <h3 className="press">Smaller builds</h3>
          <ul className="list">
            {small.map((s) => (
              <li key={s.title}>
                <a href={s.href} {...ext(s.href)}>
                  <strong>{s.title}</strong>
                  <span>{s.note}</span>
                  <Arrow />
                </a>
              </li>
            ))}
          </ul>
        </Stop>

        <Stop id="work" s0={7} s1={7.9} tall>
          <h2 className="press fade">Built on the job</h2>
          <ul className="works">
            {work.map((w) => (
              <li key={w.id} className="fade">
                <h3>{w.title}</h3>
                <p className="body">{w.text}</p>
                <p className="tags">{w.tags.join(', ')}</p>
              </li>
            ))}
          </ul>
        </Stop>

        <Stop id="experience" s0={8.5} s1={9.4} tall>
          <h2 className="press fade">The climb so far</h2>
          <ol className="xp">
            {climb.map((x) => (
              <li key={x.role} className="fade">
                <span className="xp__when">{x.when}</span>
                <strong>{x.role}</strong>
                <span>{x.org}</span>
              </li>
            ))}
          </ol>
        </Stop>

        <Stop id="contact" s0={10} side="end">
          <h2 className="press">Let’s build something reliable.</h2>
          <div className="row">
            <a className="btn btn--solid" href={mail.href}>Email me</a>
            {links.filter((l) => l !== mail).map((l) => (
              <a key={l.label} className="btn" href={l.href} {...ext(l.href)}>{l.label} <Arrow /></a>
            ))}
          </div>
        </Stop>
      </main>
    </div>
  )
}
