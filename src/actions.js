const COMMANDS = [
	{ id: 'play', label: 'Play' },
	{ id: 'playSection', label: 'Play Section' },
	{ id: 'loop', label: 'Loop Section' },
	{ id: 'stop', label: 'Stop' },
]

const CUE = /^\d+(\.\d+){0,2}$/
const TIMECODE = /^\d{1,2}(:\d{1,2}){3}$/

const byName = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
const list = (id, label, description, names) => {
	const choices = [...names].sort(byName).map((name) => ({ id: name, label: name }))
	return {
		type: 'dropdown',
		id,
		label,
		description,
		default: choices[0]?.id ?? '',
		choices,
		allowCustom: true,
		minChoicesForSearch: 5,
	}
}

const sectionId = (track, section) => `${track}: ${section}`

/** Track names can contain colons, so known tracks are tried first */
function splitSection(id, tracks) {
	const track = tracks.filter((name) => id.startsWith(`${name}:`)).sort((a, b) => b.length - a.length)[0]
	const end = track?.length ?? id.indexOf(':')
	const [transitionTrack, transitionSection] = [id.slice(0, end).trim(), id.slice(end + 1).trim()]
	return end > 0 && transitionTrack && transitionSection ? { transitionTrack, transitionSection } : undefined
}

export function getActions(instance, { players, tracks, sections }) {
	const command = { type: 'dropdown', id: 'command', label: 'Command', default: 'playSection', choices: COMMANDS }
	const player = list('player', 'Transport (Player)', 'You can also enter a name', players)
	const sectionIds = [...sections].flatMap(([track, names]) => names.map((section) => sectionId(track, section)))

	const getCrossfade = ({ crossfade, time, transitionSection }) => {
		if (crossfade === 'time') return { transition: String(time) }
		if (crossfade !== 'section') return {}
		const section = splitSection(String(transitionSection ?? ''), instance.device?.tracks ?? [])
		if (!section) {
			instance.log('warn', `Going to the cue without a crossfade: "${transitionSection}" isn't "Track: Section"`)
		}
		return section ?? {}
	}

	return {
		GotoCue: {
			name: 'Go To Cue',
			options: [
				command,
				player,
				list('track', 'Track', 'You can also enter a name', tracks),
				{
					type: 'textinput',
					id: 'target',
					label: 'Target',
					description: 'A cue number (1, 1.2 or 1.2.3) or a timecode (00:00:00:00)',
					default: '1.0.0',
					useVariables: true,
				},
				{
					type: 'dropdown',
					id: 'crossfade',
					label: 'Crossfade',
					description: 'Crossfades are reported not to work in disguise r30.8 and later',
					default: 'none',
					choices: [
						{ id: 'none', label: 'None' },
						{ id: 'time', label: 'For a number of seconds' },
						{ id: 'section', label: 'With a track section' },
					],
					disableAutoExpression: true,
				},
				{
					type: 'number',
					id: 'time',
					label: 'Crossfade time (seconds)',
					default: 1,
					min: 0,
					max: 3600,
					step: 0.1,
					isVisibleExpression: `$(options:crossfade) == 'time'`,
				},
				{
					...list('transitionSection', 'Crossfade section', 'As "Track: Section"', sectionIds),
					isVisibleExpression: `$(options:crossfade) == 'section'`,
				},
			],
			callback: ({ options }) => {
				const target = String(options.target ?? '').trim()
				if (target && !CUE.test(target) && !TIMECODE.test(target)) {
					instance.log('warn', `Go To Cue: "${target}" is not a cue number or a timecode`)
					return
				}
				instance.device?.trackCommand({
					player: options.player,
					command: options.command,
					track: options.track,
					location: CUE.test(target) ? `CUE ${target}` : target,
					...getCrossfade(options),
				})
			},
		},
		TransportCommand: {
			name: 'Transport Command',
			options: [command, player],
			callback: ({ options }) => {
				instance.device?.trackCommand({ player: options.player, command: options.command })
			},
		},
		RefreshLists: {
			name: 'Refresh lists',
			description: 'Reads the transports, tracks and sections from disguise again',
			options: [],
			callback: () => instance.device?.refreshLists(),
		},
	}
}
