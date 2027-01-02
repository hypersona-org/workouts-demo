# Changelog

## [1.4.3](https://github.com/hypersona-org/workouts-demo/compare/v1.4.2...v1.4.3) (2027-01-02)


### Bug Fixes

* take SDK 0.22.0 (HYP-166) ([#77](https://github.com/hypersona-org/workouts-demo/issues/77)) ([06a7a79](https://github.com/hypersona-org/workouts-demo/commit/06a7a791f910a94a29adc42692700bfeb7a70433))

## [1.4.2](https://github.com/hypersona-org/workouts-demo/compare/v1.4.1...v1.4.2) (2027-01-01)


### Bug Fixes

* take SDK 0.21.0 (HYP-166) ([#75](https://github.com/hypersona-org/workouts-demo/issues/75)) ([0bac6a9](https://github.com/hypersona-org/workouts-demo/commit/0bac6a9bce23ee92a291abf25b6ed830d7d23ae2))

## [1.4.1](https://github.com/hypersona-org/workouts-demo/compare/v1.4.0...v1.4.1) (2026-12-30)


### Bug Fixes

* **deps:** move to @hypersona-org/sdk 0.18.2, so connecting again works the first time ([#71](https://github.com/hypersona-org/workouts-demo/issues/71)) ([2accd03](https://github.com/hypersona-org/workouts-demo/commit/2accd03d1c48771dd509f56779f0b10b8781546a))

## [1.4.0](https://github.com/hypersona-org/workouts-demo/compare/v1.3.0...v1.4.0) (2026-12-29)


### Features

* save body weight and height as Wellbeing's shared Measurement ([#67](https://github.com/hypersona-org/workouts-demo/issues/67)) ([2f2c9a5](https://github.com/hypersona-org/workouts-demo/commit/2f2c9a52354e4632b492072e8ed992a1d0293a0d))


### Bug Fixes

* **deps:** move to @hypersona-org/sdk 0.18.1, so a save moves a document to the version it was written for ([#69](https://github.com/hypersona-org/workouts-demo/issues/69)) ([790fb93](https://github.com/hypersona-org/workouts-demo/commit/790fb9355bc3545b9bd0fdf1b166c51642388015))
* save a weight or height only when it was entered, and name height in the privacy notice ([#70](https://github.com/hypersona-org/workouts-demo/issues/70)) ([52110cd](https://github.com/hypersona-org/workouts-demo/commit/52110cd34ca8076d0f3c84aa220e160fcd10fc64))

## [1.3.0](https://github.com/hypersona-org/workouts-demo/compare/v1.2.2...v1.3.0) (2026-12-27)


### Features

* show the small Hypersona mark on the signed-out page ([#64](https://github.com/hypersona-org/workouts-demo/issues/64)) ([2c310ca](https://github.com/hypersona-org/workouts-demo/commit/2c310ca2d3837ab4df5ee6e49dc08afe123d91c7))


### Bug Fixes

* **deps:** move to @hypersona-org/sdk 0.17.0, so the Connect button shows the small mark ([#66](https://github.com/hypersona-org/workouts-demo/issues/66)) ([866faa7](https://github.com/hypersona-org/workouts-demo/commit/866faa790e72413dda65ff162e6827bdef2b6b29))

## [1.2.2](https://github.com/hypersona-org/workouts-demo/compare/v1.2.1...v1.2.2) (2026-12-26)


### Bug Fixes

* **deps:** move to @hypersona-org/sdk 0.15.0, so connecting again keeps the persona ([#62](https://github.com/hypersona-org/workouts-demo/issues/62)) ([00043e5](https://github.com/hypersona-org/workouts-demo/commit/00043e5273609c64c8f1f2d06c90f8d46595a287))

## [1.2.1](https://github.com/hypersona-org/workouts-demo/compare/v1.2.0...v1.2.1) (2026-12-23)


### Bug Fixes

* **deps:** move to @hypersona-org/sdk 0.14.0, so offline changes in a second tab are kept ([#57](https://github.com/hypersona-org/workouts-demo/issues/57)) ([81e152c](https://github.com/hypersona-org/workouts-demo/commit/81e152c137173f084efce55d5999bccacdc299c2))
* **kinds:** type the birth date as a date ([#59](https://github.com/hypersona-org/workouts-demo/issues/59)) ([21ccee8](https://github.com/hypersona-org/workouts-demo/commit/21ccee8a44815481315db451777f41feaa2c403b))

## [1.2.0](https://github.com/hypersona-org/workouts-demo/compare/v1.1.0...v1.2.0) (2026-12-22)


### Features

* **ui:** use the width of a wide window ([#56](https://github.com/hypersona-org/workouts-demo/issues/56)) ([5878826](https://github.com/hypersona-org/workouts-demo/commit/58788264d15cbcefcabbc1d0451c96f3b67d9026))


### Bug Fixes

* **ui:** start the right workout, disconnect on a phone, clear connect notes ([#54](https://github.com/hypersona-org/workouts-demo/issues/54)) ([286bb8e](https://github.com/hypersona-org/workouts-demo/commit/286bb8eaa6a2a5c4f8ffea9757386ce753fcc223))

## [1.1.0](https://github.com/hypersona-org/workouts-demo/compare/v1.0.0...v1.1.0) (2026-12-16)


### Features

* a workout spans machines, ends as a whole and shows on Today; one code for two exercises (v140) ([#26](https://github.com/hypersona-org/workouts-demo/issues/26)) ([f7cbc16](https://github.com/hypersona-org/workouts-demo/commit/f7cbc16aa5ed64c6cc8fc4f91d27329576d025d3))
* days, weeks, several workouts a day, merge or delete them, edit any set (v142, THU-905) ([#30](https://github.com/hypersona-org/workouts-demo/issues/30)) ([ab78ef3](https://github.com/hypersona-org/workouts-demo/commit/ab78ef37ed2417351b36f504672178c2d3bc7fbd))
* one state for a workout on every screen: planned, in progress, done or missed (v141, THU-904) ([#28](https://github.com/hypersona-org/workouts-demo/issues/28)) ([30c2b07](https://github.com/hypersona-org/workouts-demo/commit/30c2b078952491dbd17d80a43a7b49b5047c6a7b))


### Bug Fixes

* clear workouts-demo's legal page and camera Sonar findings ([#49](https://github.com/hypersona-org/workouts-demo/issues/49)) ([4c3965b](https://github.com/hypersona-org/workouts-demo/commit/4c3965b6039f85b3203ca3877f2d7b59b7e68ef3))
* Pulse keeps typed sets and reps and the workout's machine, and stops double-tap zoom ([#25](https://github.com/hypersona-org/workouts-demo/issues/25)) ([4ecbc72](https://github.com/hypersona-org/workouts-demo/commit/4ecbc7265dcdc4fd4cff4f551276d0b5620fd41f))
* save workout sets and plan days as typed nodes with short names (SDK 0.6.0) ([#31](https://github.com/hypersona-org/workouts-demo/issues/31)) ([c538b62](https://github.com/hypersona-org/workouts-demo/commit/c538b62d6a1b5d2414cf0c2fe8874e300b35943a))
