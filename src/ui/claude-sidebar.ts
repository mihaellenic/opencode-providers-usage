import type { ClaudeUsage } from "../claude-code/usage";
import type { LocaleContext } from "../core/contracts";
import type { SidebarModel } from "./sidebar-model";
import { claudeUsageCard } from "./usage-page-model";
import { claudeAllWindowsReset } from "./usage-shared";

export const CLAUDE_AGENT_PROVIDER_ID = "claude-agent";
export const CLAUDE_SIDEBAR_FLOOR_MS = 60_000;
/** A completed step collects at most once per this floor, from attempt start. */
export const CLAUDE_SIDEBAR_COMPLETION_FLOOR_MS = 15_000;
/** While selected and otherwise idle, the card re-collects this often. */
export const CLAUDE_SIDEBAR_POLL_MS = 300_000;
/** Backoff delays for consecutive failed collections; the last one is the cap. */
export const CLAUDE_SIDEBAR_RETRY_CAP_MS = 60_000;
export const CLAUDE_SIDEBAR_RETRY_DELAYS_MS = [
	5_000,
	15_000,
	30_000,
	CLAUDE_SIDEBAR_RETRY_CAP_MS,
] as const;
/** A collection that has not settled by then is treated as failed. */
export const CLAUDE_SIDEBAR_ATTEMPT_TIMEOUT_MS = 35_000;
/**
 * A failure that settles faster than the CLI can start (it takes over a
 * second) never ran it: the host was still reloading the plugin, or the
 * request was cut. It says nothing about the CLI, so it retries sooner.
 */
export const CLAUDE_SIDEBAR_QUICK_FAILURE_MS = 1_000;
/** Retry delays for consecutive quick failures; after these the normal backoff applies. */
export const CLAUDE_SIDEBAR_QUICK_RETRY_DELAYS_MS = [1_000, 2_000] as const;

export type ClaudeSidebarState =
	| { status: "loading" }
	| { status: "ready"; usage: ClaudeUsage }
	| { status: "failed" };

export type ClaudeSidebarController = {
	/** Called whenever the selected provider becomes / stops being claude-agent. */
	select(active: boolean): void;
	/** Activity signal: collects at most once per floor. */
	trigger(): void;
	/** A model step ended: collects at the completion floor, trailing the last one. */
	completed(): void;
	state(): ClaudeSidebarState;
	dispose(): void;
};

const LOADING: ClaudeSidebarState = { status: "loading" };
const FAILED: ClaudeSidebarState = { status: "failed" };

/**
 * Sidebar collection policy for the Claude Code card. Collection runs only
 * while the claude-agent provider is selected: selecting it always collects,
 * while triggers collect at most once per floor, measured from the start of
 * the previous attempt, and never overlap an in-flight collection. A completed
 * step uses a shorter floor instead, and a completion inside it leaves one
 * trailing timer so the last step of a burst still collects; while selected
 * and otherwise idle the card also re-collects on a slow poll. A late result
 * from an aborted, superseded, or timed-out collection is dropped.
 *
 * A failed collection keeps the last good figures while at least one window
 * has not reset yet, so a lost reply after sleep does not blank the card, and
 * schedules a retry with backoff (5s, 15s, 30s, then every 60s). The first two
 * failures that settle in under a second never reached the CLI, so they retry
 * after 1s and 2s without advancing that backoff. Retries are single-flight
 * and only run while the provider is selected; a success resets the backoff.
 * Every attempt is bounded by a watchdog timer, so a collection that never
 * settles cannot hold the single-flight slot forever. Timers stop across
 * sleep, so a trigger also abandons an attempt whose wall-clock age is past
 * that bound.
 */
