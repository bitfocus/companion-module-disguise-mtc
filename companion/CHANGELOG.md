# Changelog

All notable changes to this module are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this module uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [3.0.0]

Requires Companion 5.1 or later. Existing buttons from 1.0.4 and 2.2.2 keep working.

### Added

- Transports, tracks and sections can be chosen from lists that come from disguise.
- Crossfades with a section of a track.
- Options can use variables and expressions.
- An action to read the lists again.
- The connection log shows the errors that disguise reports.
- Hostnames can be used as the address.

### Changed

- Moved to the current Companion module API.
- Go To Cue replaces the separate actions for cues and timecodes. Existing buttons are converted.
- Existing buttons from 1.0.4 don't crossfade, as before. That version had a setting for the time but never sent it. To crossfade, choose it in the action.

### Fixed

Since the 2.2.2 pre-release:

- The module no longer stops when it receives something unexpected.
- Renamed tracks and transports appear in the lists.
- Setting the time between updates to 0 turns the updates off.
- Track names can contain colons and accented letters.
- The module asks disguise for much less.

## [2.2.2]

- Pre-release with a new structure and lists from disguise.

## [1.0.4]

- Last release for Companion 2.
