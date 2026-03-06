import assert from 'assert/strict';
import { parseCSV } from '../src/mastra/tools/sheet-parser.js';

function runTests() {
  // 1) Quoted commas
  const csv1 = 'a,b,c\n"one,two",b2,c2\n';
  const p1 = parseCSV(csv1);
  assert.deepEqual(p1[1][0], 'one,two');

  // 2) Escaped quotes
  const csv2 = 'col1,col2\n"he said ""hello""",value2\n';
  const p2 = parseCSV(csv2);
  assert.deepEqual(p2[1][0], 'he said "hello"');

  // 3) Embedded newlines inside quoted field
  const csv3 = 'c1,c2\n"line1\nline2",x\n';
  const p3 = parseCSV(csv3);
  assert.deepEqual(p3[1][0], 'line1\nline2');

  // 4) Trailing empty fields and irregular rows
  const csv4 = 'h1,h2,h3\nval1,val2\nval3,val4,val5\n';
  const p4 = parseCSV(csv4);
  assert.deepEqual(p4[1].length, 2);
  assert.deepEqual(p4[2].length, 3);

  console.log('All parser tests passed');
}

runTests();
