import type {
	IDataObject,
	INodeParameters,
	INodeProperties,
	INodePropertyOptions,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';

import api from './fixtures/appwrite-api.json';
import { BASE_URL, createExecuteContext, description, node } from './helpers/mock-context';

const operations = api.operations as Record<string, { body: Record<string, unknown> }>;

/** Each action's endpoint segment, as the Appwrite API names it. */
const ACTIONS: Record<string, string> = {
	bypass: 'bypass',
	challenge: 'challenge',
	deny: 'deny',
	rateLimit: 'rate-limit',
	redirect: 'redirect',
};

/** The body keys Appwrite documents for an endpoint. */
function specBodyKeys(key: string): string[] {
	return Object.keys(operations[key].body).sort();
}

/** The collection (Options or Update Fields) the node shows for an action. */
function collectionFor(name: string, operation: string, action: string): INodeProperties {
	const property = description.properties.find(
		(candidate) =>
			candidate.name === name &&
			candidate.displayOptions?.show?.resource?.includes('wafRule') &&
			candidate.displayOptions?.show?.operation?.includes(operation) &&
			candidate.displayOptions?.show?.wafRuleType?.includes(action),
	);
	if (property === undefined) throw new Error(`No ${name} for ${operation} ${action}`);
	return property;
}

/** A schedule as Appwrite's rule model documents it: weekend nights in one time zone. */
const WEEKEND_NIGHTS = {
	mode: 'weekly',
	days: [5, 6],
	startTime: '22:00',
	endTime: '06:00',
	timezone: 'Asia/Kolkata',
};

/** A value for every field of a collection, the way a user who adds all of them would fill it. */
function fillCollection(collection: INodeProperties): INodeParameters {
	const values: INodeParameters = {};
	for (const option of collection.options as INodeProperties[]) {
		if (option.type === 'fixedCollection') {
			values[option.name] = {
				conditionValues: [
					{
						wafConditionAttribute: 'country',
						wafConditionOperator: 'equal',
						wafConditionValue: 'US',
					},
				],
			};
		} else if (option.type === 'options') {
			values[option.name] = (option.options as INodePropertyOptions[])[0].value;
		} else if (option.type === 'number') {
			values[option.name] = 5;
		} else if (option.type === 'boolean') {
			values[option.name] = false;
		} else if (option.type === 'json') {
			values[option.name] = JSON.stringify(WEEKEND_NIGHTS);
		} else {
			values[option.name] = `${option.name}-value`;
		}
	}
	return values;
}

const functionLocator = { __rl: true, mode: 'id', value: 'fn1' };
const ruleLocator = { __rl: true, mode: 'id', value: 'rule1' };

async function run(parameters: INodeParameters) {
	const { context, requests } = createExecuteContext({
		parameters: { resource: 'wafRule', ...parameters },
		respond: () => ({ $id: 'rule1' }),
	});
	const [output] = await node.execute.call(context);
	return { output, requests, body: requests[0]?.body as IDataObject };
}

describe('Firewall Rule', () => {
	describe.each(Object.entries(ACTIONS))('the %s action', (action, path) => {
		it('creates with exactly the settings its endpoint documents', async () => {
			const { requests, body } = await run({
				operation: 'create',
				wafRuleType: action,
				name: 'Rule',
				wafRuleId: 'rule1',
				wafResourceType: 'functions',
				functionId: functionLocator,
				wafConditionsUi: {
					conditionValues: [
						{
							wafConditionAttribute: 'path',
							wafConditionOperator: 'startsWith',
							wafConditionValue: '/v1',
						},
					],
				},
				// The fields the action requires, on the node's face.
				wafRequestLimit: 10,
				wafInterval: 60,
				wafRedirectLocation: '/maintenance',
				wafRedirectStatusCode: 307,
				options: fillCollection(collectionFor('options', 'create', action)),
			});

			expect(requests[0].method).toBe('POST');
			expect(requests[0].url).toBe(`${BASE_URL}/waf/rules/${path}`);
			expect(Object.keys(body).sort()).toEqual(specBodyKeys(`POST /waf/rules/${path}`));
			expect(body).toMatchObject({ ruleId: 'rule1', resourceType: 'functions', resourceId: 'fn1' });
		});

		it('updates with exactly the settings its endpoint documents', async () => {
			const { requests, body } = await run({
				operation: 'update',
				wafRuleType: action,
				wafRuleId: ruleLocator,
				updateFields: fillCollection(collectionFor('updateFields', 'update', action)),
			});

			expect(requests[0].method).toBe('PATCH');
			expect(requests[0].url).toBe(`${BASE_URL}/waf/rules/${path}/rule1`);
			expect(Object.keys(body).sort()).toEqual(specBodyKeys(`PATCH /waf/rules/${path}/{ruleId}`));
		});
	});

	it('sends the settings each action requires from the node face', async () => {
		const { body } = await run({
			operation: 'create',
			wafRuleType: 'rateLimit',
			name: 'Rate limit sign-in',
			wafRequestLimit: 10,
			wafInterval: 60,
		});
		expect(body).toMatchObject({ limit: 10, interval: 60, resourceType: 'api' });
		// An API rule has no resource ID, and no conditions means every request.
		expect(body).not.toHaveProperty('resourceId');
		expect(body).not.toHaveProperty('conditions');
	});

	it("never sends another action's settings left behind in Options", async () => {
		const { body } = await run({
			operation: 'create',
			wafRuleType: 'deny',
			name: 'Deny',
			options: { wafChallengeDifficulty: 5, wafRateLimitStrategy: 'tokenBucket', wafPriority: 10 },
		});
		expect(body).toMatchObject({ priority: 10 });
		expect(body).not.toHaveProperty('difficulty');
		expect(body).not.toHaveProperty('strategy');
	});

	describe('password challenges', () => {
		it('creates a password challenge with its password and attempt limits', async () => {
			const { requests, body } = await run({
				operation: 'create',
				wafRuleType: 'challenge',
				name: 'Staging password',
				wafResourceType: 'sites',
				wafRuleSiteId: 'staging',
				options: {
					wafChallengeType: 'password',
					wafChallengePassword: 'correct-horse-battery',
					wafChallengeAttempts: 5,
					wafChallengeAttemptsInterval: 600,
				},
			});
			expect(requests[0].url).toBe(`${BASE_URL}/waf/rules/challenge`);
			expect(body).toMatchObject({
				resourceType: 'sites',
				resourceId: 'staging',
				challengeType: 'password',
				password: 'correct-horse-battery',
				attempts: 5,
				attemptsInterval: 600,
			});
		});

		it('leaves the challenge type, password and limits out unless they are added', async () => {
			const { body } = await run({
				operation: 'create',
				wafRuleType: 'challenge',
				name: 'Challenge',
				options: { wafChallengeDifficulty: 4 },
			});
			expect(body).toMatchObject({ difficulty: 4 });
			for (const key of ['challengeType', 'password', 'attempts', 'attemptsInterval']) {
				expect(body).not.toHaveProperty(key);
			}
		});

		it('replaces only the password on update, keeping the other settings', async () => {
			const { requests, body } = await run({
				operation: 'update',
				wafRuleType: 'challenge',
				wafRuleId: ruleLocator,
				updateFields: { wafChallengePassword: 'new-password-1' },
			});
			expect(requests[0].method).toBe('PATCH');
			expect(requests[0].url).toBe(`${BASE_URL}/waf/rules/challenge/rule1`);
			expect(body).toEqual({ password: 'new-password-1' });
		});

		it('never sends a challenge password for another action', async () => {
			const { body } = await run({
				operation: 'create',
				wafRuleType: 'deny',
				name: 'Deny',
				options: { wafChallengeType: 'password', wafChallengePassword: 'left-behind' },
			});
			expect(body).not.toHaveProperty('challengeType');
			expect(body).not.toHaveProperty('password');
		});

		it('offers the two challenge types Appwrite describes, on create and update', () => {
			for (const [name, operation] of [
				['options', 'create'],
				['updateFields', 'update'],
			]) {
				const type = (
					collectionFor(name, operation, 'challenge').options as INodeProperties[]
				).find((option) => option.name === 'wafChallengeType');
				expect(
					(type?.options as INodePropertyOptions[]).map((option) => option.value).sort(),
				).toEqual(['compute', 'password']);
				expect(type?.default).toBe('compute');
			}
		});
	});

	it('names a site by its ID', async () => {
		const { body } = await run({
			operation: 'create',
			wafRuleType: 'challenge',
			name: 'Challenge sign-up',
			wafResourceType: 'sites',
			wafRuleSiteId: 'marketing',
		});
		expect(body).toMatchObject({ resourceType: 'sites', resourceId: 'marketing' });
	});

	describe('conditions', () => {
		const sentConditions = async (conditionValues: INodeParameters[]) =>
			(
				await run({
					operation: 'create',
					wafRuleType: 'deny',
					name: 'Deny',
					wafConditionsUi: { conditionValues },
				})
			).body.conditions as unknown[];
		const conditionsOf = sentConditions;

		const failureOf = async (conditionValues: INodeParameters[]) => {
			const { context, requests } = createExecuteContext({
				parameters: {
					resource: 'wafRule',
					operation: 'create',
					wafRuleType: 'deny',
					name: 'Deny',
					wafConditionsUi: { conditionValues },
				},
			});
			const error = await node.execute.call(context).then(
				() => undefined,
				(caught: unknown) => caught,
			);
			expect(requests).toHaveLength(0);
			expect(error).toBeInstanceOf(NodeOperationError);
			return (error as NodeOperationError).message;
		};

		it("are sent as condition objects, as Appwrite's Firewall documentation shows", async () => {
			expect(
				await sentConditions([
					{
						wafConditionAttribute: 'country',
						wafConditionOperator: 'equal',
						wafConditionValue: 'RU',
					},
				]),
			).toEqual([{ method: 'equal', attribute: 'country', values: ['RU'] }]);
		});

		it('become Appwrite conditions', async () => {
			expect(
				await conditionsOf([
					{
						wafConditionAttribute: 'country',
						wafConditionOperator: 'equal',
						wafConditionValue: 'RU',
					},
					{
						wafConditionAttribute: 'path',
						wafConditionOperator: 'startsWith',
						wafConditionValue: '/v1',
					},
				]),
			).toEqual([
				{ method: 'equal', attribute: 'country', values: ['RU'] },
				{ method: 'startsWith', attribute: 'path', values: ['/v1'] },
			]);
		});

		it('name a header or query parameter in lowercase, as Appwrite only matches that', async () => {
			expect(
				await conditionsOf([
					{
						wafConditionAttribute: 'headers',
						wafConditionKey: ' X-Api-Client ',
						wafConditionOperator: 'equal',
						wafConditionValue: 'mobile',
					},
					{
						wafConditionAttribute: 'query',
						wafConditionKey: 'Token',
						wafConditionOperator: 'contains',
						wafConditionValue: 'abc',
					},
				]),
			).toEqual([
				{ method: 'equal', attribute: 'headers.x-api-client', values: ['mobile'] },
				{ method: 'contains', attribute: 'query.token', values: ['abc'] },
			]);
		});

		it('ignore a name given for an attribute that takes none', async () => {
			expect(
				await conditionsOf([
					{
						wafConditionAttribute: 'ip',
						wafConditionKey: 'leftover',
						wafConditionOperator: 'equal',
						wafConditionValue: '10.0.0.0/8',
					},
				]),
			).toEqual([{ method: 'equal', attribute: 'ip', values: ['10.0.0.0/8'] }]);
		});

		it('send an empty value list for operators that compare with no value', async () => {
			expect(
				await conditionsOf([
					{
						wafConditionAttribute: 'headers',
						wafConditionKey: 'x-api-client',
						wafConditionOperator: 'isNull',
						wafConditionValue: 'ignored',
					},
				]),
			).toEqual([{ method: 'isNull', attribute: 'headers.x-api-client', values: [] }]);
		});

		it('stop the item before any request when a header condition has no name', async () => {
			const { context, requests } = createExecuteContext({
				parameters: {
					resource: 'wafRule',
					operation: 'create',
					wafRuleType: 'deny',
					name: 'Deny',
					wafConditionsUi: {
						conditionValues: [{ wafConditionAttribute: 'headers', wafConditionValue: 'x' }],
					},
				},
			});
			await expect(node.execute.call(context)).rejects.toThrow(NodeOperationError);
			await expect(node.execute.call(context)).rejects.toThrow('A Header condition has no name');
			expect(requests).toHaveLength(0);
		});

		it('send a value an expression resolved to a number as text', async () => {
			expect(
				await conditionsOf([
					{
						wafConditionAttribute: 'autonomousSystemNumber',
						wafConditionOperator: 'equal',
						wafConditionValue: 13335,
					},
				]),
			).toEqual([{ method: 'equal', attribute: 'autonomousSystemNumber', values: ['13335'] }]);
		});

		it('stop the item before any request when a condition has no value', async () => {
			expect(
				await failureOf([
					{ wafConditionAttribute: 'path', wafConditionOperator: 'equal', wafConditionValue: ' ' },
				]),
			).toBe('A condition has no value');
		});

		it('are left out of an update that does not change them, keeping the current ones', async () => {
			const { body } = await run({
				operation: 'update',
				wafRuleType: 'deny',
				wafRuleId: ruleLocator,
				updateFields: { wafPriority: 5, wafConditionsUi: {} },
			});
			expect(body).toEqual({ priority: 5 });
		});
	});

	describe('schedule', () => {
		it('is sent as the JSON object entered, on create', async () => {
			const { body } = await run({
				operation: 'create',
				wafRuleType: 'deny',
				name: 'Deny at night',
				options: { wafSchedule: JSON.stringify(WEEKEND_NIGHTS) },
			});
			expect(body.schedule).toEqual(WEEKEND_NIGHTS);
		});

		it('takes an object an expression resolved to', async () => {
			const { body } = await run({
				operation: 'create',
				wafRuleType: 'challenge',
				name: 'Challenge at night',
				options: { wafSchedule: WEEKEND_NIGHTS },
			});
			expect(body.schedule).toEqual(WEEKEND_NIGHTS);
		});

		it('is left out when not added, so the rule is always active', async () => {
			const { body } = await run({ operation: 'create', wafRuleType: 'deny', name: 'Deny' });
			expect(body).not.toHaveProperty('schedule');
		});

		it('is left out of an update that does not change it, keeping the current one', async () => {
			const { body } = await run({
				operation: 'update',
				wafRuleType: 'rateLimit',
				wafRuleId: ruleLocator,
				updateFields: { name: 'Renamed' },
			});
			expect(body).toEqual({ name: 'Renamed' });
		});

		it('is removed by an update that sets it to {}', async () => {
			const { requests, body } = await run({
				operation: 'update',
				wafRuleType: 'redirect',
				wafRuleId: ruleLocator,
				updateFields: { wafSchedule: '{}' },
			});
			expect(requests[0].url).toBe(`${BASE_URL}/waf/rules/redirect/rule1`);
			expect(body).toEqual({ schedule: {} });
		});

		it('stops the item before any request when it is not a JSON object', async () => {
			for (const wafSchedule of ['{"mode": "weekly"', '[5, 6]']) {
				const { context, requests } = createExecuteContext({
					parameters: {
						resource: 'wafRule',
						operation: 'create',
						wafRuleType: 'deny',
						name: 'Deny',
						options: { wafSchedule },
					},
				});
				await expect(node.execute.call(context)).rejects.toThrow(NodeOperationError);
				expect(requests).toHaveLength(0);
			}
		});

		it('is offered on create and update for every action', () => {
			for (const action of Object.keys(ACTIONS)) {
				for (const [name, operation] of [
					['options', 'create'],
					['updateFields', 'update'],
				]) {
					const offered = (collectionFor(name, operation, action).options as INodeProperties[]).map(
						(option) => option.name,
					);
					expect(offered).toContain('wafSchedule');
				}
			}
		});
	});

	it('deletes a rule and confirms it', async () => {
		const { output, requests } = await run({ operation: 'delete', wafRuleId: ruleLocator });
		expect(requests[0].method).toBe('DELETE');
		expect(requests[0].url).toBe(`${BASE_URL}/waf/rules/rule1`);
		expect(output.map((item) => item.json)).toEqual([{ deleted: true, ruleId: 'rule1' }]);
	});
});
