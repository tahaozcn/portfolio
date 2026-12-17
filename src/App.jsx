import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import Lenis from 'lenis'
import { profile, links, projects, work, small, experience, stack } from './content.js'
import { world, say, wave } from './world.js'

const Scene = lazy(() => import('./Scene.jsx'))
const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const contactLinks = links.filter((l) => l.href && l.href !== '#')

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

// 3D yüklenemezse sayfa yine çalışır; sahne yerine sade bir kart görünür.
function StageFallback() {
  useEffect(() => {
    window.dispatchEvent(new Event('scene-ready'))
  }, [])
  return (
    <div className="stage__fallback mono" aria-hidden>
      <span>taha.os</span>
      <span className="dim">3D scene unavailable on this device</span>
    </div>
  )
}

class SceneBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <StageFallback /> : this.props.children
  }
}

function useClock() {
  const fmt = () =>
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).format(new Date())
  const [time, setTime] = useState(fmt)
  useEffect(() => {
    const id = setInterval(() => setTime(fmt()), 15000)
    return () => clearInterval(id)
  }, [])
  return time
}

// Görünen bölümü sahneye bildirir, öğeleri görünür olunca açar.
function useSections() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const name = e.target.dataset.section
          if (world.section === name) continue
          world.section = name
          if (name === 'contact') {
            wave(2200)
            say('Yaz bana, bekliyorum ✌️', 3000)
          }
        }
      },
      { rootMargin: '-45% 0px -45% 0px' }
    )
    document.querySelectorAll('[data-section]').forEach((s) => io.observe(s))

    const reveal = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add('in')),
      { threshold: 0.12 }
    )
    document.querySelectorAll('.reveal').forEach((el) => reveal.observe(el))
    return () => {
      io.disconnect()
      reveal.disconnect()
    }
  }, [])
}

function useSmoothScroll() {
  useEffect(() => {
    if (reduced) return
    const lenis = new Lenis({ duration: 1.1, anchors: true })
    let id
    const raf = (t) => {
      lenis.raf(t)
      id = requestAnimationFrame(raf)
    }
    id = requestAnimationFrame(raf)
    return () => {
      cancelAnimationFrame(id)
      lenis.destroy()
    }
  }, [])
}

// Harfleri karıştırarak bir kelimeden ötekine geçer.
function Rotator({ words }) {
  const [text, setText] = useState(words[0])
  useEffect(() => {
    if (reduced) return
    const glyphs = '!<>-_\\/[]{}=+*^?#01'
    let i = 0
    let frame
    const id = setInterval(() => {
      i = (i + 1) % words.length
      const target = words[i]
      let step = 0
      const tick = () => {
        step += 1
        const out = target
          .split('')
          .map((ch, k) => (k < step / 2 ? ch : glyphs[(Math.random() * glyphs.length) | 0]))
          .join('')
        setText(out)
        if (step / 2 < target.length) frame = requestAnimationFrame(tick)
      }
      tick()
    }, 2600)
    return () => {
      clearInterval(id)
      cancelAnimationFrame(frame)
    }
  }, [words])
  return <span className="rotator">{text}</span>
}

function Loader() {
  const [pct, setPct] = useState(0)
  const [done, setDone] = useState(false)
  useEffect(() => {
    let ready = false
    const start = performance.now()
    const onReady = () => (ready = true)
    window.addEventListener('scene-ready', onReady)
    const id = setInterval(() => {
      setPct((p) => {
        if (!ready && performance.now() - start > 8000) ready = true
        const cap = ready ? 100 : 88
        const next = Math.min(cap, p + (ready ? 9 : Math.random() * 6))
        if (next >= 100 && performance.now() - start > 700) {
          clearInterval(id)
          setTimeout(() => setDone(true), 250)
        }
        return next
      })
    }, 50)
    return () => {
      clearInterval(id)
      window.removeEventListener('scene-ready', onReady)
    }
  }, [])
  return (
    <div className={`loader ${done ? 'is-done' : ''}`} aria-hidden>
      <div className="loader__inner mono">
        <span>booting taha.os</span>
        <span className="loader__pct">{String(Math.floor(pct)).padStart(3, '0')}%</span>
      </div>
      <div className="loader__bar" style={{ transform: `scaleX(${pct / 100})` }} />
    </div>
  )
}

