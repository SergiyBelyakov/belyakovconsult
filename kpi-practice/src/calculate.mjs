const sum = (values) => values.reduce((total, value) => total + value, 0);
const mean = (values) => sum(values) / values.length;

export function calculate(expression, records, format, medianLabel) {
  if (!Array.isArray(expression)) {
    const value = records[expression]?.[1];
    if (!Number.isFinite(value)) throw new Error(`Invalid record reference: ${expression}`);
    return { value, formula: value < 0 ? `(${format(value)})` : format(value) };
  }

  const [operator, ...args] = expression;
  const children = args.map((arg) => calculate(arg, records, format, medianLabel));
  const values = children.map(({ value }) => value);
  const parts = children.map(({ formula }, index) => Array.isArray(args[index]) ? `(${formula})` : formula);
  const [a, b] = values;
  const [left, right] = parts;

  switch (operator) {
    case 'add': return { value: sum(values), formula: parts.join(' + ') };
    case 'sub': return { value: a - b, formula: `${left} − ${right}` };
    case 'mul': return { value: a * b, formula: `${left} × ${right}` };
    case 'div': return { value: a / b, formula: `${left} ÷ ${right}` };
    case 'pct': return { value: 100 * a / b, formula: `${left} ÷ ${right} × 100` };
    case 'per1000': return { value: 1000 * a / b, formula: `${left} ÷ ${right} × ${format(1000)}` };
    case 'avg': return { value: mean(values), formula: `(${parts.join(' + ')}) ÷ ${parts.length}` };
    case 'abs': return { value: Math.abs(a), formula: `|${children[0].formula}|` };
    case 'rmse': return { value: Math.sqrt(mean(values.map((value) => value ** 2))), formula: `√((${parts.map((part) => `${part}²`).join(' + ')}) ÷ ${parts.length})` };
    case 'median': {
      const ordered = [...values].sort((x, y) => x - y);
      const middle = Math.floor(ordered.length / 2);
      const value = (ordered.length % 2) ? ordered[middle] : mean([ordered[middle - 1], ordered[middle]]);
      return { value, formula: `${medianLabel} (${ordered.map(format).join('; ')})` };
    }
    default: throw new Error(`Unknown operation: ${operator}`);
  }
}

export function references(expression) {
  return Array.isArray(expression) ? expression.slice(1).flatMap(references) : [expression];
}
