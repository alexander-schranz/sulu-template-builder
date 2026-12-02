const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const suluWebpack = require("./vendor/sulu/sulu/webpack.config.js");

// The same extension point used by sulu/skeleton assets/admin/webpack.config.js.
module.exports = (env = {}, argv = {}) => {
  const config = suluWebpack(
    {
      ...env,
      project_root_path: __dirname,
      node_modules_path: path.join(__dirname, "node_modules"),
    },
    argv,
  );
  config.entry = path.join(__dirname, "src/index.js");
  config.output.path = path.join(__dirname, "dist");
  config.output.publicPath = "auto";
  if (argv.mode === "development") {
    config.output.filename = "[name].js";
    config.plugins.find(
      (plugin) => plugin.constructor.name === "MiniCssExtractPlugin",
    ).options.filename = "[name].css";
  }
  delete config.resolve.alias["fos-jsrouting"];
  config.resolve.alias["fos-jsrouting/router$"] = path.join(
    __dirname,
    "src/local-router.js",
  );
  config.plugins.push(
    new (require("webpack").NormalModuleReplacementPlugin)(
      /MultiMediaSelectionOverlay$/,
      (resource) => {
        if (resource.context.includes("sulu"))
          resource.request = path.join(
            __dirname,
            "src/LocalMultiMediaOverlay.js",
          );
      },
    ),
  );
  config.plugins.push(
    new (require("webpack").NormalModuleReplacementPlugin)(
      /SingleMediaSelectionOverlay$/,
      (resource) => {
        if (resource.context.includes("sulu"))
          resource.request = path.join(__dirname, "src/LocalMediaOverlay.js");
      },
    ),
  );
  config.plugins.push(
    new (require("webpack").NormalModuleReplacementPlugin)(
      /clipboard$/,
      (resource) => {
        if (/sulu-admin-bundle|AdminBundle/.test(resource.context))
          resource.request = path.join(__dirname, "src/memory-clipboard.js");
      },
    ),
  );
  config.resolve.alias["loglevel$"] = path.join(
    __dirname,
    "src/memory-logger.js",
  );
  config.plugins.push(
    new HtmlWebpackPlugin({
      template: "src/index.html",
      favicon: "src/favicon.ico",
    }),
  );
  config.devServer = {
    port: 5173,
    host: "127.0.0.1",
    hot: true,
    client: { overlay: false },
  };
  return config;
};
