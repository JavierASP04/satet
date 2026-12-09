<script>
	import { afterNavigate } from '$app/navigation';

	/**
	 * @type {{
	 *   items?: { id: string, tone: string, title: string, message: string, href: string }[],
	 *   account?: string
	 * }}
	 */
	let { items = [], account = '' } = $props();

	let open = $state(false);
	/** @type {HTMLDivElement | null} */
	let root = $state(null);
	let box = $state({ top: 0, right: 8, width: 320 });
	/** @type {Record<string, string>} */
	let seen = $state({});
	/** @type {Record<string, string>} */
	let cleared = $state({});

	const storageKey = $derived(`satet-notificaciones:${account}`);
	const visible = $derived(items.filter((item) => cleared[item.id] !== item.message));
	const count = $derived(visible.filter((item) => seen[item.id] !== item.message).length);
	const label = $derived(count > 0 ? `Notificaciones, ${count} pendientes` : 'Notificaciones');

	/** @param {string | null} raw */
	function parseStored(raw) {
		/** @type {Record<string, string>} */
		let read = {};
		/** @type {Record<string, string>} */
		let hidden = {};
		if (!raw) return { read, cleared: hidden };
		const value = JSON.parse(raw);
		if (!value || typeof value !== 'object' || Array.isArray(value)) return { read, cleared: hidden };
		if ('read' in value || 'cleared' in value) {
			if (value.read && typeof value.read === 'object') read = value.read;
			if (value.cleared && typeof value.cleared === 'object') hidden = value.cleared;
			return { read, cleared: hidden };
		}
		read = value;
		return { read, cleared: hidden };
	}

	function persist() {
		try {
			localStorage.setItem(storageKey, JSON.stringify({ read: seen, cleared }));
		} catch {
			/* el cambio igual queda en esta sesión */
		}
	}

	$effect(() => {
		const key = storageKey;
		if (typeof localStorage === 'undefined') return;
		try {
			const stored = parseStored(localStorage.getItem(key));
			seen = stored.read;
			cleared = stored.cleared;
		} catch {
			seen = {};
			cleared = {};
		}
	});

	/** @param {{ id: string, message: string }} item */
	function markRead(item) {
		if (seen[item.id] === item.message) return;
		seen = { ...seen, [item.id]: item.message };
		persist();
	}

	/** @param {MouseEvent} event */
	function clearAll(event) {
		event.stopPropagation();
		const next = { ...cleared };
		for (const item of items) next[item.id] = item.message;
		cleared = next;
		persist();
	}

	afterNavigate(() => {
		open = false;
	});

	function place() {
		const rect = root?.getBoundingClientRect();
		if (!rect) return;
		const width = Math.min(352, window.innerWidth - 16);
		let right = Math.max(8, window.innerWidth - rect.right);
		if (right + width > window.innerWidth - 8) right = Math.max(8, window.innerWidth - width - 8);
		box = { top: rect.bottom + 8, right, width };
	}

	/** @param {MouseEvent} event */
	function toggle(event) {
		event.stopPropagation();
		open = !open;
		if (open) place();
	}

	/** @param {MouseEvent} event */
	function onWindowClick(event) {
		if (!open || !root || !(event.target instanceof Node) || root.contains(event.target)) return;
		open = false;
	}

	/** @param {KeyboardEvent} event */
	function onKey(event) {
		if (event.key === 'Escape') open = false;
	}
</script>

<svelte:window onclick={onWindowClick} onkeydown={onKey} onresize={place} onscroll={place} />

