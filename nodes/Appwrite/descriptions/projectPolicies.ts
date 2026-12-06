import type { INodeProperties } from 'n8n-workflow';

/**
 * The project's auth security policies (Auth > Security in the Console), each
 * with exactly the settings its endpoint (`PATCH /project/policies/<policy>`)
 * accepts. Project → Update Policy shows the chosen policy's required
 * settings on the node's face and its optional ones in an Update Fields
 * collection; the operation sends each under its body key.
 */

/** One setting of a policy: the node parameter and the body key it fills. */
export interface ProjectPolicyField {
	/** The key Appwrite expects in the request body. */
	body: string;
	property: INodeProperties;
	/** Converts the parameter's value to what Appwrite expects, when they differ. */
	toBody?: (value: unknown) => unknown;
	/** Whether the value is entered as a comma-separated list or JSON array and sent as an array. */
	list?: boolean;
	/** Whether an empty value is meaningful, so the parameter is not marked required. */
	allowEmpty?: boolean;
}

export interface ProjectPolicy {
	/** The policy ID Appwrite uses in paths, e.g. `password-history`. */
	value: string;
	/** The policy's name in the Console. */
	name: string;
	description: string;
	/** Settings the endpoint requires, shown on the node's face. */
	required: ProjectPolicyField[];
	/** Settings the endpoint keeps when left out, offered in an Update Fields collection. */
	optional: ProjectPolicyField[];
}

function toggle(
	name: string,
	body: string,
	displayName: string,
	description: string,
): ProjectPolicyField {
	return { body, property: { displayName, name, type: 'boolean', default: true, description } };
}

function count(
	name: string,
	body: string,
	displayName: string,
	[minValue, maxValue, defaultValue]: [number, number, number],
	description: string,
): ProjectPolicyField {
	return {
		body,
		property: {
			displayName,
			name,
			type: 'number',
			typeOptions: { minValue, maxValue },
			default: defaultValue,
			description,
		},
	};
}

/** A policy that is only switched on or off, and optionally takes more settings. */
function onOff(
	value: string,
	name: string,
	description: string,
	enabledDescription: string,
	optional: ProjectPolicyField[] = [],
): ProjectPolicy {
	return {
		value,
		name,
		description,
		required: [toggle('enabled', 'enabled', 'Enabled', enabledDescription)],
		optional,
	};
}

/** The custom blocked values a password policy takes on top of its built-in checks. */
function denyList(what: string): ProjectPolicyField {
	return {
		body: 'denyList',
		list: true,
		property: {
			displayName: 'Deny List',
			name: 'denyList',
			type: 'string',
			default: '',
			description: `Custom values to reject ${what}, as a comma-separated list or a JSON array. Case-sensitive, up to 100 entries of 1 to 256 characters. Leave empty to clear the list.`,
		},
	};
}

const EMAIL_CHANGE = 'when users sign up or change their email';

