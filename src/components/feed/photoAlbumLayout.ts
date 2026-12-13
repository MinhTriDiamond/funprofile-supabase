/** Preserve upload order; crop only the feed tiles, never the viewer originals. */
export function photoAlbumLayout(ratios: number[]) {
  const count = Math.min(ratios.length, 5);
  const lead = Number.isFinite(ratios[0]) && ratios[0] > 0 ? ratios[0] : 1;
  if (count <= 1) {
    return {
      name: 'single', columns: '1fr', rows: '1fr', areas: ['1 / 1'],
      ratio: Math.max(0.8, Math.min(1.91, lead)),
    };
  }
  if (count === 2) {
    const stacked = ratios.slice(0, 2).every(ratio => ratio >= 1.6);
    return {
      name: stacked ? 'two-wide' : 'two-columns',
      columns: stacked ? '1fr' : 'repeat(2, minmax(0, 1fr))',
      rows: stacked ? 'repeat(2, minmax(0, 1fr))' : '1fr',
      areas: stacked ? ['1 / 1', '2 / 1'] : ['1 / 1', '1 / 2'],
      ratio: stacked ? 1 : 1.25,
    };
  }
  if (count === 3) {
    const landscape = lead >= 1.25;
    return {
      name: landscape ? 'three-wide' : 'three-portrait',
      columns: landscape ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 2fr) minmax(0, 1fr)',
      rows: 'repeat(2, minmax(0, 1fr))',
      areas: landscape ? ['1 / 1 / 2 / 3', '2 / 1', '2 / 2'] : ['1 / 1 / 3 / 2', '1 / 2', '2 / 2'],
      ratio: landscape ? 1.2 : 1,
    };
  }
  if (count === 4) {
    return {
      name: 'four', columns: 'repeat(2, minmax(0, 1fr))', rows: 'repeat(2, minmax(0, 1fr))',
      areas: ['1 / 1', '1 / 2', '2 / 1', '2 / 2'], ratio: 1,
    };
  }
  return {
    name: 'five', columns: 'repeat(6, minmax(0, 1fr))', rows: 'repeat(2, minmax(0, 1fr))',
    areas: ['1 / 1 / 2 / 4', '1 / 4 / 2 / 7', '2 / 1 / 3 / 3', '2 / 3 / 3 / 5', '2 / 5 / 3 / 7'], ratio: 1.1,
  };
}
