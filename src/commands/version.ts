import { Command } from 'commander';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

export default new Command('version')
  .description('Show Wopsclaw EA version')
  .action(() => {
    try {
      const __filename = fileURLToPath(import.meta.url);
      const __dirname = dirname(__filename);
      const packagePath = join(__dirname, '..', '..', 'package.json');
      const pkg = JSON.parse(readFileSync(packagePath, 'utf8'));
      console.log(`Wopsclaw EA v${pkg.version}`);
    } catch (error) {
      console.log('Wopsclaw EA v1.0.0');
    }
  });