export const PROJECT_POLICIES: ProjectPolicy[] = [
	onOff(
		'account-devices',
		'Account Devices',
		'Let one browser stay signed in to several accounts and switch between them',
		'Whether a browser can create an account device that holds several sessions and switch between them. When off, no new account devices can be created, so each browser is limited to one active session.',
	),
	{
		value: 'password-pwned',
		name: 'Breached Passwords',
		description: 'Check passwords against the Have I Been Pwned database of breached passwords',
		required: [],
		optional: [
			toggle(
				'enabled',
				'enabled',
				'Check Passwords',
				'Whether to check passwords against known data breaches when users sign up, sign in, or reset them, and record the result on the user. On its own this only records. Only the first five characters of each password hash leave Appwrite.',
			),
			toggle(
				'blockBreachedSignIn',
				'sessions',
				'Block Sign-In',
				'Whether to refuse a sign-in with a breached password until the user resets it',
			),
			toggle(
				'rejectBreachedPasswords',
				'users',
				'Reject New Passwords',
				'Whether to reject a breached password when a user signs up or sets a new password',
			),
		],
	},
	onOff(
		'deny-aliased-email',
		'Deny Aliased Emails',
		'Block email addresses with aliases, such as user+tag@gmail.com',
		`Whether to block email addresses with aliases, tags, or subaddresses, such as user+folder1@gmail.com, ${EMAIL_CHANGE}`,
	),
	onOff(
		'deny-disposable-email',
		'Deny Disposable Emails',
		'Block temporary and disposable email providers',
		`Whether to block temporary and disposable email providers, such as Mailinator, ${EMAIL_CHANGE}`,
	),
	onOff(
		'deny-free-email',
		'Deny Free Emails',
		'Block free email providers such as Gmail or Yahoo',
		`Whether to block free email providers, such as Gmail or Yahoo, ${EMAIL_CHANGE}`,
	),
	onOff(
		'deny-corporate-email',
		'Deny Non-Corporate Emails',
		'Allow only corporate email addresses',
		`Whether to allow only corporate email addresses, blocking free and disposable email providers, ${EMAIL_CHANGE}`,
	),
	onOff(
		'deny-realtime-guests',
		'Deny Realtime Guests',
		'Stop connections without a signed-in user from subscribing to realtime channels',
		'Whether to stop guests, connections without a signed-in user, from subscribing to realtime channels. A guest can still connect and sign in over the connection, but cannot subscribe until it does.',
	),
	onOff(
		'password-personal-data',
		'Disallow Personal Data',
		"Reject passwords that contain the user's personal data",
		"Whether to reject passwords that contain the user's name, email, phone number, or ID. Existing passwords stay valid.",
		[denyList("in passwords, on top of the checks on the user's own data")],
	),
	{
		value: 'passkey',
		name: 'Passkeys',
		description: 'Set the domain passkeys are bound to',
		required: [
			{
				body: 'rpId',
				allowEmpty: true,
				property: {
					displayName: 'Relying Party ID',
					name: 'passkeyRpId',
					type: 'string',
					default: '',
					placeholder: 'e.g. example.com',
					description:
						'The domain of your application, such as example.com. Use localhost for local development, or leave empty to unset it.',
				},
			},
		],
		optional: [],
	},
	onOff(
		'session-invalidation',
		'Invalidate Sessions',
		'Sign users out everywhere when their password changes',
		"Whether to end all of a user's sessions when their password changes",
	),
	{
		value: 'membership-privacy',
		name: 'Memberships Privacy',
		description: 'Choose what team members can see about each other',
		required: [],
		optional: [
			toggle(
				'showUserAccessedAt',
				'userAccessedAt',
				'Last Access Time',
				'Whether team members can see when the other members last used the project',
			),
			toggle(
				'showUserEmail',
				'userEmail',
				'Email',
				"Whether team members can see each other's email addresses",
			),
			toggle(
				'showUserMfa',
				'userMFA',
				'MFA Status',
				'Whether team members can see which members have multi-factor authentication turned on',
			),
			toggle('showUserName', 'userName', 'Name', "Whether team members can see each other's names"),
			toggle(
				'showUserPhone',
				'userPhone',
				'Phone',
				"Whether team members can see each other's phone numbers",
			),
			toggle(
				'showUserId',
				'userId',
				'User ID',
				"Whether team members can see each other's user IDs",
			),
		],
	},
	{
		value: 'mfa-factors',
		name: 'MFA Factors',
		description:
			'Choose how users can complete a multi-factor authentication challenge. Recovery codes always work.',
		required: [],
		optional: [
			toggle(
				'mfaCustom',
				'custom',
				'Custom',
				'Whether users can complete MFA with codes Appwrite generates and you deliver through your own channel',
			),
			toggle(
				'mfaEmail',
				'email',
				'Email',
				'Whether users can complete MFA with codes sent to their verified email address',
			),
			toggle(
				'mfaPhone',
				'phone',
				'Phone',
				'Whether users can complete MFA with codes sent by SMS to their verified phone number',
			),
			toggle(
				'mfaTotp',
				'totp',
				'TOTP',
				'Whether users can complete MFA with time-based codes from an authenticator app',
			),
		],
	},
	onOff(
		'password-dictionary',
		'Password Dictionary',
		'Reject the 10,000 most common passwords',
		'Whether to reject new passwords that are among the 10,000 most common passwords. Existing passwords stay valid.',
		[denyList('in passwords, on top of the 10,000 most common ones')],
	),
	{
		value: 'password-history',
		name: 'Password History',
		description: 'Stop users from reusing their recent passwords',
		required: [
			{
				...count(
					'passwordHistoryLength',
					'total',
					'History Length',
					[0, 20, 5],
					"How many of a user's previous passwords they cannot reuse, from 1 to 20. Set to 0 to turn the policy off.",
				),
				// Appwrite turns the policy off with null; 0 is outside its range.
				toBody: (value) => (value === 0 ? null : value),
			},
		],
		optional: [],
	},
	{
		value: 'password-rotation',
		name: 'Password Rotation',
		description: 'Make passwords expire after a set age',
		required: [],
		optional: [
			toggle('enabled', 'enabled', 'Enabled', 'Whether passwords expire. Disabled by default.'),
			count(
				'passwordMaxAge',
				'maxAge',
				'Maximum Age (Seconds)',
				[86400, 315360000, 31536000],
				'The longest a password stays valid, in seconds, from 1 day (86400) up to 10 years (315360000)',
			),
		],
	},
	{
		value: 'password-strength',
		name: 'Password Strength',
		description: 'Set the minimum length and the characters new passwords need',
		required: [],
		optional: [
			count(
				'passwordMinLength',
				'min',
				'Minimum Length',
				[8, 256, 8],
				'The minimum number of characters in a password, from 8 to 256',
			),
			toggle(
				'requireLowercase',
				'lowercase',
				'Require Lowercase Letter',
				'Whether passwords must include at least one lowercase letter',
			),
			toggle(
				'requireNumber',
				'number',
				'Require Number',
				'Whether passwords must include at least one number',
			),
			toggle(
				'requireSymbol',
				'symbols',
				'Require Special Character',
				'Whether passwords must include at least one special character',
			),
			toggle(
				'requireUppercase',
				'uppercase',
				'Require Uppercase Letter',
				'Whether passwords must include at least one uppercase letter',
			),
		],
	},
	onOff(
		'session-alert',
		'Session Alerts',
		'Email users when a new session is created for their account',
		'Whether to email users when a new session is created for their account. The first session after signing up sends no alert.',
	),
	{
		value: 'session-duration',
		name: 'Session Length',
		description: 'Set how long sessions stay active',
		required: [
			count(
				'sessionLength',
				'duration',
				'Session Length (Seconds)',
				[60, 31536000, 31536000],
				'How long a session stays active, in seconds, from 60 up to one year (31536000). Shortening it signs out users whose sessions are older.',
			),
		],
		optional: [],
	},
	{
		value: 'session-limit',
		name: 'Sessions Limit',
		description: 'Limit how many active sessions each user can have',
		required: [
			count(
				'sessionsLimit',
				'total',
				'Sessions Limit',
				[1, 100, 10],
				"The most active sessions a user can have, from 1 to 100. Going over it deletes the user's oldest session.",
			),
		],
		optional: [],
	},
	{
		value: 'user-limit',
		name: 'Users Limit',
		description: 'Limit how many users the project can have',
		required: [
			count(
				'usersLimit',
				'total',
				'Users Limit',
				[0, 10000, 0],
				'The most users the project can have, up to 10000. Set to 0 for no limit. Once it is reached, new sign-ups are refused, but existing users stay active.',
			),
		],
		optional: [],
	},
];

