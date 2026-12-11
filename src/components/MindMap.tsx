import { useState } from 'react'
import type { MapData, MapNode } from '../lib/types'

export function MindMap({ map }: { map: MapData }) {
  return (
    <div className="mindmap">
      <p className="map-title">{map.titolo}</p>
      <ul>
        {map.nodi.map((n, i) => (
          <Branch key={i} node={n} />
        ))}
      </ul>
    </div>
  )
}

function Branch({ node }: { node: MapNode }) {
  const [open, setOpen] = useState(false)
  if (node.figli.length === 0) {
    return (
      <li>
        <span className="leaf">{node.testo}</span>
      </li>
    )
  }
  return (
    <li>
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">{open ? '▾' : '▸'}</span>
        {node.testo}
      </button>
      {open && (
        <ul>
          {node.figli.map((n, i) => (
            <Branch key={i} node={n} />
          ))}
        </ul>
      )}
    </li>
  )
}
