import {
	logError,
	logInfo,
} from './logger';

type WorkContextRequest = {
	repository_name: string;
	repository_url: string;
	branch_name: string;
	ticket_key?: string;
	workspace_name?: string;
	extension_version?: string;
	occurred_at: string;
};

export type WorkContextResponse = {
	session_id: number;
	project_id: number;
	project_name: string;
	task_id: number | null;
	task_key: string | null;
	task_name: string | null;
	repository_name: string;
	repository_url: string;
	branch_name: string;
	ticket_key: string | null;
	workspace_name: string | null;
	extension_version: string | null;
	match_status: string;
	status: string;
	started_at: string;
	last_heartbeat_at: string;
	ended_at: string | null;
};

type DisconnectRequest = {
	occurred_at: string;
};

export type DisconnectResponse = {
	session_id: number;
	status: string;
	end_reason: string | null;
	ended_at: string | null;
};

type ErrorResponse = {
	message?: string;
};

const REQUEST_TIMEOUT_MS = 10_000;

export class ApiError extends Error {
	public readonly statusCode?: number;

	public constructor(
		message: string,
		statusCode?: number,
	) {
		super(message);
		this.name = 'ApiError';
		this.statusCode = statusCode;
	}
}

function normalizeApiBaseUrl(
	apiBaseUrl: string,
): string {
	const normalizedUrl = apiBaseUrl.trim();

	if (!normalizedUrl) {
		throw new ApiError(
			'FlowSync Pulse APIのURLが設定されていません。',
		);
	}

	let parsedUrl: URL;

	try {
		parsedUrl = new URL(normalizedUrl);
	} catch {
		throw new ApiError(
			'FlowSync Pulse APIのURL形式が不正です。',
		);
	}

	if (
		parsedUrl.protocol !== 'https:' &&
		parsedUrl.protocol !== 'http:'
	) {
		throw new ApiError(
			'FlowSync Pulse APIにはHTTPまたはHTTPSのURLを指定してください。',
		);
	}

	const isLocalhost =
		parsedUrl.hostname === 'localhost' ||
		parsedUrl.hostname === '127.0.0.1' ||
		parsedUrl.hostname === '::1';

	if (
		parsedUrl.protocol === 'http:' &&
		!isLocalhost
	) {
		throw new ApiError(
			'localhost以外のFlowSync Pulse APIにはHTTPSを使用してください。',
		);
	}

	parsedUrl.username = '';
	parsedUrl.password = '';
	parsedUrl.hash = '';
	parsedUrl.search = '';

	return parsedUrl
		.toString()
		.replace(/\/+$/, '');
}

function validateAccessToken(
	accessToken: string,
): string {
	const normalizedToken = accessToken.trim();

	if (!normalizedToken) {
		throw new ApiError(
			'拡張機能用アクセストークンが設定されていません。',
		);
	}

	if (normalizedToken.length > 2048) {
		throw new ApiError(
			'拡張機能用アクセストークンが長すぎます。',
		);
	}

	if (
		normalizedToken.includes('\r') ||
		normalizedToken.includes('\n') ||
		normalizedToken.includes('\0')
	) {
		throw new ApiError(
			'拡張機能用アクセストークンの形式が不正です。',
		);
	}

	return normalizedToken;
}

async function parseErrorMessage(
	response: Response,
): Promise<string> {
	try {
		const body =
			await response.json() as ErrorResponse;

		if (
			typeof body.message === 'string' &&
			body.message.trim()
		) {
			return body.message.trim();
		}
	} catch {
		// 内部レスポンス内容はログへ出力しない。
	}

	return `FlowSync Pulse APIからエラーが返されました。HTTP ${response.status}`;
}

function isAbortError(
	error: unknown,
): boolean {
	return (
		error instanceof DOMException &&
		error.name === 'AbortError'
	);
}