export function createClaudeSidebarController(options: {
	collect(signal: AbortSignal): Promise<ClaudeUsage | null>;
	now(): number;
	onChange(state: ClaudeSidebarState): void;
	setTimer(callback: () => void, delay: number): unknown;
	clearTimer(handle: unknown): void;
}): ClaudeSidebarController {
	let state: ClaudeSidebarState = LOADING;
	let active = false;
	let disposed = false;
	let inFlight: AbortController | undefined;
	let generation = 0;
	let lastAttemptStart: number | undefined;
	let lastReady: ClaudeUsage | undefined;
	let failures = 0;
	let quickFailures = 0;
	let retry: unknown | undefined;
	let trailing: unknown | undefined;
	let poll: unknown | undefined;
	let watchdog: unknown | undefined;
	let abandonAttempt: (() => void) | undefined;
	/** A step ended since the last attempt started. */
	let dirty = false;

	const setState = (next: ClaudeSidebarState): void => {
		if (next === state) return;
		state = next;
		options.onChange(next);
	};

	const clearRetry = (): void => {
		if (retry === undefined) return;
		options.clearTimer(retry);
		retry = undefined;
	};

	const clearWatchdog = (): void => {
		if (watchdog === undefined) return;
		options.clearTimer(watchdog);
		watchdog = undefined;
	};

	const clearTrailing = (): void => {
		if (trailing === undefined) return;
		options.clearTimer(trailing);
		trailing = undefined;
	};

	const clearPoll = (): void => {
		if (poll === undefined) return;
		options.clearTimer(poll);
		poll = undefined;
	};

	const scheduleRetry = (delay: number): void => {
		if (disposed || !active) return;
		clearRetry();
		retry = options.setTimer(() => {
			retry = undefined;
			if (disposed || !active) return;
			// A slow attempt still owns the slot; try again after the same delay.
			if (inFlight !== undefined) {
				scheduleRetry(delay);
				return;
			}
			start();
		}, delay);
	};

	const succeed = (usage: ClaudeUsage): void => {
		lastReady = usage;
		failures = 0;
		quickFailures = 0;
		clearRetry();
		setState({ status: "ready", usage });
	};

	/** Delay before the next attempt; counts the failure that was just seen. */
	const nextRetryDelay = (): number => {
		const quick =
			lastAttemptStart !== undefined &&
			options.now() - lastAttemptStart < CLAUDE_SIDEBAR_QUICK_FAILURE_MS;
		if (quick && quickFailures < CLAUDE_SIDEBAR_QUICK_RETRY_DELAYS_MS.length) {
			quickFailures += 1;
			return (
				CLAUDE_SIDEBAR_QUICK_RETRY_DELAYS_MS[quickFailures - 1] ??
				CLAUDE_SIDEBAR_RETRY_CAP_MS
			);
		}
		failures += 1;
		return (
			CLAUDE_SIDEBAR_RETRY_DELAYS_MS[
				Math.min(failures, CLAUDE_SIDEBAR_RETRY_DELAYS_MS.length) - 1
			] ?? CLAUDE_SIDEBAR_RETRY_CAP_MS
		);
	};

	const fail = (): void => {
		const delay = nextRetryDelay();
		// A lost reply is not evidence that the figures expired; keep them while
		// at least one window still has a future reset.
		if (
			lastReady !== undefined &&
			!claudeAllWindowsReset(lastReady, options.now())
		) {
			if (state.status !== "ready") {
				setState({ status: "ready", usage: lastReady });
			}
		} else {
			setState(FAILED);
		}
		scheduleRetry(delay);
	};

	const start = (): void => {
		clearRetry();
		clearTrailing();
		dirty = false;
		armPoll();
		const controller = new AbortController();
		const request = ++generation;
		let settled = false;
		inFlight = controller;
		lastAttemptStart = options.now();
		const abandon = (): void => {
			if (settled) return;
			settled = true;
			clearWatchdog();
			// A reply lost across sleep never arrives; stop waiting on it.
			controller.abort();
			if (request !== generation) return;
			inFlight = undefined;
			abandonAttempt = undefined;
			fail();
		};
		abandonAttempt = abandon;
		watchdog = options.setTimer(() => {
			watchdog = undefined;
			abandon();
		}, CLAUDE_SIDEBAR_ATTEMPT_TIMEOUT_MS);
		const settle = (usage: ClaudeUsage | null): void => {
			if (settled || request !== generation || controller.signal.aborted)
				return;
			settled = true;
			clearWatchdog();
			inFlight = undefined;
			abandonAttempt = undefined;
			if (usage === null) {
				fail();
				return;
			}
			succeed(usage);
			pump();
		};
		new Promise<ClaudeUsage | null>((resolve) =>
			resolve(options.collect(controller.signal)),
		).then(
			(usage) => settle(usage),
			() => settle(null),
		);
	};

	/** Keeps one idle poll armed while the card is selected. */
	const armPoll = (): void => {
		clearPoll();
		if (disposed || !active) return;
		poll = options.setTimer(() => {
			poll = undefined;
			if (disposed || !active) return;
			// The watchdog timer pauses across sleep, so an attempt from
			// before the sleep can still be in flight here.
			if (abandonStaleAttempt()) {
				armPoll();
				return;
			}
			start();
		}, CLAUDE_SIDEBAR_POLL_MS);
	};

	/**
	 * The one place a completion-driven collection runs. Inside the completion
	 * floor it leaves a single trailing timer for the rest of it, so a burst of
	 * steps lands one attempt after the last of them.
	 */
	const pump = (): void => {
		if (disposed || !active || !dirty) return;
		// The in-flight settle pumps again; a pending retry owns its attempt.
		if (inFlight !== undefined || retry !== undefined) return;
		const elapsed =
			lastAttemptStart === undefined
				? Number.POSITIVE_INFINITY
				: options.now() - lastAttemptStart;
		if (elapsed >= CLAUDE_SIDEBAR_COMPLETION_FLOOR_MS) {
			start();
			return;
		}
		if (trailing !== undefined) return;
		trailing = options.setTimer(() => {
			trailing = undefined;
			pump();
		}, CLAUDE_SIDEBAR_COMPLETION_FLOOR_MS - elapsed);
	};

	/**
	 * Drops an attempt that outlived its watchdog by wall clock, since that
	 * timer pauses across sleep. Returns true while the slot is still busy.
	 */
	const abandonStaleAttempt = (): boolean => {
		if (inFlight === undefined) return false;
		if (
			lastAttemptStart !== undefined &&
			options.now() - lastAttemptStart >= CLAUDE_SIDEBAR_ATTEMPT_TIMEOUT_MS
		) {
			abandonAttempt?.();
		}
		return inFlight !== undefined;
	};

	const abortInFlight = (): void => {
		clearWatchdog();
		clearTrailing();
		clearPoll();
		dirty = false;
		inFlight?.abort();
		inFlight = undefined;
		abandonAttempt = undefined;
		generation += 1;
	};

	return {
		select(next) {
			if (disposed || next === active) return;
			active = next;
			clearRetry();
			clearTrailing();
			clearPoll();
			dirty = false;
			failures = 0;
			quickFailures = 0;
			if (next) {
				setState(LOADING);
				start();
				return;
			}
			abortInFlight();
			setState(LOADING);
		},
		trigger() {
			if (!active || disposed) return;
			// The watchdog timer pauses while the machine sleeps, so an attempt
			// from before the sleep can outlive its bound by hours. The wall
			// clock still shows it.
			if (abandonStaleAttempt()) return;
			if (
				lastAttemptStart !== undefined &&
				options.now() - lastAttemptStart < CLAUDE_SIDEBAR_FLOOR_MS
			)
				return;
			start();
		},
		completed() {
			if (!active || disposed) return;
			dirty = true;
			// The in-flight settle pumps; an abandoned one scheduled its retry.
			if (inFlight !== undefined && abandonStaleAttempt()) return;
			pump();
		},
		state() {
			return state;
		},
		dispose() {
			if (disposed) return;
			disposed = true;
			clearRetry();
			abortInFlight();
		},
	};
}

/**
 * Terminal sidebar view of the Claude Code card. Ready reuses the page card's
 * lines exactly; loading and failed carry fixed copy with no figures or error
 * detail.
 */
export function claudeSidebarModel(
	state: ClaudeSidebarState,
	locale: LocaleContext,
	now: number,
): SidebarModel {
	const provider = "Claude Code";
	if (state.status === "ready") {
		return {
			provider,
			lines: claudeUsageCard(state.usage, locale, now).lines,
		};
	}
	if (state.status === "loading") {
		return {
			provider,
			lines: [
				{
					id: "quota:pending",
					kind: "status",
					text: "Checking quota…",
					tone: "muted",
				},
			],
		};
	}
	return {
		provider,
		lines: [
			{
				id: "claude:unavailable",
				kind: "status",
				text: "Usage unavailable",
				tone: "muted",
			},
		],
	};
}
