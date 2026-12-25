/**
 * Five steps of one green for how much: `--heat-1` to `--heat-5` in
 * console-content.css, nought being no colour. By the logarithm, for one busy
 * hour is often a hundred times a quiet one, and an even scale would leave every
 * quiet one blank.
 */
export function heatStep(n: number, most: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (n <= 0 || most <= 0) return 0;
  const step = Math.ceil((Math.log(1 + n) / Math.log(1 + most)) * 5);
  return Math.max(1, Math.min(5, step)) as 1 | 2 | 3 | 4 | 5;
}
