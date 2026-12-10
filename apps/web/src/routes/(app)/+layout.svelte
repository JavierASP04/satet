<script>
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { APP_NAME, PERMISSIONS, ROLE_LABELS, hasPermission } from '@satet/shared';
	import Calculator from '#lib/components/Calculator.svelte';
	import Notifications from '#lib/components/Notifications.svelte';
	import ConfirmDecision from '#lib/components/ConfirmDecision.svelte';
	import { homeFor, visibleNavigation } from '#lib/navigation.js';

	let { data, children } = $props();
	const canCalculate = $derived(hasPermission(data.user.role, PERMISSIONS.DASHBOARD_POA));
	let calcOpen = $state(false);
	const groups = $derived(visibleNavigation(data.user.role));
	const home = $derived(homeFor(data.user.role));
	let forced = $state(/** @type {Record<string, boolean>} */ ({}));
	let menuOpen = $state(false);

	$effect(() => {
		page.url.pathname;
		menuOpen = false;
	});

	/** @param {KeyboardEvent} event */
	function onKey(event) {
		if (event.key === 'Escape') menuOpen = false;
	}

	function leave() {
		return async ({ result }) => {
			const payload = result.type === 'success' ? result.data : null;
			const next =
				result.type === 'redirect'
					? result.location
					: payload?.type === 'redirect'
						? payload.location
						: '/login';
			globalThis.location.replace(next);
		};
	}

	/**
	 * @param {string} pathname
	 * @param {string} href
	 */
	function pathMatches(pathname, href) {
		if (pathname === href) return true;
		if (href === '/panel') return false;
		return pathname.startsWith(`${href}/`);
	}

	/** @param {{ items: { href: string }[] }} group */
	function groupIsCurrent(group) {
		const pathname = page.url.pathname;
		return group.items.some((item) => pathMatches(pathname, item.href));
	}

	/**
	 * @param {string} label
	 * @param {boolean} current
	 */
	function groupIsOpen(label, current) {
		if (label in forced) return forced[label];
		return current;
	}

	/**
	 * @param {string} label
	 * @param {boolean} current
	 */
	function toggleGroup(label, current) {
		forced[label] = !groupIsOpen(label, current);
	}

	/** @param {{ module: string, label: string }} group */
	function menuId(group) {
		const slug = group.label
			.toLowerCase()
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.replace(/[^a-z0-9]+/g, '-');
		return `menu-${group.module}-${slug}`;
	}

	$effect(() => {
		const pathname = page.url.pathname;
		for (const group of groups) {
			if (group.items.some((item) => pathMatches(pathname, item.href))) {
				forced[group.label] = true;
			}
		}
	});
</script>

<svelte:window onkeydown={onKey} />

