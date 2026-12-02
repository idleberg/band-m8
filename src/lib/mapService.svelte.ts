import { type MapService, mapServices } from '#lib/format';

/** The map service the ship-to link opens in, remembered as `mapService`. An unknown stored value counts as Apple Maps. */
class MapServiceSetting {
	current = $state(
		mapServices.find((name) => name === localStorage.getItem('mapService')) ?? mapServices[0],
	);

	set = (value: MapService) => {
		this.current = value;
		localStorage.setItem('mapService', value);
	};
}

export const mapService = new MapServiceSetting();
