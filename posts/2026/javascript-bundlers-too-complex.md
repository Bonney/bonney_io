---
title: "JavaScript bundlers have gotten out of hand"
date: 2026-01-12
---

# JavaScript bundlers have gotten out of hand

I spent four hours last week configuring a bundler for a project that outputs a single JavaScript file and imports three dependencies. Four hours. The project itself took forty minutes to write.

This is not a new complaint. Developers have been grumbling about JavaScript tooling complexity since Grunt gave way to Gulp, which gave way to Webpack, which spawned an entire ecosystem of configuration plugins and loader chains and resolve aliases. But we seem to have collectively decided that the correct response to "this is too complicated" is "add another tool that wraps the complicated one."

---

## What we actually need from a bundler

Strip away everything else and a bundler does three things:

1. Takes many files and turns them into fewer files
2. Transforms code that some environments can't run into code they can
3. Removes dead code you're not using

That's it. Everything else — code splitting, module federation, hot module replacement, build caching, asset fingerprinting — is layered on top of those three primitives.

The problem is that none of the major bundlers present those primitives cleanly. They present an options object that looks like this:

```js
module.exports = {
  entry: './src/index.js',
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].[contenthash].js',
    clean: true,
  },
  resolve: {
    extensions: ['.js', '.jsx', '.ts', '.tsx'],
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  module: {
    rules: [
      {
        test: /\.(js|jsx|ts|tsx)$/,
        exclude: /node_modules/,
        use: 'babel-loader',
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader', 'postcss-loader'],
      },
    ],
  },
}
```

This is a *simple* Webpack config. Notice that it doesn't do anything interesting yet. We haven't added code splitting, or source maps, or environment-specific behavior, or any of the dozen other things a real project needs.

### The new generation isn't much better

Vite is faster and its defaults are more sensible, but the moment you step outside those defaults you're back in config hell. esbuild is genuinely fast and simple, but it outsources complexity to plugins the moment you need anything beyond basic bundling. Rollup is elegant if your use case exactly matches what it was designed for, which most application builds don't.

The honest answer is that web applications are complicated and some of that complexity is irreducible. But we've done a poor job of distinguishing between irreducible complexity and accidental complexity that we inflicted on ourselves through years of incremental decisions.

## What I actually want

I want to describe my project at a high level and have the tool figure out the details:

```json
{
  "input": "src/index.ts",
  "output": "dist/",
  "target": "modern-browsers"
}
```

That's my whole config. The tool should be able to infer everything else. TypeScript? Detect it. CSS imports? Handle them. Environment variables? There's a convention, use it.

Some tools are moving in this direction. But there's always a catch:

- The zero-config mode works until it doesn't, and then you need to understand the full config anyway
- "Convention over configuration" means learning a different set of things to memorize, not fewer things
- When something goes wrong, the magic disappears and you're debugging the underlying complexity directly

### The real culprit

The real issue isn't the bundlers themselves. It's that the JavaScript ecosystem treats configuration as a primary interface rather than an escape hatch. Other language ecosystems — Go, Rust, Elixir — have opinionated build tools where configuration is rare and exceptional. The JavaScript ecosystem treats configuration as the *default* interface and zero-config as a special mode.

Until that changes, I'll keep budgeting four hours for what should take four minutes.

| Tool | Config file | Good default behavior | Escape hatches |
| --- | --- | --- | --- |
| Webpack | webpack.config.js | Poor | Many |
| Vite | vite.config.js | Good | Moderate |
| esbuild | CLI flags or API | Good | Limited |
| Parcel | package.json | Excellent | Poor |
| Rollup | rollup.config.js | Moderate | Many |

The tools with the best defaults have the worst escape hatches. The tools with the best escape hatches have the worst defaults. Nobody has figured out how to have both.
