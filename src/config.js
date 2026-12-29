export const DEFAULT_PORT = 54321
export const DEFAULT_POLL_INTERVAL = 5000

export function getConfigFields() {
	return [
		{
			type: 'textinput',
			id: 'host',
			label: 'Address of the disguise machine',
			width: 8,
			default: '',
			minLength: 1,
		},
		{
			type: 'number',
			id: 'port',
			label: 'Port of the event transport',
			width: 4,
			default: DEFAULT_PORT,
			min: 1,
			max: 65535,
		},
		{
			type: 'number',
			id: 'pollInterval',
			label: 'Time between updates of the lists (ms)',
			description:
				'How often to ask for the transports and tracks, at least 1000. With 0, they are only read when connecting and with the Refresh lists action.',
			width: 12,
			default: DEFAULT_POLL_INTERVAL,
			min: 0,
			max: 60000,
		},
	]
}
