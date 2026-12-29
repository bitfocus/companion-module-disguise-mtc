import { FixupNumericOrVariablesValueToExpressions } from '@companion-module/base'
import { DEFAULT_POLL_INTERVAL, DEFAULT_PORT } from './config.js'

const value = (v) => ({ isExpression: false, value: v })

// Companion counts how many of these have run, so only ever append to this list
export const UpgradeScripts = [
	// 3.0.0: the actions of 1.0.4 got new ids, and the two crossfade checkboxes of 2.2.2 became one choice
	(_context, { config, actions }) => {
		const result = { updatedConfig: null, updatedActions: [], updatedFeedbacks: [] }
		if (config) {
			const port = Number(config.port) || DEFAULT_PORT
			const pollInterval = config.pollInterval ?? DEFAULT_POLL_INTERVAL
			if (port !== config.port || pollInterval !== config.pollInterval) {
				result.updatedConfig = { ...config, port, pollInterval }
			}
		}
		for (const action of actions) {
			const { options } = action
			switch (action.actionId) {
				case 'timecode':
				case 'cue':
					// 1.0.4 never sent the transition time because of a typo, so the crossfade stays off
					action.actionId = 'GotoCue'
					action.options = {
						command: options.command,
						player: options.player ?? value(''),
						track: options.track ?? value(''),
						target: options.location ?? value(''),
						crossfade: value('none'),
						time: value(Number(options.transition?.value) || 1),
						transitionSection: value(''),
					}
					break
				case 'notimecode':
					action.actionId = 'TransportCommand'
					action.options = { command: options.command, player: options.player ?? value('') }
					break
				case 'GotoCue': {
					if (options.crossfade) continue
					const { useTimeCrossfade, useTrackCrossfade, time, ...rest } = options
					action.options = {
						...rest,
						crossfade: value(useTrackCrossfade?.value ? 'section' : useTimeCrossfade?.value ? 'time' : 'none'),
						time: time?.value ? FixupNumericOrVariablesValueToExpressions(time) : value(1),
						transitionSection: options.transitionSection ?? value(''),
					}
					break
				}
				default:
					continue
			}
			result.updatedActions.push(action)
		}
		return result
	},
]
