/**
 * Marca el botón que envió un POST mientras el servidor responde.
 * El primer paso del registro cancela el envío y no llega a fetch: no muestra nada.
 * @returns {{ destroy: () => void }}
 */
export function installSubmitPending() {
	const original = window.fetch.bind(window);
	let generation = 0;
	let release = () => {};
	/** @type {{ id: number, form: HTMLFormElement, button: HTMLElement | null } | null} */
	let awaiting = null;

	/** @param {HTMLFormElement} form @param {HTMLElement | null} button */
	function mark(form, button) {
		if (!form.isConnected) return;
		form.classList.add('is-sending');
		form.setAttribute('aria-busy', 'true');
		const control =
			button?.isConnected
				? button
				: form.querySelector('button[type="submit"], button:not([type]), input[type="submit"]');
		if (!control) return;
		control.setAttribute('data-sending', '');
		control.style.color = 'transparent';
		control.style.opacity = '1';
	}

	/**
	 * Svelte puede volver a pintar el botón al empezar el envío y borrar la marca.
	 * @param {HTMLFormElement} form
	 * @param {HTMLElement | null} button
	 * @param {number} id
	 */
	function hold(form, button, id) {
		mark(form, button);
		const timer = setInterval(() => {
			if (id !== generation) {
				clearInterval(timer);
				return;
			}
			mark(form, button);
		}, 32);
		return () => clearInterval(timer);
	}

	/** @param {HTMLFormElement} form @param {HTMLElement | null} button @param {number} id */
	function begin(form, button, id) {
		release();
		release = hold(form, button, id);
	}

	/** @param {number} id */
	function clear(id) {
		if (id !== generation) return;
		release();
		release = () => {};
		for (const form of document.querySelectorAll('form.is-sending')) {
			form.classList.remove('is-sending');
			form.removeAttribute('aria-busy');
		}
		for (const control of document.querySelectorAll('[data-sending]')) {
			if (control instanceof HTMLElement) {
				control.style.color = '';
				control.style.opacity = '';
			}
			control.removeAttribute('data-sending');
		}
	}

	/** @param {RequestInfo | URL} input @param {RequestInit | undefined} init */
	function methodOf(input, init) {
		if (init?.method) return init.method.toUpperCase();
		if (input instanceof Request) return input.method.toUpperCase();
		return 'GET';
	}

	window.fetch = function (input, init) {
		const pending = awaiting;
		const promise = original(input, init);
		if (pending && methodOf(input, init) === 'POST') {
			awaiting = null;
			const started = performance.now();
			begin(pending.form, pending.button, pending.id);
			promise.finally(() => {
				const wait = Math.max(0, 280 - (performance.now() - started));
				setTimeout(() => clear(pending.id), wait);
			});
		}
		return promise;
	};

	/** @param {SubmitEvent} event */
	function onSubmit(event) {
		const form = event.target;
		if (!(form instanceof HTMLFormElement)) return;
		const submitter = event.submitter;
		const method = (submitter?.formMethod || form.method || 'get').toLowerCase();
		if (method !== 'post') return;

		const button = submitter instanceof HTMLElement ? submitter : form.querySelector('[type="submit"]');
		if (!event.defaultPrevented) {
			generation += 1;
			begin(form, button, generation);
			return;
		}

		generation += 1;
		const ticket = { id: generation, form, button };
		awaiting = ticket;
		setTimeout(() => {
			if (awaiting === ticket) awaiting = null;
		}, 0);
	}

	/** @param {SubmitEvent} event */
	function blockRepeat(event) {
		const form = event.target;
		if (!(form instanceof HTMLFormElement) || !form.classList.contains('is-sending')) return;
		event.preventDefault();
		event.stopPropagation();
	}

	document.addEventListener('submit', blockRepeat, true);
	document.addEventListener('submit', onSubmit);

	return {
		destroy() {
			document.removeEventListener('submit', blockRepeat, true);
			document.removeEventListener('submit', onSubmit);
			window.fetch = original;
			clear(generation);
		}
	};
}