export async function postWorkContext(
	apiBaseUrl: string,
	accessToken: string,
	request: WorkContextRequest,
): Promise<WorkContextResponse> {
	const normalizedApiBaseUrl =
		normalizeApiBaseUrl(apiBaseUrl);

	const normalizedAccessToken =
		validateAccessToken(accessToken);

	const endpoint =
		`${normalizedApiBaseUrl}/api/extension/work-context`;

	const controller = new AbortController();

	const timeout = setTimeout(() => {
		controller.abort();
	}, REQUEST_TIMEOUT_MS);

	try {
		const response = await fetch(
			endpoint,
			{
				method: 'POST',
				headers: {
					Authorization:
						`Bearer ${normalizedAccessToken}`,
					'Content-Type': 'application/json',
					Accept: 'application/json',
				},
				body: JSON.stringify(request),
				signal: controller.signal,
			},
		);

		if (!response.ok) {
			const errorMessage =
				await parseErrorMessage(response);

			logError(
				[
					'work-context APIからエラーが返されました。',
					`status=${response.status}`,
					`status_text=${response.statusText || 'unknown'}`,
					`message=${errorMessage}`,
				].join(' '),
			);

			throw new ApiError(
				errorMessage,
				response.status,
			);
		}

		logInfo(
			[
				'work-context APIから正常なレスポンスを受信しました。',
				`status=${response.status}`,
				`status_text=${response.statusText || 'OK'}`,
			].join(' '),
		);

		return await response.json() as WorkContextResponse;
	} catch (error: unknown) {
		if (error instanceof ApiError) {
			throw error;
		}

		if (isAbortError(error)) {
			logError(
				[
					'work-context APIへの接続がタイムアウトしました。',
					`timeout_ms=${REQUEST_TIMEOUT_MS}`,
					`endpoint=${endpoint}`,
				].join(' '),
			);

			throw new ApiError(
				'FlowSync Pulse APIへの接続がタイムアウトしました。',
			);
		}

		logError(
			[
				'work-context APIへ接続できませんでした。',
				`endpoint=${endpoint}`,
			].join(' '),
			error,
		);

		throw new ApiError(
			'FlowSync Pulse APIへ接続できませんでした。',
		);
	} finally {
		clearTimeout(timeout);
	}
}

export async function postDisconnect(
	apiBaseUrl: string,
	accessToken: string,
	request: DisconnectRequest,
): Promise<DisconnectResponse> {
	const normalizedApiBaseUrl =
		normalizeApiBaseUrl(apiBaseUrl);

	const normalizedAccessToken =
		validateAccessToken(accessToken);

	const endpoint =
		`${normalizedApiBaseUrl}/api/extension/disconnect`;

	const controller = new AbortController();

	const timeout = setTimeout(() => {
		controller.abort();
	}, REQUEST_TIMEOUT_MS);

	try {
		logInfo(
			'disconnect APIへ終了通知を送信します。',
		);

		const response = await fetch(
			endpoint,
			{
				method: 'POST',
				headers: {
					Authorization:
						`Bearer ${normalizedAccessToken}`,
					'Content-Type': 'application/json',
					Accept: 'application/json',
				},
				body: JSON.stringify(request),
				signal: controller.signal,
			},
		);

		if (!response.ok) {
			const errorMessage =
				await parseErrorMessage(response);

			logError(
				[
					'disconnect APIからエラーが返されました。',
					`status=${response.status}`,
					`status_text=${response.statusText || 'unknown'}`,
					`message=${errorMessage}`,
				].join(' '),
			);

			throw new ApiError(
				errorMessage,
				response.status,
			);
		}

		logInfo(
			[
				'disconnect APIから正常なレスポンスを受信しました。',
				`status=${response.status}`,
				`status_text=${response.statusText || 'OK'}`,
			].join(' '),
		);

		const responseBody =
			await response.json() as DisconnectResponse;

		logInfo(
			[
				'作業セッションの終了通知に成功しました。',
				`session_id=${responseBody.session_id}`,
				`status=${responseBody.status}`,
				`end_reason=${responseBody.end_reason ?? 'null'}`,
				`ended_at=${responseBody.ended_at ?? 'null'}`,
			].join(' '),
		);

		return responseBody;
	} catch (error: unknown) {
		if (error instanceof ApiError) {
			throw error;
		}

		if (isAbortError(error)) {
			logError(
				[
					'disconnect APIへの接続がタイムアウトしました。',
					`timeout_ms=${REQUEST_TIMEOUT_MS}`,
					`endpoint=${endpoint}`,
				].join(' '),
			);

			throw new ApiError(
				'FlowSync Pulse APIへの終了通知がタイムアウトしました。',
			);
		}

		logError(
			[
				'disconnect APIへ接続できませんでした。',
				`endpoint=${endpoint}`,
			].join(' '),
			error,
		);

		throw new ApiError(
			'FlowSync Pulse APIへ終了通知を送信できませんでした。',
		);
	} finally {
		clearTimeout(timeout);
	}
}