/** Whether the system has a network, so what needs Bandcamp can be disabled with a reason. */
class Network {
	online = $state(navigator.onLine);

	constructor() {
		window.addEventListener('online', () => {
			this.online = true;
		});

		window.addEventListener('offline', () => {
			this.online = false;
		});
	}
}

export const network = new Network();