<div class="bell" bind:this={root}>
	<button
		type="button"
		class="trigger"
		aria-label={label}
		aria-haspopup="dialog"
		aria-expanded={open}
		aria-controls="notificaciones"
		onclick={toggle}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path
				d="M12 3.5a5.2 5.2 0 0 0-5.2 5.2v2.4c0 .7-.2 1.4-.6 2L4.6 15.4A1 1 0 0 0 5.4 17h13.2a1 1 0 0 0 .8-1.6l-1.6-2.3a3.6 3.6 0 0 1-.6-2V8.7A5.2 5.2 0 0 0 12 3.5Z"
			/>
			<path d="M9.5 17.5a2.5 2.5 0 0 0 5 0" />
		</svg>
		{#if count > 0}
			<span class="badge">{count > 9 ? '9+' : count}</span>
		{/if}
	</button>

	{#if open}
		<div
			class="panel"
			id="notificaciones"
			role="dialog"
			aria-label="Notificaciones"
			style:top="{box.top}px"
			style:right="{box.right}px"
			style:width="{box.width}px"
		>
			<header>
				<strong>Notificaciones</strong>
				<div class="actions">
					{#if count > 0}<span>{count}</span>{/if}
					{#if visible.length > 0}
						<button type="button" onclick={clearAll}>Limpiar</button>
					{/if}
				</div>
			</header>
			{#if visible.length === 0}
				<p class="empty">No tienes notificaciones.</p>
			{:else}
				<ul>
					{#each visible as item (item.id)}
						<li>
							<a
								href={item.href}
								class={item.tone}
								class:read={seen[item.id] === item.message}
								onclick={() => markRead(item)}
							>
								<strong>{item.title}</strong>
								<span>{item.message}</span>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	{/if}
</div>

<style>
	.bell {
		position: relative;
	}

	.trigger {
		position: relative;
		display: grid;
		width: 2.35rem;
		height: 2.35rem;
		place-items: center;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--canvas);
		color: var(--ink);
		cursor: pointer;
	}

	.trigger:hover,
	.trigger[aria-expanded='true'] {
		background: var(--wine-deep);
		color: #fff;
		border-color: var(--wine-deep);
	}

	.trigger:focus-visible {
		outline: 3px solid rgb(31 107 69 / 0.35);
		outline-offset: 2px;
	}

	svg {
		width: 1.15rem;
		height: 1.15rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.7;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.badge {
		position: absolute;
		top: -0.2rem;
		right: -0.2rem;
		min-width: 1.05rem;
		padding: 0.05rem 0.28rem;
		border-radius: 999px;
		background: var(--danger);
		color: #fff;
		font-size: 0.65rem;
		font-weight: 750;
		line-height: 1.2;
	}

	.panel {
		position: fixed;
		z-index: 80;
		max-height: min(24rem, calc(100dvh - 5.5rem));
		overflow: auto;
		border: 1px solid var(--line);
		border-radius: 1.2rem;
		background: var(--surface);
		box-shadow: var(--shadow);
	}

	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.85rem 1rem 0.55rem;
	}

	.actions {
		display: flex;
		align-items: center;
		gap: 0.55rem;
	}

	header span {
		color: var(--muted);
		font-size: 0.78rem;
		font-weight: 700;
	}

	header button {
		border: 0;
		background: transparent;
		color: var(--wine);
		font: inherit;
		font-size: 0.78rem;
		font-weight: 700;
		cursor: pointer;
	}

	header button:hover {
		text-decoration: underline;
	}

	.empty {
		margin: 0;
		padding: 0.2rem 1rem 1rem;
		color: var(--muted);
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0 0.45rem 0.45rem;
	}

	a {
		display: grid;
		gap: 0.15rem;
		margin-bottom: 0.35rem;
		padding: 0.7rem 0.8rem;
		border-radius: 0.9rem;
		border-left: 3px solid currentColor;
		color: inherit;
		text-decoration: none;
	}

	a:hover {
		filter: brightness(0.97);
	}

	a.read {
		background: var(--canvas);
		color: var(--muted);
		border-left-color: var(--line);
	}

	a.read span {
		color: var(--muted);
	}

	a strong {
		font-size: 0.82rem;
	}

	a span {
		color: var(--ink);
		font-size: 0.86rem;
		font-weight: 550;
	}

	.warn {
		background: var(--warning-soft);
		color: var(--warning);
	}

	.danger {
		background: var(--danger-soft);
		color: var(--danger);
	}
</style>
