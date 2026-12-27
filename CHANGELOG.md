# Changelog

## [1.2.0](https://github.com/tada5hi/orkos/compare/v1.1.1...v1.2.0) (2026-12-27)


### Features

* add composite modules and internal dependencies ([#60](https://github.com/tada5hi/orkos/issues/60)) ([af3ea19](https://github.com/tada5hi/orkos/commit/af3ea199b3ab8e6ba76f3497ddf7ad3dc3075574))
* add structured dependency issues and isApplicationError ([af3ea19](https://github.com/tada5hi/orkos/commit/af3ea199b3ab8e6ba76f3497ddf7ad3dc3075574))
* reject teardown with MODULE_TEARDOWN_FAILED when a module fails to tear down ([af3ea19](https://github.com/tada5hi/orkos/commit/af3ea199b3ab8e6ba76f3497ddf7ad3dc3075574))


### Bug Fixes

* **deps-dev:** bump cross-spawn from 7.0.6 to 7.1.2 ([#56](https://github.com/tada5hi/orkos/issues/56)) ([866d795](https://github.com/tada5hi/orkos/commit/866d795852c6668edf5813556a63d0d6230b2087))
* **deps-dev:** bump vite from 8.3.6 to 8.4.4 ([#59](https://github.com/tada5hi/orkos/issues/59)) ([db2968f](https://github.com/tada5hi/orkos/commit/db2968f3d4fea133b2db4cb9d56d4e09e6438bdc))
* **deps:** bump @antfu/install-pkg ([#49](https://github.com/tada5hi/orkos/issues/49)) ([ba7eb5f](https://github.com/tada5hi/orkos/commit/ba7eb5fd1640c5ebd5e9968a8a969d850600aa2e))
* **deps:** bump tada5hi/monoship from 2.2.1 to 2.4.0 ([#55](https://github.com/tada5hi/orkos/issues/55)) ([25c022d](https://github.com/tada5hi/orkos/commit/25c022d57c0e8f0efa7e47c4eac8bb281184e3cf))
* **deps:** bump the minorandpatch group across 1 directory with 3 updates ([#44](https://github.com/tada5hi/orkos/issues/44)) ([7741cbb](https://github.com/tada5hi/orkos/commit/7741cbbfda33830dbc4e98abc69be39f901ef643))
* evaluate version constraints with the semver package ([af3ea19](https://github.com/tada5hi/orkos/commit/af3ea199b3ab8e6ba76f3497ddf7ad3dc3075574))
* make external module resolution repeatable ([af3ea19](https://github.com/tada5hi/orkos/commit/af3ea199b3ab8e6ba76f3497ddf7ad3dc3075574))

## [1.1.1](https://github.com/tada5hi/orkos/compare/v1.1.0...v1.1.1) (2026-04-06)


### Bug Fixes

* replace ebec with @ebec/core ([779a113](https://github.com/tada5hi/orkos/commit/779a11381db9aa20bfde91c01ae36afec79cad54))

## [1.1.0](https://github.com/tada5hi/orkos/compare/v1.0.0...v1.1.0) (2026-03-29)


### Features

* add external module resolution via dynamic import ([#19](https://github.com/tada5hi/orkos/issues/19)) ([255d6f1](https://github.com/tada5hi/orkos/commit/255d6f1ba1490dc067e788d027fc9786f5f29b80))

## 1.0.0 (2026-03-28)


### Features

* add defineModule helper for typed module options with defaults ([#12](https://github.com/tada5hi/orkos/issues/12)) ([0528d16](https://github.com/tada5hi/orkos/commit/0528d16f098295f50ad18ed846c3b525245189e7))
* add module lifecycle hooks (onReady, onError) ([#5](https://github.com/tada5hi/orkos/issues/5)) ([c6e4cc6](https://github.com/tada5hi/orkos/commit/c6e4cc6e5fb8e4a3cb2585c6dc2ba88dcb42f4c0))
* add module status tracking ([#9](https://github.com/tada5hi/orkos/issues/9)) ([a91ddac](https://github.com/tada5hi/orkos/commit/a91ddac1d6eb8ba39f128e57945641c101f6595a))
* add module versioning and dependency constraints ([#15](https://github.com/tada5hi/orkos/issues/15)) ([6fc6176](https://github.com/tada5hi/orkos/commit/6fc61762980e2211e41d573d2ae6040da86098f1))
* add test suite, type-safe loops, and split build pipeline ([#3](https://github.com/tada5hi/orkos/issues/3)) ([ee4d332](https://github.com/tada5hi/orkos/commit/ee4d332b5a2873843e3265513c6fb902417bec83))
* init project from source ([e577689](https://github.com/tada5hi/orkos/commit/e577689b1a93d5ab5af33453a2050458647a1162))
