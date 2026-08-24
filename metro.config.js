const { withNativeWind } = require("nativewind/metro");
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

const config = getSentryExpoConfig(__dirname);

// SVG transformer
const { transformer, resolver } = config;
config.transformer = {
  ...transformer,
  babelTransformerPath: require.resolve("react-native-svg-transformer"),
};
config.resolver = {
  ...resolver,
  assetExts: resolver.assetExts.filter((ext) => ext !== "svg"),
  sourceExts: [...resolver.sourceExts, "svg"],
};

const ROUTE = process.env.EXPO_PUBLIC_ROUTE ?? "staff";

// Metro's cache has no built-in notion that ROUTE changes what it should be
// bundling -- staff and student build sequentially on the same self-hosted
// runner (one runner, not two, despite an earlier comment elsewhere in this
// repo assuming otherwise), and Metro was silently handing the second build
// whatever it had already cached from the first, regardless of ROUTE. That
// shipped a real production bug: both apps showing staff's login screen,
// since staff builds first and Metro never saw a reason to invalidate.
// cacheVersion is Metro's own mechanism for exactly this -- forces a
// genuinely separate cache whenever the value changes, so a route switch
// can never again silently reuse another route's bundle, on one runner or
// many.
config.cacheVersion = ROUTE;

module.exports = withNativeWind(config, {
  input: `./src/routes/${ROUTE}/global.css`,
});
