import { defineConfig } from 'tsdown';

export default defineConfig({
    entry: 'src/index.ts',
    format: 'esm',
    dts: true,
    sourcemap: true,
    // fail the build when the bundle imports a package consumers do not get installed
    deps: { onlyImport: ['@antfu/install-pkg', '@ebec/core', 'eldin', 'semver'] },
});
