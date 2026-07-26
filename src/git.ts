import * as path from 'node:path';

import * as vscode from 'vscode';

const MAX_REPOSITORY_URL_LENGTH = 2048;
const MAX_BRANCH_NAME_LENGTH = 255;
const MAX_WORKSPACE_NAME_LENGTH = 255;

type GitExtension = {
	getAPI(version: 1): GitAPI;
};

type GitAPI = {
	repositories: GitRepository[];
};

type GitRepository = {
	rootUri: vscode.Uri;
	state: {
		HEAD: GitBranch | undefined;
		remotes: GitRemote[];
	};
};

type GitBranch = {
	name?: string;
};

type GitRemote = {
	name: string;
	fetchUrl?: string;
	pushUrl?: string;
};

export type GitWorkContext = {
	repositoryUrl: string;
	branchName: string;
	workspaceName: string;
};

export class GitContextError extends Error {
	public constructor(message: string) {
		super(message);
		this.name = 'GitContextError';
	}
}

function validateLength(
	value: string,
	maxLength: number,
	errorMessage: string,
): string {
	const normalizedValue = value.trim();

	if (!normalizedValue) {
		throw new GitContextError(errorMessage);
	}

	if (normalizedValue.length > maxLength) {
		throw new GitContextError(
			`${errorMessage} 文字数の上限を超えています。`,
		);
	}

	return normalizedValue;
}

function sanitizeScpLikeSshUrl(repositoryUrl: string): string {
	const match = repositoryUrl.match(
		/^(?:[^@\s]+@)?([^:\s/]+):([^:\s]+)$/,
	);

	if (!match) {
		throw new GitContextError(
			'GitリポジトリのSSH URL形式が不正です。',
		);
	}

	const [, host, repositoryPath] = match;

	if (!host || !repositoryPath) {
		throw new GitContextError(
			'GitリポジトリのSSH URL形式が不正です。',
		);
	}

	if (
		repositoryPath.startsWith('/') ||
		repositoryPath.includes('..') ||
		!repositoryPath.includes('/')
	) {
		throw new GitContextError(
			'GitリポジトリのSSH URL形式が不正です。',
		);
	}

	/*
	 * ユーザー名部分には認証情報が含まれる可能性があるため、
	 * APIへ送信する値では固定のgitユーザーへ置き換える。
	 */
	return `git@${host.toLowerCase()}:${repositoryPath}`;
}

function sanitizeStandardRepositoryUrl(repositoryUrl: string): string {
	let parsedUrl: URL;

	try {
		parsedUrl = new URL(repositoryUrl);
	} catch {
		throw new GitContextError(
			'GitリポジトリのURL形式が不正です。',
		);
	}

	if (
		parsedUrl.protocol !== 'https:' &&
		parsedUrl.protocol !== 'ssh:'
	) {
		throw new GitContextError(
			'許可されていないGitリポジトリURL形式です。',
		);
	}

	if (!parsedUrl.hostname) {
		throw new GitContextError(
			'GitリポジトリURLのホスト名を取得できません。',
		);
	}

	/*
	 * URL内にユーザー名・パスワード・アクセストークンが
	 * 含まれていても、APIへ送信しない。
	 */
	parsedUrl.username = '';
	parsedUrl.password = '';
	parsedUrl.hash = '';
	parsedUrl.search = '';
	parsedUrl.hostname = parsedUrl.hostname.toLowerCase();

	return parsedUrl.toString();
}

function sanitizeRepositoryUrl(repositoryUrl: string): string {
	const normalizedUrl = validateLength(
		repositoryUrl,
		MAX_REPOSITORY_URL_LENGTH,
		'GitリポジトリのリモートURLを取得できませんでした。',
	);

	if (
		normalizedUrl.includes('\r') ||
		normalizedUrl.includes('\n') ||
		normalizedUrl.includes('\0')
	) {
		throw new GitContextError(
			'GitリポジトリのURLに使用できない文字が含まれています。',
		);
	}

	if (
		!normalizedUrl.includes('://') &&
		normalizedUrl.includes(':')
	) {
		return sanitizeScpLikeSshUrl(normalizedUrl);
	}

	return sanitizeStandardRepositoryUrl(normalizedUrl);
}

async function getGitAPI(): Promise<GitAPI> {
	const gitExtension =
		vscode.extensions.getExtension<GitExtension>('vscode.git');

	if (!gitExtension) {
		throw new GitContextError(
			'VS CodeのGit拡張機能が見つかりません。',
		);
	}

	const extensionExports = gitExtension.isActive
		? gitExtension.exports
		: await gitExtension.activate();

	if (!extensionExports?.getAPI) {
		throw new GitContextError(
			'VS CodeのGit APIを利用できません。',
		);
	}

	return extensionExports.getAPI(1);
}

