const fs = require('fs');
const path = require('path');

function parseCSV() {
  const csvPath = path.join(__dirname, '../../../data/the_game_awards.csv');
  const lines = fs.readFileSync(csvPath, 'utf8').split('\n');
  const rows = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Handle quoted fields with commas inside
    const fields = [];
    let current = '';
    let inQuotes = false;

    for (let j = 0; j < line.length; j++) {
      const ch = line[j];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        fields.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    fields.push(current.trim());

    if (fields.length < 5) continue;

    const [year, category, nominee, company, winner] = fields;
    rows.push({
      year: parseInt(year, 10),
      category,
      nominee,
      company: company || null,
      winner: winner === '1',
    });
  }

  return rows;
}

module.exports = parseCSV;
