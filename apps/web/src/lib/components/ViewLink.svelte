<script>
	let { href, label = 'Ver' } = $props();
</script>

<a class="view" {href} aria-label={label}>
	<svg viewBox="0 0 24 24" aria-hidden="true">
		<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
		<circle cx="12" cy="12" r="3" />
	</svg>
	<span>{label}</span>
</a>

<style>
	.view {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		min-height: 2.5rem;
		padding: 0.35rem 0.8rem;
		border-radius: 999px;
		background: var(--wine);
		color: #fff;
		font-weight: 750;
		text-decoration: none;
	}

	svg {
		width: 1.15rem;
		height: 1.15rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	@media (max-width: 800px) {
		.view {
			width: 2.5rem;
			height: 2.5rem;
			padding: 0;
		}

		span {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
	}
</style>