<div class="shell" class:menu-open={menuOpen}>
	{#if menuOpen}
		<button class="scrim" type="button" aria-label="Cerrar menú" onclick={() => (menuOpen = false)}></button>
	{/if}
	<aside id="app-menu">
		<a class="brand" href={home}>
			<span class="mark">S</span>
			<span>
				<strong>{APP_NAME}</strong>
				<small>Estado Trujillo</small>
			</span>
		</a>
		<nav>
			{#each groups as group (group.label)}
				{@const current = groupIsCurrent(group)}
				{@const open = group.items.length < 2 || groupIsOpen(group.label, current)}
				<div class="group">
					{#if group.items.length > 1}
						<button
							type="button"
							aria-expanded={open}
							aria-controls={menuId(group)}
							class:open
							onclick={() => toggleGroup(group.label, current)}
						>
							{group.label}
							<span class="chevron" aria-hidden="true"></span>
						</button>
					{:else}
						<p>{group.label}</p>
					{/if}
					<ul id={menuId(group)} hidden={!open}>
						{#each group.items as item (item.href)}
							<li>
								<a
									href={item.href}
									aria-current={page.url.pathname === item.href ? 'page' : undefined}
								>
									{item.label}
								</a>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
			</nav>
			<div class="side-foot">
				{#if canCalculate}
					<button
						type="button"
						onclick={() => {
							menuOpen = false;
							calcOpen = true;
						}}
					>
						Calculadora
					</button>
				{/if}
				<a href="/manual">Manual</a>
				<form method="POST" action="/salir" use:enhance={leave}>
					<button type="submit">Cerrar sesión</button>
				</form>
			</div>
		</aside>

	<div class="workspace">
		<header class="topbar">
			<button
				class="menu-toggle"
				type="button"
				aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
				aria-expanded={menuOpen}
				aria-controls="app-menu"
				onclick={() => (menuOpen = !menuOpen)}
			>
				<span class="bars" aria-hidden="true"></span>
			</button>
			<div class="who">
				<span class="avatar" aria-hidden="true">{data.user.email.slice(0, 1).toUpperCase()}</span>
				<div>
					<p>{data.user.email}</p>
					<p>{ROLE_LABELS[data.user.role] ?? data.user.role}</p>
				</div>
			</div>
			<Notifications items={data.notifications ?? []} account={data.user.id} />
			<div class="session-actions">
				{#if canCalculate}
					<button
						class="tool"
						type="button"
						aria-label="Calculadora"
						onclick={() => {
							menuOpen = false;
							calcOpen = true;
						}}
					>
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<rect x="5" y="3.5" width="14" height="17" rx="2" />
							<path d="M8 7.5h8" />
							<path d="M8 12h.01M12 12h.01M16 12h.01" />
							<path d="M8 16h.01M12 16h.01M16 16h.01" />
						</svg>
						<span>Calculadora</span>
					</button>
				{/if}
				<a class="tool manual" href="/manual" aria-label="Manual">
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M5 4.5h9.5A3.5 3.5 0 0 1 18 8v11.5H8.5A3.5 3.5 0 0 0 5 23Z" />
						<path d="M5 4.5A3.5 3.5 0 0 1 8.5 8H18" />
					</svg>
					<span>Manual</span>
				</a>
				<form method="POST" action="/salir" use:enhance={leave}>
					<button class="tool" type="submit" aria-label="Cerrar sesión">
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M10 7V5a2 2 0 0 1 2-2h7v18h-7a2 2 0 0 1-2-2v-2" />
							<path d="M4 12h11" />
							<path d="m12 8 4 4-4 4" />
						</svg>
						<span>Cerrar sesión</span>
					</button>
				</form>
			</div>
		</header>

		<main>
			{#key page.url.pathname}
				<div class="screen-in">
					{@render children()}
				</div>
			{/key}
		</main>
	</div>
	<ConfirmDecision />
	{#if canCalculate}
		<Calculator rates={data.rates ?? []} bind:open={calcOpen} />
	{/if}
</div>

<style>
	.shell {
		min-height: 100vh;
		display: grid;
		grid-template-columns: 16rem 1fr;
		gap: 0.85rem;
		padding: 0.85rem;
	}

	aside {
		position: sticky;
		top: 0.85rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
		height: calc(100vh - 1.7rem);
		padding: 1.1rem 0.75rem;
		overflow: auto;
		border-radius: 1.7rem;
		background: var(--wine-deep);
		color: var(--sidebar-text);
		box-shadow: var(--shadow);
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		padding: 0.15rem 0.4rem;
		color: inherit;
		text-decoration: none;
	}

	.mark {
		display: grid;
		width: 2.35rem;
		height: 2.35rem;
		place-items: center;
		border-radius: 999px;
		background: #fff;
		color: var(--wine-deep);
		font-weight: 750;
	}

	.brand strong {
		display: block;
		letter-spacing: 0.14em;
		font-size: 0.95rem;
	}

	.brand small {
		color: var(--sidebar-muted);
	}

	.group p,
	.group button {
		margin: 0.85rem 0.35rem 0.35rem;
		color: var(--sidebar-muted);
		font-size: 0.68rem;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}

	.group p {
		padding: 0 0.35rem;
	}

	.group button {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		width: calc(100% - 0.7rem);
		padding: 0.35rem 0.45rem;
		border: 0;
		border-radius: 999px;
		background: transparent;
		font: inherit;
		font-size: 0.68rem;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-align: left;
		cursor: pointer;
	}

	.group button:hover {
		background: rgb(255 255 255 / 0.08);
		color: var(--sidebar-text);
	}

	.group button:focus-visible {
		outline: 3px solid rgb(255 255 255 / 0.35);
		outline-offset: 2px;
	}

	.chevron {
		width: 0.38rem;
		height: 0.38rem;
		border-right: 1.5px solid currentColor;
		border-bottom: 1.5px solid currentColor;
		transform: rotate(-45deg);
		transition: transform 0.16s ease;
	}

	.group button.open .chevron {
		transform: rotate(45deg);
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	nav a {
		display: block;
		padding: 0.22rem 0.6rem;
		border-radius: 999px;
		color: inherit;
		font-size: 0.8rem;
		text-decoration: none;
	}

	nav a:hover {
		background: rgb(255 255 255 / 0.08);
	}

	nav a[aria-current='page'] {
		background: #fff;
		color: var(--wine-deep);
	}

	.workspace {
		min-width: 0;
		max-width: 78rem;
	}

	.topbar {
		position: relative;
		z-index: 20;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.8rem;
		margin-bottom: 1rem;
		padding: 0.45rem 0.5rem 0.45rem 0.7rem;
		overflow: visible;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--surface);
		box-shadow: 0 10px 28px rgb(15 46 34 / 0.05);
	}

	.side-foot {
		display: grid;
		gap: 0.45rem;
		margin-top: auto;
		padding: 0.85rem 0.45rem 0.2rem;
	}

	.side-foot a,
	.side-foot button {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 2.5rem;
		padding: 0.4rem 0.8rem;
		border: 1px solid rgb(255 255 255 / 0.18);
		border-radius: 999px;
		background: rgb(255 255 255 / 0.08);
		color: #fff;
		font: inherit;
		font-weight: 700;
		text-decoration: none;
		cursor: pointer;
	}

	.side-foot form {
		margin: 0;
	}

	@media (min-width: 901px) {
		.side-foot {
			display: none;
		}
	}

	.session-actions {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}

	.tool {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		min-height: 2.5rem;
		padding: 0.35rem 0.85rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: rgb(255 255 255 / 0.7);
		color: var(--ink);
		font: inherit;
		font-weight: 650;
		text-decoration: none;
		cursor: pointer;
	}

	.tool svg {
		width: 1.1rem;
		height: 1.1rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.who {
		display: flex;
		align-items: center;
		gap: 0.65rem;
	}

	.avatar {
		display: grid;
		width: 2.15rem;
		height: 2.15rem;
		place-items: center;
		border-radius: 999px;
		background: var(--wine-deep);
		color: #fff;
		font-weight: 750;
	}

	.who p {
		margin: 0;
		text-align: right;
	}

	.who p:first-child {
		font-weight: 700;
	}

	.who p:last-child {
		color: var(--muted);
		font-size: 0.82rem;
	}

	main {
		padding: 0.2rem 0.15rem 1.5rem;
	}

	.menu-toggle,
	.scrim {
		display: none;
	}

	.bars,
	.bars::before,
	.bars::after {
		display: block;
		width: 1rem;
		height: 2px;
		border-radius: 1px;
		background: currentColor;
	}

	.bars {
		position: relative;
	}

	.bars::before,
	.bars::after {
		content: '';
		position: absolute;
		left: 0;
	}

	.bars::before {
		top: -5px;
	}

	.bars::after {
		top: 5px;
	}

	@media (max-width: 900px) {
		.shell {
			display: block;
			padding: 0.55rem;
		}

		.menu-toggle {
			display: inline-grid;
			flex: none;
			width: 2.5rem;
			height: 2.5rem;
			place-items: center;
			border: 1px solid var(--line);
			border-radius: 999px;
			background: #fff;
			color: var(--wine-deep);
			cursor: pointer;
		}

		.scrim {
			display: block;
			position: fixed;
			z-index: 35;
			inset: 0;
			border: 0;
			background: rgb(15 46 34 / 0.45);
			cursor: pointer;
		}

		aside {
			position: fixed;
			z-index: 40;
			top: 0.55rem;
			left: 0.55rem;
			width: min(18.5rem, calc(100% - 1.1rem));
			height: calc(100dvh - 1.1rem);
			transform: translateX(calc(-100% - 1.2rem));
			transition: transform 0.18s ease;
		}

		.menu-open aside {
			transform: none;
		}

		nav a {
			padding: 0.5rem 0.75rem;
			font-size: 0.92rem;
		}

		.topbar {
			flex-wrap: nowrap;
			justify-content: flex-start;
			gap: 0.45rem;
			border-radius: 1.15rem;
		}

		.session-actions {
			display: flex;
			flex: none;
			margin-left: 0.15rem;
		}

		.session-actions .manual {
			display: none;
		}

		.session-actions form {
			display: flex;
		}

		.tool {
			width: 2.5rem;
			height: 2.5rem;
			padding: 0;
		}

		.tool span {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}

		.who {
			min-width: 0;
			margin-right: auto;
		}

		.who p {
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		.who p:first-child {
			max-width: 11rem;
		}
	}

	@media (max-width: 640px) {
		.who p {
			display: none;
		}
	}

	@media print {
		.menu-toggle,
		.scrim {
			display: none !important;
		}

		aside {
			position: static;
			transform: none;
		}
	}
</style>
