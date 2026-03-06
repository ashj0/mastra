const url = 'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/export?format=csv&gid=0';

(async () => {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      console.error('Fetch failed', res.status, res.statusText);
      process.exit(1);
    }
    const text = await res.text();
    function parseCSV(input) {
      const rows = [];
      let row = [];
      let cur = '';
      let i = 0;
      const len = input.length;
      while (i < len) {
        const ch = input[i];
        if (ch === '"') {
          i++;
          while (i < len) {
            if (input[i] === '"') {
              if (input[i + 1] === '"') { cur += '"'; i += 2; continue; }
              i++; break;
            }
            cur += input[i++];
          }
        } else if (ch === ',') {
          row.push(cur); cur = ''; i++;
        } else if (ch === '\r') { i++; if (input[i] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
        else if (ch === '\n') { i++; row.push(cur); rows.push(row); row = []; cur = ''; }
        else { cur += ch; i++; }
      }
      if (cur !== '' || row.length > 0) { row.push(cur); rows.push(row); }
      return rows;
    }

    const parsed = parseCSV(text);
    if (parsed.length === 0) { console.log('No data'); return; }
    const headers = parsed[0].map(h => h.trim());
    const rows = parsed.slice(1).map(cols => {
      const obj = {};
      for (let i = 0; i < headers.length; i++) obj[headers[i] || `col_${i}`] = (cols[i] ?? '').trim();
      return obj;
    });

    console.log('Headers:', headers);
    console.log('First 5 rows:');
    console.log(rows.slice(0, 5));
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
})();
