import reylo from "reylo/esbuild";

// Bundle the read-only queries locally so the OpenBot host only needs Bun.
const build = await Bun.build({
  entrypoints: ["src/history.ts"],
  target: "bun",
  plugins: [reylo()],
  minify: true,
});
await Bun.write("dist/history", build.outputs[0]);
