import { InstanceStatus, TCPHelper } from '@companion-module/base'
import { DEFAULT_POLL_INTERVAL, DEFAULT_PORT } from './config.js'

const MIN_POLL_INTERVAL = 1000
const LISTS_DELAY = 100

// Escaping everything outside ASCII avoids depending on the text encoding, which disguise doesn't document
export const encode = (message) =>
	JSON.stringify(message).replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`) +
	'\n'

const names = (results, key) => [...new Set(results.map((item) => item?.[key]).filter((name) => name?.trim()))]
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** Talks to the event transport of a MultiTransport Manager: one JSON object per line, in both directions */
export class Disguise {
	/** @type {string[]} */
	players = []
	/** @type {string[]} */
	tracks = []
	/** @type {Map<string, string[]>} the named sections of each track */
	sections = new Map()

	#tcp
	#events
	#received = Buffer.alloc(0)
	#lastRequest = 0
	#lastPoll = 0
	/** @type {Map<number, (results: object[]) => void>} */
	#pending = new Map()
	#pollTimer
	#listsTimer

	/**
	 * @param {{ host: string, port: number, pollInterval: number }} config
	 * @param {{ onStatus: Function, onLog: Function, onLists: Function }} events
	 */
	constructor({ host, port, pollInterval }, events) {
		this.#events = events
		if (!host) {
			events.onStatus(InstanceStatus.BadConfig, 'Enter the address of the disguise machine')
			return
		}
		events.onStatus(InstanceStatus.Connecting)
		this.#tcp = new TCPHelper(host, Number(port) || DEFAULT_PORT)
		this.#tcp.on('status_change', (status, message) => events.onStatus(status, message))
		this.#tcp.on('error', (err) => events.onStatus(InstanceStatus.ConnectionFailure, err.message))
		this.#tcp.on('connect', () => {
			this.#received = Buffer.alloc(0)
			this.#pending.clear()
			this.refreshLists()
		})
		this.#tcp.on('data', (data) => this.#receive(data))

		const interval = Number(pollInterval ?? DEFAULT_POLL_INTERVAL)
		if (interval > 0) {
			this.#pollTimer = setInterval(() => this.#poll(), Math.max(interval, MIN_POLL_INTERVAL))
		}
	}

	destroy() {
		clearInterval(this.#pollTimer)
		clearTimeout(this.#listsTimer)
		this.#tcp?.destroy()
	}

	/** Reads the transports, tracks and sections, also those of tracks that are already known */
	refreshLists() {
		this.sections.clear()
		this.#poll()
	}

	trackCommand(command) {
		this.#send({ request: ++this.#lastRequest, track_command: command })
	}

	#poll() {
		if (!this.#tcp?.isConnected) return
		// Errors don't say which request they are about, so requests from before the previous poll count as unanswered
		for (const id of this.#pending.keys()) if (id <= this.#lastPoll) this.#pending.delete(id)
		this.#lastPoll = this.#lastRequest

		this.#query('playerList', (results) => this.#update('players', names(results, 'player')))
		this.#query('trackList', (results) => {
			this.#update('tracks', names(results, 'track'))
			for (const track of this.sections.keys()) if (!this.tracks.includes(track)) this.sections.delete(track)
			for (const track of this.tracks) if (!this.sections.has(track)) this.#readSections(track)
		})
	}

	#readSections(track) {
		this.sections.set(track, [])
		this.#query(`cueList ${track}`, (results) => {
			this.sections.set(track, names(results, 'location'))
			this.#listsChanged()
		})
	}

	#update(list, values) {
		if (same(this[list], values)) return
		this[list] = values
		this.#listsChanged()
	}

	/** Waits a moment, since the sections of every track arrive separately */
	#listsChanged() {
		this.#listsTimer ??= setTimeout(() => {
			this.#listsTimer = undefined
			this.#events.onLists()
		}, LISTS_DELAY)
	}

	#query(q, onResults) {
		const request = ++this.#lastRequest
		this.#pending.set(request, onResults)
		this.#send({ request, query: { q } })
	}

	#send(message) {
		const line = encode(message)
		if (!this.#tcp?.isConnected) {
			this.#events.onLog('warn', `Not connected, so this was not sent: ${line.trim()}`)
			return
		}
		this.#events.onLog('debug', `Sending ${line.trim()}`)
		this.#tcp.sendAsync(line).catch((err) => this.#events.onLog('warn', `Sending failed: ${err.message}`))
	}

	#receive(data) {
		this.#received = Buffer.concat([this.#received, data])
		let end
		while ((end = this.#received.indexOf('\n')) !== -1) {
			const line = this.#received.toString('utf8', 0, end).trim()
			this.#received = this.#received.subarray(end + 1)
			if (line) this.#handleLine(line)
		}
	}

	#handleLine(line) {
		let reply
		try {
			reply = JSON.parse(line)
		} catch {
			this.#events.onLog('warn', `Received something that isn't JSON: ${line}`)
			return
		}
		if (reply?.request === -1 || (reply?.status && reply.status !== 'OK')) {
			this.#events.onLog('warn', `disguise reports an error: ${reply.status ?? line}`)
		}
		const onResults = this.#pending.get(reply?.request)
		this.#pending.delete(reply?.request)
		if (Array.isArray(reply?.results)) onResults?.(reply.results)
	}
}
