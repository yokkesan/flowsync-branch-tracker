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

function normalizeApiBaseUrl(apiBaseUrl: string): string {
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

	if (parsedUrl.protocol === 'http:' && !isLocalhost) {
		throw new ApiError(
			'localhost以外のFlowSync Pulse APIにはHTTPSを使用してください。',
		);
	}

	parsedUrl.username = '';
	parsedUrl.password = '';
	parsedUrl.hash = '';
	parsedUrl.search = '';

	return parsedUrl.toString().replace(/\/+$/, '');
}

function validateAccessToken(accessToken: string): string {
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
		const body = await response.json() as ErrorResponse;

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

export async function postWorkContext(
	apiBaseUrl: string,
	accessToken: string,
	request: WorkContextRequest,
): Promise<WorkContextResponse> {
	const normalizedApiBaseUrl =
		normalizeApiBaseUrl(apiBaseUrl);

	const normalizedAccessToken =
		validateAccessToken(accessToken);

	const controller = new AbortController();
	const timeout = setTimeout(() => {
		controller.abort();
	}, REQUEST_TIMEOUT_MS);

	try {
		const response = await fetch(
			`${normalizedApiBaseUrl}/api/extension/work-context`,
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
			throw new ApiError(
				await parseErrorMessage(response),
				response.status,
			);
		}

		return await response.json() as WorkContextResponse;
	} catch (error: unknown) {
		if (error instanceof ApiError) {
			throw error;
		}

		if (
			error instanceof DOMException &&
			error.name === 'AbortError'
		) {
			throw new ApiError(
				'FlowSync Pulse APIへの接続がタイムアウトしました。',
			);
		}

		throw new ApiError(
			'FlowSync Pulse APIへ接続できませんでした。',
		);
	} finally {
		clearTimeout(timeout);
	}
}