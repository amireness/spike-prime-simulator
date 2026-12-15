import { field, RescueRun, evaluate } from './mission';

/** Draw the same centimeter coordinates used by contact detection. */
export function draw(run: RescueRun) {
  const { x, z, angle } = run.sim.pose;
  const o = run.observations(),
    { goals } = evaluate(o);
  const zone = field.zone;
  document.getElementById('field')!.innerHTML =
    `<svg viewBox="-42 -39 84 76" role="img" aria-label="Rescue field from above">
    <rect x="-10" y="-29" width="20" height="56" fill="#dbe7f6"/>
    <path d="M0 25V-28" stroke="#7994b6" stroke-dasharray="2 2"/>
    <text x="15" y="24">Path ↑</text>
    <rect x="${-zone.width}" y="${zone.z - zone.depth}" width="${2 * zone.width}" height="${zone.depth * 2}" fill="#68dbac"/>
    <text x="12" y="-28">Delivery</text>
    ${field.markers.map((p, i) => `<circle cx="${p.x}" cy="${p.z}" r="2" fill="${run.markers[i].hit ? 'red' : '#7653cd'}"/><text x="${p.x < 0 ? -34 : 16}" y="${p.z + 1}">Marker ${i + 1}</text>`).join('')}
    <text x="-40" y="-11">Crates</text>
    ${run.crates.map((p, i) => `<rect x="${p.x - 2.5}" y="${p.z - 2.5}" width="5" height="5" rx=".6" fill="#ffbb45"/><text text-anchor="middle" x="${p.x}" y="${p.z + 1}">${i + 1}</text>`).join('')}
    <path d="M-13 15h${run.open ? 3 : 26}" stroke="${run.open ? 'green' : '#ce394d'}" stroke-width="1.6"/>
    <text x="-40" y="16">Gate ${run.open ? 'open' : 'locked'}</text>
    <g transform="translate(${x} ${z}) rotate(${(angle * 180) / Math.PI})">
      <rect x="-8" y="-5" width="16" height="10" rx="2" fill="#152844"/>
      <rect x="-5" y="-7" width="10" height="13" rx="1" fill="#ffda39"/>
      <path d="M0 0v-10m-5 0h10" stroke="#096783" stroke-width="1.6"/>
      <text x="0" y="4" text-anchor="middle">A+E</text>
    </g></svg>`;
  document.getElementById('goals')!.innerHTML = [
    'Gate open',
    'Clean pass',
    o.collected + ' collected',
    o.delivered + ' delivered',
  ]
    .map((label, i) => `<span class="${goals[i] ? 'yes' : ''}">${goals[i] ? '✓' : '○'} ${label}</span>`)
    .join('');
}
