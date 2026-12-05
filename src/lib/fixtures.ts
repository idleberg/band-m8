import merchDetails from './fixtures/get_merch_details.json' with { type: 'json' };
import orders from './fixtures/get_orders.json' with { type: 'json' };
import salesReport from './fixtures/get_sales_report.json' with { type: 'json' };
import shippingOrigins from './fixtures/get_shipping_origin_details.json' with { type: 'json' };
import myBands from './fixtures/my_bands.json' with { type: 'json' };

/** The API version in a path such as `/api/account/1/my_bands`. */
const apiVersion = /\/\d+\//u;

/** Recorded responses by endpoint, without the API version, so a version bump still finds them. */
const responses: Record<string, unknown> = {
	'/oauth_token': {
		ok: true,
		access_token: 'fixture-access',
		refresh_token: 'fixture-refresh',
		expires_in: 3600,
		token_type: 'bearer',
	},
	'/api/account/my_bands': myBands,
	'/api/merchorders/get_orders': orders,
	'/api/merchorders/get_merch_details': merchDetails,
	'/api/merchorders/get_shipping_origin_details': shippingOrigins,
	'/api/sales/sales_report': salesReport,

	// Changes succeed but aren't kept: a later sync answers from the recordings above
	'/api/merchorders/update_shipped': { success: true },
	'/api/merchorders/update_quantities': { success: true },
	'/api/merchorders/update_sku': { success: true },
};

/** Stands in for Bandcamp in dev mode, answering from the recorded fixtures. Unknown endpoints answer 404. */
export function fixtureFetch(input: RequestInfo | URL): Promise<Response> {
	const url = input instanceof Request ? input.url : String(input);
	const path = new URL(url).pathname.replace(apiVersion, '/');
	const body = responses[path];

	return Promise.resolve(
		body
			? Response.json(body)
			: Response.json({ error: true, error_message: `No fixture for ${path}` }, { status: 404 }),
	);
}
