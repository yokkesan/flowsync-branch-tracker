import * as vscode from 'vscode';

type LogLevel =
	| 'INFO'
	| 'DEBUG'
	| 'ERROR';

const CONFIGURATION_SECTION =
	'flowsyncPulse';

const TERMINAL_LOGGING_SETTING =
	'terminalLoggingEnabled';

let outputChannel: vscode.OutputChannel | undefined;
let logTerminal: vscode.Terminal | undefined;
let terminalWriteEmitter:
	vscode.EventEmitter<string> | undefined;

function getOutputChannel(): vscode.OutputChannel {
	if (!outputChannel) {
		outputChannel =
			vscode.window.createOutputChannel(
				'FlowSync Pulse',
			);
	}

	return outputChannel;
}

export function isTerminalLoggingEnabled(): boolean {
	return vscode.workspace
		.getConfiguration(CONFIGURATION_SECTION)
		.get<boolean>(
			TERMINAL_LOGGING_SETTING,
			false,
		);
}

export async function setTerminalLoggingEnabled(
	enabled: boolean,
): Promise<void> {
	await vscode.workspace
		.getConfiguration(CONFIGURATION_SECTION)
		.update(
			TERMINAL_LOGGING_SETTING,
			enabled,
			vscode.ConfigurationTarget.Global,
		);

	if (enabled) {
		const terminal = getLogTerminal();

		terminal?.show(false);

		logInfo(
			'ターミナルログを有効にしました。',
		);

		return;
	}

	logInfo(
		'ターミナルログを無効にします。',
	);

	disposeLogTerminal();
}

function createLogTerminal(): vscode.Terminal {
	terminalWriteEmitter =
		new vscode.EventEmitter<string>();

	const terminal = vscode.window.createTerminal({
		name: 'FlowSync Pulse Logs',
		pty: {
			onDidWrite:
				terminalWriteEmitter.event,

			open: (): void => {
				terminalWriteEmitter?.fire(
					'FlowSync Pulse logging started.\r\n',
				);
			},

			close: (): void => {
				terminalWriteEmitter?.dispose();
				terminalWriteEmitter = undefined;
				logTerminal = undefined;
			},

			handleInput: (): void => {
				// ログ表示専用のため入力は受け付けない。
			},
		},
	});

	return terminal;
}

function getLogTerminal(): vscode.Terminal | undefined {
	if (!isTerminalLoggingEnabled()) {
		return undefined;
	}

	if (!logTerminal) {
		logTerminal = createLogTerminal();
	}

	return logTerminal;
}

function disposeLogTerminal(): void {
	const terminal = logTerminal;

	logTerminal = undefined;

	terminal?.dispose();

	terminalWriteEmitter?.dispose();
	terminalWriteEmitter = undefined;
}

function writeToTerminal(
	message: string,
): void {
	const terminal = getLogTerminal();

	if (!terminal) {
		return;
	}

	terminalWriteEmitter?.fire(
		`${message}\r\n`,
	);
}

function formatMessage(
	level: LogLevel,
	message: string,
): string {
	return [
		`[${new Date().toISOString()}]`,
		`[${level}]`,
		message,
	].join(' ');
}

function writeLog(
	level: LogLevel,
	message: string,
): void {
	const formattedMessage =
		formatMessage(level, message);

	getOutputChannel().appendLine(
		formattedMessage,
	);

	writeToTerminal(formattedMessage);
}

export function initializeLogger(
	context: vscode.ExtensionContext,
): void {
	const channel = getOutputChannel();

	context.subscriptions.push(channel);

	context.subscriptions.push(
		vscode.workspace.onDidChangeConfiguration(
			(event) => {
				if (
					!event.affectsConfiguration(
						`${CONFIGURATION_SECTION}.${TERMINAL_LOGGING_SETTING}`,
					)
				) {
					return;
				}

				if (isTerminalLoggingEnabled()) {
					getLogTerminal()?.show(false);

					return;
				}

				disposeLogTerminal();
			},
		),
	);

	context.subscriptions.push(
		vscode.window.onDidCloseTerminal(
			(terminal) => {
				if (terminal !== logTerminal) {
					return;
				}

				logTerminal = undefined;

				terminalWriteEmitter?.dispose();
				terminalWriteEmitter = undefined;
			},
		),
	);

	if (isTerminalLoggingEnabled()) {
		getLogTerminal()?.show(false);
	}
}

export function logInfo(
	message: string,
): void {
	writeLog('INFO', message);
}

export function logDebug(
	message: string,
): void {
	writeLog('DEBUG', message);
}

export function logError(
	message: string,
	error?: unknown,
): void {
	const errorMessage =
		error instanceof Error
			? error.message
			: error !== undefined
				? String(error)
				: '';

	writeLog(
		'ERROR',
		errorMessage
			? `${message}: ${errorMessage}`
			: message,
	);
}

export function disposeLogger(): void {
	disposeLogTerminal();

	outputChannel?.dispose();
	outputChannel = undefined;
}