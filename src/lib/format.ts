// In the system's locale, which `undefined` picks

const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const numbers = new Intl.NumberFormat();

export const formatDate = (iso: string) => dates.format(new Date(iso));

export const formatNumber = (value: number) => numbers.format(value);

/** With its own currency code, since amounts in different currencies share a column. */
export const formatMoney = (amount: number, currency: string) =>
	new Intl.NumberFormat(undefined, { style: 'currency', currency, currencyDisplay: 'code' }).format(
		amount,
	);

const times = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export const formatDateTime = (iso: string) => times.format(new Date(iso));

const millisecondsPerMinute = 60_000;

/** Today in the system's time zone, as `YYYY-MM-DD`. */
export const today = () =>
	new Date(Date.now() - new Date().getTimezoneOffset() * millisecondsPerMinute)
		.toISOString()
		.slice(0, 10);
