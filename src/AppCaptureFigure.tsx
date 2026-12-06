import { appCaptures } from './app-captures'

export function AppCaptureFigure({ name, priority = false }: { name: keyof typeof appCaptures; priority?: boolean }) {
  const capture = appCaptures[name]
  return <figure className="tour-view">
    <a href={capture.src} aria-label={`Enlarge ${capture.title}`}>
      <img src={capture.src} alt={capture.alt} width={capture.width} height={capture.height}
        loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined}
        decoding="async" style={{ maxWidth: '100%', height: 'auto' }}/>
    </a>
    <figcaption>{capture.title}</figcaption>
  </figure>
}
