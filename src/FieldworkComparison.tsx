import type { CSSProperties } from 'react'
import { LayerComparisonStory } from './LayerComparisonStory'
import { comparisonLayers, comparisonNotes, modelQualifications, modelReviewDate, trainingPolicySources, trainingQualification } from './fieldworkComparisonData'

const marks = { yes: 'Yes', partial: 'In part', no: 'No' }
const symbols = { yes: '✓', partial: '◐', no: '×' }
const qualifications = [
  'Notion lists Business, Enterprise and eligible mobile subscriptions for AI Meeting Notes. Selected Notion pages also work offline. Obsidian’s iOS voice notes with transcription were in early access at review.',
  trainingQualification,
  'OpenClaw and Hermes Agent are open source and self-hosted. Hermes Agent also has a desktop app. Muse runs on a Meta cloud computer and was available in the US at review.',
]

type Result = (typeof comparisonLayers)[number]['rows'][number][1][number]
const groupId = (group: number) => 'comparison-layer-' + (group + 1)
const noteId = (group: number, note: number) => groupId(group) + '-note-' + note
const notes = comparisonLayers.flatMap(({ rows }, group) => rows.flatMap(([, cells]) =>
  cells.flatMap(([, , note]) => note === undefined ? [] : [{ id: noteId(group, note), note }])
))

function Mark({ status }: { status: Result[0] }) {
  return <span className="fw-mark" data-status={status} aria-hidden="true">{symbols[status]}</span>
}

export function FieldworkComparison({ full = false }: { full?: boolean }) {
  const Title = full ? 'h1' : 'h2'
  const LayerTitle = full ? 'h2' : 'h3'
  const titleId = full ? 'full-comparison-title' : 'compare-by-layer-title'
  const notesPage = full ? '' : '/compare/'
  const matrices = <>
    <header className="fw-compare-intro">
      <Title id={titleId}>{full ? 'Five layers, one app.' : 'Compare by layer'}</Title>
      <p>Compare each layer with the tools people use for it today.</p>
      {!full && <a className="fw-compare-full-link" href="/compare/">Full comparison <span aria-hidden="true">↗</span></a>}
    </header>
    <ul className="fw-compare-key" aria-label="Comparison key" role="list">
      {(['yes', 'partial', 'no'] as const).map(status => <li key={status}><Mark status={status}/>{marks[status]}</li>)}
    </ul>
    {!full && <div className="fw-layer-progress" aria-hidden="true">{comparisonLayers.map(layer => <i key={layer.name}/>)}</div>}
    <div className="fw-layer-tables" id={full ? undefined : 'comparison-layer-tables'}>{comparisonLayers.map(({ name, summary, rows, tools }, group) => {
      const id = groupId(group)
      const start = comparisonLayers.slice(0, group).reduce((total, layer) => total + layer.rows.length, 0)
      return <section key={id} id={id} data-comparison-layer={group + 1} className="fw-matrix" aria-labelledby={id + '-title'}>
        <LayerTitle id={id + '-title'}><span>Layer {group + 1}{!full && <span className="fw-layer-count-total"> / {comparisonLayers.length}</span>}</span> {name}</LayerTitle>
        <p className="fw-matrix-summary">{summary}</p>
        <table className="fw-compare-table" role="table" aria-labelledby={id + '-title'} style={{ '--tool-count': tools.length } as CSSProperties}>
          <thead role="rowgroup"><tr role="row">
            <th role="columnheader" scope="col">What you get</th>
            {tools.map(tool => <th key={tool} role="columnheader" scope="col">{tool}</th>)}
          </tr></thead>
          <tbody role="rowgroup">{rows.map(([criterion, cells], index) =>
            <tr key={criterion} role="row" data-criterion={start + index + 1}>
              <th role="rowheader" scope="row" id={id + '-feature-' + index}>{criterion}</th>
              {cells.map(([status, detail, note], column) => <td key={tools[column]} role="cell" data-tool={tools[column]} data-mark={status}>
                <Mark status={status}/><span className="visually-hidden">{marks[status]}</span>
                {note !== undefined && <sup><a href={notesPage + '#' + noteId(group, note)} aria-label={'Footnote ' + (note + 1) + ' for ' + tools[column]}>{note + 1}</a></sup>}
                {detail && <span className="fw-compare-detail">{detail}</span>}
              </td>)}
            </tr>)}
          </tbody>
        </table>
      </section>
    })}</div>
  </>
  return <section className={'fw-compare' + (full ? '' : ' fw-compare-story')} id="compare-by-layer" aria-labelledby={titleId}>
    {full ? matrices : <LayerComparisonStory>{matrices}</LayerComparisonStory>}
    <p className="fw-compare-credit">Based on <a href="https://brainoid.io/#compare">Brainoid’s published comparison</a> of <time dateTime="2026-10-24">24 October 2026</time>. Claude Code and Codex details checked <time dateTime={modelReviewDate}>6 December 2026</time>. Availability depends on version, plan and configuration. {!full && <><a href="/compare/">View the full comparison</a> · <a href="/compare/#compare-sources-title">Notes and sources</a></>}</p>
    {full && <ComparisonNotes/>}
  </section>
}

function ComparisonNotes() {
  return <>
    <aside className="fw-compare-notes" aria-labelledby="compare-sources-title">
      <h2 id="compare-sources-title">Notes and sources</h2>
      <ol>{notes.map(({ id, note }) => <li key={id} id={id} value={note + 1}>{comparisonNotes[note]}</li>)}</ol>
      <p>{qualifications[0]} <a href="https://www.notion.com/help/how-to-use-notion-notetaker">Notion meeting note plans</a></p>
      <p>{qualifications[1]}</p>
      <ul>{trainingPolicySources.map(source => <li key={source.href}><a href={source.href}>{source.label}</a></li>)}</ul>
      {modelQualifications.map(({ text, sources }) => <div key={text}>
        <p>{text}</p>
        <ul>{sources.map(source => <li key={source.href}><a href={source.href}>{source.label}</a></li>)}</ul>
      </div>)}
      <p>{qualifications[2]}</p>
    </aside>
    <a className="fw-compare-alpha" href="https://brainoid.io/alpha">Request alpha access <span aria-hidden="true">↗</span></a>
  </>
}

export function FullComparison() {
  return <FieldworkComparison full/>
}
