// Lightweight, robust CSV parser (ESM)
export function parseCSV(input) {
  const rows = [];
  let row = [];
  let cur = '';
  let i = 0;
  const len = input.length;
  while (i < len) {
    const ch = input[i];
    if (ch === '"') {
      // quoted field
      i++; // skip opening quote
      while (i < len) {
        if (input[i] === '"') {
          if (input[i + 1] === '"') {
            cur += '"';
            i += 2;
            continue;
          }
          i++; // closing quote
          break;
        }
        cur += input[i++];
      }
    } else if (ch === ',') {
      row.push(cur);
      cur = '';
      i++;
    } else if (ch === '\r') {
      i++;
      if (input[i] === '\n') i++;
      row.push(cur);
      rows.push(row);
      row = [];
      cur = '';
    } else if (ch === '\n') {
      i++;
      row.push(cur);
      rows.push(row);
      row = [];
      cur = '';
    } else {
      cur += ch;
      i++;
    }
  }
  if (cur !== '' || row.length > 0) {
    row.push(cur);
    rows.push(row);
  }
  return rows;
}
