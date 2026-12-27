export function columnCount(columns) {
  const count = Number(columns);
  return Number.isInteger(count) && count > 0 && 12 % count === 0 ? count : 0;
}

export function pack(weights, count) {
  const heights = Array(count).fill(0);
  return weights.map((weight) => {
    const shortest = heights.indexOf(Math.min(...heights));
    heights[shortest] += weight;
    return shortest;
  });
}
