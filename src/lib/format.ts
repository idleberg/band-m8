// In the system's locale, which `undefined` picks

const numbers = new Intl.NumberFormat();

const millisecondsPerMinute = 60_000;

/** The day in the system's time zone, as `YYYY-MM-DD`. */
const isoDay = (date: Date) =>
	new Date(date.getTime() - date.getTimezoneOffset() * millisecondsPerMinute)
		.toISOString()
		.slice(0, 10);

/** As `YYYY/MM/DD`, whatever the locale, so dates line up and sort as text. */
export const formatDate = (iso: string) => isoDay(new Date(iso)).replaceAll('-', '/');

export const formatNumber = (value: number) => numbers.format(value);

/** With its currency's symbol, which the locale spells out where it alone would be ambiguous, such as US$ next to A$. */
export const formatMoney = (amount: number, currency: string) =>
	new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);

const times = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export const formatDateTime = (iso: string) => times.format(new Date(iso));

/** Today in the system's time zone, as `YYYY-MM-DD`. */
export const today = () => isoDay(new Date());

/** A `tel:` link with spaces and punctuation left out, keeping a leading `+`. */
export const telHref = (phone: string) => `tel:${phone.replace(/(?!^\+)\D/gu, '')}`;

export const mapServices = ['Apple Maps', 'Google Maps', 'OpenStreetMap'] as const;

export type MapService = (typeof mapServices)[number];

const searchUrls: Record<MapService, string> = {
	'Apple Maps': 'https://maps.apple.com/?q=',
	'Google Maps': 'https://www.google.com/maps/search/?api=1&query=',
	OpenStreetMap: 'https://www.openstreetmap.org/search?query=',
};

/** A search in the chosen map service for a multi-line address. */
export const mapHref = (address: string, service: MapService = 'Apple Maps') =>
	searchUrls[service] + encodeURIComponent(address.split('\n').join(', '));