function isUriInsideRepository(
	targetUri: vscode.Uri,
	repositoryRootUri: vscode.Uri,
): boolean {
	if (
		targetUri.scheme !== 'file' ||
		repositoryRootUri.scheme !== 'file'
	) {
		return false;
	}

	const relativePath = path.relative(
		repositoryRootUri.fsPath,
		targetUri.fsPath,
	);

	return (
		relativePath === '' ||
		(
			!relativePath.startsWith('..') &&
			!path.isAbsolute(relativePath)
		)
	);
}

function findRepositoryForWorkspace(
	repositories: GitRepository[],
): GitRepository | undefined {
	const activeDocumentUri =
		vscode.window.activeTextEditor?.document.uri;

	if (activeDocumentUri) {
		const activeRepository = repositories.find((repository) =>
			isUriInsideRepository(
				activeDocumentUri,
				repository.rootUri,
			),
		);

		if (activeRepository) {
			return activeRepository;
		}
	}

	const workspaceFolders = vscode.workspace.workspaceFolders ?? [];

	for (const workspaceFolder of workspaceFolders) {
		const matchedRepository = repositories.find((repository) =>
			isUriInsideRepository(
				workspaceFolder.uri,
				repository.rootUri,
			),
		);

		if (matchedRepository) {
			return matchedRepository;
		}
	}

	if (repositories.length === 1) {
		return repositories[0];
	}

	/*
	 * 複数リポジトリを開いていて対象を特定できない場合、
	 * 誤ったリポジトリ情報を送らないため自動選択しない。
	 */
	return undefined;
}

function getRepositoryUrl(repository: GitRepository): string {
	const originRemote = repository.state.remotes.find(
		(remote) => remote.name === 'origin',
	);

	const remote = originRemote ?? repository.state.remotes[0];

	const repositoryUrl =
		remote?.fetchUrl ??
		remote?.pushUrl;

	if (!repositoryUrl) {
		throw new GitContextError(
			'GitリポジトリのリモートURLを取得できませんでした。',
		);
	}

	return sanitizeRepositoryUrl(repositoryUrl);
}

function getBranchName(repository: GitRepository): string {
	const branchName = validateLength(
		repository.state.HEAD?.name ?? '',
		MAX_BRANCH_NAME_LENGTH,
		'現在のGitブランチ名を取得できませんでした。',
	);

	if (
		branchName.includes('\r') ||
		branchName.includes('\n') ||
		branchName.includes('\0')
	) {
		throw new GitContextError(
			'Gitブランチ名に使用できない文字が含まれています。',
		);
	}

	return branchName;
}

function getWorkspaceName(repository: GitRepository): string {
	const workspaceFolder = vscode.workspace.getWorkspaceFolder(
		repository.rootUri,
	);

	const repositoryDirectoryName =
		path.basename(repository.rootUri.fsPath);

	const workspaceName =
		vscode.workspace.name ??
		workspaceFolder?.name ??
		repositoryDirectoryName;

	const normalizedWorkspaceName = validateLength(
		workspaceName,
		MAX_WORKSPACE_NAME_LENGTH,
		'ワークスペース名を取得できませんでした。',
	);

	if (
		normalizedWorkspaceName.includes('\r') ||
		normalizedWorkspaceName.includes('\n') ||
		normalizedWorkspaceName.includes('\0')
	) {
		throw new GitContextError(
			'ワークスペース名に使用できない文字が含まれています。',
		);
	}

	return normalizedWorkspaceName;
}

export async function getCurrentGitWorkContext(): Promise<GitWorkContext> {
	if (!vscode.workspace.isTrusted) {
		throw new GitContextError(
			'信頼されていないワークスペースでは作業情報を取得できません。',
		);
	}

	const gitAPI = await getGitAPI();

	if (gitAPI.repositories.length === 0) {
		throw new GitContextError(
			'Gitリポジトリが開かれていません。',
		);
	}

	const repository = findRepositoryForWorkspace(
		gitAPI.repositories,
	);

	if (!repository) {
		throw new GitContextError(
			'複数のGitリポジトリが開かれているため、送信対象を特定できませんでした。',
		);
	}

	return {
		repositoryUrl: getRepositoryUrl(repository),
		branchName: getBranchName(repository),
		workspaceName: getWorkspaceName(repository),
	};
}