/** The Project → Get Policy / Update Policy parameters, generated from the table above. */
export function policyProperties(resource: string): INodeProperties[] {
	const show = (policy: ProjectPolicy) => ({
		resource: [resource],
		operation: ['updatePolicy'],
		projectPolicy: [policy.value],
	});
	return [
		{
			displayName: 'Policy',
			name: 'projectPolicy',
			type: 'options',
			noDataExpression: true,
			options: [...PROJECT_POLICIES]
				.sort((a, b) => a.name.localeCompare(b.name))
				.map((policy) => ({
					name: policy.name,
					value: policy.value,
					description: policy.description,
				})),
			default: 'password-strength',
			description: 'The security policy to use',
			displayOptions: {
				show: { resource: [resource], operation: ['getPolicy', 'updatePolicy'] },
			},
		},
		...PROJECT_POLICIES.flatMap((policy) =>
			policy.required.map((field): INodeProperties => ({
				...field.property,
				...(field.property.type === 'boolean' || field.allowEmpty ? {} : { required: true }),
				displayOptions: { show: show(policy) },
			})),
		),
		...PROJECT_POLICIES.filter((policy) => policy.optional.length > 0).map(
			(policy): INodeProperties => ({
				displayName: 'Update Fields',
				name: 'updateFields',
				type: 'collection',
				placeholder: 'Add field',
				default: {},
				displayOptions: { show: show(policy) },
				options: policy.optional
					.map((field) => field.property)
					.sort((a, b) => a.displayName.localeCompare(b.displayName)),
			}),
		),
	];
}
