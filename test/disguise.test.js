import assert from 'node:assert/strict'
import { once } from 'node:events'
import net from 'node:net'
import { test } from 'node:test'
import { getActions } from '../src/actions.js'
import { Disguise, encode } from '../src/disguise.js'
import { UpgradeScripts } from '../src/upgrades.js'

const value = (v) => ({ isExpression: false, value: v })
const upgrade = (actions, config = null) => UpgradeScripts[0]({ currentConfig: {} }, { config, actions, feedbacks: [] })

test('names outside ASCII are escaped', () => {
	assert.equal(encode({ track: 'Café' }), '{"track":"Caf\\u00e9"}\n')
	assert.deepEqual(JSON.parse(encode({ track: 'Café 🎬' })), { track: 'Café 🎬' })
})

test('reads the lists, and survives unexpected data', async (t) => {
	const tracks = ['Show: Act 1', 'Café']
	const server = net.createServer((socket) => {
		socket.write('not json\nnull\n')
		socket.on('data', (data) => {
			for (const line of data.toString().trim().split('\n')) {
				const { request, query } = JSON.parse(line)
				const results = {
					playerList: [{ player: 'default' }],
					trackList: tracks.map((track) => ({ track })),
					'cueList Show: Act 1': [{ location: '' }, { location: 'End' }],
					'cueList Café': [{ location: 'Début' }],
				}[query.q]
				const reply = Buffer.from(JSON.stringify({ request, status: 'OK', results }) + '\n')
				// Inside the accented letter, if there is one
				const split = Math.max(reply.indexOf(0xc3) + 1, 5)
				socket.write(reply.subarray(0, split))
				socket.write(reply.subarray(split))
			}
		})
	})
	server.listen(0, '127.0.0.1')
	await once(server, 'listening')
	const done = Promise.withResolvers()
	const logs = []
	const device = new Disguise(
		{ host: '127.0.0.1', port: server.address().port, pollInterval: 0 },
		{
			onStatus: () => {},
			onLog: (level, message) => level === 'warn' && logs.push(message),
			onLists: () => device.sections.get('Café')?.length && done.resolve(),
		},
	)
	t.after(() => {
		device.destroy()
		server.close()
	})
	await done.promise
	assert.deepEqual(device.players, ['default'])
	assert.deepEqual(device.tracks, tracks)
	assert.deepEqual(Object.fromEntries(device.sections), { 'Show: Act 1': ['End'], Café: ['Début'] })
	assert.deepEqual(logs, ["Received something that isn't JSON: not json"])
})

test('crossfades use the right track, also when its name has a colon', () => {
	const sent = []
	const device = { players: [], tracks: ['Show', 'Show: Act 1'], sections: new Map() }
	const { GotoCue } = getActions(
		{ log: () => {}, device: { ...device, trackCommand: (command) => sent.push(command) } },
		device,
	)
	const options = { player: 'default', command: 'play', track: 'A', target: '1.2', time: 2.5 }
	GotoCue.callback({ options: { ...options, crossfade: 'section', transitionSection: 'Show: Act 1: End' } })
	GotoCue.callback({ options: { ...options, crossfade: 'time', target: '00:00:10:00' } })
	GotoCue.callback({ options: { ...options, crossfade: 'none', target: 'intro' } })
	const command = { player: 'default', command: 'play', track: 'A' }
	assert.deepEqual(sent, [
		{ ...command, location: 'CUE 1.2', transitionTrack: 'Show: Act 1', transitionSection: 'End' },
		{ ...command, location: '00:00:10:00', transition: '2.5' },
	])
})

test('actions from 1.0.4 get their new ids', () => {
	const saved = { command: value('play'), player: value('main'), transition: value('3') }
	const { updatedActions } = upgrade([
		{ actionId: 'cue', options: { ...saved, track: value('A'), location: value('1.2') } },
		{ actionId: 'notimecode', options: saved },
	])
	assert.deepEqual(updatedActions, [
		{
			actionId: 'GotoCue',
			options: {
				command: value('play'),
				player: value('main'),
				track: value('A'),
				target: value('1.2'),
				crossfade: value('none'),
				time: value(3),
				transitionSection: value(''),
			},
		},
		{ actionId: 'TransportCommand', options: { command: value('play'), player: value('main') } },
	])
})

test('crossfade checkboxes from 2.2.2 become one choice', () => {
	const saved = (extra) => ({
		actionId: 'GotoCue',
		options: { target: value('1'), time: value('2.5'), transitionSection: value('T: S'), ...extra },
	})
	const { updatedActions } = upgrade([
		saved({ useTimeCrossfade: value(true), useTrackCrossfade: value(false) }),
		saved({ useTimeCrossfade: value(false), useTrackCrossfade: value(true) }),
		saved({ useTimeCrossfade: value(false), useTrackCrossfade: value(false) }),
	])
	assert.deepEqual(
		updatedActions.map((action) => action.options.crossfade.value),
		['time', 'section', 'none'],
	)
	assert.deepEqual(updatedActions[0].options, {
		target: value('1'),
		time: value(2.5),
		transitionSection: value('T: S'),
		crossfade: value('time'),
	})
	assert.deepEqual(upgrade(structuredClone(updatedActions)).updatedActions, [])
})

test('the port becomes a number and updates get an interval', () => {
	assert.deepEqual(upgrade([], { host: 'a', port: '54321' }).updatedConfig, {
		host: 'a',
		port: 54321,
		pollInterval: 5000,
	})
	assert.equal(upgrade([], { host: 'a', port: 54321, pollInterval: 0 }).updatedConfig, null)
})
