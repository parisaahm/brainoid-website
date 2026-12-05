import { appCaptures } from './app-captures'

export function AppCaptureFigure({ name }: { name: keyof typeof appCaptures }) {
  const capture = appCaptures[name]
  return <figure className="tour-view">
    <a href={capture.src} aria-label={`Enlarge ${capture.title}`}>
      <img src={capture.src} alt={capture.alt} width={capture.width} height={capture.height}
        loading="lazy" decoding="async" style={{ maxWidth: '100%', height: 'auto' }}/>
    </a>
    <figcaption>{capture.title}</figcaption>
  </figure>
}
