'use strict';

const { execFileSync } = require('node:child_process');
const path = require('node:path');

/**
 * Sign the bundle ad-hoc so an arm64 build launches without a Developer ID.
 * If you later configure a real identity, electron-builder signs after this
 * hook and replaces this signature.
 */
module.exports = async function afterPack(context) {
  if (context.electronPlatformName !== 'darwin') return;

  const appName = context.packager.appInfo.productFilename;
  const appPath = path.join(context.appOutDir, `${appName}.app`);

  try {
    execFileSync(
      'codesign',
      ['--force', '--deep', '--sign', '-', appPath],
      { stdio: 'inherit' },
    );
    console.log(`Ad-hoc signed ${appPath}`);
  } catch (error) {
    console.warn(`Could not ad-hoc sign ${appPath}: ${error.message}`);
  }
};
