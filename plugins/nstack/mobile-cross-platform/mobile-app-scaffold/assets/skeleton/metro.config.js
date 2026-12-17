// Sentry's Metro plugin gives each bundle and its source map one debug ID, so a stack trace
// from the phone maps back to the source.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

module.exports = getSentryExpoConfig(__dirname);