function Item({ p, i }) {
  const enter = () => (world.hoverProject = p)
  const leave = () => (world.hoverProject = null)
  return (
    <li
      className="project reveal"
      style={{ '--d': `${i * 60}ms` }}
      onMouseEnter={enter}
      onMouseLeave={leave}
      onFocus={enter}
      onBlur={leave}
      onClick={enter}
      tabIndex={0}
    >
      <span className="project__num">{String(i + 1).padStart(2, '0')}</span>
      <div className="project__body">
        <div className="project__head">
          <h3>{p.title}</h3>
          {p.kind && <span className="pill">{p.kind}</span>}
        </div>
        <div className="project__more">
          <div>
            <p className="project__text">{p.text}</p>
            <ul className="tags">
              {p.tags.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      {p.href ? (
        <a className="project__link mono" href={p.href} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
          {p.hrefLabel} <span>↗</span>
        </a>
      ) : (
        <span className="project__link project__link--off mono">{p.internal ? 'internal' : 'private'}</span>
      )}
    </li>
  )
}

function Section({ id, n, title, hint, children, className = '' }) {
  return (
    <section id={id} data-section={id} className={className}>
      <h2 className="label reveal">
        <span className="mono label__n">{n}</span>
        <span className="mono">{title}</span>
        <span className="label__line" />
      </h2>
      {hint && <p className="hint mono reveal">{hint}</p>}
      {children}
    </section>
  )
}

export default function App() {
  const time = useClock()
  const glow = useRef()
  const [webgl] = useState(hasWebGL)
  useSections()
  useSmoothScroll()

  useEffect(() => {
    const move = (e) => {
      if (glow.current) glow.current.style.transform = `translate(${e.clientX - 300}px, ${e.clientY - 300}px)`
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])

  const [first, last] = profile.name.split(' ')

  return (
    <>
      <a className="skip mono" href="#top">
        skip to content
      </a>
      <Loader />
      <div className="glow" ref={glow} aria-hidden />
      <div className="grain" aria-hidden />

      <div className="stage" aria-label="3D avatar: click to say hi">
        {webgl ? (
          <SceneBoundary>
            <Suspense fallback={null}>
              <Scene />
            </Suspense>
          </SceneBoundary>
        ) : (
          <StageFallback />
        )}
        <p className="stage__hint mono">click me</p>
      </div>

      <header className="nav">
        <a href="#top" className="logo">
          taha<span>.</span>
        </a>
        <nav>
          <a href="#projects">Projects</a>
          <a href="#work">Work</a>
          <a href="#contact">Contact</a>
        </nav>
      </header>

      <main className="content" id="top">
        <section className="hero" data-section="hero">
          <p className="mono status reveal">
            <span className="dot" /> {profile.status}
          </p>
          <h1 className="reveal" style={{ '--d': '80ms' }}>
            <span className="h1__small mono">Hi, I’m</span>
            <span className="h1__line">{first}</span>
            <span className="h1__line h1__accent">{last}</span>
          </h1>
          <p className="lede reveal" style={{ '--d': '160ms' }}>
            {profile.role} focused on <Rotator words={profile.rotating} />.
            <br />I like things that fix themselves.
          </p>
          <div className="meta mono reveal" style={{ '--d': '240ms' }}>
            <span>{profile.location}</span>
            <span>{time} local</span>
            <a href="#projects" className="scroll">
              scroll ↓
            </a>
          </div>
        </section>

        <Section id="about" n="01" title="about">
          <p className="big reveal">{profile.about}</p>
          <ul className="stack reveal">
            {stack.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Section>

        <Section id="projects" n="02" title="projects" hint="hover a project — watch the monitor">
          <ol className="projects">
            {projects.map((p, i) => (
              <Item key={p.id} p={p} i={i} />
            ))}
          </ol>
          <div className="small reveal">
            <p className="mono small__title">smaller builds</p>
            <ul>
              {small.map((s) => (
                <li key={s.title}>
                  <a href={s.href} target="_blank" rel="noreferrer">
                    <span>{s.title}</span>
                    <span className="small__note">{s.note}</span>
                    <span className="small__arrow">↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        <Section id="work" n="03" title="at work" hint="built on the job — details stay with the team">
          <ol className="projects">
            {work.map((p, i) => (
              <Item key={p.id} p={{ ...p, internal: true }} i={i} />
            ))}
          </ol>
        </Section>

        <Section id="experience" n="04" title="experience">
          <ol className="xp">
            {experience.map((x, i) => (
              <li key={x.role} className="reveal" style={{ '--d': `${i * 60}ms` }}>
                <span className="xp__role">{x.role}</span>
                <span className="xp__org">{x.org}</span>
                <span className="mono xp__when">{x.when}</span>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="contact" n="05" title="contact" className="contact">
          <p className="contact__big reveal">
            Let’s build
            <br />
            something <span className="h1__accent">reliable.</span>
          </p>
          <ul className="links reveal">
            {contactLinks.map((l) => (
              <li key={l.label}>
                <a href={l.href} {...(l.href.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noreferrer' })}>
                  {l.label} <span>↗</span>
                </a>
              </li>
            ))}
          </ul>
          <footer className="mono foot">
            <span>© {new Date().getFullYear()} {profile.name}</span>
            <a href="#top">back to top ↑</a>
          </footer>
        </Section>
      </main>
    </>
  )
}
