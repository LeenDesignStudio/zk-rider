const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const config = getDefaultConfig(projectRoot);

config.watchFolders = [projectRoot];
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];
// expo-sqlite loads a WebAssembly file when the app runs in a browser.
config.resolver.assetExts.push('wasm');

module.exports = config;
