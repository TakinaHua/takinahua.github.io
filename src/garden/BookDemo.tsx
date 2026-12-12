import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Project } from '../content'

// The width the demo is laid out at inside the book's frame before it is scaled down to fit.
const PREVIEW_WIDTH = 1280

// The demo running live in the book's brass-cornered frame, scaled down like a picture. It is
// only a picture there: clicking it opens the demo full size in a window over the book.
export function DemoPreview({ project, version, onOpen }: { project: Project, version: number, onOpen: () => void }) {
  const frame = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState({ scale: 0, height: 0 })
  const [loadedVersion, setLoadedVersion] = useState(-1)

  useLayoutEffect(() => {
    const element = frame.current
    if (!element) return
    const fit = () => {
      const scale = element.clientWidth / PREVIEW_WIDTH
      setFit({ scale, height: scale ? element.clientHeight / scale : 0 })
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="demo-preview" ref={frame}
      style={project.demoPoster ? { backgroundImage: `url(${project.demoPoster})` } : undefined}>
      {/* A project's own picture stands in for the demo when it has one; otherwise the demo runs
          live. Either is decoration: the button below is the way in. Until the live demo has
          loaded, the poster shows in its place. */}
      {project.image ? <img src={project.image.src} width={project.image.width} height={project.image.height} alt={project.image.alt} /> : <iframe
        key={version}
        src={project.demoEmbed}
        title=""
        aria-hidden="true"
        tabIndex={-1}
        className={loadedVersion === version ? 'is-loaded' : undefined}
        onLoad={() => setLoadedVersion(version)}
        style={{ width: PREVIEW_WIDTH, height: fit.height, transform: `scale(${fit.scale})` }}
      />}
      <button type="button" className="demo-open" onClick={onOpen}>
        <span>{project.demoVideo ? 'Watch the gameplay' : 'Open the demo'}</span>
      </button>
    </div>
  )
}

// The demo full size, or its gameplay recording, in a window over the book. "← Back to the book" or
// Escape closes it, also while the demo itself has the keyboard (unless one of its own dialogs is open).
export function DemoWindow({ project, onClose }: { project: Project, onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  // Whatever opened the window gets the keyboard back when it closes.
  const [opener] = useState(() => document.activeElement as HTMLElement | null)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    element.showModal()
    return () => {
      element.close()
      opener?.focus({ preventScroll: true })
    }
  }, [opener])

  function listenInside() {
    const inner = frame.current?.contentWindow
    if (!inner) return
    inner.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.defaultPrevented && !inner.document.querySelector('dialog[open]')) onClose()
    })
  }

  return (
    <dialog
      ref={dialog}
      className="demo-window"
      aria-label={`${project.title} ${project.demoVideo ? 'gameplay' : 'demo'}`}
      onCancel={event => { event.preventDefault(); onClose() }}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}
    >
      <div className="demo-window-bar">
        <button type="button" className="demo-window-back" onClick={onClose} autoFocus>← Back to the book</button>
        <p className="demo-window-title">{project.title} · {project.demoVideo ? 'gameplay' : 'demo'}</p>
        {project.demo && !project.demoVideo && (
          <a className="demo-window-tab" href={project.demo} target="_blank" rel="noreferrer">
            New tab <span aria-hidden="true">↗</span><span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        )}
      </div>
      {project.demoVideo
        ? <video src={project.demoVideo} controls autoPlay playsInline preload="metadata" aria-label={`${project.title} gameplay`} />
        : <iframe ref={frame} src={project.demoEmbed} title={`${project.title} demo`} onLoad={listenInside} />}
    </dialog>
  )
}
