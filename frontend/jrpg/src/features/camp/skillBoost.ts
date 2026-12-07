const valueSeries = /(?<![\d.%/])((?:\d+(?:\.\d+)?%?\/){3}\d+(?:\.\d+)?%?)(?![\d.%/])/g;

/** Expand only explicit sets of four values. Conditions and units stay verbatim. */
export function skillBoostRanks(text: string): string[] {
  if (!Array.from(text.matchAll(valueSeries)).length) return [];
  return Array.from({ length: 4 }, (_, rank) =>
    text.replace(valueSeries, (_, series: string) => series.split("/")[rank]),
  );
}
