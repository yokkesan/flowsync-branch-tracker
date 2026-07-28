import * as vscode from 'vscode';

export type ConnectionStatus =
	| 'notConfigured'
	| 'ready'
	| 'sending'
	| 'connected'
	| 'error';

export class FlowSyncStatusBar {
	private readonly connectionItem:
		vscode.StatusBarItem;

	private readonly syncItem:
		vscode.StatusBarItem;

	private readonly logItem:
		vscode.StatusBarItem;

	public constructor() {
		this.connectionItem =
			vscode.window.createStatusBarItem(
				vscode.StatusBarAlignment.Right,
				1000,
			);

		this.connectionItem.name =
			'FlowSync Pulse';

		this.syncItem =
			vscode.window.createStatusBarItem(
				vscode.StatusBarAlignment.Right,
				999,
			);

		this.syncItem.name =
			'FlowSync Pulse Sync';

		this.logItem =
			vscode.window.createStatusBarItem(
				vscode.StatusBarAlignment.Right,
				998,
			);

		this.logItem.name =
			'FlowSync Pulse Logs';

		this.logItem.command =
			'flowsync-branch-tracker.toggleTerminalLogging';
	}

	public show(
		status: ConnectionStatus,
		message?: string,
	): void {
		switch (status) {
			case 'notConfigured':
				this.connectionItem.text =
					'$(warning) FlowSync Pulse: トークン未設定';
				this.connectionItem.tooltip =
					'クリックして拡張機能用アクセストークンを設定します。';
				this.connectionItem.command =
					'flowsync-branch-tracker.setAccessToken';
				break;

			case 'ready':
				this.connectionItem.text =
					'$(circle-outline) FlowSync Pulse: 待機中';
				this.connectionItem.tooltip =
					message ??
					'FlowSync Pulseは作業情報を送信できる状態です。';
				this.connectionItem.command =
					undefined;
				break;

			case 'sending':
				this.connectionItem.text =
					'$(sync~spin) FlowSync Pulse: 送信中';
				this.connectionItem.tooltip =
					message ??
					'作業情報を送信しています。';
				this.connectionItem.command =
					undefined;
				break;

			case 'connected':
				this.connectionItem.text =
					'$(check) FlowSync Pulse: 接続済み';
				this.connectionItem.tooltip =
					message ??
					'FlowSync Pulseへ作業情報を送信しました。';
				this.connectionItem.command =
					undefined;
				break;

			case 'error':
				this.connectionItem.text =
					'$(error) FlowSync Pulse: エラー';
				this.connectionItem.tooltip =
					message ??
					'FlowSync Pulseとの通信に失敗しました。';
				this.connectionItem.command =
					undefined;
				break;
		}

		this.connectionItem.show();
	}

	public showSyncStatus(
		sending: boolean,
	): void {
		if (sending) {
			this.syncItem.text =
				'$(sync~spin) FlowSync Sync';

			this.syncItem.tooltip =
				'作業情報を同期しています。';

			this.syncItem.command =
				undefined;
		} else {
			this.syncItem.text =
				'$(sync) FlowSync Sync';

			this.syncItem.tooltip =
				'クリックすると現在のリポジトリとブランチ情報を再同期します。';

			this.syncItem.command =
				'flowsync-branch-tracker.sendWorkContext';
		}

		this.syncItem.show();
	}

	public showTerminalLoggingStatus(
		enabled: boolean,
	): void {
		if (enabled) {
			this.logItem.text =
				'$(terminal) FlowSync Logs: ON';

			this.logItem.tooltip =
				'クリックするとターミナルログを無効にします。';
		} else {
			this.logItem.text =
				'$(terminal) FlowSync Logs: OFF';

			this.logItem.tooltip =
				'クリックするとターミナルログを有効にします。';
		}

		this.logItem.show();
	}

	public dispose(): void {
		this.connectionItem.dispose();
		this.syncItem.dispose();
		this.logItem.dispose();
	}
}