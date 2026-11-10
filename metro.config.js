const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Drizzle migrations are .sql files; the prebuilt SRD database is a .db asset.
config.resolver.sourceExts.push('sql');
config.resolver.assetExts.push('db');

module.exports = config;
