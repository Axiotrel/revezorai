const { execFileSync } = require('node:child_process');
const path = require('node:path');

function verificarVersao({ event, payload }) {
  const script = path.resolve(__dirname, '../../scripts/check-package.mjs');
  execFileSync(process.execPath, [script, '--tag', payload.version], { stdio: 'inherit' });
  if (event === 'published') {
    execFileSync(process.execPath, [script, '--upstream'], { stdio: 'inherit' });
  }
  return { versaoVerificada: payload.version };
}

module.exports = { prepare: verificarVersao, verify: verificarVersao, published: verificarVersao };
